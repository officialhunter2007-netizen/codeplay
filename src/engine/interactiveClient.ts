import { appConfig } from '../config';
import type { ExecutionResult, ProgrammingLanguage } from '../types/scene';
import { limitExecutionOutput, type ExecutionTestSupport } from './execute';
import { telemetrySessionId } from './telemetry';

export const INTERACTIVE_TIMEOUT_ERROR = 'استغرق التنفيذ وقتاً أطول من المسموح. تحقق من الحلقات ثم أعد المحاولة.';

export interface SseMessage {
  event: string;
  data: string;
}

/** Incremental SSE parser: handles CRLF, comments, split chunks and multiline data. */
export class SseParser {
  private buffer = '';
  private event = 'message';
  private data: string[] = [];

  feed(chunk: string): SseMessage[] {
    this.buffer += chunk;
    const messages: SseMessage[] = [];
    let offset = 0;
    let lineStart = 0;
    while (lineStart < this.buffer.length) {
      const carriageReturn = this.buffer.indexOf('\r', lineStart);
      const newLine = this.buffer.indexOf('\n', lineStart);
      let end = -1;
      let separatorLength = 1;
      if (carriageReturn >= 0 && (newLine < 0 || carriageReturn < newLine)) {
        // A trailing CR may be the first half of a CRLF split across chunks.
        if (carriageReturn === this.buffer.length - 1) break;
        end = carriageReturn;
        separatorLength = this.buffer[carriageReturn + 1] === '\n' ? 2 : 1;
      } else if (newLine >= 0) {
        end = newLine;
      } else {
        break;
      }
      const line = this.buffer.slice(lineStart, end);
      lineStart = end + separatorLength;
      offset = lineStart;
      const message = this.consumeLine(line);
      if (message) messages.push(message);
    }
    this.buffer = this.buffer.slice(offset);
    return messages;
  }

  flush(): SseMessage[] {
    const messages: SseMessage[] = [];
    if (this.buffer) {
      const message = this.consumeLine(this.buffer);
      if (message) messages.push(message);
      this.buffer = '';
    }
    const message = this.dispatch();
    if (message) messages.push(message);
    return messages;
  }

  private consumeLine(line: string): SseMessage | null {
    if (!line) return this.dispatch();
    if (line.startsWith(':')) return null;
    const colon = line.indexOf(':');
    const field = colon < 0 ? line : line.slice(0, colon);
    let value = colon < 0 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') this.event = value || 'message';
    else if (field === 'data') this.data.push(value);
    return null;
  }

  private dispatch(): SseMessage | null {
    if (!this.data.length && this.event === 'message') return null;
    const message = { event: this.event, data: this.data.join('\n') };
    this.event = 'message';
    this.data = [];
    return message;
  }
}

export type InteractiveStreamEvent =
  | { type: 'stdout'; chunk: string; stdout: string }
  | { type: 'stderr'; chunk: string; stderr: string }
  | { type: 'awaiting_input' }
  | { type: 'exit'; result: ExecutionResult };

export interface InteractiveExecuteOptions {
  code: string;
  language?: ProgrammingLanguage;
  stdin?: string;
  timeoutMs?: number;
  outputLineLimit?: number;
  testSupport?: ExecutionTestSupport;
  workspaceKey?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  onEvent?: (event: InteractiveStreamEvent) => void;
}

export type InteractiveOutcome =
  | { status: 'exit'; result: ExecutionResult }
  | { status: 'unavailable'; error: string }
  | { status: 'cancelled' };

interface ActiveSession {
  generation: number;
  controller: AbortController;
  fetchImpl: typeof fetch;
  options: InteractiveExecuteOptions;
  startedAt: number;
  stdout: string;
  stderr: string;
  compileOutput: string;
  errorMessage: string;
  sessionId?: string;
  sessionUrl?: string;
  eventsUrl?: string;
  inputUrl?: string;
  deleted: boolean;
  interrupt: (outcome: InteractiveOutcome) => void;
}

type JsonObject = Record<string, unknown>;

const DEFAULT_INTERACTIVE_TIMEOUT_MS = 20_000;
/** خمس دقائق لكتابة كل إدخال، مع هامش ليكون الخادم هو صاحب القرار. */
const INPUT_WAIT_TIMEOUT_MS = 5 * 60 * 1000 + 15_000;

function objectValue(value: unknown): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : {};
}

function stringValue(...values: unknown[]): string | undefined {
  return values.find((value): value is string => typeof value === 'string');
}

