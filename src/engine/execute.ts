import { appConfig } from '../config';
import { ar } from '../i18n/ar';
import type { ExecutionResult } from '../types/scene';

export async function executeCpp(code: string, stdin: string): Promise<ExecutionResult> {
  const startedAt = performance.now();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(appConfig.executionEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, stdin }),
      signal: controller.signal,
    });
    const data = await response.json() as Partial<ExecutionResult>;
    if (!response.ok && !data.error) throw new Error('execution_unavailable');
    return {
      ok: Boolean(data.ok),
      stdout: String(data.stdout ?? '').slice(0, appConfig.maxOutputCharacters),
      stderr: String(data.stderr ?? '').slice(0, appConfig.maxOutputCharacters),
      compileOutput: String(data.compileOutput ?? '').slice(0, appConfig.maxOutputCharacters),
      exitCode: typeof data.exitCode === 'number' ? data.exitCode : null,
      timedOut: Boolean(data.timedOut),
      durationMs: Number(data.durationMs ?? performance.now() - startedAt),
      error: data.error ? String(data.error) : undefined,
    };
  } catch {
    return {
      ok: false,
      stdout: '',
      stderr: '',
      compileOutput: '',
      exitCode: null,
      timedOut: false,
      durationMs: performance.now() - startedAt,
      error: ar.connectionError,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}
