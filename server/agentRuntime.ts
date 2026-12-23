/**
 * Pilot agent runtime foundation (Deployment 60).
 *
 * The browser may submit the student's code snapshot, but it cannot claim that
 * it ran successfully or that a goal was met. The server stores the snapshot,
 * runs that exact snapshot through the isolated runner, derives evidence and
 * owns mastery/progress. This module is deliberately in-memory and opt-in:
 * it is the tested seed for the autonomous Amr runtime, not the production
 * lesson path replacement yet.
 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { FIRST_WORD_PUZZLES } from './firstWordStudio';
import { executeIsolated } from './runner';
import { runAgentLoop, type AgentToolResult } from './agentLoop';
import { createAgentModelStep, type AgentModelInfo } from './agentModel';

export type AgentExecution = {
  ok: boolean;
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  error?: string;
};

export type AgentGoalCheck =
  | { kind: 'stdout_differs'; from: string }
  | { kind: 'min_nonempty_lines'; value: number }
  | { kind: 'lines_equal'; expect: string[]; caseInsensitive?: boolean };

export interface AgentGoal {
  id: string;
  title: string;
  check: AgentGoalCheck;
}

export interface AgentLessonSpec {
  id: string;
  release: string;
  starterCode: string;
  goals: AgentGoal[];
}

export interface GoalEvidence {
  metNow: boolean;
  why: string;
}

export interface AgentEvidence {
  id: string;
  sessionId: string;
  docVersion: number;
  codeHash: string;
  executedAt: string;
  execution: AgentExecution;
  goals: Record<string, GoalEvidence>;
}

export interface AgentLedgerEntry {
  seq: number;
  at: string;
  type: 'session_created' | 'code_snapshot' | 'execution' | 'completion';
  docVersion: number;
  detail: Record<string, unknown>;
}

export interface AgentGoalState {
  id: string;
  title: string;
  mastered: boolean;
  masteredAt?: string;
  evidenceId?: string;
  metOnLastRun?: boolean;
  why?: string;
}

export interface AgentSessionView {
  sessionId: string;
  lessonId: string;
  release: string;
  docVersion: number;
  code: string;
  execution: AgentExecution | null;
  goals: AgentGoalState[];
  activeGoalId: string | null;
  completed: boolean;
  ledger: AgentLedgerEntry[];
}

interface AgentSessionRecord {
  id: string;
  ownerKey: string;
  spec: AgentLessonSpec;
  createdAt: string;
  code: string;
  docVersion: number;
  lastEvidence: AgentEvidence | null;
  completedAt: string | null;
  mastery: Map<string, { at: string; evidenceId: string }>;
  ledger: AgentLedgerEntry[];
}

export type AgentRunResult =
  | { ok: true; evidence: AgentEvidence; session: AgentSessionView }
  | { ok: false; error: { code: 'NOT_FOUND' | 'FORBIDDEN' | 'STALE_DOCUMENT' | 'INVALID_CODE' | 'EXECUTION_UNAVAILABLE'; message: string } };

export type AgentExecutor = (code: string, stdin: string) => Promise<AgentExecution>;
export interface AgentRuntimeSnapshot {
  version: 1;
  sessions: Array<{
    id: string; ownerKey: string; spec: AgentLessonSpec; createdAt: string; code: string; docVersion: number;
    lastEvidence: AgentEvidence | null; completedAt: string | null;
    mastery: Array<[string, { at: string; evidenceId: string }]>; ledger: AgentLedgerEntry[];
  }>;
}

export const FIRST_WORD_AGENT_SPEC: AgentLessonSpec = {
  id: 'first-word-agent-pilot',
  release: 'agent-runtime-seed-2026-12-23',
  starterCode: FIRST_WORD_PUZZLES.defaultGreeting,
  goals: [
    { id: 'print.text', title: 'غيّر النص المطبوع', check: { kind: 'stdout_differs', from: 'Hello' } },
    { id: 'print.independent', title: 'اطبع ثلاثة أسطر مستقلة', check: { kind: 'min_nonempty_lines', value: 3 } },
  ],
};

function normNewlines(value: string): string {
  return value.replace(/\r\n?/g, '\n').replace(/\n+$/g, '');
}

/** Deterministic truth only: no model and no regex for whether the code is "good". */
export function checkGoal(check: AgentGoalCheck, execution: AgentExecution): GoalEvidence {
  if (!execution.ok || execution.timedOut) {
    return { metNow: false, why: execution.timedOut ? 'التشغيل تجاوز المهلة.' : 'لم يكتمل التشغيل بنجاح.' };
  }
  if (check.kind === 'stdout_differs') {
    const actual = normNewlines(execution.stdout).trimEnd();
    const original = normNewlines(check.from).trimEnd();
    return { metNow: actual.length > 0 && actual !== original, why: actual.length === 0 ? 'لم يظهر ناتج.' : actual !== original ? 'ظهر ناتج جديد.' : 'ما زال الناتج الافتراضي نفسه.' };
  }
  if (check.kind === 'min_nonempty_lines') {
    const lines = normNewlines(execution.stdout).split('\n').filter((line) => line.trim().length > 0);
    return { metNow: lines.length >= check.value, why: `عدد الأسطر غير الفارغة: ${lines.length}، والمطلوب ${check.value}.` };
  }
  const actual = normNewlines(execution.stdout).split('\n').map((line) => line.trim());
  const expected = check.expect.map((line) => line.trim());
  const actualCmp = check.caseInsensitive ? actual.map((line) => line.toLocaleLowerCase()) : actual;
  const expectedCmp = check.caseInsensitive ? expected.map((line) => line.toLocaleLowerCase()) : expected;
  const equal = actualCmp.length === expectedCmp.length && actualCmp.every((line, index) => line === expectedCmp[index]);
  return { metNow: equal, why: equal ? 'تطابق الناتج المطلوب.' : 'الناتج لا يطابق الأسطر المطلوبة بعد.' };
}

