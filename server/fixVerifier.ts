import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { CodeRange, ExecutionResult } from '../src/types/scene';
import { validateFixShape } from '../src/teacher/FixValidation';
import { collectCompilerDiagnostics } from '../src/teacher/DiagnosticsCollector';
import { WorkQueue } from './WorkQueue';

export interface CompilerOutput {
  ok: boolean;
  diagnostics: ReturnType<typeof collectCompilerDiagnostics>;
  raw: string;
}

export type CompileOnly = (code: string) => Promise<CompilerOutput>;

export interface VerifyFixInput {
  code: string;
  range: CodeRange;
  replacement: string;
  rootErrorId: string;
  rootErrorLine?: number | null;
}

export interface VerifyFixResult {
  accepted: boolean;
  progress: 'complete' | 'partial' | 'rejected';
  reasons: string[];
  durationMs: number;
  cache: 'hit' | 'miss';
  queue?: { active: number; waiting: number; completed: number };
}

function jsonDiagnostics(stderr: string): Array<{ kind?: string; message?: string; locations?: Array<{ caret?: { line?: number; column?: number } }> }> {
  const clean = stderr.replace(/^compilation terminated due to.*$/gm, '').trim();
  if (!clean) return [];
  try {
    const value = JSON.parse(clean);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

/** Compile-only in the same isolation family as interactiveRunner; never runs student code. */
export const compileWithBwrap: CompileOnly = async (code) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'codeplay-verify-'));
  const args = [
    '--unshare-all', '--die-with-parent', '--new-session',
    '--ro-bind', '/usr', '/usr', '--ro-bind', '/bin', '/bin', '--ro-bind', '/lib', '/lib', '--ro-bind', '/lib64', '/lib64',
    '--bind', directory, '/work', '--tmpfs', '/tmp', '--proc', '/proc', '--dev', '/dev', '--chdir', '/work',
    '--clearenv', '--setenv', 'PATH', '/usr/local/bin:/usr/bin:/bin', '--setenv', 'HOME', '/tmp', '--setenv', 'TMPDIR', '/tmp',
    '--setenv', 'LANG', 'C', '--setenv', 'LC_ALL', 'C', '--',
    'prlimit', '--as=536870912', '--nproc=64', '--nofile=128', '--fsize=10485760', '--cpu=5',
    process.env.CXX ?? 'g++', '-std=c++17', '-O0', '-fsyntax-only', '-fdiagnostics-format=json', '-fdiagnostics-color=never', '-fno-diagnostics-show-caret', 'main.cpp',
  ];
  let stderr = '';
  let stdout = '';
  let exitCode: number | null = null;
  try {
    await writeFile(path.join(directory, 'main.cpp'), code, { mode: 0o600 });
    await new Promise<void>((resolve, reject) => {
      const child = spawn(process.env.BWRAP_PATH ?? 'bwrap', args, { stdio: ['ignore', 'pipe', 'pipe'] });
      const timeout = setTimeout(() => {
        child.kill('SIGKILL');
        reject(new Error('compile_timeout'));
      }, 5_000);
      child.stdout.on('data', (chunk) => { if (stdout.length < 64_000) stdout += String(chunk); });
      child.stderr.on('data', (chunk) => { if (stderr.length < 512_000) stderr += String(chunk); });
      child.once('error', reject);
      child.once('close', (code) => {
        clearTimeout(timeout);
        exitCode = code;
        resolve();
      });
    });
    const rawText = jsonDiagnostics(stderr).filter((item) => item.kind === 'error' || item.kind === 'warning').map((item) => {
      const location = item.locations?.[0]?.caret;
      return `main.cpp:${location?.line ?? 1}:${location?.column ?? 1}: ${item.kind}: ${item.message ?? ''}`;
    }).join('\n');
    const result: ExecutionResult = {
      ok: exitCode === 0,
      stdout: '',
      stderr: '',
      compileOutput: rawText,
      exitCode,
      timedOut: false,
      durationMs: 0,
    };
    return {
      ok: result.ok,
      diagnostics: result.ok ? [] : collectCompilerDiagnostics(result, code),
      raw: stderr,
    };
  } finally {
    await rm(directory, { recursive: true, force: true }).catch(() => undefined);
  }
};

export class FixVerifier {
  private readonly queue: WorkQueue;
  private readonly cache = new Map<string, VerifyFixResult>();

  constructor(private readonly compile: CompileOnly = compileWithBwrap, concurrency = 2) {
    this.queue = new WorkQueue(concurrency, 20);
  }

  async verify(input: VerifyFixInput): Promise<VerifyFixResult> {
    const key = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const cached = this.cache.get(key);
    if (cached) return { ...cached, cache: 'hit' };
    const started = Date.now();
    let result: VerifyFixResult;
    try {
      result = await this.queue.run(async (): Promise<VerifyFixResult> => {
      const shape = validateFixShape(input);
      if (!shape.ok || !shape.fixedCode) return { accepted: false, progress: 'rejected', reasons: shape.reasons, durationMs: Date.now() - started, cache: 'miss' };
      try {
        const compiled = await this.compile(shape.fixedCode);
        const diagnostics = compiled.diagnostics;
        const rootRemaining = diagnostics.some((diagnostic) => diagnostic.id === input.rootErrorId
          && (input.rootErrorLine == null || diagnostic.line === input.rootErrorLine));
        const newErrorInRange = diagnostics.some((diagnostic) => diagnostic.line === input.range.line
          && (diagnostic.id !== input.rootErrorId || diagnostic.id === 'unclassified_error'));
        const rootResolved = !rootRemaining;
        const accepted = rootResolved && !newErrorInRange;
        return {
          accepted,
          progress: accepted ? diagnostics.length ? 'partial' : 'complete' : 'rejected',
          reasons: accepted ? [] : [rootRemaining ? 'root_still_present' : 'new_error_in_range'],
          durationMs: Date.now() - started,
          cache: 'miss',
          queue: this.queue.stats,
        };
      } catch (error) {
        return {
          accepted: false,
          progress: 'rejected',
          reasons: [error instanceof Error && error.message === 'queue_full' ? 'queue_full' : 'compile_unavailable'],
          durationMs: Date.now() - started,
          cache: 'miss',
          queue: this.queue.stats,
        };
      }
      });
    } catch (error) {
      return {
        accepted: false,
        progress: 'rejected',
        reasons: [error instanceof Error && error.message === 'queue_full' ? 'queue_full' : 'compile_unavailable'],
        durationMs: Date.now() - started,
        cache: 'miss',
        queue: this.queue.stats,
      };
    }
    if (result.accepted || !result.reasons.includes('compile_unavailable')) this.cache.set(key, result);
    return result;
  }
}

export const fixVerifier = new FixVerifier();
