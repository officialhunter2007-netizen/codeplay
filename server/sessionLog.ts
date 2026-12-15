import { appendFile, mkdir } from 'node:fs/promises';
import { createHmac, randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { normalizeTelemetryEventType, redactTelemetryEvent } from '../src/engine/telemetry';

const directory = path.dirname(fileURLToPath(import.meta.url));
const configuredLogDirectory = process.env.SESSION_LOG_DIR?.trim();
const logDirectory = configuredLogDirectory
  ? path.resolve(configuredLogDirectory)
  : path.resolve(directory, '../logs');
export const sessionLogDirectory = logDirectory;
const SESSION_ID_PATTERN = '^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$';
const sessionIdExpression = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
const writeQueueInitial: Promise<void> = Promise.resolve();
let writeQueue = writeQueueInitial;
let ready: Promise<void> | undefined;
const sessionBytes = new Map<string, number>();
let totalBytes = 0;
let budgetDay = new Date().toISOString().slice(0, 10);

export const LOG_BODY_LIMIT_BYTES = 128 * 1024;
export const LOG_EVENT_LIMIT = 40;
export const LOG_BATCH_ACCEPT_LIMIT = 200;
export const LOG_EVENT_BYTES = 16 * 1024;
export const SNAPSHOT_BODY_LIMIT_BYTES = 600 * 1024;
export const SNAPSHOT_HTML_LIMIT_BYTES = 512 * 1024;

function positiveLimit(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const MAX_SESSION_LOG_BYTES = positiveLimit(process.env.SESSION_LOG_MAX_BYTES, 8 * 1024 * 1024);
const MAX_GLOBAL_LOG_BYTES = positiveLimit(process.env.GLOBAL_LOG_MAX_BYTES, 256 * 1024 * 1024);
const fingerprintKey = randomBytes(32);

export const logBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['events'],
  properties: {
    sessionId: { type: 'string', pattern: SESSION_ID_PATTERN, maxLength: 80 },
    events: {
      type: 'array', minItems: 1, maxItems: LOG_BATCH_ACCEPT_LIMIT,
      items: {
        type: 'object', additionalProperties: false, required: ['type', 'data'],
        properties: {
          type: { type: 'string', pattern: '^[a-z][a-z0-9_.-]{0,79}$', maxLength: 80 },
          at: { type: 'number' },
          data: { type: 'object' },
        },
      },
    },
  },
} as const;

export const snapshotBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['html', 'meta'],
  properties: {
    sessionId: { type: 'string', pattern: SESSION_ID_PATTERN, maxLength: 80 },
    html: { type: 'string', minLength: 1, maxLength: SNAPSHOT_HTML_LIMIT_BYTES },
    meta: { type: 'object' },
  },
} as const;

function jsonBytes(value: unknown): number | null {
  try {
    return Buffer.byteLength(JSON.stringify(value), 'utf8');
  } catch {
    return null;
  }
}

export function normalizeSessionId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  return sessionIdExpression.test(id) ? id : null;
}

function headerSession(request: FastifyRequest): unknown {
  const header = request.headers['x-codeplay-session'];
  return Array.isArray(header) ? header[0] : header;
}

export function validatedSessionId(header: unknown, bodySession?: unknown): string | null {
  const headerValue = Array.isArray(header) ? header[0] : header;
  const fromHeader = headerValue === undefined ? null : normalizeSessionId(headerValue);
  const fromBody = bodySession === undefined ? null : normalizeSessionId(bodySession);
  if ((headerValue !== undefined && !fromHeader) || (bodySession !== undefined && !fromBody)) return null;
  if (fromHeader && fromBody && fromHeader !== fromBody) return null;
  return fromHeader ?? fromBody;
}

export function sessionIdFromRequest(request: FastifyRequest, body?: Record<string, unknown>): string {
  return validatedSessionId(headerSession(request), body?.sessionId)
    ?? `anonymous-${new Date().toISOString().slice(0, 10)}`;
}

