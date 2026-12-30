import { registerStudentArchive } from './studentArchive';
import './env';
import { performance } from 'node:perf_hooks';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { executeIsolated, parseCompilerDiagnostics, type RunnerResult } from './runner';
import { executeSandbox, interactiveRunner, type InteractiveEvent, type SandboxExecuteOptions } from './interactiveRunner';
import { registerDirector } from './director';
import { registerChallengeCoach } from './challengeCoach';
import { registerModelTeacher } from './modelTeacher';
import { registerNarration } from './narrate';
import { flagsStore } from './flags';
import { registerQuality } from './quality';
import { registerTeacherRoutes } from './teacherRoutes';
import { registerSnapshot } from './snapshot';
import { guestAllowed, registerReviewerAccess, reviewerFromRequest } from './reviewers';
import { registerSessionRecordings } from './recordings';
import {
  createSnapshotRateLimiter,
  diagnosticSnapshotsAllowed,
  executionLogMetrics,
  logSessionEvent,
  registerSessionLog,
  sanitizeSnapshotPayload,
  sessionIdFromRequest,
  snapshotBodySchema,
  SNAPSHOT_BODY_LIMIT_BYTES,
  validatedSessionId,
  validateSnapshotPayload,
} from './sessionLog';

const app = Fastify({
  logger: { level: process.env.LOG_LEVEL ?? 'info' },
  bodyLimit: 256 * 1024,
  requestTimeout: 25_000,
  // The public HTTPS tunnel connects over loopback. Trust its forwarding
  // header so per-student rate limits work, but never trust arbitrary peers.
  trustProxy: '127.0.0.1',
});

const isProduction = process.env.NODE_ENV === 'production';
const pistonBase = (process.env.PISTON_API_URL ?? 'https://emkc.org/api/v2/piston').replace(/\/$/, '');
const allowedOrigin = process.env.ALLOWED_ORIGIN ?? 'http://localhost:5173';

await app.register(helmet, {
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: isProduction ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
    },
  } : false,
});
await app.register(cors, {
  origin: allowedOrigin.split(',').map((origin) => origin.trim()),
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'x-codeplay-session', 'x-codeplay-recording-token'],
  maxAge: 600,
});
await app.register(rateLimit, {
  global: false,
  max: 60,
  timeWindow: '1 minute',
  allowList: [],
});

// The learner and reviewer APIs are private. Auth routes and health probes are
// the only anonymous endpoints; Playwright may opt into the explicit guest mode.
app.addHook('preHandler', async (request, reply) => {
  const pathName = request.url.split('?')[0] ?? '';
  if (!pathName.startsWith('/api/') || pathName === '/api/health' || pathName === '/api/log'
    || pathName.startsWith('/api/auth/') || request.method === 'OPTIONS') return;
  if (request.method === 'POST' && /^\/api\/recordings\/[^/]+\/complete$/.test(pathName)) return;
  if (reviewerFromRequest(request) || guestAllowed()) return;
  return reply.code(401).header('cache-control', 'no-store').send({ error: 'auth_required' });
});

const snapshotsEnabled = diagnosticSnapshotsAllowed();
const allowSnapshot = createSnapshotRateLimiter();

app.addHook('onRoute', (route) => {
  const methods = Array.isArray(route.method) ? route.method : [route.method];
  if (route.url !== '/api/snapshot' || !methods.includes('POST')) return;
  route.bodyLimit = Math.min(route.bodyLimit ?? SNAPSHOT_BODY_LIMIT_BYTES, SNAPSHOT_BODY_LIMIT_BYTES);
  route.schema = { ...route.schema, body: snapshotBodySchema };
});

app.addHook('preValidation', async (request, reply) => {
  if (request.url.split('?')[0] !== '/api/snapshot') return;
  const body = request.body && typeof request.body === 'object' ? request.body as Record<string, unknown> : {};
  const header = request.headers['x-codeplay-session'];
  const session = validatedSessionId(header, body.sessionId);
  if (!session) return reply.code(400).send({ error: 'invalid_session' });
  const valid = validateSnapshotPayload(body);
  if (!valid.ok) return reply.code(valid.error === 'snapshot_too_large' ? 413 : 400).send({ error: valid.error });
  if (!snapshotsEnabled) return reply.send({ ok: true, captured: false, disabled: true });
  if (!allowSnapshot(session)) return reply.code(429).send({ error: 'snapshot_rate_limited' });
  const sanitized = sanitizeSnapshotPayload(body);
  if (!sanitized) return reply.code(400).send({ error: 'invalid_snapshot' });
  request.body = sanitized;
});

