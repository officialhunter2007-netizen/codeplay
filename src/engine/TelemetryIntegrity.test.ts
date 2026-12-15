import { afterEach, describe, expect, it, vi } from 'vitest';
import { redactTelemetryEvent } from './telemetry';
import {
  createSnapshotRateLimiter,
  diagnosticSnapshotsAllowed,
  executionLogMetrics,
  authoritativeLogData,
  LOG_BATCH_ACCEPT_LIMIT,
  LOG_EVENT_LIMIT,
  normalizeSessionId,
  normalizedEventTime,
  redactSessionEvent,
  sanitizeSnapshotHtml,
  sanitizeSnapshotPayload,
  SNAPSHOT_HTML_LIMIT_BYTES,
  validatedSessionId,
  validateLogPayload,
  validateSnapshotPayload,
} from '../../server/sessionLog';

const SECRET = 'CODEPLAY_PRIVATE_TEST_MARKER';

function expectNoSensitiveKeys(value: unknown): void {
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    expect(['code', 'stdin', 'stdout', 'stderr', 'compileOutput', 'value', 'text', 'clipboard', 'studentName', 'preferredName', 'question']).not.toContain(key);
    expectNoSensitiveKeys(child);
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  delete (window.navigator as unknown as { onLine?: boolean }).onLine;
});

describe('telemetry redaction', () => {
  it('redacts client code, input, clipboard, names, and nested director snapshots before queueing', () => {
    const event = redactTelemetryEvent('run.request', {
      scene: 'i-card-project',
      challenge: 'input',
      ok: true,
      durationMs: 42,
      code: SECRET,
      stdin: SECRET,
      element: { tag: 'textarea', value: SECRET, text: SECRET },
      clipboard: SECRET,
      studentName: SECRET,
      preferredName: SECRET,
      question: SECRET,
      snapshot: { scene: 'private-scene', numbered_code: SECRET },
    });

    expect(event).toMatchObject({ scene: 'i-card-project', challenge: 'input', ok: true, durationMs: 42 });
    expect(event.codeLength).toBe(SECRET.length);
    expect(event.stdinLength).toBe(SECRET.length);
    expect(event).not.toHaveProperty('snapshot');
    expect(JSON.stringify(event)).not.toContain(SECRET);
    expectNoSensitiveKeys(event);
  });

  it('retains editor metrics without inserted code or output text', () => {
    const change = redactTelemetryEvent('editor.change', {
      code: SECRET,
      length: 99,
      changes: [{ from: 2, to: 4, inserted: SECRET }],
    });
    expect(change).toEqual({
      codeLength: SECRET.length,
      length: 99,
      changes: [{ from: 2, to: 4, insertedLength: SECRET.length }],
    });

    const result = redactSessionEvent('run.response', {
      ok: true,
      stdout: SECRET,
      stderr: SECRET,
      compileOutput: SECRET,
      durationMs: 15,
    });
    expect(result).toEqual({
      ok: true,
      stdoutLength: SECRET.length,
      stderrLength: SECRET.length,
      compileOutputLength: SECRET.length,
      durationMs: 15,
    });
    expect(JSON.stringify(result)).not.toContain(SECRET);
  });

  it('uses byte metrics at server call sites instead of raw execution fields', () => {
    const metrics = executionLogMetrics(` ${SECRET} `, SECRET);
    expect(metrics).toMatchObject({ codeLength: Buffer.byteLength(` ${SECRET} `), stdinLength: Buffer.byteLength(SECRET) });
    expect(metrics.codeFingerprint).toHaveLength(22);
    expect(executionLogMetrics(` ${SECRET} `, SECRET).codeFingerprint).toBe(metrics.codeFingerprint);
    expect(JSON.stringify(metrics)).not.toContain(SECRET);
    expectNoSensitiveKeys(metrics);
  });
});