export function validateLogPayload(value: unknown, eventLimit = LOG_EVENT_LIMIT): { ok: true; events: Array<{ type: string; at?: number; data: Record<string, unknown> }> } | { ok: false; error: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, error: 'invalid_body' };
  const bytes = jsonBytes(value);
  if (bytes === null) return { ok: false, error: 'invalid_body' };
  if (bytes > LOG_BODY_LIMIT_BYTES) return { ok: false, error: 'log_too_large' };
  const body = value as Record<string, unknown>;
  if (!Array.isArray(body.events) || !body.events.length || body.events.length > eventLimit) return { ok: false, error: 'invalid_events' };
  const events: Array<{ type: string; at?: number; data: Record<string, unknown> }> = [];
  for (const item of body.events) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return { ok: false, error: 'invalid_event' };
    const event = item as Record<string, unknown>;
    const type = typeof event.type === 'string' ? normalizeTelemetryEventType(event.type) : '';
    if (!type || type === 'client.event' && event.type !== 'client.event' || !event.data || typeof event.data !== 'object' || Array.isArray(event.data)) {
      return { ok: false, error: 'invalid_event' };
    }
    const eventBytes = jsonBytes(event);
    if (eventBytes === null || eventBytes > LOG_EVENT_BYTES) return { ok: false, error: 'event_too_large' };
    const at = typeof event.at === 'number' && Number.isFinite(event.at) ? event.at : undefined;
    events.push({ type, at, data: event.data as Record<string, unknown> });
  }
  return { ok: true, events };
}

export function redactSessionEvent(type: string, data: unknown): Record<string, unknown> {
  return redactTelemetryEvent(normalizeTelemetryEventType(type), data);
}

/** A keyed, process-local one-way fingerprint; raw code/stdin is never persisted. */
export function fingerprintSensitive(value: string, key: string | Buffer = fingerprintKey): string {
  return createHmac('sha256', key).update('codeplay-run-v1\0').update(value, 'utf8').digest('base64url').slice(0, 22);
}

export function executionLogMetrics(code: string, stdin: string): { codeFingerprint: string; codeLength: number; stdinLength: number } {
  return {
    codeFingerprint: fingerprintSensitive(code),
    codeLength: Buffer.byteLength(code, 'utf8'),
    stdinLength: Buffer.byteLength(stdin, 'utf8'),
  };
}

export function createSessionEventRateLimiter(limit = 300, windowMs = 60_000): (session: string, now?: number) => boolean {
  const windows = new Map<string, { startedAt: number; count: number }>();
  return (session, now = Date.now()) => {
    if (windows.size > 5_000) {
      for (const [id, window] of windows) if (now - window.startedAt >= windowMs) windows.delete(id);
      if (windows.size > 5_000) return false;
    }
    const current = windows.get(session);
    if (!current || now - current.startedAt >= windowMs) {
      windows.set(session, { startedAt: now, count: 1 });
      return true;
    }
    if (current.count >= limit) return false;
    current.count += 1;
    return true;
  };
}

const allowSessionEvent = createSessionEventRateLimiter();

export function normalizedEventTime(clientAt: unknown, receivedAt = Date.now()): number {
  // Keep client ordering for offline batches, but reject implausible clocks.
  return typeof clientAt === 'number' && Number.isFinite(clientAt)
    ? Math.min(receivedAt + 5_000, Math.max(receivedAt - 10 * 60_000, clientAt))
    : receivedAt;
}

