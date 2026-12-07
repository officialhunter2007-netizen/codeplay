import { performance } from 'node:perf_hooks';

const MAX_OUTPUT = 64_000;

export interface RunnerResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  error?: string;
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

const limited = (value: unknown) => String(value ?? '').slice(0, MAX_OUTPUT);

export function runnerError(message: string): RunnerResult {
  return { ok: false, stdout: '', stderr: '', compileOutput: '', exitCode: null, timedOut: false, durationMs: 0, error: message };
}

export async function executeIsolated(
  code: string,
  stdin: string,
  pistonBase: string,
  onWarning?: (event: string, detail?: unknown) => void,
): Promise<RunnerResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  const startedAt = performance.now();
  try {
    const response = await fetch(`${pistonBase}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        language: 'c++', version: '*', files: [{ name: 'main.cpp', content: code }], stdin, args: [],
        compile_timeout: 10_000, run_timeout: 5_000,
        compile_memory_limit: 128 * 1024 * 1024, run_memory_limit: 128 * 1024 * 1024,
      }),
      signal: controller.signal,
    });
    const data = await response.json() as PistonResponse;
    if (!response.ok || data.message) {
      onWarning?.('runner_rejected', response.status);
      return runnerError('منفّذ الكود مشغول قليلاً الآن. انتظر لحظة ثم جرّب مرة أخرى.');
    }
    const compileOutput = limited(data.compile?.output ?? data.compile?.stderr);
    const stdout = limited(data.run?.stdout);
    const stderr = limited(data.run?.stderr);
    const runMessage = data.run?.message ?? '';
    const timedOut = data.run?.signal === 'SIGTERM' || /time(?:out| limit)|timed out/i.test(runMessage);
    const exitCode = typeof data.run?.code === 'number' ? data.run.code : null;
    const compileFailed = Boolean(data.compile && data.compile.code !== 0);
    return {
      ok: !compileFailed && exitCode === 0 && !timedOut,
      stdout, stderr, compileOutput, exitCode, timedOut,
      durationMs: Math.round(performance.now() - startedAt),
    };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    onWarning?.('runner_unavailable', error instanceof Error ? error.name : 'runner_error');
    return runnerError(timedOut
      ? 'أخذ المنفّذ وقتاً أطول من المتوقع. حاول مرة أخرى بعد لحظة.'
      : 'تعذّر الوصول إلى منفّذ الكود. تحقق من الاتصال ثم أعد المحاولة.');
  } finally {
    clearTimeout(timeout);
  }
}
