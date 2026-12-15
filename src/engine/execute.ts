import { appConfig } from '../config';
import { ar } from '../i18n/ar';
import type { ExecutionResult, ProgrammingLanguage } from '../types/scene';
import { telemetrySessionId } from './telemetry';

const DEFAULT_TIMEOUT_MS = 20_000;
export const EDUCATIONAL_OUTPUT_LINE_LIMIT = 200;
export const OUTPUT_TRUNCATION_MARKER = '… تم اقتطاع المخرجات …';
const TIMEOUT_ERROR = 'استغرق التنفيذ وقتاً أطول من المسموح. تحقق من الحلقات ثم أعد المحاولة.';

export interface ExecutionTestRun {
  input: string;
  expectedFiles?: Record<string, string>;
  hidden?: boolean;
}

/** Deterministic inputs interpreted by the sandbox, never by mutating student code. */
export interface ExecutionTestSupport {
  randomValues?: number[];
  timeValue?: number;
  initialFiles?: Record<string, string>;
  runs?: ExecutionTestRun[];
  expectedFiles?: Record<string, string>;
}

export type ExecutionTestSupportSource = ExecutionTestSupport;

export interface ExecuteCppOptions {
  language?: ProgrammingLanguage;
  timeoutMs?: number;
  outputLineLimit?: number;
  testSupport?: ExecutionTestSupport;
}

const SANDBOX_EXECUTE_ENDPOINT = '/api/sandbox/execute';
const MAX_TEST_RUNS = 64;
const MAX_RANDOM_VALUES = 4_096;
const MAX_FILES = 64;
const MAX_FILE_PATH = 200;
const MAX_FILE_CHARACTERS = 256_000;
const MAX_INPUT_CHARACTERS = 1_000_000;

function safeFilePath(path: string): boolean {
  return path.length > 0 && path.length <= MAX_FILE_PATH
    && !path.startsWith('/') && !path.includes('\\') && !path.includes('\0')
    && !path.split('/').some((part) => !part || part === '.' || part === '..')
    && !['__proto__', 'prototype', 'constructor'].includes(path);
}

function sanitizeFiles(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const files: Record<string, string> = {};
  for (const [path, content] of Object.entries(value).slice(0, MAX_FILES)) {
    if (!safeFilePath(path) || typeof content !== 'string') continue;
    files[path] = content.slice(0, MAX_FILE_CHARACTERS);
  }
  return files;
}

function sanitizeInput(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, MAX_INPUT_CHARACTERS) : '';
}

/** Builds the common test-support object shared by primary and behavioral runs. */
export function testSupportFor(test: ExecutionTestSupportSource): ExecutionTestSupport | undefined {
  const support: ExecutionTestSupport = {};
  if (test.randomValues !== undefined) support.randomValues = [...test.randomValues];
  if (test.timeValue !== undefined) support.timeValue = test.timeValue;
  if (test.initialFiles !== undefined) support.initialFiles = { ...test.initialFiles };
  if (test.expectedFiles !== undefined) support.expectedFiles = { ...test.expectedFiles };
  if (test.runs !== undefined) {
    support.runs = test.runs.map((run) => ({
      input: run.input,
      ...(run.expectedFiles !== undefined ? { expectedFiles: { ...run.expectedFiles } } : {}),
      ...(run.hidden !== undefined ? { hidden: run.hidden } : {}),
    }));
  }
  return Object.keys(support).length ? support : undefined;
}