export function logSessionEvent(
  sessionId: string,
  type: string,
  data: unknown,
  source: 'client' | 'server' = 'server',
  clientAt?: number,
): void {
  try {
    const id = normalizeSessionId(sessionId) ?? `anonymous-${new Date().toISOString().slice(0, 10)}`;
    const receivedAt = Date.now();
    const occurredAt = normalizedEventTime(clientAt, receivedAt);
    const day = new Date(receivedAt).toISOString().slice(0, 10);
    if (day !== budgetDay) {
      budgetDay = day;
      totalBytes = 0;
      sessionBytes.clear();
    }
    if (!allowSessionEvent(id)) return;
    const safeType = normalizeTelemetryEventType(type);
    const entry = `${JSON.stringify({ ts: new Date(occurredAt).toISOString(), session: id, source, type: safeType, data: redactSessionEvent(safeType, data) })}\n`;
    const bytes = Buffer.byteLength(entry, 'utf8');
    const used = sessionBytes.get(id) ?? 0;
    if (bytes > LOG_EVENT_BYTES + 512 || used + bytes > MAX_SESSION_LOG_BYTES || totalBytes + bytes > MAX_GLOBAL_LOG_BYTES) return;
    sessionBytes.set(id, used + bytes);
    totalBytes += bytes;
    const file = path.join(logDirectory, `${id}.jsonl`);
    ready ??= mkdir(logDirectory, { recursive: true }).then(() => undefined).catch(() => undefined);
    writeQueue = writeQueue
      .then(() => ready)
      .then(() => appendFile(file, entry, 'utf8'))
      .catch(() => undefined);
  } catch {
    // Diagnostics must never terminate a lesson or reveal a server path.
  }
}

export function authoritativeLogData(data: Record<string, unknown>, reviewer?: string): Record<string, unknown> {
  const clean = { ...data };
  // The browser never owns the audit identity, even on the anonymous telemetry route.
  delete clean.reviewer;
  if (reviewer) clean.reviewer = reviewer;
  return clean;
}

export async function registerSessionLog(
  app: FastifyInstance,
  resolveReviewer: (request: FastifyRequest) => string | undefined = () => undefined,
): Promise<void> {
  app.post('/api/log', {
    bodyLimit: LOG_BODY_LIMIT_BYTES,
    config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
    schema: {
      body: logBodySchema,
      headers: {
        type: 'object',
        properties: { 'x-codeplay-session': { type: 'string', pattern: SESSION_ID_PATTERN, maxLength: 80 } },
      },
    },
  }, async (request, reply) => {
    const body = request.body as Record<string, unknown>;
    const validation = validateLogPayload(body, LOG_BATCH_ACCEPT_LIMIT);
    if (!validation.ok) return reply.code(validation.error.endsWith('too_large') ? 413 : 400).send({ error: validation.error });
    const session = validatedSessionId(headerSession(request), body.sessionId);
    if (!session) return reply.code(400).send({ error: 'invalid_session' });
    const reviewer = resolveReviewer(request);
    for (const event of validation.events) {
      logSessionEvent(session, event.type, authoritativeLogData(event.data, reviewer), 'client', event.at);
    }
    return reply.send({ ok: true, session, count: validation.events.length });
  });
}

export function diagnosticSnapshotsAllowed(environment: NodeJS.ProcessEnv = process.env): boolean {
  return environment.NODE_ENV !== 'production' && environment.CODEPLAY_DIAGNOSTIC_SNAPSHOTS === 'true';
}

export function validateSnapshotPayload(value: unknown): { ok: true; html: string; meta: Record<string, unknown> } | { ok: false; error: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, error: 'invalid_snapshot' };
  const bodyBytes = jsonBytes(value);
  if (bodyBytes === null) return { ok: false, error: 'invalid_snapshot' };
  if (bodyBytes > SNAPSHOT_BODY_LIMIT_BYTES) return { ok: false, error: 'snapshot_too_large' };
  const body = value as Record<string, unknown>;
  if (typeof body.html !== 'string' || !body.html || !body.meta || typeof body.meta !== 'object' || Array.isArray(body.meta)) {
    return { ok: false, error: 'invalid_snapshot' };
  }
  if (Buffer.byteLength(body.html, 'utf8') > SNAPSHOT_HTML_LIMIT_BYTES) return { ok: false, error: 'snapshot_too_large' };
  return { ok: true, html: body.html, meta: body.meta as Record<string, unknown> };
}

const BLOCKED_SNAPSHOT_TAGS = new Set(['script', 'iframe', 'object', 'embed', 'link', 'base', 'meta', 'textarea', 'select', 'input', 'form']);
const SAFE_SNAPSHOT_ATTRIBUTES = new Set(['class', 'role', 'data-spotlight', 'data-learning-card', 'data-coach-dock', 'data-snapshot-scroll', 'colspan', 'rowspan', 'width', 'height', 'viewbox']);

