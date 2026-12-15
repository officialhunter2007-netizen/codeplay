import { performance } from 'node:perf_hooks';
import type { CompilerDiagnostic } from '../src/types/scene';

const MAX_OUTPUT = 64_000;
const DEFAULT_TIMEOUT_MS = 20_000;
export const EDUCATIONAL_OUTPUT_LINE_LIMIT = 200;
export const OUTPUT_TRUNCATION_MARKER = '… تم اقتطاع المخرجات …';

export interface RunnerResult {
  ok: boolean;
  stdout: string;
  fullStdout?: string;
  outputTotalLines?: number;
  outputTruncated?: boolean;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  signal?: string | null;
  timedOut: boolean;
  durationMs: number;
  error?: string;
  diagnostics?: CompilerDiagnostic[];
}

export interface RunnerOptions {
  timeoutMs?: number;
  runTimeoutMs?: number;
  outputLineLimit?: number;
  signal?: AbortSignal;
}

interface PistonStage {
  stdout?: string;
  stderr?: string;
  output?: string;
  code?: number | null;
  signal?: string | null;
  message?: string;
}

interface PistonResponse {
  message?: string;
  compile?: PistonStage;
  run?: PistonStage;
}

function outputLineLimit(requested: number | undefined): number {
  if (requested === undefined || !Number.isFinite(requested)) return EDUCATIONAL_OUTPUT_LINE_LIMIT;
  return Math.min(EDUCATIONAL_OUTPUT_LINE_LIMIT, Math.max(1, Math.floor(requested)));
}

function timeoutLimit(requested: number | undefined): number {
  if (requested === undefined || !Number.isFinite(requested)) return DEFAULT_TIMEOUT_MS;
  return Math.min(DEFAULT_TIMEOUT_MS, Math.max(1, Math.floor(requested)));
}

function runTimeoutLimit(requested: number | undefined): number {
  if (requested === undefined || !Number.isFinite(requested)) return 5_000;
  return Math.min(5_000, Math.max(100, Math.floor(requested)));
}

