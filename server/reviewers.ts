import { randomBytes, timingSafeEqual } from 'node:crypto';
import { appendFile, mkdir, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { logSessionEvent, sessionIdFromRequest, sessionLogDirectory } from './sessionLog';

export type ReviewerRole = 'reviewer' | 'admin';

export interface ReviewerUser {
  id: string;
  name: string;
  role: ReviewerRole;
  guest?: boolean;
}

interface AccountDefinition {
  id: string;
  name: string;
  env: string;
  fallback: string;
}

const REVIEWER_DEFINITIONS: readonly AccountDefinition[] = [
  { id: 'alham', name: 'الهام عبد الناصر', env: 'CODEPLAY_ALHAM_PASSWORD', fallback: '' },
  { id: 'azzam', name: 'عزام هشام', env: 'CODEPLAY_AZZAM_PASSWORD', fallback: '' },
  { id: 'amr', name: 'عمرو خالد', env: 'CODEPLAY_AMR_PASSWORD', fallback: '' },
  { id: 'heba', name: 'هبة منير', env: 'CODEPLAY_HEBA_PASSWORD', fallback: '' },
];

const ADMIN_DEFINITION: AccountDefinition = {
  id: 'admin',
  name: 'مؤسس CodePlay',
  env: 'CODEPLAY_ADMIN_PASSWORD',
  fallback: '',
};

export const GUEST_USER: ReviewerUser = {
  id: 'guest',
  name: 'مراجع تجريبي',
  role: 'reviewer',
  guest: true,
};

const COOKIE_NAME = 'codeplay_reviewer_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const FEEDBACK_FILE = path.join(sessionLogDirectory, 'feedback.jsonl');
const REVIEWER_MESSAGES_FILE = path.join(sessionLogDirectory, 'reviewer-messages.jsonl');
const sessions = new Map<string, ReviewerUser & { expiresAt: number }>();
let overviewCache: { at: number; value: ReviewOverview } | null = null;

function accountDefinition(id: string): AccountDefinition | undefined {
  return id === ADMIN_DEFINITION.id ? ADMIN_DEFINITION : REVIEWER_DEFINITIONS.find((account) => account.id === id);
}

export function reviewerAccounts(): readonly AccountDefinition[] {
  return REVIEWER_DEFINITIONS;
}

export function safePasswordEqual(actual: string, expected: string): boolean {
  const actualBytes = Buffer.from(actual, 'utf8');
  const expectedBytes = Buffer.from(expected, 'utf8');
  if (actualBytes.length !== expectedBytes.length) return false;
  return timingSafeEqual(actualBytes, expectedBytes);
}

function userForDefinition(definition: AccountDefinition): ReviewerUser {
  return {
    id: definition.id,
    name: definition.name,
    role: definition.id === ADMIN_DEFINITION.id ? 'admin' : 'reviewer',
  };
}

function passwordMatchesDefinition(definition: AccountDefinition, password: string): boolean {
  const expected = process.env[definition.env] || definition.fallback;
  return Boolean(expected) && safePasswordEqual(password, expected);
}

export function authenticateReviewer(id: unknown, password: unknown): ReviewerUser | null {
  if (typeof id !== 'string' || typeof password !== 'string') return null;
  const definition = accountDefinition(id);
  if (!definition) return null;
  return passwordMatchesDefinition(definition, password) ? userForDefinition(definition) : null;
}

/**
 * The login UI intentionally exposes no names or roles. A unique short code
 * identifies the account server-side and returns only that account's session.
 */
export function authenticateByPassword(password: unknown): ReviewerUser | null {
  if (typeof password !== 'string' || !password) return null;
  const definitions = [...REVIEWER_DEFINITIONS, ADMIN_DEFINITION];
  const matches = definitions.filter((definition) => passwordMatchesDefinition(definition, password));
  return matches.length === 1 ? userForDefinition(matches[0]!) : null;
}

export function guestAllowed(environment: NodeJS.ProcessEnv = process.env): boolean {
  return environment.CODEPLAY_ALLOW_GUEST === 'true';
}

function cookieValue(request: FastifyRequest): string | null {
  const raw = request.headers.cookie;
  if (typeof raw !== 'string' || !raw) return null;
  for (const part of raw.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE_NAME && rest.length) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function reviewerFromToken(token: string | null): ReviewerUser | null {
  if (!token) return null;
  const found = sessions.get(token);
  if (!found) return null;
  if (found.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  const { expiresAt: _expiresAt, ...user } = found;
  return user;
}

export function reviewerFromRequest(request: FastifyRequest): ReviewerUser | null {
  return reviewerFromToken(cookieValue(request));
}

function sessionCookie(request: FastifyRequest, token: string, clear = false): string {
  const secure = request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  const maxAge = clear ? 0 : Math.floor(SESSION_TTL_MS / 1000);
  return `${COOKIE_NAME}=${encodeURIComponent(clear ? '' : token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function issueToken(user: ReviewerUser): string {
  const token = randomBytes(32).toString('base64url');
  sessions.set(token, { ...user, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function requireUser(request: FastifyRequest, reply: FastifyReply, admin = false): ReviewerUser | null {
  const user = reviewerFromRequest(request);
  if (!user) {
    void reply.code(401).send({ error: 'auth_required' });
    return null;
  }
  if (admin && user.role !== 'admin') {
    void reply.code(403).send({ error: 'admin_required' });
    return null;
  }
  return user;
}

export function isKnownReviewerId(id: unknown): id is string {
  return typeof id === 'string' && REVIEWER_DEFINITIONS.some((account) => account.id === id);
}

interface FeedbackEntry {
  ts: string;
  reviewer: string;
  reviewerName: string;
  category: string;
  message: string;
  page: string;
  scene: string;
  session: string;
}

interface ReviewerQuestion {
  ts: string;
  reviewer: string;
  reviewerName: string;
  message: string;
  page: string;
  scene: string;
  session: string;
}

async function readReviewerMessages(file = REVIEWER_MESSAGES_FILE): Promise<ReviewerQuestion[]> {
  try {
    const raw = await readFile(file, 'utf8');
    return raw.split('\n').flatMap((line) => {
      if (!line.trim()) return [];
      try {
        const value = JSON.parse(line) as Partial<ReviewerQuestion>;
        if (typeof value.ts !== 'string' || typeof value.reviewer !== 'string'
          || typeof value.message !== 'string') return [];
        return [{
          ts: value.ts,
          reviewer: value.reviewer,
          reviewerName: typeof value.reviewerName === 'string' ? value.reviewerName : value.reviewer,
          message: value.message.slice(0, 4_000),
          page: typeof value.page === 'string' ? value.page.slice(0, 160) : '',
          scene: typeof value.scene === 'string' ? value.scene.slice(0, 100) : '',
          session: typeof value.session === 'string' ? value.session.slice(0, 100) : '',
        }];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

async function readFeedback(file = FEEDBACK_FILE): Promise<FeedbackEntry[]> {
  try {
    const raw = await readFile(file, 'utf8');
    return raw.split('\n').flatMap((line) => {
      if (!line.trim()) return [];
      try {
        const value = JSON.parse(line) as Partial<FeedbackEntry>;
        if (typeof value.ts !== 'string' || typeof value.reviewer !== 'string'
          || typeof value.message !== 'string' || typeof value.category !== 'string') return [];
        return [{
          ts: value.ts,
          reviewer: value.reviewer,
          reviewerName: typeof value.reviewerName === 'string' ? value.reviewerName : value.reviewer,
          category: value.category,
          message: value.message.slice(0, 4_000),
          page: typeof value.page === 'string' ? value.page.slice(0, 160) : '',
          scene: typeof value.scene === 'string' ? value.scene.slice(0, 100) : '',
          session: typeof value.session === 'string' ? value.session.slice(0, 100) : '',
        }];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

interface RawLogEvent {
  ts?: unknown;
  session?: unknown;
  type?: unknown;
  data?: unknown;
}

interface ReviewEvent {
  at: string;
  type: string;
  label: string;
  scene: string;
  page: string;
}

interface SessionReview {
  id: string;
  startedAt: string;
  endedAt: string;
  activeSeconds: number;
  idleSeconds: number;
  hiddenSeconds: number;
  activeRatio: number;
  actions: number;
  codeChanges: number;
  runs: number;
  successes: number;
  scenes: number;
  questions: number;
  feedback: number;
  score: number;
  segments: Array<'active' | 'idle' | 'hidden'>;
  events: ReviewEvent[];
}

export interface ReviewerOverview {
  id: string;
  name: string;
  role: 'reviewer';
  sessionsCount: number;
  activeSeconds: number;
  idleSeconds: number;
  hiddenSeconds: number;
  activeRatio: number;
  actions: number;
  codeChanges: number;
  runs: number;
  successes: number;
  scenes: number;
  questions: number;
  feedbackCount: number;
  messagesCount: number;
  diligenceScore: number;
  status: string;
  statusTone: 'good' | 'warn' | 'bad' | 'idle';
  lastSeen: string | null;
  sessions: SessionReview[];
}

export interface ReviewOverview {
  generatedAt: string;
  reviewers: ReviewerOverview[];
  feedback: FeedbackEntry[];
  messages: ReviewerQuestion[];
  totals: { sessions: number; activeSeconds: number; feedback: number; messages: number; monitoredReviewers: number };
}

function numberValue(value: unknown, max = 300): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : 0;
}

function stringValue(value: unknown, max = 100): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function eventLabel(type: string, data: Record<string, unknown>): string {
  if (type === 'reviewer.session_start') return 'بدأ جلسة المراجعة';
  if (type === 'reviewer.feedback' || type === 'feedback.submit') return 'أبلغ عن عيب';
  if (type === 'scene.enter') return `انتقل إلى المشهد ${stringValue(data.scene, 50) || 'الجديد'}`;
  if (type === 'run.result') return data.ok === true ? 'تشغيل ناجح' : data.timedOut === true ? 'تشغيل توقف بالمهلة' : 'تشغيل فاشل';
  if (type.startsWith('editor.') || type.startsWith('code.')) return 'عدّل الكود';
  if (type === 'student.question') return 'سأل المعلم';
  if (type === 'ui.navigate') return `انتقل إلى ${stringValue(data.page, 40) || 'صفحة أخرى'}`;
  if (type === 'teacher.message') return 'استلم شرحاً من المعلم';
  if (type.startsWith('bug.')) return 'عمل على مطاردة الخطأ';
  if (type.startsWith('prediction.')) return 'جرّب توقع الناتج';
  return type;
}

function meaningfulEvent(type: string): boolean {
  return type === 'reviewer.feedback'
    || type === 'feedback.submit'
    || type === 'run.result'
    || type === 'scene.enter'
    || type === 'student.question'
    || type === 'teacher.message'
    || type === 'ui.navigate'
    || type.startsWith('editor.')
    || type.startsWith('code.')
    || type.startsWith('bug.')
    || type.startsWith('prediction.')
    || type === 'reviewer.session_start';
}

function scoreReview(session: Omit<SessionReview, 'score' | 'segments' | 'events' | 'activeRatio'>): number {
  const monitored = session.activeSeconds + session.idleSeconds + session.hiddenSeconds;
  const activeRatio = monitored ? session.activeSeconds / monitored : 0;
  const activeMinutes = Math.max(session.activeSeconds / 60, 0.25);
  const actionsPerMinute = session.actions / activeMinutes;
  return Math.round(Math.min(100,
    activeRatio * 35
    + Math.min(25, actionsPerMinute * 8)
    + Math.min(15, session.runs * 4)
    + Math.min(10, session.successes * 3)
    + Math.min(10, session.scenes * 2)
    + Math.min(5, session.feedback * 3),
  ));
}

function statusFor(score: number, activeSeconds: number, actions: number, hasSessions: boolean): {
  label: string;
  tone: ReviewerOverview['statusTone'];
} {
  if (!hasSessions) return { label: 'لم يبدأ المراجعة', tone: 'idle' };
  // A short but productive session is still work. Only an empty page, or a
  // long time with almost no actions, is classified as merely leaving it open.
  if (actions === 0 || (activeSeconds < 60 && actions < 3)) return { label: 'فتح الصفحة فقط', tone: 'bad' };
  if (score >= 60) return { label: 'مراجعة جادة', tone: 'good' };
  if (score >= 30) return { label: 'مراجعة متوسطة', tone: 'warn' };
  return { label: 'نشاط محدود', tone: 'warn' };
}

function reviewerSegments(events: RawLogEvent[]): Array<{ reviewer: string; events: RawLogEvent[] }> {
  const segments: Array<{ reviewer: string; events: RawLogEvent[] }> = [];
  let current: { reviewer: string; events: RawLogEvent[] } | null = null;
  for (const event of events) {
    const data = event.data && typeof event.data === 'object' ? event.data as Record<string, unknown> : {};
    const actor = typeof data.reviewer === 'string' ? data.reviewer : null;
    const knownReviewer = actor && REVIEWER_DEFINITIONS.some((account) => account.id === actor) ? actor : null;
    if (knownReviewer) {
      if (!current || current.reviewer !== knownReviewer) {
        current = { reviewer: knownReviewer, events: [] };
        segments.push(current);
      }
      current.events.push(event);
    } else if (actor) {
      // The founder/admin, or any unrecognized actor, closes reviewer attribution.
      current = null;
    } else if (current) {
      current.events.push(event);
    }
  }
  return segments;
}

function parseSession(
  events: RawLogEvent[],
  reviewer: string,
  sessionSuffix = '',
): { reviewer: string; session: SessionReview; lastSeen: string } | null {
  const baseSessionId = typeof events[0]?.session === 'string' ? events[0].session : 'session';
  const sessionId = `${baseSessionId}${sessionSuffix}`;
  const normalized = events.flatMap((event) => {
    if (typeof event.ts !== 'string' || typeof event.type !== 'string') return [];
    return [{
      at: event.ts,
      type: event.type,
      data: event.data && typeof event.data === 'object' ? event.data as Record<string, unknown> : {},
    }];
  }).sort((left, right) => left.at.localeCompare(right.at));
  if (!normalized.length) return null;
  const firstAt = normalized[0]!.at;
  const lastAt = normalized.at(-1)!.at;
  let activeSeconds = 0;
  let idleSeconds = 0;
  let hiddenSeconds = 0;
  let codeChanges = 0;
  let runs = 0;
  let successes = 0;
  let scenes = 0;
  let questions = 0;
  let feedback = 0;
  const heartbeatSegments: Array<'active' | 'idle' | 'hidden'> = [];
  const timeline: ReviewEvent[] = [];
  for (const event of normalized) {
    if (event.type === 'reviewer.heartbeat') {
      const active = numberValue(event.data.activeSeconds, 300);
      const idle = numberValue(event.data.idleWindowSeconds, 900);
      const hidden = numberValue(event.data.hiddenSeconds, 3_600);
      activeSeconds += active;
      idleSeconds += idle;
      hiddenSeconds += hidden;
      if (active > 0) heartbeatSegments.push('active');
      else if (idle > 0) heartbeatSegments.push('idle');
      else if (hidden > 0) heartbeatSegments.push('hidden');
      continue;
    }
    if (event.type.startsWith('editor.') || event.type.startsWith('code.')) codeChanges += 1;
    if (event.type === 'run.result') {
      runs += 1;
      if (event.data.ok === true) successes += 1;
    }
    if (event.type === 'scene.enter') scenes += 1;
    if (event.type === 'student.question') questions += 1;
    if (event.type === 'reviewer.feedback' || event.type === 'feedback.submit') feedback += 1;
    if (meaningfulEvent(event.type)) {
      timeline.push({
        at: event.at,
        type: event.type,
        label: eventLabel(event.type, event.data),
        scene: stringValue(event.data.scene, 80),
        page: stringValue(event.data.page, 80),
      });
    }
  }
  const actions = codeChanges + runs + scenes + questions + feedback;
  const monitored = activeSeconds + idleSeconds + hiddenSeconds;
  const partial = {
    id: sessionId,
    startedAt: firstAt,
    endedAt: lastAt,
    activeSeconds,
    idleSeconds,
    hiddenSeconds,
    actions,
    codeChanges,
    runs,
    successes,
    scenes,
    questions,
    feedback,
  };
  return {
    reviewer,
    lastSeen: lastAt,
    session: {
      ...partial,
      activeRatio: monitored ? activeSeconds / monitored : 0,
      score: scoreReview(partial),
      segments: heartbeatSegments.slice(-120),
      events: timeline.slice(-160),
    },
  };
}

async function scanReviewLogs(directory = sessionLogDirectory): Promise<{ byReviewer: Map<string, SessionReview[]>; lastSeen: Map<string, string> }> {
  const byReviewer = new Map<string, SessionReview[]>();
  const lastSeen = new Map<string, string>();
  let files: string[] = [];
  try {
    files = (await readdir(directory)).filter((file) => file.endsWith('.jsonl') && file !== 'feedback.jsonl');
  } catch {
    return { byReviewer, lastSeen };
  }
  const readFileEvents = async (file: string): Promise<RawLogEvent[]> => {
    try {
      const raw = await readFile(path.join(directory, file), 'utf8');
      return raw.split('\n').flatMap((line) => {
        if (!line.trim()) return [];
        try {
          return [JSON.parse(line) as RawLogEvent];
        } catch {
          return [];
        }
      });
    } catch {
      return [];
    }
  };
  // Log files are independent; use bounded parallelism to keep the admin view fast
  // without opening thousands of descriptors at once.
  for (let start = 0; start < files.length; start += 32) {
    const batch = files.slice(start, start + 32);
    const loaded = await Promise.all(batch.map(async (file) => ({
      file,
      events: await readFileEvents(file),
    })));
    for (const { events } of loaded) {
      const segments = reviewerSegments(events);
      for (const [index, segment] of segments.entries()) {
        const parsed = parseSession(segment.events, segment.reviewer, index === 0 ? '' : `#${index + 1}`);
        if (!parsed) continue;
        const list = byReviewer.get(parsed.reviewer) ?? [];
        list.push(parsed.session);
        byReviewer.set(parsed.reviewer, list);
        const previous = lastSeen.get(parsed.reviewer) ?? '';
        if (parsed.lastSeen > previous) lastSeen.set(parsed.reviewer, parsed.lastSeen);
      }
    }
  }
  return { byReviewer, lastSeen };
}

