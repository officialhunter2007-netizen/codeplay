import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  InteractiveClient,
  SseParser,
  type InteractiveOutcome,
  type InteractiveStreamEvent,
} from './interactiveClient';

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function frame(event: string, value: unknown): Uint8Array {
  const data = typeof value === 'string' ? JSON.stringify(value) : JSON.stringify(value ?? {});
  return new TextEncoder().encode(`event: ${event}\ndata: ${data}\n\n`);
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('SseParser', () => {
  it('parses split CRLF frames, comments and multiline data', () => {
    const parser = new SseParser();
    expect(parser.feed(': keepalive\r\nevent: std')).toEqual([]);
    expect(parser.feed('out\r\ndata: first\r')).toEqual([]);
    expect(parser.feed('\ndata: second\r\n\r\nevent: awaiting_input\ndata: {}\r\n\r\n')).toEqual([
      { event: 'stdout', data: 'first\nsecond' },
      { event: 'awaiting_input', data: '{}' },
    ]);
    expect(parser.flush()).toEqual([]);
  });

  it('flushes a final unterminated frame without losing its data', () => {
    const parser = new SseParser();
    parser.feed('event: exit\ndata: {"ok":true}');
    expect(parser.flush()).toEqual([{ event: 'exit', data: '{"ok":true}' }]);
  });
});

describe('InteractiveClient', () => {
  it('emits ordered chunks and input requests, and resolves only on exit', async () => {
    const eventsRequested = deferred();
    const stdoutSeen = deferred();
    const inputSeen = deferred();
    const events: InteractiveStreamEvent[] = [];
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    let inputBody = '';
    let settled = false;
    const fetchImpl = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url === '/api/interactive/start') return json({ sessionId: 'ordered' });
      if (url === '/api/interactive/ordered/events') {
        eventsRequested.resolve();
        return new Response(new ReadableStream({ start: (controller) => { stream = controller; } }));
      }
      if (url === '/api/interactive/ordered/input') {
        inputBody = String(init?.body);
        return json({});
      }
      throw new Error(`unexpected ${url}`);
    });
    const client = new InteractiveClient();
    const execution = client.execute({
      code: 'int main() {}',
      fetchImpl,
      onEvent: (event) => {
        events.push(event);
        if (event.type === 'stdout') stdoutSeen.resolve();
        if (event.type === 'awaiting_input') inputSeen.resolve();
      },
    });
    void execution.then(() => { settled = true; });

    await eventsRequested.promise;
    stream.enqueue(frame('stdout', 'الاسم: '));
    await stdoutSeen.promise;
    expect(settled).toBe(false);
    expect(events).toEqual([{ type: 'stdout', chunk: 'الاسم: ', stdout: 'الاسم: ' }]);

    stream.enqueue(frame('awaiting_input', {}));
    await inputSeen.promise;
    expect(settled).toBe(false);
    expect(await client.sendInput('Sara')).toBe(true);
    expect(JSON.parse(inputBody)).toEqual({ input: 'Sara\n' });

    stream.enqueue(frame('stdout', 'Sara\n'));
    stream.enqueue(frame('exit', { ok: true, exitCode: 0, durationMs: 12 }));
    stream.close();
    const outcome = await execution;
    expect(outcome.status).toBe('exit');
    if (outcome.status !== 'exit') throw new Error('expected exit');
    expect(outcome.result).toMatchObject({
      ok: true,
      stdout: 'الاسم: Sara\n',
      exitCode: 0,
      timedOut: false,
      durationMs: 12,
    });
    expect(events.map((event) => event.type)).toEqual(['stdout', 'awaiting_input', 'stdout', 'exit']);
  });

  it('accepts a final input response that arrives after the program exits normally', async () => {
    const eventsRequested = deferred();
    const inputResponse = deferred<Response>();
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const fetchImpl = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url === '/api/interactive/start') return json({ sessionId: 'final-input' });
      if (url === '/api/interactive/final-input/events') {
        eventsRequested.resolve();
        return new Response(new ReadableStream({ start: (controller) => { stream = controller; } }));
      }
      if (url === '/api/interactive/final-input/input') return inputResponse.promise;
      throw new Error(`unexpected ${url}`);
    });
    const client = new InteractiveClient();
    const execution = client.execute({ code: 'final', fetchImpl });
    await eventsRequested.promise;
    stream.enqueue(frame('awaiting_input', {}));
    const sending = client.sendInput('5');
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledWith('/api/interactive/final-input/input', expect.anything()));
    stream.enqueue(frame('exit', { ok: true, exitCode: 0 }));
    stream.close();
    expect((await execution).status).toBe('exit');
    inputResponse.resolve(json({ ok: true }));
    expect(await sending).toBe(true);
  });

  it('cancels promptly and ignores chunks arriving after cancellation', async () => {
    const eventsRequested = deferred();
    const events: InteractiveStreamEvent[] = [];
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const fetchImpl = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url === '/api/interactive/start') return json({ sessionId: 'cancel' });
      if (url === '/api/interactive/cancel/events') {
        eventsRequested.resolve();
        return new Response(new ReadableStream({ start: (controller) => { stream = controller; } }));
      }
      if (url === '/api/interactive/cancel') return new Response(null, { status: 204 });
      throw new Error(`unexpected ${url}`);
    });
    const client = new InteractiveClient();
    const execution = client.execute({ code: 'cancel', fetchImpl, onEvent: (event) => events.push(event) });
    await eventsRequested.promise;
    stream.enqueue(frame('stdout', 'before'));
    await vi.waitFor(() => expect(events).toHaveLength(1));

    client.cancel();
    expect(await execution).toEqual({ status: 'cancelled' });
    const count = events.length;
    stream.enqueue(frame('stdout', 'stale'));
    stream.enqueue(frame('exit', { ok: true, exitCode: 0 }));
    stream.close();
    await Promise.resolve();
    expect(events).toHaveLength(count);
    expect(fetchImpl).toHaveBeenCalledWith('/api/interactive/cancel', expect.objectContaining({ method: 'DELETE' }));
  });

  it('rejects stale sessions when a newer generation starts', async () => {
    const firstEvents = deferred();
    const firstEventsSeen: InteractiveStreamEvent[] = [];
    let firstStream!: ReadableStreamDefaultController<Uint8Array>;
    const fetchImpl = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url === '/api/interactive/start') {
        const code = JSON.parse(String(init?.body)) as { code: string };
        return json({ sessionId: code.code });
      }
      if (url === '/api/interactive/old/events') {
        firstEvents.resolve();
        return new Response(new ReadableStream({ start: (controller) => { firstStream = controller; } }));
      }
      if (url === '/api/interactive/new/events') {
        return new Response(new ReadableStream({
          start: (controller) => {
            controller.enqueue(frame('stdout', 'new'));
            controller.enqueue(frame('exit', { ok: true, exitCode: 0 }));
            controller.close();
          },
        }));
      }
      if (url === '/api/interactive/old') return new Response(null, { status: 204 });
      throw new Error(`unexpected ${url}`);
    });
    const client = new InteractiveClient();
    const oldRun = client.execute({ code: 'old', fetchImpl, onEvent: (event) => firstEventsSeen.push(event) });
    await firstEvents.promise;
    const newRun = client.execute({ code: 'new', fetchImpl });
    expect(await oldRun).toEqual({ status: 'cancelled' });
    firstStream.enqueue(frame('stdout', 'old'));
    firstStream.enqueue(frame('exit', { ok: true, exitCode: 0 }));
    firstStream.close();

    const outcome = await newRun;
    expect(outcome.status).toBe('exit');
    if (outcome.status === 'exit') expect(outcome.result.stdout).toBe('new');
    expect(firstEventsSeen).toEqual([]);
  });

  it('times out with the partial stdout and no successful exit result', async () => {
    vi.useFakeTimers();
    const eventsRequested = deferred();
    const stdoutSeen = deferred();
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const fetchImpl = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url === '/api/interactive/start') return json({ sessionId: 'timeout' });
      if (url === '/api/interactive/timeout/events') {
        eventsRequested.resolve();
        return new Response(new ReadableStream({ start: (controller) => { stream = controller; } }));
      }
      if (url === '/api/interactive/timeout') return new Response(null, { status: 204 });
      throw new Error(`unexpected ${url}`);
    });
    const client = new InteractiveClient();
    const execution = client.execute({
      code: 'timeout',
      timeoutMs: 25,
      fetchImpl,
      onEvent: (event) => { if (event.type === 'stdout') stdoutSeen.resolve(); },
    });
    await eventsRequested.promise;
    stream.enqueue(frame('stdout', 'partial'));
    await stdoutSeen.promise;
    await vi.advanceTimersByTimeAsync(25);
    const outcome = await execution;
    expect(outcome.status).toBe('exit');
    if (outcome.status !== 'exit') throw new Error('expected timeout result');
    expect(outcome.result).toMatchObject({
      ok: false,
      stdout: 'partial',
      exitCode: null,
      timedOut: true,
    });
    expect(outcome.result.error).toBeTruthy();
  });

  it('reports 404 as unavailable so the caller can use /api/execute', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => json({ error: 'not_found' }, 404));
    const outcome: InteractiveOutcome = await new InteractiveClient().execute({ code: 'fallback', fetchImpl });
    expect(outcome).toEqual({ status: 'unavailable', error: 'interactive_start_404' });
  });

  it('keeps stderr separate and waits for exit after error, forwarding support and workspace', async () => {
    let startBody = '';
    const deleted: string[] = [];
    const fetchImpl = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url === '/api/interactive/start') {
        startBody = String(init?.body);
        return json({ sessionId: 'errors', compileOutput: 'fatal error\n' });
      }
      if (url === '/api/interactive/errors/events') {
        return new Response(new ReadableStream({
          start: (controller) => {
            controller.enqueue(frame('output', { text: 'good\n', stream: 'stdout' }));
            controller.enqueue(frame('output', { text: 'fatal error\n', stream: 'stderr' }));
            controller.enqueue(frame('error', { error: 'compile failed', phase: 'compile' }));
            controller.enqueue(frame('exit', {
              ok: false, exitCode: 1, timedOut: true, compileOutput: 'fatal error\n', durationMs: 12,
            }));
            controller.close();
          },
        }));
      }
      if (url === '/api/interactive/errors') {
        deleted.push(url);
        return new Response(null, { status: 204 });
      }
      throw new Error(`unexpected ${url}`);
    });
    const outcome = await new InteractiveClient().execute({
      code: 'broken',
      testSupport: { randomValues: [13], timeValue: 123, initialFiles: { 'scores.txt': '' } },
      workspaceKey: 'random:project',
      fetchImpl,
    });
    const support = JSON.parse(startBody) as {
      testSupport: { randomValues: number[]; timeValue: number };
      workspaceKey: string;
    };
    expect(support.testSupport.randomValues).toEqual([13]);
    expect(support.testSupport.timeValue).toBe(123);
    expect(support.workspaceKey).toBe('random:project');
    expect(outcome.status).toBe('exit');
    if (outcome.status === 'exit') {
      expect(outcome.result.stdout).toBe('good\n');
      expect(outcome.result.stderr).toContain('fatal error');
      expect(outcome.result.compileOutput).toContain('fatal error');
      expect(outcome.result.exitCode).toBe(1);
      expect(outcome.result.timedOut).toBe(true);
      expect(outcome.result.error).toBe('compile failed');
    }
    expect(deleted).toEqual([]);
  });

  it('deletes an orphaned session when events are unavailable', async () => {
    const deleted: string[] = [];
    const fetchImpl = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url === '/api/interactive/start') return json({ sessionId: 'orphan' });
      if (url === '/api/interactive/orphan/events') return json({ error: 'offline' }, 500);
      if (url === '/api/interactive/orphan') {
        deleted.push(url);
        return new Response(null, { status: 204 });
      }
      throw new Error(`unexpected ${url}`);
    });
    const outcome = await new InteractiveClient().execute({ code: 'orphan', fetchImpl });
    expect(outcome).toEqual({ status: 'unavailable', error: 'interactive_events_500' });
    expect(deleted).toEqual(['/api/interactive/orphan']);
  });

  it('does not disguise a compiler error response as an unavailable service', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => json({
      ok: false,
      compileOutput: 'main.cpp:2: error: expected ;',
      exitCode: 1,
      error: 'compile_error',
    }, 400));
    const outcome = await new InteractiveClient().execute({ code: 'broken', fetchImpl });
    expect(outcome.status).toBe('exit');
    if (outcome.status === 'exit') {
      expect(outcome.result.compileOutput).toContain('expected ;');
      expect(outcome.result.error).toBe('compile_error');
    }
  });
});