interface ExecuteBody {
  code?: unknown;
  stdin?: unknown;
  language?: unknown;
}

interface InteractiveStartBody {
  code?: unknown;
  stdin?: unknown;
  language?: unknown;
  randomValues?: unknown;
  timeValue?: unknown;
  initialFiles?: unknown;
  testSupport?: Omit<SandboxExecuteOptions, 'code'>;
  workspaceKey?: unknown;
}

interface SandboxExecuteBody extends InteractiveStartBody {
  stdin?: unknown;
  testSupport?: Omit<SandboxExecuteOptions, 'code'>;
  runs?: SandboxExecuteOptions['runs'];
  expectedFiles?: SandboxExecuteOptions['expectedFiles'];
}

const executeBodySchema = {
  type: 'object', additionalProperties: false, required: ['code'],
  properties: {
    code: { type: 'string', minLength: 1, maxLength: 50 * 1024 },
    stdin: { type: 'string', maxLength: 16 * 1024 },
    language: { type: 'string', enum: ['cpp', 'python'], default: 'cpp' },
  },
} as const;

const interactiveStartBodySchema = {
  type: 'object', additionalProperties: false, required: ['code'],
  properties: {
    code: { type: 'string', minLength: 1, maxLength: 50 * 1024 },
    stdin: { type: 'string', maxLength: 16 * 1024 },
    language: { type: 'string', enum: ['cpp', 'python'], default: 'cpp' },
    randomValues: { type: 'array', maxItems: 4096, items: { type: 'number' } },
    timeValue: { type: 'number', minimum: 0 },
    initialFiles: { type: 'object', additionalProperties: { type: 'string', maxLength: 10 * 1024 } },
    testSupport: { type: 'object' },
    workspaceKey: { type: 'string', maxLength: 160 },
  },
} as const;

const sandboxExecuteBodySchema = {
  type: 'object', additionalProperties: false, required: ['code'],
  properties: {
    ...interactiveStartBodySchema.properties,
    stdin: { type: 'string', maxLength: 16 * 1024 },
    runs: { type: 'array', maxItems: 64, items: {
      anyOf: [
        { type: 'string', maxLength: 16 * 1024 },
        { type: 'object', additionalProperties: false, properties: {
          input: { type: 'string', maxLength: 16 * 1024 },
          value: { type: 'string', maxLength: 16 * 1024 },
          args: { type: 'array', maxItems: 8, items: { type: 'string', maxLength: 200 } },
          expectedFiles: { type: 'object', additionalProperties: { type: 'string', maxLength: 10 * 1024 } },
          timeoutMs: { type: 'number', minimum: 1, maximum: 5000 },
          hidden: { type: 'boolean' },
        } },
      ],
    } },
    expectedFiles: { type: 'object', additionalProperties: { type: 'string', maxLength: 10 * 1024 } },
    testSupport: { type: 'object' },
  },
} as const;

const interactiveInputBodySchema = {
  type: 'object', additionalProperties: false, required: [],
  properties: {
    value: { type: 'string', maxLength: 16 * 1024 },
    input: { type: 'string', maxLength: 16 * 1024 },
  },
} as const;

const predictionStartBodySchema = {
  type: 'object', additionalProperties: false, required: ['code'],
  properties: {
    ...executeBodySchema.properties,
    concept: { type: 'string', pattern: '^[A-Za-z0-9_.:-]{1,120}$', maxLength: 120 },
    distractors: { type: 'array', maxItems: 3, items: { type: 'string', maxLength: 180 } },
  },
} as const;

const predictionRevealBodySchema = {
  type: 'object', additionalProperties: false, required: ['id'],
  properties: {
    id: { type: 'string', pattern: '^[A-Za-z0-9-]{1,80}$', maxLength: 80 },
    optionId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,80}$', maxLength: 80 },
  },
} as const;

function interactiveOwnerMatches(request: FastifyRequest, id: string): boolean {
  const owner = validatedSessionId(request.headers['x-codeplay-session']);
  return Boolean(owner) && interactiveRunner.ownerOf(id) === owner;
}

function executionError(reply: FastifyReply, status: number, message: string) {
  return reply.code(status).send({
    ok: false,
    stdout: '',
    stderr: '',
    compileOutput: '',
    exitCode: null,
    timedOut: false,
    durationMs: 0,
    error: message,
  });
}

