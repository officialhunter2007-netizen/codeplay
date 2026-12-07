import Fastify, { type FastifyReply } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { executeIsolated, type RunnerResult } from './runner';
import { registerDirector } from './director';

const app = Fastify({
  logger: { level: process.env.LOG_LEVEL ?? 'info' },
  bodyLimit: 96 * 1024,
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
  allowedHeaders: ['Content-Type'],
  maxAge: 600,
});
await app.register(rateLimit, {
  global: false,
  max: 60,
  timeWindow: '1 minute',
  allowList: [],
});

interface ExecuteBody {
  code?: unknown;
  stdin?: unknown;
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

app.get('/api/health', async () => ({ status: 'ok' }));

app.post('/api/execute', {
  config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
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

  const result = await executeIsolated(body.code, stdin, pistonBase, (event, detail) => {
    request.log.warn({ event, detail }, 'Isolated runner warning');
  });
  if (result.error) reply.code(502);
  return result;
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
}, async (request, reply) => {
  const body = (request.body ?? {}) as ExecuteBody & { distractors?: unknown; concept?: unknown };
  if (typeof body.code !== 'string' || !body.code.trim() || Buffer.byteLength(body.code, 'utf8') > 50 * 1024) {
    return reply.code(400).send({ error: 'كود التوقع غير صالح.' });
  }
  const stdin = typeof body.stdin === 'string' ? body.stdin.slice(0, 16_000) : '';
  const result = await executeIsolated(body.code, stdin, pistonBase, (event, detail) => {
    request.log.warn({ event, detail }, 'Prediction runner warning');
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
  return { id, options };
});

app.post('/api/predict/reveal', async (request, reply) => {
  const body = (request.body ?? {}) as { id?: unknown; optionId?: unknown };
  if (typeof body.id !== 'string') return reply.code(400).send({ error: 'جلسة التوقع غير صالحة.' });
  const session = predictionSessions.get(body.id);
  predictionSessions.delete(body.id);
  if (!session || session.expiresAt < Date.now()) return reply.code(404).send({ error: 'انتهت بطاقة التوقع؛ شغّل الكود من جديد.' });
  const optionId = typeof body.optionId === 'string' ? body.optionId : null;
  return {
    result: session.result,
    hit: optionId ? optionId === session.correctOptionId : null,
    skipped: optionId === null,
  };
});

await registerDirector(app, () => predictionSessions.size);

if (isProduction) {
  const directory = path.dirname(fileURLToPath(import.meta.url));
  const dist = path.resolve(directory, '../dist');
  await app.register(fastifyStatic, {
    root: dist,
    wildcard: false,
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
