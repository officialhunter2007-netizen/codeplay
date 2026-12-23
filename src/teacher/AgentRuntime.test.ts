import { describe, expect, it } from 'vitest';
import { AgentRuntime, FIRST_WORD_AGENT_SPEC, checkGoal, type AgentExecution } from '../../server/agentRuntime';

const owner = 'learner-session-0001';
const other = 'learner-session-9999';
function output(stdout: string, ok = true, timedOut = false): AgentExecution {
  return { ok, stdout, stderr: '', compileOutput: '', exitCode: ok ? 0 : 1, timedOut, durationMs: 1.5 };
}
function setup(executor: (code: string, stdin: string) => Promise<AgentExecution> = async () => output('Hello')) {
  let calls = 0;
  const seen: Array<{ code: string; stdin: string }> = [];
  const runtime = new AgentRuntime(async (code, stdin) => { calls += 1; seen.push({ code, stdin }); return executor(code, stdin); });
  const created = runtime.createSession(owner);
  return { runtime, created, seen, calls: () => calls };
}

describe('server-owned agent pilot runtime', () => {
  it('issues an opaque session and starts at the authoritative starter snapshot', () => {
    const { runtime, created } = setup();
    expect(created.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(created.code).toBe(FIRST_WORD_AGENT_SPEC.starterCode);
    expect(created.docVersion).toBe(1);
    expect(created.execution).toBeNull();
    expect(created.goals.every((goal) => !goal.mastered)).toBe(true);
    expect(created.ledger.map((entry) => entry.type)).toEqual(['session_created']);
    expect(runtime.getSession(created.sessionId, other)).toBeNull();
  });

  it('stores student snapshots with monotonic versions and invalidates the previous evidence on a new edit', async () => {
    let stdout = 'Hello';
    const { runtime, created, seen } = setup(async () => output(stdout));
    const saved = runtime.submitCode(created.sessionId, owner, created.code.replace('Hello', 'hi'));
    expect(saved).toEqual({ ok: true, docVersion: 2 });
    stdout = 'hi';
    const ran = await runtime.run(created.sessionId, owner, 2);
    expect(ran.ok).toBe(true);
    if (!ran.ok) return;
    expect(ran.evidence.goals['print.text'].metNow).toBe(true);
    expect(ran.session.goals.find((goal) => goal.id === 'print.text')).toMatchObject({ mastered: true, evidenceId: ran.evidence.id });
    expect(seen.at(-1)?.code).toContain('cout << "hi";');
    expect(runtime.submitCode(created.sessionId, owner, created.code.replace('Hello', 'yo'))).toEqual({ ok: true, docVersion: 3 });
    const after = runtime.getSession(created.sessionId, owner);
    expect(after?.docVersion).toBe(3);
    expect(after?.execution).toBeNull();
    expect(after?.goals.find((goal) => goal.id === 'print.text')?.mastered).toBe(true);
  });

  it('rejects spoofed ownership and stale-version runs without invoking the executor or granting mastery', async () => {
    const { runtime, created, calls } = setup();
    expect(runtime.submitCode(created.sessionId, other, 'forged')).toEqual({ ok: false, code: 'NOT_FOUND' });
    const forged = await runtime.run(created.sessionId, other, 1);
    expect(forged.ok).toBe(false);
    if (!forged.ok) expect(forged.error.code).toBe('FORBIDDEN');
    runtime.submitCode(created.sessionId, owner, 'cout << "changed";');
    const stale = await runtime.run(created.sessionId, owner, 1);
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe('STALE_DOCUMENT');
    expect(calls()).toBe(0);
    expect(runtime.getSession(created.sessionId, owner)?.goals.every((goal) => !goal.mastered)).toBe(true);
  });

  it('originates evidence itself from the server executor and never accepts client-provided success or goal claims', async () => {
    let received = '';
    const { runtime, created } = setup(async (code) => { received = code; return output('', false); });
    const code = created.code.replace('Hello', 'Welcome');
    runtime.submitCode(created.sessionId, owner, code);
    const ran = await runtime.run(created.sessionId, owner, 2, 'student-input');
    expect(ran.ok).toBe(true);
    if (!ran.ok) return;
    expect(received).toBe(code);
    expect(ran.evidence.execution.ok).toBe(false);
    expect(ran.evidence.goals['print.text'].metNow).toBe(false);
    expect(ran.session.goals.some((goal) => goal.mastered)).toBe(false);
    expect(ran.evidence.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(ran.session.ledger.at(-1)?.type).toBe('execution');
  });

  it('evaluates flexible first-word goals deterministically: lowercase or another language is accepted, unchanged or empty is not', () => {
    const changed = FIRST_WORD_AGENT_SPEC.goals[0].check;
    expect(checkGoal(changed, output('hi')).metNow).toBe(true);
    expect(checkGoal(changed, output('Welcome')).metNow).toBe(true);
    expect(checkGoal(changed, output('مرحبا')).metNow).toBe(true);
    expect(checkGoal(changed, output('Hello\n')).metNow).toBe(false);
    expect(checkGoal(changed, output('   \n')).metNow).toBe(false);
    expect(checkGoal(changed, output('hi', false)).metNow).toBe(false);
    expect(checkGoal(changed, output('hi', true, true)).metNow).toBe(false);
  });

  it('evaluates the three-line goal by non-empty result lines and accepts any wording while ignoring trailing blank lines', async () => {
    const lines = FIRST_WORD_AGENT_SPEC.goals[1].check;
    expect(checkGoal(lines, output('red apples\nblue skies\ncoding is fun\n')).metNow).toBe(true);
    expect(checkGoal(lines, output('red apples\n\nblue skies\ncoding is fun')).metNow).toBe(true);
    expect(checkGoal(lines, output('red apples\nblue skies')).metNow).toBe(false);
    expect(checkGoal(lines, output('red applesblue skiescoding is fun')).metNow).toBe(false);
    expect(checkGoal({ kind: 'lines_equal', expect: ['Good', 'Morning'], caseInsensitive: true }, output('good\nMORNING\n')).metNow).toBe(true);
    expect(checkGoal({ kind: 'lines_equal', expect: ['Good', 'Morning'] }, output('Good\nMorning\n')).metNow).toBe(true);
    expect(checkGoal({ kind: 'lines_equal', expect: ['Good', 'Morning'] }, output('Morning\nGood\n')).metNow).toBe(false);
  });

  it('keeps an append-only ledger of snapshots and executions with stable evidence identifiers', async () => {
    let current = output('Hello');
    const fixed = new AgentRuntime(async () => current);
    const created = fixed.createSession(owner);
    fixed.submitCode(created.sessionId, owner, 'cout << "hi";');
    current = output('hi');
    const first = await fixed.run(created.sessionId, owner, 2);
    current = output('Hello');
    const second = await fixed.run(created.sessionId, owner, 2);
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(first.evidence.id).not.toBe(second.evidence.id);
    expect(second.session.goals.find((goal) => goal.id === 'print.text')?.mastered).toBe(true);
    expect(second.session.goals.find((goal) => goal.id === 'print.text')?.evidenceId).toBe(first.evidence.id);
    expect(second.session.ledger.map((entry) => entry.type)).toEqual(['session_created', 'code_snapshot', 'execution', 'execution']);
    expect(second.session.ledger.map((entry) => entry.seq)).toEqual([1, 2, 3, 4]);
  });

  it('reports executor unavailability as a structured error instead of inventing an outcome', async () => {
    const { runtime, created } = setup(async () => { throw new Error('piston-down'); });
    const ran = await runtime.run(created.sessionId, owner, 1);
    expect(ran.ok).toBe(false);
    if (!ran.ok) expect(ran.error.code).toBe('EXECUTION_UNAVAILABLE');
    expect(runtime.getSession(created.sessionId, owner)?.execution).toBeNull();
  });

  it('rejects invalid snapshots and does not accept unchanged code as a new document version', () => {
    const { runtime, created } = setup();
    expect(runtime.submitCode(created.sessionId, owner, '   ')).toEqual({ ok: false, code: 'INVALID_CODE' });
    expect(runtime.submitCode(created.sessionId, owner, created.code)).toEqual({ ok: true, docVersion: 1 });
    expect(runtime.getSession(created.sessionId, owner)?.docVersion).toBe(1);
  });

  it('restores verified code, mastery and ledger across a new runtime instance and rejects malformed snapshots', async () => {
    let persisted: unknown = null;
    const first = new AgentRuntime(async () => output('hi'), (snapshot) => { persisted = snapshot; });
    const session = first.createSession(owner);
    first.submitCode(session.sessionId, owner, session.code.replace('Hello', 'hi'));
    const ran = await first.run(session.sessionId, owner, 2);
    expect(ran.ok).toBe(true);
    expect(first.requestCompletion(session.sessionId, owner).accepted).toBe(false);
    persisted = first.snapshot();
    const second = new AgentRuntime(async () => output('should not run'));
    expect(second.restore(persisted)).toBe(1);
    const resumed = second.getSession(session.sessionId, owner);
    expect(resumed).toMatchObject({ docVersion: 2, code: session.code.replace('Hello', 'hi'), completed: false });
    expect(resumed?.goals.find((goal) => goal.id === 'print.text')).toMatchObject({ mastered: true });
    expect(second.restore({ version: 1, sessions: [{ id: 'forged' }] })).toBe(0);
    expect(second.restore({ version: 999, sessions: [] })).toBe(0);
  });
});