function sandboxExecutionResult(result: Awaited<ReturnType<typeof executeSandbox>>, startedAt: number) {
  const stdout = result.results.map((run) => run.stdout).join('');
  const stderr = result.results.map((run) => run.stderr).join('');
  const compileOutput = [result.compileStdout, result.compileStderr, result.compileError].filter((part) => part?.trim()).join('\n');
  const outputTotalLines = stdout ? stdout.split('\n').length - (stdout.endsWith('\n') ? 1 : 0) : 0;
  const outputTruncated = outputTotalLines > 200 || stdout.length > 64_000;
  const lastRun = result.results.at(-1);
  const timedOut = result.status === 'timeout' || result.results.some((run) => run.timedOut);
  return {
    ok: result.success,
    stdout: outputTruncated ? stdout.slice(0, 64_000) : stdout,
    fullStdout: outputTruncated ? stdout.slice(0, 64_000) : undefined,
    outputTotalLines,
    outputTruncated,
    stderr: stderr.slice(0, 64_000),
    compileOutput: compileOutput.slice(0, 64_000),
    exitCode: result.success ? 0 : lastRun?.exitCode ?? 1,
    signal: result.results.find((run) => run.signal)?.signal ?? null,
    timedOut,
    durationMs: Math.round(performance.now() - startedAt),
    error: result.success ? undefined : result.compileError ?? result.results.find((run) => run.error)?.error,
    diagnostics: parseCompilerDiagnostics(compileOutput),
    files: result.files,
  };
}

app.get('/api/health', async () => ({ status: 'ok' }));
app.get('/api/flags', async (request) => {
  const session = validatedSessionId(request.headers['x-codeplay-session']) ?? 'anonymous';
  return flagsStore.evaluate(session);
});

app.post('/api/execute', {
  config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
  schema: { body: executeBodySchema },
}, async (request, reply) => {
  const body = (request.body ?? {}) as ExecuteBody;
  if (typeof body.code !== 'string' || !body.code.trim()) {
    return executionError(reply, 400, 'لم يصل كود صالح للتشغيل. أعد المحاولة من شاشة الدرس.');
  }
  if (typeof body.stdin !== 'undefined' && typeof body.stdin !== 'string') {
    return executionError(reply, 400, 'مدخلات البرنامج غير صالحة.');
  }
  if (Buffer.byteLength(body.code, 'utf8') > 50 * 1024) {
    return executionError(reply, 400, 'حجم الكود أكبر من الحد المسموح في هذه الرحلة.');
  }
  const stdin = typeof body.stdin === 'string' ? body.stdin : '';
  if (Buffer.byteLength(stdin, 'utf8') > 16 * 1024) {
    return executionError(reply, 400, 'مدخلات البرنامج أكبر من الحد المسموح.');
  }

  const session = sessionIdFromRequest(request, body as Record<string, unknown>);
  const language = body.language === 'python' ? 'python' : 'cpp';
  logSessionEvent(session, 'run.request', { ...executionLogMetrics(body.code, stdin), language }, 'server');
  const startedAt = performance.now();
  const result = language === 'python'
    ? sandboxExecutionResult(await executeSandbox({
      language,
      code: body.code,
      runs: [{ input: stdin }],
      timeoutMs: 2_000,
      maxFiles: 5,
    }), startedAt)
    : await executeIsolated(body.code, stdin, pistonBase, (event, detail) => {
      logSessionEvent(session, 'run.warning', { event }, 'server');
      request.log.warn({ event, detail }, 'Isolated runner warning');
    }, { runTimeoutMs: 2_000, outputLineLimit: 200 });
  logSessionEvent(session, 'run.response', result, 'server');
  if (result.error) reply.code(502);
  return result;
});