function safeSnapshotAttribute(name: string, value: string): string | null {
  const normalized = name.toLowerCase();
  if (!SAFE_SNAPSHOT_ATTRIBUTES.has(normalized)) return null;
  if (normalized === 'class') {
    const classes = value.split(/\s+/).filter((token) => /^[A-Za-z0-9_-]{1,80}$/.test(token)).slice(0, 24);
    return classes.length ? ` class="${classes.join(' ')}"` : null;
  }
  if (['width', 'height', 'colspan', 'rowspan', 'viewbox'].includes(normalized)) {
    return /^[0-9 .:%-]{1,80}$/.test(value) ? ` ${normalized}="${value}"` : null;
  }
  return /^[A-Za-z0-9_.#:[\]()-]{1,120}$/.test(value) ? ` ${normalized}="${value}"` : null;
}

/** Keeps layout and local CSS, but removes every text node and all value/personal-data attributes. */
export function sanitizeSnapshotHtml(html: string): string {
  const withoutBlocks = html.replace(/<!--[\s\S]*?-->|<\s*(script|iframe|object|embed|textarea|select|form)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  const tokens = withoutBlocks.match(/<[^>]*>|[^<]+/g) ?? [];
  let insideStyle = false;
  const output: string[] = [];
  for (const token of tokens) {
    if (!token.startsWith('<')) {
      if (insideStyle) output.push(token.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]+;?/gi, '').replace(/url\s*\([^)]*\)/gi, 'none').slice(0, 256 * 1024));
      continue;
    }
    const closing = token.match(/^<\s*\/\s*([A-Za-z0-9-]+)[^>]*>$/);
    if (closing) {
      const tag = closing[1].toLowerCase();
      if (tag === 'style') insideStyle = false;
      if (!BLOCKED_SNAPSHOT_TAGS.has(tag)) output.push(`</${tag}>`);
      continue;
    }
    const opening = token.match(/^<\s*([A-Za-z0-9-]+)([\s\S]*?)\/?\s*>$/);
    if (!opening) {
      if (/^<!doctype\s+html\s*>$/i.test(token)) output.push('<!doctype html>');
      continue;
    }
    const tag = opening[1].toLowerCase();
    if (BLOCKED_SNAPSHOT_TAGS.has(tag)) continue;
    if (tag === 'style') insideStyle = true;
    const attributes: string[] = [];
    const attributeText = opening[2];
    const expression = /([A-Za-z_:][A-Za-z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let match: RegExpExecArray | null;
    while ((match = expression.exec(attributeText))) {
      const safe = safeSnapshotAttribute(match[1], match[2] ?? match[3] ?? match[4] ?? '');
      if (safe) attributes.push(safe);
    }
    const selfClosing = /\/?\s*>$/.test(token) && /\/\s*>$/.test(token) ? ' /' : '';
    output.push(`<${tag}${attributes.join('')}${selfClosing}>`);
  }
  return output.join('').slice(0, SNAPSHOT_HTML_LIMIT_BYTES);
}

export function sanitizeSnapshotPayload(value: unknown): { html: string; meta: Record<string, unknown> } | null {
  const valid = validateSnapshotPayload(value);
  if (!valid.ok) return null;
  return {
    html: sanitizeSnapshotHtml(valid.html),
    meta: redactTelemetryEvent('snapshot.capture', valid.meta),
  };
}

export function createSnapshotRateLimiter(limit = 6, windowMs = 60_000): (session: string, now?: number) => boolean {
  const windows = new Map<string, { startedAt: number; count: number }>();
  return (session, now = Date.now()) => {
    const current = windows.get(session);
    if (!current || now - current.startedAt >= windowMs) {
      windows.set(session, { startedAt: now, count: 1 });
      return true;
    }
    if (current.count >= limit) return false;
    current.count += 1;
    return true;
  };
}