/** Allow only JSON-safe, bounded sandbox controls to leave the browser. */
export function sanitizeTestSupport(support: ExecutionTestSupport): ExecutionTestSupport {
  const clean: ExecutionTestSupport = {};
  if (Array.isArray(support.randomValues)) {
    clean.randomValues = support.randomValues
      .filter((value) => typeof value === 'number' && Number.isFinite(value))
      .slice(0, MAX_RANDOM_VALUES)
      .map((value) => Math.max(-2_147_483_648, Math.min(2_147_483_647, Math.trunc(value))));
  }
  if (typeof support.timeValue === 'number' && Number.isFinite(support.timeValue)) {
    clean.timeValue = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.trunc(support.timeValue)));
  }
  const initialFiles = sanitizeFiles(support.initialFiles);
  if (initialFiles) clean.initialFiles = initialFiles;
  const expectedFiles = sanitizeFiles(support.expectedFiles);
  if (expectedFiles) clean.expectedFiles = expectedFiles;
  if (Array.isArray(support.runs)) {
    clean.runs = support.runs.slice(0, MAX_TEST_RUNS).map((run) => {
      const files = sanitizeFiles(run?.expectedFiles);
      return {
        input: sanitizeInput(run?.input),
        ...(files ? { expectedFiles: files } : {}),
        ...(run?.hidden === true ? { hidden: true } : {}),
      };
    });
  }
  return clean;
}

export interface CoordinatedExecutionOptions extends ExecuteCppOptions {
  /** Revalidates the editor/scene snapshot when the response arrives. */
  isCurrent?: (executedCode: string) => boolean;
}

function timeoutLimit(requested: number | undefined): number {
  if (requested === undefined || !Number.isFinite(requested)) return DEFAULT_TIMEOUT_MS;
  return Math.min(DEFAULT_TIMEOUT_MS, Math.max(1, Math.floor(requested)));
}

function lineLimit(requested: number | undefined): number {
  if (requested === undefined || !Number.isFinite(requested)) return EDUCATIONAL_OUTPUT_LINE_LIMIT;
  return Math.min(EDUCATIONAL_OUTPUT_LINE_LIMIT, Math.max(1, Math.floor(requested)));
}

export function limitExecutionOutput(
  value: unknown,
  requestedLineLimit = EDUCATIONAL_OUTPUT_LINE_LIMIT,
  maxCharacters: number = appConfig.maxOutputCharacters,
): string {
  let text = String(value ?? '');
  const limit = lineLimit(requestedLineLimit);
  const logicalLines = text ? text.split('\n').length - (text.endsWith('\n') ? 1 : 0) : 0;
  let truncated = logicalLines > limit;
  if (truncated) text = text.split('\n').slice(0, limit).join('\n');
  if (text.length > maxCharacters) {
    text = text.slice(0, maxCharacters);
    truncated = true;
  }
  if (!truncated) return text;

  const suffix = `${text && !text.endsWith('\n') ? '\n' : ''}${OUTPUT_TRUNCATION_MARKER}\n`;
  return `${text.slice(0, Math.max(0, maxCharacters - suffix.length))}${suffix}`;
}

function isAbortSignal(value: AbortSignal | ExecuteCppOptions | undefined): value is AbortSignal {
  return Boolean(value && typeof (value as AbortSignal).addEventListener === 'function'
    && typeof (value as AbortSignal).aborted === 'boolean');
}