app.post('/api/interactive/start', {
  config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
  schema: { body: interactiveStartBodySchema },
}, async (request, reply) => {
  const body = (request.body ?? {}) as InteractiveStartBody;
  if (typeof body.code !== 'string' || !body.code.trim()) {
    return executionError(reply, 400, 'لم يصل كود صالح للتشغيل التفاعلي.');
  }
  const owner = validatedSessionId(request.headers['x-codeplay-session']);
  if (!owner) return reply.code(403).send({ error: 'interactive_owner_required' });
  const support = body.testSupport ?? {};
  const session = await interactiveRunner.start({
    ...support,
    language: body.language === 'python' ? 'python' : 'cpp',
    code: body.code,
    stdin: typeof body.stdin === 'string' ? body.stdin : '',
    randomValues: (body.randomValues ?? support.randomValues) as number[] | undefined,
    timeValue: (body.timeValue ?? support.timeValue) as number | undefined,
    initialFiles: (body.initialFiles ?? support.initialFiles) as Record<string, string> | undefined,
    workspaceKey: typeof body.workspaceKey === 'string' ? body.workspaceKey : undefined,
    owner,
    timeoutMs: /\bcin\b|\bscanf\s*\(|\bgetline\s*\(/.test(body.code) ? 30_000 : 2_000,
    maxFiles: 5,
  });
  return {
    sessionId: session.id,
    id: session.id,
    status: session.status,
    compileOutput: session.compileOutput,
    urls: {
      events: `/api/interactive/${session.id}/events`,
      input: `/api/interactive/${session.id}/input`,
      cancel: `/api/interactive/${session.id}`,
    },
  };
});

app.get('/api/interactive/:id/events', async (request, reply) => {
  const id = (request.params as { id: string }).id;
  if (!interactiveRunner.get(id) || !interactiveOwnerMatches(request, id)) {
    return reply.code(404).send({ error: 'interactive_session_missing' });
  }

  reply.hijack();
  reply.raw.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  reply.raw.write(': connected\nretry: 1000\n\n');
  const delivered = new Set<number>();
  let closed = false;

  const send = async (event: InteractiveEvent) => {
    if (closed || delivered.has(event.id)) return;
    delivered.add(event.id);
    let data: Record<string, unknown>;
    if (event.type === 'output') {
      data = { text: event.data ?? '', stream: event.stream ?? 'stdout' };
    } else if (event.type === 'awaiting_input') {
      data = {};
    } else if (event.type === 'input_accepted') {
      data = { value: event.value ?? '' };
    } else if (event.type === 'files') {
      data = { files: event.files ?? {} };
    } else if (event.type === 'error') {
      data = { error: event.message ?? 'interactive_error', phase: event.phase };
    } else {
      const history = await interactiveRunner.events(id, 0, 0);
      const snapshot = history?.session ?? interactiveRunner.get(id);
      if (!snapshot) {
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        reply.raw.end();
        return;
      }
      const stdout = (history?.events ?? []).filter((item) => item.type === 'output' && item.stream !== 'stderr').map((item) => item.data ?? '').join('');
      const stderr = (history?.events ?? []).filter((item) => item.type === 'output' && item.stream === 'stderr').map((item) => item.data ?? '').join('');
      const exitCode = event.exitCode ?? event.code ?? snapshot.exitCode;
      data = {
        ok: exitCode === 0 && !snapshot.timedOut && snapshot.status !== 'error' && snapshot.status !== 'killed',
        stdout,
        stderr,
        compileOutput: snapshot.compileOutput,
        exitCode,
        signal: event.signal ?? snapshot.signal ?? null,
        timedOut: snapshot.timedOut || event.timedOut === true,
        durationMs: Math.max(0, Date.now() - snapshot.startedAt),
        files: event.files ?? {},
      };
    }
    if (closed) return;
    reply.raw.write(`id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(data)}\n\n`);
    if (event.type === 'exit' && !closed) {
      closed = true;
      clearInterval(heartbeat);
      unsubscribe();
      reply.raw.end();
    }
  };

  let eventQueue = Promise.resolve();
  const unsubscribe = interactiveRunner.onEvent(id, (event) => {
    eventQueue = eventQueue.then(() => send(event)).catch(() => undefined);
  }) ?? (() => undefined);
  const heartbeat = setInterval(() => {
    if (!closed) reply.raw.write(': heartbeat\n\n');
  }, 15_000);
  heartbeat.unref();
  const initial = await interactiveRunner.events(id, 0, 0);
  for (const event of initial?.events ?? []) {
    eventQueue = eventQueue.then(() => send(event)).catch(() => undefined);
  }
  reply.raw.on('close', () => {
    closed = true;
    clearInterval(heartbeat);
    unsubscribe();
  });
  reply.raw.on('error', () => {
    closed = true;
    clearInterval(heartbeat);
    unsubscribe();
  });
});

app.post('/api/interactive/:id/input', {
  config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
  schema: { body: interactiveInputBodySchema },
}, async (request, reply) => {
  const id = (request.params as { id: string }).id;
  if (!interactiveOwnerMatches(request, id)) return reply.code(404).send({ ok: false, error: 'interactive_session_missing' });
  const body = (request.body ?? {}) as { value?: unknown; input?: unknown };
  const value = typeof body.value === 'string' ? body.value : body.input;
  if (typeof value !== 'string') return reply.code(400).send({ ok: false, error: 'invalid_input' });
  try {
    const session = await interactiveRunner.input(id, value);
    return { ok: true, session };
  } catch (error) {
    return reply.code(409).send({ ok: false, error: error instanceof Error ? error.message : 'input_rejected' });
  }
});

app.delete('/api/interactive/:id', {
  config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
}, async (request, reply) => {
  const id = (request.params as { id: string }).id;
  if (!interactiveOwnerMatches(request, id)) return reply.code(404).send({ ok: false, error: 'interactive_session_missing' });
  const deleted = await interactiveRunner.delete(id);
  if (!deleted) return reply.code(404).send({ ok: false, error: 'interactive_session_missing' });
  return { ok: true };
});

app.post('/api/sandbox/execute', {
  config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
  schema: { body: sandboxExecuteBodySchema },
}, async (request, reply) => {
  const startedAt = performance.now();
  const body = (request.body ?? {}) as SandboxExecuteBody;
  if (typeof body.code !== 'string' || !body.code.trim()) {
    return executionError(reply, 400, 'لم يصل كود صالح للتنفيذ في صندوق الاختبارات.');
  }
  const support = body.testSupport ?? {};
  const runs = body.runs ?? support.runs ?? [{ input: typeof body.stdin === 'string' ? body.stdin : '' }];
  const controller = new AbortController();
  request.raw.on('aborted', () => controller.abort());
  const result = await executeSandbox({
    signal: controller.signal,
    language: body.language === 'python' ? 'python' : 'cpp',
    code: body.code,
    randomValues: (body.randomValues ?? support.randomValues) as number[] | undefined,
    timeValue: (body.timeValue ?? support.timeValue) as number | undefined,
    initialFiles: (body.initialFiles ?? support.initialFiles) as Record<string, string> | undefined,
    expectedFiles: body.expectedFiles ?? support.expectedFiles,
    runs,
    timeoutMs: 2_000,
    maxFiles: 5,
  });
  return sandboxExecutionResult(result, startedAt);
});

interface PredictionSession {
  result: RunnerResult;
  correctOptionId: string;
  expiresAt: number;
}
const predictionSessions = new Map<string, PredictionSession>();
const predictionPreview = (value: string) => value.replace(/\r/g, '').trimEnd().slice(0, 180).replace(/\n/g, ' ⏎ ');

app.post('/api/predict/start', {
  config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  schema: { body: predictionStartBodySchema },
}, async (request, reply) => {
  const body = (request.body ?? {}) as ExecuteBody & { distractors?: unknown; concept?: unknown };
  if (typeof body.code !== 'string' || !body.code.trim() || Buffer.byteLength(body.code, 'utf8') > 50 * 1024) {
    return reply.code(400).send({ error: 'كود التوقع غير صالح.' });
  }
  const stdin = typeof body.stdin === 'string' ? body.stdin.slice(0, 16_000) : '';
  const session = sessionIdFromRequest(request, body as Record<string, unknown>);
  logSessionEvent(session, 'prediction.start.request', {
    ...executionLogMetrics(body.code, stdin),
    concept: typeof body.concept === 'string' ? body.concept : undefined,
  }, 'server');
  const result = await executeIsolated(body.code, stdin, pistonBase, (event, detail) => {
    logSessionEvent(session, 'prediction.warning', { event }, 'server');
    request.log.warn({ event }, 'Prediction runner warning');
  });
  const line = `${result.compileOutput}\n${result.stderr}`.match(/(?:main\.cpp|\.cpp):(\d+):/)?.[1];
  const correctLabel = result.ok
    ? predictionPreview(result.stdout) || 'البرنامج ينتهي دون أن يطبع شيئاً'
    : result.timedOut ? 'يتجاوز البرنامج الوقت المسموح' : result.error ? 'تعذّر الوصول إلى المنفّذ' : `سيظهر خطأ${line ? ` قرب السطر ${line}` : ''}`;
  const requested = Array.isArray(body.distractors)
    ? body.distractors.filter((item): item is string => typeof item === 'string').map((item) => item.slice(0, 180))
    : [];
  const defaults = result.ok
    ? [predictionPreview(result.stdout.replace(/\n/g, '')) || 'لن يظهر شيء', 'سيظهر خطأ', 'لن يظهر شيء']
    : [predictionPreview(result.stdout) || 'سيظهر الناتج كالمعتاد', 'لن يظهر شيء'];
  const labels = [...new Set([correctLabel, ...requested, ...defaults])].filter(Boolean).slice(0, 3);
  while (labels.length < 3) labels.push(`نتيجة مختلفة ${labels.length}`);
  const correctOptionId = randomUUID();
  const options: Array<{ id: string; label: string }> = labels.map((label, index) => ({ id: index === 0 ? correctOptionId : randomUUID(), label }));
  options.push({ id: 'unsure', label: 'لست متأكداً' });
  for (let index = options.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [options[index], options[other]] = [options[other], options[index]];
  }
  const id = randomUUID();
  const now = Date.now();
  predictionSessions.forEach((session, key) => { if (session.expiresAt < now) predictionSessions.delete(key); });
  if (predictionSessions.size >= 100) {
    const oldest = predictionSessions.keys().next().value;
    if (oldest) predictionSessions.delete(oldest);
  }
  predictionSessions.set(id, { result, correctOptionId, expiresAt: now + 5 * 60_000 });
  logSessionEvent(session, 'prediction.start.response', {
    id,
    optionsCount: options.length,
    ok: result.ok,
    durationMs: result.durationMs,
    timedOut: result.timedOut,
  }, 'server');
  return { id, options };
});

app.post('/api/predict/reveal', {
  schema: { body: predictionRevealBodySchema },
  config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
}, async (request, reply) => {
  const body = (request.body ?? {}) as { id?: unknown; optionId?: unknown };
  if (typeof body.id !== 'string') return reply.code(400).send({ error: 'جلسة التوقع غير صالحة.' });
  const session = predictionSessions.get(body.id);
  predictionSessions.delete(body.id);
  if (!session || session.expiresAt < Date.now()) return reply.code(404).send({ error: 'انتهت بطاقة التوقع؛ شغّل الكود من جديد.' });
  const optionId = typeof body.optionId === 'string' ? body.optionId : null;
  const logSession = sessionIdFromRequest(request, body as Record<string, unknown>);
  const hit = optionId ? optionId === session.correctOptionId : null;
  logSessionEvent(logSession, 'prediction.reveal', {
    id: body.id,
    optionId,
    hit,
    skipped: optionId === null,
    ok: session.result.ok,
    durationMs: session.result.durationMs,
    timedOut: session.result.timedOut,
  }, 'server');
  return {
    result: session.result,
    hit,
    skipped: optionId === null,
  };
});

await registerReviewerAccess(app);
await registerSessionRecordings(app);
await registerDirector(app, () => predictionSessions.size);
await registerModelTeacher(app);
await registerNarration(app);
await registerChallengeCoach(app);
await registerSessionLog(app, (request) => reviewerFromRequest(request)?.id);
await registerStudentArchive(app);
await registerQuality(app);
await registerTeacherRoutes(app);
if (snapshotsEnabled) {
  await registerSnapshot(app);
} else {
  app.post('/api/snapshot', {
    bodyLimit: SNAPSHOT_BODY_LIMIT_BYTES,
    config: { rateLimit: { max: 6, timeWindow: '1 minute' } },
  }, async () => ({ ok: true, captured: false, disabled: true }));
}

if (isProduction) {
  const directory = path.dirname(fileURLToPath(import.meta.url));
  const dist = path.resolve(directory, '../dist');
  await app.register(fastifyStatic, {
    root: dist,
    wildcard: true,
    setHeaders: (response, filePath) => {
      if (/[\\/](index\.html|sw\.js|boot\.js|manifest\.webmanifest)$/.test(filePath)) {
        response.header('Cache-Control', 'no-cache, no-store, must-revalidate');
      } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        response.header('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  });
  app.setNotFoundHandler((request, reply) => {
    const wantsHtml = request.headers.accept?.includes('text/html');
    if (request.method === 'GET' && !request.url.startsWith('/api/') && wantsHtml) {
      return reply.sendFile('index.html');
    }
    return reply.code(404).type('application/json').send({ error: 'Not found' });
  });
}

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? '127.0.0.1';
try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