export async function buildReviewOverview(options?: {
  logDirectory?: string;
  feedbackFile?: string;
  messagesFile?: string;
  useCache?: boolean;
}): Promise<ReviewOverview> {
  const useCache = options?.useCache !== false && !options?.logDirectory && !options?.feedbackFile && !options?.messagesFile;
  if (useCache && overviewCache && Date.now() - overviewCache.at < 8_000) return overviewCache.value;
  const [{ byReviewer, lastSeen }, feedback, messages] = await Promise.all([
    scanReviewLogs(options?.logDirectory),
    readFeedback(options?.feedbackFile),
    readReviewerMessages(options?.messagesFile),
  ]);
  const reviewers = REVIEWER_DEFINITIONS.map((account): ReviewerOverview => {
    const allSessions = (byReviewer.get(account.id) ?? []).sort((left, right) => right.endedAt.localeCompare(left.endedAt));
    const feedbackCount = feedback.filter((item) => item.reviewer === account.id).length;
    const messagesCount = messages.filter((item) => item.reviewer === account.id).length;
    const totals = allSessions.reduce((sum, session) => ({
      activeSeconds: sum.activeSeconds + session.activeSeconds,
      idleSeconds: sum.idleSeconds + session.idleSeconds,
      hiddenSeconds: sum.hiddenSeconds + session.hiddenSeconds,
      actions: sum.actions + session.actions,
      codeChanges: sum.codeChanges + session.codeChanges,
      runs: sum.runs + session.runs,
      successes: sum.successes + session.successes,
      scenes: sum.scenes + session.scenes,
      questions: sum.questions + session.questions,
      feedback: sum.feedback + session.feedback,
    }), { activeSeconds: 0, idleSeconds: 0, hiddenSeconds: 0, actions: 0, codeChanges: 0, runs: 0, successes: 0, scenes: 0, questions: 0, feedback: 0 });
    const monitored = totals.activeSeconds + totals.idleSeconds + totals.hiddenSeconds;
    const diligenceScore = allSessions.length
      ? Math.round(allSessions.reduce((total, session) => total + session.score, 0) / allSessions.length)
      : 0;
    const status = statusFor(diligenceScore, totals.activeSeconds, totals.actions, allSessions.length > 0);
    return {
      id: account.id,
      name: account.name,
      role: 'reviewer' as const,
      sessionsCount: allSessions.length,
      ...totals,
      activeRatio: monitored ? totals.activeSeconds / monitored : 0,
      feedbackCount,
      messagesCount,
      diligenceScore,
      status: status.label,
      statusTone: status.tone,
      lastSeen: lastSeen.get(account.id) ?? null,
      sessions: allSessions.slice(0, 10),
    };
  });
  const value: ReviewOverview = {
    generatedAt: new Date().toISOString(),
    reviewers,
    feedback: feedback.slice(-300).sort((left, right) => right.ts.localeCompare(left.ts)),
    messages: messages.slice(-500).sort((left, right) => right.ts.localeCompare(left.ts)),
    totals: {
      sessions: reviewers.reduce((total, reviewer) => total + reviewer.sessionsCount, 0),
      activeSeconds: reviewers.reduce((total, reviewer) => total + reviewer.activeSeconds, 0),
      feedback: feedback.length,
      messages: messages.length,
      monitoredReviewers: reviewers.filter((reviewer) => reviewer.sessionsCount > 0).length,
    },
  };
  if (useCache) overviewCache = { at: Date.now(), value };
  return value;
}