function logicalLineCount(text: string): number {
  if (!text) return 0;
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

function limited(value: unknown, requestedLineLimit?: number): string {
  let text = String(value ?? '');
  const limit = outputLineLimit(requestedLineLimit);
  let truncated = logicalLineCount(text) > limit;
  if (truncated) text = text.split('\n').slice(0, limit).join('\n');
  if (text.length > MAX_OUTPUT) {
    text = text.slice(0, MAX_OUTPUT);
    truncated = true;
  }
  if (!truncated) return text;

  const suffix = `${text && !text.endsWith('\n') ? '\n' : ''}${OUTPUT_TRUNCATION_MARKER}\n`;
  return `${text.slice(0, Math.max(0, MAX_OUTPUT - suffix.length))}${suffix}`;
}

const compileDiagnostics = (compile: PistonStage | undefined, lineLimit?: number): string => {
  const output = String(compile?.output ?? '');
  const stderr = String(compile?.stderr ?? '');

  // Piston's combined output often already contains stderr, sometimes with
  // additional compiler diagnostics before or after it.
  if (!stderr || output.includes(stderr)) return limited(output, lineLimit);
  if (!output || stderr.includes(output)) return limited(stderr, lineLimit);

  const separator = /[\r\n]$/.test(output) || /^[\r\n]/.test(stderr) ? '' : '\n';
  return limited(`${output}${separator}${stderr}`, lineLimit);
};

export function parseCompilerDiagnostics(raw: string): CompilerDiagnostic[] {
  const diagnostics: CompilerDiagnostic[] = [];
  const seen = new Set<string>();
  const pattern = /^(?:.*[\/\\])?main\.cpp(?:\.cpp)?:(\d+):(\d+):[ \t]*(fatal error|error|warning|note):[ \t]*(.*?)[ \t]*$/;

  for (const line of raw.split(/\r\n|\n|\r/)) {
    const match = pattern.exec(line);
    if (!match) continue;
    const severity = match[3] === 'fatal error' ? 'error' : match[3] as CompilerDiagnostic['severity'];
    const diagnostic: CompilerDiagnostic = {
      line: Number(match[1]),
      column: Number(match[2]),
      severity,
      message: match[4],
    };
    const key = `${diagnostic.line}:${diagnostic.column}:${diagnostic.severity}:${diagnostic.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    diagnostics.push(diagnostic);
  }

  const primaryQuoteIndex = diagnostics.findIndex((diagnostic) =>
    diagnostic.severity === 'error' && /missing terminating|unterminated/i.test(diagnostic.message));
  if (primaryQuoteIndex > 0) {
    const [primaryQuote] = diagnostics.splice(primaryQuoteIndex, 1);
    diagnostics.unshift(primaryQuote);
  }

  return diagnostics;
}

export function runnerError(message: string): RunnerResult {
  return { ok: false, stdout: '', stderr: '', compileOutput: '', exitCode: null, timedOut: false, durationMs: 0, error: message, diagnostics: [] };
}

export async function executeIsolated(
  code: string,
  stdin: string,
  pistonBase: string,
  onWarning?: (event: string, detail?: unknown) => void,
  options: RunnerOptions = {},
): Promise<RunnerResult> {
  const controller = new AbortController();
  let timeoutTriggered = false;
  const abort = () => controller.abort();
  const timeout = setTimeout(() => {
    timeoutTriggered = true;
    abort();
  }, timeoutLimit(options.timeoutMs));
  if (options.signal?.aborted) abort();
  else options.signal?.addEventListener('abort', abort, { once: true });
  const startedAt = performance.now();

  try {
    const response = await fetch(`${pistonBase}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        language: 'c++', version: '*', files: [{ name: 'main.cpp', content: code }], stdin, args: [],
        compile_timeout: 10_000, run_timeout: runTimeoutLimit(options.runTimeoutMs),
        compile_memory_limit: 128 * 1024 * 1024, run_memory_limit: 128 * 1024 * 1024,
      }),
      signal: controller.signal,
    });
    const data = await response.json() as PistonResponse;
    if (!response.ok || data.message) {
      onWarning?.('runner_rejected', response.status);
      return runnerError('منفّذ الكود مشغول قليلاً الآن. انتظر لحظة ثم جرّب مرة أخرى.');
    }
    const lineLimit = outputLineLimit(options.outputLineLimit);
    const compileOutput = compileDiagnostics(data.compile, lineLimit);
    // Some Piston failures expose partial output only in the combined stream.
    const rawStdout = data.run?.stdout ?? '';
    const stdoutText = String(rawStdout ?? '');
    const outputTotalLines = stdoutText
      ? stdoutText.split('\n').length - (stdoutText.endsWith('\n') ? 1 : 0)
      : 0;
    const stdout = limited(stdoutText, lineLimit);
    const fullStdout = outputTotalLines > lineLimit || stdoutText.length > MAX_OUTPUT
      ? stdoutText.slice(0, MAX_OUTPUT)
      : undefined;
    const stderr = limited(data.run?.stderr, lineLimit);
    const runMessage = data.run?.message ?? '';
    const timedOut = ['SIGTERM', 'SIGKILL', 'SIGXCPU'].includes(data.run?.signal ?? '') || /time(?:out| limit)|timed out/i.test(runMessage);
    const exitCode = typeof data.run?.code === 'number' ? data.run.code : null;
    const compileFailed = Boolean(data.compile && data.compile.code !== 0);
    return {
      ok: !compileFailed && exitCode === 0 && !timedOut && !timeoutTriggered,
      stdout, fullStdout, outputTotalLines,
      outputTruncated: outputTotalLines > lineLimit || stdoutText.length > MAX_OUTPUT,
      stderr, compileOutput, exitCode,
      signal: data.run?.signal ?? null,
      timedOut: timedOut || timeoutTriggered,
      durationMs: Math.round(performance.now() - startedAt),
      error: timeoutTriggered ? 'أخذ المنفّذ وقتاً أطول من المتوقع. حاول مرة أخرى بعد لحظة.' : undefined,
      diagnostics: parseCompilerDiagnostics(compileOutput),
    };
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    onWarning?.('runner_unavailable', error instanceof Error ? error.name : 'runner_error');
    const result = runnerError(timeoutTriggered
      ? 'أخذ المنفّذ وقتاً أطول من المتوقع. حاول مرة أخرى بعد لحظة.'
      : 'تعذّر الوصول إلى منفّذ الكود. تحقق من الاتصال ثم أعد المحاولة.');
    return {
      ...result,
      timedOut: timeoutTriggered,
      durationMs: Math.round(performance.now() - startedAt),
      error: aborted && timeoutTriggered
        ? 'أخذ المنفّذ وقتاً أطول من المتوقع. حاول مرة أخرى بعد لحظة.'
        : result.error,
    };
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abort);
  }
}