export async function executeCpp(
  code: string,
  stdin: string,
  signalOrOptions?: AbortSignal | ExecuteCppOptions,
  additionalOptions: ExecuteCppOptions = {},
): Promise<ExecutionResult> {
  const startedAt = performance.now();
  const signal = isAbortSignal(signalOrOptions) ? signalOrOptions : undefined;
  const options = {
    ...(signalOrOptions && !signal ? signalOrOptions : {}),
    ...additionalOptions,
  };
  const controller = new AbortController();
  let timeoutTriggered = false;
  const abort = () => controller.abort();
  const timeout = globalThis.setTimeout(() => {
    timeoutTriggered = true;
    abort();
  }, timeoutLimit(options.timeoutMs));
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });

  try {
    const hasTestSupport = Boolean(options.testSupport && (
      options.testSupport.randomValues !== undefined
      || options.testSupport.timeValue !== undefined
      || options.testSupport.initialFiles !== undefined
      || options.testSupport.runs !== undefined
      || options.testSupport.expectedFiles !== undefined
    ));
    const response = await fetch(hasTestSupport ? SANDBOX_EXECUTE_ENDPOINT : appConfig.executionEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-codeplay-session': telemetrySessionId() },
      body: JSON.stringify({
        code,
        stdin,
        language: options.language ?? 'cpp',
        ...(hasTestSupport ? { testSupport: sanitizeTestSupport(options.testSupport!) } : {}),
      }),
      signal: controller.signal,
    });
    const data = await response.json() as Partial<ExecutionResult>;
    if (!response.ok && !data.error) throw new Error('execution_unavailable');

    const rawStdout = String(data.stdout ?? '');
    const inferredLineCount = rawStdout
      ? rawStdout.split('\n').length - (rawStdout.endsWith('\n') ? 1 : 0)
      : 0;
    const outputTotalLines = typeof data.outputTotalLines === 'number' ? data.outputTotalLines : inferredLineCount;
    const fullStdout = typeof data.fullStdout === 'string'
      ? data.fullStdout
      : inferredLineCount > lineLimit(options.outputLineLimit) ? rawStdout : undefined;

    const timedOut = timeoutTriggered || Boolean(data.timedOut);
    const externallyAborted = controller.signal.aborted && !timedOut;
    const error = timedOut && timeoutTriggered
      ? TIMEOUT_ERROR
      : externallyAborted
        ? ar.connectionError
        : data.error ? String(data.error) : undefined;
    return {
      ok: Boolean(data.ok) && !timedOut && !externallyAborted && !error,
      stdout: limitExecutionOutput(data.stdout, options.outputLineLimit),
      fullStdout: fullStdout?.slice(0, appConfig.maxOutputCharacters),
      outputTotalLines,
      outputTruncated: Boolean(data.outputTruncated) || outputTotalLines > lineLimit(options.outputLineLimit),
      stderr: limitExecutionOutput(data.stderr, options.outputLineLimit),
      compileOutput: limitExecutionOutput(data.compileOutput, options.outputLineLimit),
      exitCode: typeof data.exitCode === 'number' ? data.exitCode : null,
      signal: typeof data.signal === 'string' ? data.signal : null,
      timedOut,
      durationMs: Number(data.durationMs ?? performance.now() - startedAt),
      error,
      diagnostics: Array.isArray(data.diagnostics) ? data.diagnostics : [],
      ...(data.files !== undefined ? { files: sanitizeFiles(data.files) ?? {} } : {}),
    };
  } catch {
    return {
      ok: false,
      stdout: '',
      stderr: '',
      compileOutput: '',
      exitCode: null,
      timedOut: timeoutTriggered,
      durationMs: performance.now() - startedAt,
      error: timeoutTriggered ? TIMEOUT_ERROR : ar.connectionError,
      diagnostics: [],
    };
  } finally {
    signal?.removeEventListener('abort', abort);
    globalThis.clearTimeout(timeout);
  }
}

interface ActiveExecution {
  controller: AbortController;
  token: symbol;
}

export class ExecutionCoordinator {
  private active: ActiveExecution | null = null;

  async execute(
    code: string,
    stdin: string,
    options: CoordinatedExecutionOptions = {},
  ): Promise<ExecutionResult | null> {
    const previous = this.active;
    const controller = new AbortController();
    const active = { controller, token: Symbol('codeplay-execution') };
    this.active = active;
    previous?.controller.abort();

    try {
      const result = await executeCpp(code, stdin, controller.signal, options);
      if (this.active !== active) return null;
      try {
        if (options.isCurrent?.(code) === false) return null;
      } catch {
        return null;
      }
      return result;
    } finally {
      if (this.active === active) this.active = null;
    }
  }

  cancel(): void {
    const active = this.active;
    this.active = null;
    active?.controller.abort();
  }
}