async function appendFeedback(entry: FeedbackEntry): Promise<void> {
  await mkdir(sessionLogDirectory, { recursive: true });
  await appendFile(FEEDBACK_FILE, `${JSON.stringify(entry)}\n`, 'utf8');
  overviewCache = null;
}

async function appendReviewerQuestion(entry: ReviewerQuestion): Promise<void> {
  await mkdir(sessionLogDirectory, { recursive: true });
  await appendFile(REVIEWER_MESSAGES_FILE, `${JSON.stringify(entry)}\n`, 'utf8');
  overviewCache = null;
}

const authBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['password'],
  properties: {
    reviewerId: { type: 'string', maxLength: 40 },
    password: { type: 'string', minLength: 1, maxLength: 120 },
  },
} as const;

const feedbackBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['message'],
  properties: {
    category: { type: 'string', maxLength: 40 },
    message: { type: 'string', minLength: 3, maxLength: 4_000 },
    page: { type: 'string', maxLength: 160 },
    scene: { type: 'string', maxLength: 100 },
  },
} as const;

const reviewerQuestionBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['message'],
  properties: {
    message: { type: 'string', minLength: 1, maxLength: 4_000 },
    page: { type: 'string', maxLength: 160 },
    scene: { type: 'string', maxLength: 100 },
    sessionId: { type: 'string', maxLength: 80 },
  },
} as const;