export class AgentRuntime {
  private readonly sessions = new Map<string, AgentSessionRecord>();
  private readonly execute: AgentExecutor;
  private readonly persist?: (value: AgentRuntimeSnapshot) => void;

  constructor(executor: AgentExecutor, persist?: (value: AgentRuntimeSnapshot) => void) {
    this.execute = executor;
    this.persist = persist;
  }

  snapshot(): AgentRuntimeSnapshot {
    return { version: 1, sessions: [...this.sessions.values()].map((session) => ({
      id: session.id, ownerKey: session.ownerKey, spec: session.spec, createdAt: session.createdAt, code: session.code,
      docVersion: session.docVersion, lastEvidence: session.lastEvidence, completedAt: session.completedAt,
      mastery: [...session.mastery.entries()], ledger: session.ledger,
    })) };
  }

  /** Only own runtime snapshots are accepted; malformed files are ignored rather than granting progress. */
  restore(value: unknown): number {
    if (!value || typeof value !== 'object' || (value as { version?: unknown }).version !== 1) return 0;
    const raw = (value as { sessions?: unknown }).sessions;
    if (!Array.isArray(raw)) return 0;
    let restored = 0;
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      const spec = entry.spec && typeof entry.spec === 'object' ? entry.spec as unknown as AgentLessonSpec : null;
      if (typeof entry.id !== 'string' || typeof entry.ownerKey !== 'string' || typeof entry.code !== 'string' || typeof entry.docVersion !== 'number' || !spec || !Array.isArray(spec.goals)) continue;
      const mastery = new Map<string, { at: string; evidenceId: string }>();
      if (Array.isArray(entry.mastery)) for (const pair of entry.mastery) if (Array.isArray(pair) && typeof pair[0] === 'string' && pair[1] && typeof pair[1].at === 'string' && typeof pair[1].evidenceId === 'string') mastery.set(pair[0], { at: pair[1].at, evidenceId: pair[1].evidenceId });
      const session: AgentSessionRecord = {
        id: entry.id, ownerKey: entry.ownerKey, spec, createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : new Date().toISOString(),
        code: entry.code, docVersion: entry.docVersion, lastEvidence: (entry.lastEvidence as AgentEvidence | null) ?? null,
        completedAt: typeof entry.completedAt === 'string' ? entry.completedAt : null, mastery,
        ledger: Array.isArray(entry.ledger) ? entry.ledger as AgentLedgerEntry[] : [],
      };
      this.sessions.set(session.id, session); restored += 1;
    }
    return restored;
  }

  private save(): void {
    this.persist?.(this.snapshot());
  }

  createSession(ownerKey: string, spec: AgentLessonSpec = FIRST_WORD_AGENT_SPEC): AgentSessionView {
    const at = new Date().toISOString();
    const session: AgentSessionRecord = {
      id: randomUUID(), ownerKey, spec: { ...spec, goals: spec.goals.map((goal) => ({ ...goal })) }, createdAt: at,
      code: spec.starterCode, docVersion: 1, lastEvidence: null, completedAt: null, mastery: new Map(),
      ledger: [{ seq: 1, at, type: 'session_created', docVersion: 1, detail: { lessonId: spec.id, release: spec.release } }],
    };
    this.sessions.set(session.id, session);
    this.save();
    return this.view(session);
  }

  private owned(sessionId: string, ownerKey: string): AgentSessionRecord | null {
    const session = this.sessions.get(sessionId);
    return session && session.ownerKey === ownerKey ? session : null;
  }

  /** The code snapshot is learner input; only the server decides what running it means. */
  submitCode(sessionId: string, ownerKey: string, code: string): { ok: true; docVersion: number } | { ok: false; code: 'NOT_FOUND' | 'INVALID_CODE' } {
    const session = this.owned(sessionId, ownerKey);
    if (!session) return { ok: false, code: 'NOT_FOUND' };
    if (typeof code !== 'string' || !code.trim() || Buffer.byteLength(code, 'utf8') > 50 * 1024) return { ok: false, code: 'INVALID_CODE' };
    if (code === session.code) return { ok: true, docVersion: session.docVersion };
    session.code = code;
    session.docVersion += 1;
    session.lastEvidence = null;
    session.ledger.push({ seq: session.ledger.length + 1, at: new Date().toISOString(), type: 'code_snapshot', docVersion: session.docVersion, detail: { codeHash: this.hash(code) } });
    this.save();
    return { ok: true, docVersion: session.docVersion };
  }

  /**
   * Execute the server-held snapshot only. A client-declared execution object
   * is never accepted here. Mastery is monotonic: later failed experiments do
   * not revoke a goal already demonstrated on an earlier hash-identified run.
   */
  async run(sessionId: string, ownerKey: string, docVersion: number, stdin = ''): Promise<AgentRunResult> {
    const session = this.sessions.get(sessionId);
    if (!session) return { ok: false, error: { code: 'NOT_FOUND', message: 'الجلسة غير موجودة.' } };
    if (session.ownerKey !== ownerKey) return { ok: false, error: { code: 'FORBIDDEN', message: 'هذه الجلسة ليست لهذا المتصفح.' } };
    if (!Number.isInteger(docVersion) || docVersion !== session.docVersion) return { ok: false, error: { code: 'STALE_DOCUMENT', message: 'تغير الكود؛ أرسل أحدث نسخة قبل التشغيل.' } };
    let execution: AgentExecution;
    try { execution = await this.execute(session.code, stdin); }
    catch { return { ok: false, error: { code: 'EXECUTION_UNAVAILABLE', message: 'تعذر التشغيل الآن.' } }; }
    const normalized: AgentExecution = {
      ok: execution.ok === true && execution.timedOut !== true, stdout: String(execution.stdout ?? '').slice(0, 50_000),
      stderr: String(execution.stderr ?? '').slice(0, 8_000), compileOutput: String(execution.compileOutput ?? '').slice(0, 8_000),
      exitCode: typeof execution.exitCode === 'number' ? execution.exitCode : null, timedOut: execution.timedOut === true,
      durationMs: Number.isFinite(execution.durationMs) ? execution.durationMs : 0, ...(execution.error ? { error: String(execution.error).slice(0, 500) } : {}),
    };
    const at = new Date().toISOString();
    const goals: Record<string, GoalEvidence> = {};
    for (const goal of session.spec.goals) {
      goals[goal.id] = checkGoal(goal.check, normalized);
      if (goals[goal.id].metNow && !session.mastery.has(goal.id)) session.mastery.set(goal.id, { at, evidenceId: '' });
    }
    const evidence: AgentEvidence = { id: randomUUID(), sessionId, docVersion: session.docVersion, codeHash: this.hash(session.code), executedAt: at, execution: normalized, goals };
    for (const goalId of Object.keys(goals)) if (goals[goalId].metNow && session.mastery.get(goalId)?.evidenceId === '') session.mastery.set(goalId, { at, evidenceId: evidence.id });
    session.lastEvidence = evidence;
    session.ledger.push({ seq: session.ledger.length + 1, at, type: 'execution', docVersion: session.docVersion, detail: { evidenceId: evidence.id, ok: normalized.ok, stdout: normalized.stdout.slice(0, 600), timedOut: normalized.timedOut } });
    this.save();
    return { ok: true, evidence, session: this.view(session) };
  }

  getSession(sessionId: string, ownerKey: string): AgentSessionView | null {
    const session = this.owned(sessionId, ownerKey);
    return session ? this.view(session) : null;
  }

  /** The only completion path: engine checks every goal's evidence, never a model boolean. */
  requestCompletion(sessionId: string, ownerKey: string): { accepted: boolean; reason: string } {
    const session = this.owned(sessionId, ownerKey);
    if (!session) return { accepted: false, reason: 'الجلسة غير موجودة.' };
    if (session.completedAt) return { accepted: true, reason: 'الدرس مكتمل.' };
    const remaining = session.spec.goals.filter((goal) => !session.mastery.has(goal.id));
    if (remaining.length > 0) return { accepted: false, reason: `لم يثبت بعد: ${remaining.map((goal) => goal.title).join('، ')}.` };
    const at = new Date().toISOString();
    session.completedAt = at;
    session.ledger.push({ seq: session.ledger.length + 1, at, type: 'completion', docVersion: session.docVersion, detail: { evidenceIds: session.spec.goals.map((goal) => session.mastery.get(goal.id)?.evidenceId ?? null) } });
    this.save();
    return { accepted: true, reason: 'تحققت جميع أهداف الدرس بالأدلة.' };
  }

  private hash(code: string): string {
    return createHash('sha256').update(code, 'utf8').digest('hex');
  }

  private view(session: AgentSessionRecord): AgentSessionView {
    const last = session.lastEvidence;
    const goals: AgentGoalState[] = session.spec.goals.map((goal) => {
      const masteredAt = session.mastery.get(goal.id);
      return {
        id: goal.id, title: goal.title, mastered: Boolean(masteredAt), ...(masteredAt ? { masteredAt: masteredAt.at, evidenceId: masteredAt.evidenceId } : {}),
        ...(last ? { metOnLastRun: last.goals[goal.id]?.metNow ?? false, why: last.goals[goal.id]?.why ?? '' } : {}),
      };
    });
    return {
      sessionId: session.id, lessonId: session.spec.id, release: session.spec.release, docVersion: session.docVersion, code: session.code,
      execution: last?.execution ?? null, goals, activeGoalId: goals.find((goal) => !goal.mastered)?.id ?? null,
      completed: Boolean(session.completedAt),
      ledger: session.ledger.map((entry) => ({ ...entry, detail: { ...entry.detail } })),
    };
  }
}