function numberValue(...values: unknown[]): number | undefined {
  return values.find((value): value is number => typeof value === 'number' && Number.isFinite(value));
}

function sessionPath(sessionId: string): string {
  return `/api/interactive/${encodeURIComponent(sessionId)}`;
}

function headers(contentType = false): Record<string, string> {
  return {
    Accept: contentType ? 'application/json' : 'text/event-stream',
    ...(contentType ? { 'Content-Type': 'application/json' } : {}),
    'x-codeplay-session': telemetrySessionId(),
  };
}

function parsePayload(data: string): unknown {
  if (!data) return undefined;
  try {
    return JSON.parse(data) as unknown;
  } catch {
    return data;
  }
}

function normalizedType(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function resultFiles(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const files: Record<string, string> = {};
  for (const [path, content] of Object.entries(value)) {
    if (path === '__proto__' || path === 'prototype' || path === 'constructor') continue;
    if (typeof content === 'string') files[path] = content;
  }
  return files;
}

export class InteractiveClient {
  private active: ActiveSession | null = null;
  private generation = 0;

  async execute(options: InteractiveExecuteOptions): Promise<InteractiveOutcome> {
    this.cancel();
    const controller = new AbortController();
    const generation = ++this.generation;
    let interrupt!: (outcome: InteractiveOutcome) => void;
    const interrupted = new Promise<InteractiveOutcome>((resolve) => { interrupt = resolve; });
    const active: ActiveSession = {
      generation,
      controller,
      fetchImpl: options.fetchImpl ?? globalThis.fetch.bind(globalThis),
      options,
      startedAt: performance.now(),
      stdout: '',
      stderr: '',
      compileOutput: '',
      errorMessage: '',
      deleted: false,
      interrupt,
    };
    this.active = active;

    const abort = () => this.cancelGeneration(generation);
    if (options.signal?.aborted) {
      this.cancelGeneration(generation);
    } else {
      options.signal?.addEventListener('abort', abort, { once: true });
    }

    const requestedTimeout = options.timeoutMs ?? DEFAULT_INTERACTIVE_TIMEOUT_MS;
    const timeoutMs = Number.isFinite(requestedTimeout)
      ? Math.min(DEFAULT_INTERACTIVE_TIMEOUT_MS, Math.max(1, Math.floor(requestedTimeout)))
      : DEFAULT_INTERACTIVE_TIMEOUT_MS;
    let timeout: ReturnType<typeof globalThis.setTimeout> | undefined;
    const arm = (ms: number) => {
      globalThis.clearTimeout(timeout);
      timeout = globalThis.setTimeout(() => {
        if (!this.isActive(active)) return;
        active.controller.abort();
        this.deleteSession(active);
        const result = this.makeResult(active, {}, true);
        this.finish(active);
        active.interrupt({ status: 'exit', result });
      }, ms);
    };
    this.armTimeout = (waiting) => arm(waiting ? INPUT_WAIT_TIMEOUT_MS : timeoutMs);
    arm(timeoutMs);

    try {
      return await Promise.race([this.run(active), interrupted]);
    } finally {
      globalThis.clearTimeout(timeout);
      options.signal?.removeEventListener('abort', abort);
      if (this.active === active) this.active = null;
    }
  }

  private armTimeout: (waitingForInput: boolean) => void = () => {};

  async sendInput(value: string): Promise<boolean> {
    const active = this.active;
    if (!active?.sessionId || !active.inputUrl || active.controller.signal.aborted) return false;
    const input = value.endsWith('\n') ? value : `${value}\n`;
    this.armTimeout(false);
    try {
      const response = await active.fetchImpl(active.inputUrl, {
        method: 'POST',
        headers: headers(true),
        body: JSON.stringify({ input }),
        signal: active.controller.signal,
      });
      if (!response.ok) {
        this.fail(active, `interactive_input_${response.status}`);
        return false;
      }
      // The final value may let the program exit before this response arrives.
      // A completed session still accepted that value; only a real cancel rejects it.
      return !active.controller.signal.aborted;
    } catch {
      if (this.isActive(active)) this.fail(active, 'interactive_input_unavailable');
      return false;
    }
  }

  cancel(): void {
    const active = this.active;
    if (!active) return;
    this.active = null;
    this.generation += 1;
    active.controller.abort();
    this.deleteSession(active);
    active.interrupt({ status: 'cancelled' });
  }

  private cancelGeneration(generation: number): void {
    if (this.active?.generation === generation) this.cancel();
  }

  private isActive(active: ActiveSession): boolean {
    return this.active === active && this.generation === active.generation;
  }

  private finish(active: ActiveSession): void {
    if (this.active === active) this.active = null;
  }

  private fail(active: ActiveSession, error: string): void {
    if (!this.isActive(active)) return;
    active.controller.abort();
    this.deleteSession(active);
    this.finish(active);
    active.interrupt({ status: 'unavailable', error });
  }

  private deleteSession(active: ActiveSession): void {
    if (!active.sessionUrl || active.deleted) return;
    active.deleted = true;
    void active.fetchImpl(active.sessionUrl, {
      method: 'DELETE',
      headers: headers(),
    }).catch(() => undefined);
  }

  private async unavailable(active: ActiveSession, error: string): Promise<InteractiveOutcome> {
    await this.deleteSession(active);
    return this.isActive(active) ? { status: 'unavailable', error } : { status: 'cancelled' };
  }

  private async run(active: ActiveSession): Promise<InteractiveOutcome> {
    let startResponse: Response;
    try {
      startResponse = await active.fetchImpl('/api/interactive/start', {
        method: 'POST',
        headers: headers(true),
        body: JSON.stringify({
          code: active.options.code,
          language: active.options.language ?? 'cpp',
          stdin: active.options.stdin ?? '',
          testSupport: active.options.testSupport,
          workspaceKey: active.options.workspaceKey,
        }),
        signal: active.controller.signal,
      });
    } catch {
      return this.isActive(active)
        ? { status: 'unavailable', error: 'interactive_start_unavailable' }
        : { status: 'cancelled' };
    }

    const startPayload = objectValue(await startResponse.json().catch(() => ({})));
    if (!this.isActive(active)) {
      const sessionId = stringValue(startPayload.sessionId, startPayload.session_id, startPayload.id);
      const urls = objectValue(startPayload.urls);
      active.sessionUrl = stringValue(startPayload.sessionUrl, startPayload.session_url, urls.cancel)
        ?? (sessionId ? sessionPath(sessionId) : undefined);
      this.deleteSession(active);
      return { status: 'cancelled' };
    }
    if (!startResponse.ok) {
      if (startResponse.status === 404 || startResponse.status === 501 || startResponse.status >= 500) {
        return { status: 'unavailable', error: `interactive_start_${startResponse.status}` };
      }
      // A compiler/runtime response is a real code result, not a transport failure.
      return { status: 'exit', result: this.makeResult(active, startPayload) };
    }

    const sessionId = stringValue(startPayload.sessionId, startPayload.session_id, startPayload.id);
    if (!sessionId) return { status: 'unavailable', error: 'interactive_session_missing' };
    active.sessionId = sessionId;
    active.compileOutput = stringValue(startPayload.compileOutput, startPayload.compile_output) ?? '';
    active.sessionUrl = stringValue(startPayload.sessionUrl, startPayload.session_url) ?? sessionPath(sessionId);
    const urls = objectValue(startPayload.urls);
    active.eventsUrl = stringValue(startPayload.eventsUrl, startPayload.events_url, startPayload.streamUrl, urls.events)
      ?? `${active.sessionUrl}/events`;
    active.inputUrl = stringValue(startPayload.inputUrl, startPayload.input_url, urls.input)
      ?? `${active.sessionUrl}/input`;

    let response: Response;
    try {
      response = await active.fetchImpl(active.eventsUrl, {
        method: 'GET',
        headers: headers(),
        signal: active.controller.signal,
      });
    } catch {
      return this.unavailable(active, 'interactive_events_unavailable');
    }
    if (!this.isActive(active)) return { status: 'cancelled' };
    if (!response.ok || !response.body) {
      return this.unavailable(active, `interactive_events_${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const parser = new SseParser();
    try {
      while (this.isActive(active)) {
        const { done, value } = await reader.read();
        if (done) break;
        const messages = parser.feed(decoder.decode(value, { stream: true }));
        for (const message of messages) {
          const outcome = this.consumeMessage(active, message);
          if (outcome) {
            await reader.cancel().catch(() => undefined);
            return outcome;
          }
        }
      }
      const finalMessages = [
        ...parser.feed(decoder.decode()),
        ...parser.flush(),
      ];
      for (const message of finalMessages) {
        const outcome = this.consumeMessage(active, message);
        if (outcome) return outcome;
      }
    } catch {
      return this.unavailable(active, 'interactive_stream_unavailable');
    } finally {
      reader.releaseLock();
    }
    return this.unavailable(active, 'interactive_stream_ended_without_exit');
  }

  private consumeMessage(active: ActiveSession, message: SseMessage): InteractiveOutcome | null {
    if (!this.isActive(active)) return { status: 'cancelled' };
    const parsed = parsePayload(message.data);
    const payload = objectValue(parsed);
    const nested = objectValue(payload.data);
    const type = normalizedType(message.event !== 'message'
      ? message.event
      : stringValue(payload.type, payload.event) ?? 'message');
    const text = typeof parsed === 'string'
      ? parsed
      : stringValue(payload.data, payload.stdout, payload.stderr, payload.text, payload.chunk, nested.data, nested.text);

    if (type === 'stdout' || type === 'output' || type === 'stderr') {
      const chunk = text ?? '';
      const stream = normalizedType(stringValue(payload.stream) ?? (type === 'stderr' ? 'stderr' : 'stdout'));
      if (chunk && stream === 'stderr') {
        active.stderr += chunk;
        active.options.onEvent?.({ type: 'stderr', chunk, stderr: active.stderr });
      } else if (chunk) {
        active.stdout += chunk;
        active.options.onEvent?.({ type: 'stdout', chunk, stdout: active.stdout });
      }
      return null;
    }
    if (type === 'compile_output' || type === 'compile') {
      active.compileOutput += text ?? '';
      return null;
    }
    if (type === 'awaiting_input' || type === 'input_required' || type === 'input') {
      if (payload.awaitingInput === false || payload.awaiting_input === false) return null;
      this.armTimeout(true);
      active.options.onEvent?.({ type: 'awaiting_input' });
      return null;
    }
    if (type === 'timeout') {
      const result = this.makeResult(active, payload, true);
      active.options.onEvent?.({ type: 'exit', result });
      return { status: 'exit', result };
    }
    if (type === 'exit' || type === 'result' || type === 'complete') {
      const resultPayload = Object.keys(objectValue(payload.result)).length ? objectValue(payload.result) : payload;
      const result = this.makeResult(active, resultPayload);
      active.options.onEvent?.({ type: 'exit', result });
      return { status: 'exit', result };
    }
    if (type === 'error') {
      active.errorMessage = stringValue(payload.error, payload.message, nested.error, nested.message) ?? 'interactive_error';
      return null;
    }
    return null;
  }

  private makeResult(active: ActiveSession, value: JsonObject, forcedTimeout = false): ExecutionResult {
    const stdout = stringValue(value.stdout) ?? active.stdout;
    const fullStdout = stringValue(value.fullStdout, value.full_stdout) ?? stdout;
    const stderr = stringValue(value.stderr) ?? active.stderr;
    const compileOutput = stringValue(value.compileOutput, value.compile_output) ?? active.compileOutput;
    const timedOut = forcedTimeout || value.timedOut === true || value.timed_out === true;
    const error = timedOut && forcedTimeout
      ? INTERACTIVE_TIMEOUT_ERROR
      : stringValue(value.error, value.message) ?? (active.errorMessage || undefined);
    const exitCode = numberValue(value.exitCode, value.exit_code) ?? null;
    const ok = !timedOut && !error && (typeof value.ok === 'boolean' ? value.ok : exitCode === 0);
    const inferredLines = fullStdout ? fullStdout.split('\n').length - (fullStdout.endsWith('\n') ? 1 : 0) : 0;
    const outputTotalLines = numberValue(value.outputTotalLines, value.output_total_lines) ?? inferredLines;
    const files = resultFiles(value.files);
    return {
      ok,
      stdout: limitExecutionOutput(stdout, active.options.outputLineLimit),
      fullStdout: fullStdout.slice(0, appConfig.maxOutputCharacters),
      outputTotalLines,
      outputTruncated: value.outputTruncated === true || outputTotalLines > 200,
      stderr: limitExecutionOutput(stderr, active.options.outputLineLimit),
      compileOutput: limitExecutionOutput(compileOutput, active.options.outputLineLimit),
      exitCode,
      signal: stringValue(value.signal) ?? null,
      timedOut,
      durationMs: numberValue(value.durationMs, value.duration_ms) ?? performance.now() - active.startedAt,
      ...(error ? { error } : {}),
      diagnostics: Array.isArray(value.diagnostics) ? value.diagnostics as ExecutionResult['diagnostics'] : [],
      ...(files ? { files } : {}),
    };
  }
}