describe('log and session validation', () => {
  it('accepts a bounded payload and redacts it again at the server boundary', () => {
    const body = { sessionId: 'session-safe_1', events: [{ type: 'run.request', data: { code: SECRET, stdin: SECRET } }] };
    const valid = validateLogPayload(body);
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      const safe = redactSessionEvent(valid.events[0].type, valid.events[0].data);
      expect(JSON.stringify(safe)).not.toContain(SECRET);
      expect(safe).toEqual({ codeLength: SECRET.length, stdinLength: SECRET.length });
    }
  });

  it('preserves bounded client timestamps for offline event ordering', () => {
    const valid = validateLogPayload({ events: [{ type: 'reviewer.heartbeat', at: 1_700_000_000_000, data: {} }] });
    expect(valid.ok).toBe(true);
    if (valid.ok) expect(valid.events[0]?.at).toBe(1_700_000_000_000);
    const now = 1_800_000_000_000;
    expect(normalizedEventTime(now - 60_000, now)).toBe(now - 60_000);
    expect(normalizedEventTime(now + 60_000, now)).toBe(now + 5_000);
    expect(normalizedEventTime(now - 20 * 60_000, now)).toBe(now - 10 * 60_000);
    expect(normalizedEventTime('bad', now)).toBe(now);
  });

  it('never trusts a browser-supplied reviewer identity on anonymous telemetry', () => {
    expect(authoritativeLogData({ reviewer: 'amr', ok: true }, undefined)).toEqual({ ok: true });
    expect(authoritativeLogData({ reviewer: 'amr', ok: true }, 'azzam')).toEqual({ reviewer: 'azzam', ok: true });
  });

  it('rejects malformed, excessive, and non-object events', () => {
    expect(validateLogPayload({ events: [] }).ok).toBe(false);
    expect(validateLogPayload({ events: Array.from({ length: LOG_EVENT_LIMIT + 1 }, () => ({ type: 'ui.click', data: {} })) }).ok).toBe(false);
    expect(validateLogPayload({ events: Array.from({ length: LOG_BATCH_ACCEPT_LIMIT + 1 }, () => ({ type: 'ui.click', data: {} })) }, LOG_BATCH_ACCEPT_LIMIT).ok).toBe(false);
    expect(validateLogPayload({ events: Array.from({ length: LOG_EVENT_LIMIT + 1 }, () => ({ type: 'ui.click', data: {} })) }, LOG_BATCH_ACCEPT_LIMIT).ok).toBe(true);
    expect(validateLogPayload({ events: [{ type: 'BAD TYPE', data: {} }] }).ok).toBe(false);
    expect(validateLogPayload({ events: [{ type: 'ui.input', data: [] }] }).ok).toBe(false);
    expect(validateLogPayload({ events: [{ type: 'ui.input', data: { text: 'x'.repeat(17 * 1024) } }] })).toEqual({ ok: false, error: 'event_too_large' });
  });

  it('rejects traversal and mismatched session identifiers without normalizing them into filenames', () => {
    expect(normalizeSessionId('004163b7-11e0-4c15-bff0-328141345032')).toBe('004163b7-11e0-4c15-bff0-328141345032');
    for (const invalid of ['../../etc/passwd', 'a/b', '%2e%2e%2fsecret', '..', '', 'a'.repeat(81)]) {
      expect(normalizeSessionId(invalid)).toBeNull();
    }
    expect(validatedSessionId('session-a', 'session-a')).toBe('session-a');
    expect(validatedSessionId('session-a', 'session-b')).toBeNull();
    expect(validatedSessionId('../../etc', 'session-a')).toBeNull();
  });
});