/**
 * Experimental endpoints. Disabled by default; enabling this flag does not
 * switch the current UI to the agent. It exposes the authoritative pilot
 * runtime for integration testing while v5 remains untouched.
 */
export async function registerAgentRuntime(app: FastifyInstance, pistonBase: string): Promise<void> {
  if (process.env.CODEPLAY_AGENT_PILOT !== 'true') return;
  const stateFile = process.env.CODEPLAY_AGENT_STATE_FILE ?? path.resolve('var/agent-pilot-state.json');
  const persist = (value: AgentRuntimeSnapshot): void => {
    mkdirSync(path.dirname(stateFile), { recursive: true });
    const temporary = `${stateFile}.${process.pid}.tmp`;
    writeFileSync(temporary, JSON.stringify(value), 'utf8');
    renameSync(temporary, stateFile);
  };
  const runtime = new AgentRuntime(async (code, stdin) => {
    const result = await executeIsolated(code, stdin, pistonBase, undefined, { runTimeoutMs: 2_000, outputLineLimit: 200 });
    return {
      ok: result.ok, stdout: result.stdout, stderr: result.stderr, compileOutput: result.compileOutput,
      exitCode: result.exitCode, timedOut: result.timedOut, durationMs: result.durationMs, ...(result.error ? { error: result.error } : {}),
    };
  }, persist);
  if (existsSync(stateFile)) {
    try { runtime.restore(JSON.parse(readFileSync(stateFile, 'utf8')) as unknown); } catch { /* Ignore a corrupt pilot store; never grant progress from it. */ }
  }
  // The server-issued telemetry id scopes a pilot session to this browser.
  const ownerOf = (value: unknown): string | null => {
    const raw = typeof value === 'string' ? value.trim() : '';
    return /^[A-Za-z0-9._:-]{8,100}$/.test(raw) ? raw : null;
  };
  app.post('/api/agent/session', { config: { rateLimit: { max: 12, timeWindow: '1 minute' } } }, async (request, reply) => {
    const owner = ownerOf(request.headers['x-codeplay-session']);
    if (!owner) return reply.code(400).send({ error: 'VALID_SESSION_REQUIRED' });
    return { session: runtime.createSession(owner) };
  });
  app.post('/api/agent/code', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (request, reply) => {
    const owner = ownerOf(request.headers['x-codeplay-session']);
    const body = (request.body ?? {}) as Record<string, unknown>;
    if (!owner) return reply.code(400).send({ error: 'VALID_SESSION_REQUIRED' });
    const saved = runtime.submitCode(String(body.sessionId ?? ''), owner, body.code as string);
    return reply.code(saved.ok ? 200 : 400).send(saved);
  });
  app.post('/api/agent/run', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request, reply) => {
    const owner = ownerOf(request.headers['x-codeplay-session']);
    const body = (request.body ?? {}) as Record<string, unknown>;
    if (!owner) return reply.code(400).send({ error: 'VALID_SESSION_REQUIRED' });
    const result = await runtime.run(String(body.sessionId ?? ''), owner, Number(body.docVersion), typeof body.stdin === 'string' ? body.stdin.slice(0, 16_384) : '');
    return reply.code(result.ok ? 200 : result.error.code === 'STALE_DOCUMENT' ? 409 : result.error.code === 'EXECUTION_UNAVAILABLE' ? 503 : 400).send(result);
  });
  app.post('/api/agent/tutor', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request, reply) => {
    const owner = ownerOf(request.headers['x-codeplay-session']);
    const body = (request.body ?? {}) as Record<string, unknown>;
    if (!owner) return reply.code(400).send({ error: 'VALID_SESSION_REQUIRED' });
    const usage: AgentModelInfo[] = [];
    const transcript = Array.isArray(body.previousTranscript) ? body.previousTranscript.slice(-40) : [];
    const clientResults = Array.isArray(body.clientResults) ? body.clientResults.slice(0, 8) as AgentToolResult[] : [];
    const result = await runAgentLoop({
      runtime, sessionId: String(body.sessionId ?? ''), ownerKey: owner, previousTranscript: transcript, clientResults,
      modelStep: createAgentModelStep(runtime, undefined, (item) => usage.push(item)),
    });
    return { result, usage };
  });
  app.get('/api/agent/session/:id', async (request, reply) => {
    const owner = ownerOf(request.headers['x-codeplay-session']);
    const view = owner ? runtime.getSession(String((request.params as { id?: string }).id ?? ''), owner) : null;
    return view ? { session: view } : reply.code(404).send({ error: 'NOT_FOUND' });
  });
}