export async function registerReviewerAccess(app: FastifyInstance): Promise<void> {
  app.post('/api/auth/login', {
    schema: { body: authBodySchema },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    const body = request.body as { reviewerId?: unknown; password?: unknown };
    const user = body.reviewerId === undefined
      ? authenticateByPassword(body.password)
      : authenticateReviewer(body.reviewerId, body.password);
    if (!user) return reply.code(401).header('cache-control', 'no-store').send({ error: 'بيانات الدخول غير صحيحة.' });
    reply.header('set-cookie', sessionCookie(request, issueToken(user)));
    const session = sessionIdFromRequest(request, body as Record<string, unknown>);
    logSessionEvent(session, user.guest ? 'student.login' : 'reviewer.login', {
      reviewer: user.id, reviewerName: user.name, role: user.role, guest: Boolean(user.guest),
    }, 'server');
    return reply.header('cache-control', 'no-store').send({ ok: true, user });
  });

  app.post('/api/auth/student', {
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    reply.header('set-cookie', sessionCookie(request, issueToken(GUEST_USER)));
    const session = sessionIdFromRequest(request);
    logSessionEvent(session, 'student.login', { reviewer: GUEST_USER.id, guest: true, mode: 'student' }, 'server');
    return reply.header('cache-control', 'no-store').send({ ok: true, user: GUEST_USER });
  });

  app.get('/api/auth/me', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const user = reviewerFromRequest(request);
    if (user) return { user };
    if (guestAllowed()) return { user: GUEST_USER };
    return reply.code(401).send({ error: 'auth_required' });
  });

  app.post('/api/auth/logout', async (request, reply) => {
    const token = cookieValue(request);
    const user = reviewerFromRequest(request);
    if (token) sessions.delete(token);
    if (user) {
      logSessionEvent(sessionIdFromRequest(request), user.guest ? 'student.logout' : 'reviewer.logout', {
        reviewer: user.id, reviewerName: user.name, role: user.role, guest: Boolean(user.guest),
      }, 'server');
    }
    reply.header('set-cookie', sessionCookie(request, '', true));
    return { ok: true };
  });

  app.get('/api/admin/overview', async (request, reply) => {
    const user = requireUser(request, reply, true);
    if (!user) return reply;
    const query = request.query as { refresh?: unknown } | undefined;
    if (query?.refresh === '1') overviewCache = null;
    return reply.header('cache-control', 'no-store').send(await buildReviewOverview());
  });

  app.post('/api/feedback', {
    schema: { body: feedbackBodySchema },
    config: { rateLimit: { max: 12, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    const user = requireUser(request, reply);
    if (!user) return reply;
    if (user.guest) return reply.code(403).send({ error: 'reviewer_required' });
    const body = request.body as Record<string, unknown>;
    const message = stringValue(body.message, 4_000).trim();
    if (message.length < 3) return reply.code(400).send({ error: 'message_required' });
    const entry: FeedbackEntry = {
      ts: new Date().toISOString(),
      reviewer: user.id,
      reviewerName: user.name,
      category: stringValue(body.category, 40) || 'أخرى',
      message,
      page: stringValue(body.page, 160),
      scene: stringValue(body.scene, 100),
      session: sessionIdFromRequest(request, body),
    };
    await appendFeedback(entry);
    const session = sessionIdFromRequest(request, body);
    logSessionEvent(session, 'reviewer.feedback', {
      reviewer: user.id,
      category: entry.category,
      messageLength: message.length,
      page: entry.page,
      scene: entry.scene,
    }, 'server');
    return reply.send({ ok: true, receivedAt: entry.ts });
  });

  app.post('/api/reviewer/question', {
    schema: { body: reviewerQuestionBodySchema },
    config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    const user = requireUser(request, reply);
    if (!user) return reply;
    if (user.guest) return reply.code(403).send({ error: 'reviewer_required' });
    const body = request.body as Record<string, unknown>;
    const message = stringValue(body.message, 4_000).trim();
    if (!message) return reply.code(400).send({ error: 'message_required' });
    const entry: ReviewerQuestion = {
      ts: new Date().toISOString(),
      reviewer: user.id,
      reviewerName: user.name,
      message,
      page: stringValue(body.page, 160),
      scene: stringValue(body.scene, 100),
      session: sessionIdFromRequest(request, body),
    };
    await appendReviewerQuestion(entry);
    return reply.send({ ok: true, receivedAt: entry.ts });
  });
}

/** Test-only helper: keeps auth tests isolated without exposing a production endpoint. */
export function resetReviewerSessionsForTests(): void {
  sessions.clear();
  overviewCache = null;
}