describe('snapshot privacy and limits', () => {
  it('removes text, CodeMirror content, fields, editable content, and personal attributes', () => {
    const html = `<html><head><style>.x{color:red}</style><script>${SECRET}</script></head><body>`
      + `<div class="cm-line">${SECRET}</div><input value="${SECRET}"><textarea>${SECRET}</textarea>`
      + `<div contenteditable="true">${SECRET}</div><button aria-label="${SECRET}" data-spotlight="run_button"></button></body></html>`;
    const safe = sanitizeSnapshotHtml(html);
    expect(safe).not.toContain(SECRET);
    expect(safe).not.toMatch(/script|textarea|contenteditable|aria-label|value=/i);
    expect(safe).toContain('class="cm-line"');
    expect(safe).toContain('data-spotlight="run_button"');
    expect(safe).toContain('.x{color:red}');
  });

  it('sanitizes metadata and enforces HTML and body limits', () => {
    const safe = sanitizeSnapshotPayload({
      html: `<html><body><div>${SECRET}</div></body></html>`,
      meta: { width: 1280, context: { scene: 'input', code: SECRET }, url: SECRET },
    });
    expect(safe?.meta).toMatchObject({ width: 1280, context: { scene: 'input' } });
    expect(JSON.stringify(safe)).not.toContain(SECRET);
    expect(validateSnapshotPayload({ html: 'x'.repeat(SNAPSHOT_HTML_LIMIT_BYTES + 1), meta: {} })).toEqual({ ok: false, error: 'snapshot_too_large' });
    expect(validateSnapshotPayload({ html: '', meta: {} }).ok).toBe(false);
  });

  it('requires explicit non-production diagnostics and enforces per-session snapshot rates', () => {
    expect(diagnosticSnapshotsAllowed({ NODE_ENV: 'production', CODEPLAY_DIAGNOSTIC_SNAPSHOTS: 'true' } as NodeJS.ProcessEnv)).toBe(false);
    expect(diagnosticSnapshotsAllowed({ NODE_ENV: 'test', CODEPLAY_DIAGNOSTIC_SNAPSHOTS: 'true' } as NodeJS.ProcessEnv)).toBe(true);
    expect(diagnosticSnapshotsAllowed({ NODE_ENV: 'test' } as NodeJS.ProcessEnv)).toBe(false);

    const allow = createSnapshotRateLimiter(2, 1_000);
    expect(allow('session-a', 100)).toBe(true);
    expect(allow('session-a', 200)).toBe(true);
    expect(allow('session-a', 300)).toBe(false);
    expect(allow('session-b', 300)).toBe(true);
    expect(allow('session-a', 1_100)).toBe(true);
  });
});

describe('offline telemetry session', () => {
  it('keeps the session ID and redacted events queued offline, then sends without leaking', async () => {
    vi.resetModules();
    window.sessionStorage.clear();
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    const telemetry = await import('./telemetry');

    const session = telemetry.telemetrySessionId();
    telemetry.logEvent('run.request', { scene: 'input', code: SECRET, stdin: SECRET });
    telemetry.flushTelemetry();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(telemetry.telemetrySessionState()).toMatchObject({ sessionId: session, queuedEvents: 1, online: false, snapshotsEnabled: false });

    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
    telemetry.flushTelemetry();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(telemetry.telemetrySessionState().flushing).toBe(false));

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(String(request.body)) as { sessionId: string; events: unknown[] };
    expect(body.sessionId).toBe(session);
    expect(telemetry.telemetrySessionId()).toBe(session);
    expect(JSON.stringify(body)).not.toContain(SECRET);
    expect(body.events).toHaveLength(1);
    expectNoSensitiveKeys(body);
    expect(telemetry.telemetrySessionState().queuedEvents).toBe(0);
  });

  it('starts a fresh telemetry session so different reviewers never share an audit file', async () => {
    vi.resetModules();
    window.sessionStorage.clear();
    const telemetry = await import('./telemetry');
    const first = telemetry.telemetrySessionId();
    telemetry.logEvent('reviewer.heartbeat', { reviewer: 'alham', activeSeconds: 15 });
    telemetry.resetTelemetrySession();
    expect(telemetry.telemetrySessionState().queuedEvents).toBe(0);
    const second = telemetry.telemetrySessionId();
    expect(second).not.toBe(first);
    expect(window.sessionStorage.getItem('codeplay-session-id')).toBe(second);
  });

  it('splits large online queues so no request exceeds the server event limit', async () => {
    vi.resetModules();
    window.sessionStorage.clear();
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    const telemetry = await import('./telemetry');

    for (let index = 0; index < 90; index += 1) telemetry.logEvent('ui.click', { scene: 'stress', x: index });

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3), { timeout: 3_000 });
    const batches = fetchMock.mock.calls.map((call) => {
      const body = JSON.parse(String((call[1] as RequestInit).body)) as { events: unknown[] };
      expect(body.events.length).toBeLessThanOrEqual(LOG_EVENT_LIMIT);
      return body.events.length;
    });
    expect(batches.reduce((total, count) => total + count, 0)).toBe(90);
    await vi.waitFor(() => expect(telemetry.telemetrySessionState().queuedEvents).toBe(0));
  });
});
