import { afterEach, describe, expect, it, vi } from 'vitest';
import { executeCpp, ExecutionCoordinator, OUTPUT_TRUNCATION_MARKER } from './execute';
import { executeIsolated } from '../../server/runner';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((accept) => { resolve = accept; });
  return { promise, resolve };
}

function response(data: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => data,
  } as Response;
}

function abortingFetch(): typeof fetch {
  return vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    const signal = init?.signal;
    if (!signal) throw new Error('missing abort signal');
    return await new Promise<Response>((_resolve, reject) => {
      const abort = () => {
        const error = new Error('aborted');
        error.name = 'AbortError';
        reject(error);
      };
      if (signal.aborted) abort();
      else signal.addEventListener('abort', abort, { once: true });
    });
  }) as typeof fetch;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('execution timeouts and partial output', () => {
  it('turns a client-side abort deadline into a failed timedOut result', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', abortingFetch());
    const pending = executeCpp('while(true){}', '', { timeoutMs: 25 });
    await vi.advanceTimersByTimeAsync(25);
    const result = await pending;
    expect(result.ok).toBe(false);
    expect(result.timedOut).toBe(true);
    expect(result.error).toContain('وقتاً');
  });

  it('turns a runner-side abort deadline into a failed timedOut result', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', abortingFetch());
    const pending = executeIsolated('while(true){}', '', 'http://piston.test', undefined, { timeoutMs: 25 });
    await vi.advanceTimersByTimeAsync(25);
    const result = await pending;
    expect(result.ok).toBe(false);
    expect(result.timedOut).toBe(true);
    expect(result.error).toContain('وقتاً');
  });

  it('preserves Piston partial stdout while forcing timeout failure', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({
      compile: { code: 0, output: '' },
      run: {
        code: null,
        signal: 'SIGTERM',
        message: 'Execution timed out',
        stdout: 'first partial line\nsecond partial line\n',
        stderr: '',
      },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await executeIsolated('for(;;){}', '', 'http://piston.test');
    expect(result.ok).toBe(false);
    expect(result.timedOut).toBe(true);
    expect(result.stdout).toBe('first partial line\nsecond partial line\n');
    const request = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
    expect(request.run_timeout).toBe(5_000);
    expect(request.run_memory_limit).toBe(128 * 1024 * 1024);
    expect(request.compile_memory_limit).toBe(128 * 1024 * 1024);
  });

  it('keeps the real crash signal and partial stdout without treating it as a timeout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      compile: { code: 0, output: '' },
      run: { code: null, signal: 'SIGFPE', stdout: 'before crash\n', stderr: '' },
    })));
    const result = await executeIsolated('int main(){}', '', 'http://piston.test');
    expect(result.ok).toBe(false);
    expect(result.signal).toBe('SIGFPE');
    expect(result.timedOut).toBe(false);
    expect(result.stdout).toBe('before crash\n');
  });

  it('passes a sandbox crash signal through the client compatibility layer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      ok: false, stdout: 'before\n', stderr: 'terminate called', compileOutput: '', exitCode: 134, signal: 'SIGABRT', timedOut: false,
    })));
    const result = await executeCpp('throw "x";', '');
    expect(result.ok).toBe(false);
    expect(result.signal).toBe('SIGABRT');
    expect(result.timedOut).toBe(false);
  });

  it('caps server educational output at 200 lines with an explicit marker', async () => {
    const output = Array.from({ length: 205 }, (_, index) => `line-${index}`).join('\n');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      compile: { code: 0, output: '' },
      run: { code: 0, stdout: output, stderr: '' },
    })));
    const result = await executeIsolated('cout << output;', '', 'http://piston.test');
    expect(result.ok).toBe(true);
    expect(result.stdout).toContain('line-199');
    expect(result.stdout).not.toContain('line-200');
    expect(result.stdout).toContain(OUTPUT_TRUNCATION_MARKER);
    expect(result.stdout.split('\n')[199]).toBe('line-199');
  });

  it('never substitutes stderr or Piston combined output for stdout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      compile: { code: 0, output: '' },
      run: { code: 0, stdout: '', stderr: 'TARGET\n', output: 'TARGET\n' },
    })));
    const result = await executeIsolated('cerr << "TARGET";', '', 'http://piston.test');
    expect(result.ok).toBe(true);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('TARGET');
  });

  it('does not mark exactly 200 logical lines with a trailing newline as truncated', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      compile: { code: 0, output: '' },
      run: { code: 0, stdout: `${Array.from({ length: 200 }, (_, index) => `line-${index}`).join('\n')}\n`, stderr: '' },
    })));
    const result = await executeIsolated('cout << output;', '', 'http://piston.test');
    expect(result.outputTotalLines).toBe(200);
    expect(result.outputTruncated).toBe(false);
    expect(result.stdout).not.toContain(OUTPUT_TRUNCATION_MARKER);
    expect(result.stdout).toContain('line-199');
  });

  it('also enforces the line cap in the client compatibility layer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      ok: true,
      stdout: 'one\ntwo\nthree\nfour',
      stderr: '',
      compileOutput: '',
      exitCode: 0,
      timedOut: false,
      durationMs: 1,
    })));
    const result = await executeCpp('code', '', { outputLineLimit: 2 });
    expect(result.stdout).toBe(`one\ntwo\n${OUTPUT_TRUNCATION_MARKER}\n`);
  });
});

describe('ExecutionCoordinator race integrity', () => {
  it('rejects an older result even if its mocked transport ignores abort', async () => {
    const requests: Array<Deferred<Response>> = [];
    vi.stubGlobal('fetch', vi.fn(() => {
      const request = deferred<Response>();
      requests.push(request);
      return request.promise;
    }));
    const coordinator = new ExecutionCoordinator();
    const oldRun = coordinator.execute('old code', '');
    const newRun = coordinator.execute('new code', '');
    expect(requests).toHaveLength(2);

    requests[1].resolve(response({ ok: true, stdout: 'new', exitCode: 0 }));
    await expect(newRun).resolves.toMatchObject({ ok: true, stdout: 'new' });
    requests[0].resolve(response({ ok: true, stdout: 'old', exitCode: 0 }));
    await expect(oldRun).resolves.toBeNull();
  });

  it('rejects a response that arrives after cancellation', async () => {
    const request = deferred<Response>();
    vi.stubGlobal('fetch', vi.fn(() => request.promise));
    const coordinator = new ExecutionCoordinator();
    const pending = coordinator.execute('scene A', '');
    coordinator.cancel();
    request.resolve(response({ ok: true, stdout: 'stale', exitCode: 0 }));
    await expect(pending).resolves.toBeNull();
  });

  it('fails closed when the resolved run no longer matches current code', async () => {
    const request = deferred<Response>();
    vi.stubGlobal('fetch', vi.fn(() => request.promise));
    const coordinator = new ExecutionCoordinator();
    let currentCode = 'original';
    const pending = coordinator.execute('original', '', {
      isCurrent: (executedCode) => executedCode === currentCode,
    });
    currentCode = 'edited';
    request.resolve(response({ ok: true, stdout: 'stale success', exitCode: 0 }));
    await expect(pending).resolves.toBeNull();
  });
});
