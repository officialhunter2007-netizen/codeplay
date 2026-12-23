import { describe, expect, it } from 'vitest';
import { AgentRuntime, type AgentExecution, type AgentLessonSpec } from '../../server/agentRuntime';
import { AGENT_MVP_TOOLS, runAgentLoop, type AgentModelStep } from '../../server/agentLoop';
import { parseAgentModelOutput } from '../../server/agentModel';

const owner = 'agent-loop-owner';
const output = (stdout: string, ok = true): AgentExecution => ({ ok, stdout, stderr: '', compileOutput: '', exitCode: ok ? 0 : 1, timedOut: false, durationMs: 1 });
const runtimeWith = (stdout: string) => new AgentRuntime(async () => output(stdout));
function runtime() { const rt = runtimeWith('Hello'); return { rt, session: rt.createSession(owner) }; }

describe('bounded, typed and truthful Amr tool loop', () => {
  it('parses only the six declared model tools, discards raw code mutation attempts and tolerates fenced JSON', () => {
    const raw = JSON.stringify({ say: 'انظر إلى الناتج.', calls: [{ id: 'c1', name: 'focus', args: { target: 'output' } }, { id: 'bad', name: 'write_code', args: { text: 'complete solution' } }, { id: 'bad2', name: 'deleteRange', args: {} }] });
    expect(parseAgentModelOutput('```json\n' + raw + '\n```')).toEqual({ say: 'انظر إلى الناتج.', calls: [{ id: 'c1', name: 'focus', args: { target: 'output' } }] });
    expect(parseAgentModelOutput('not json')).toBeNull();
    expect(parseAgentModelOutput('{"say":"hello","calls":[]}')?.calls).toEqual([]);
  });
  it('exposes only the six MVP tools with explicit trust boundaries and no raw code mutation', () => {
    expect(AGENT_MVP_TOOLS.map((tool) => tool.name)).toEqual(['focus', 'ask_card', 'show_example', 'propose_edit', 'verify_goal', 'request_completion']);
    expect(AGENT_MVP_TOOLS.filter((tool) => tool.side === 'client').map((tool) => tool.name)).toEqual(['focus', 'ask_card', 'show_example', 'propose_edit']);
    expect(AGENT_MVP_TOOLS.find((tool) => tool.name === 'propose_edit')?.permission).toBe('consent');
    expect(AGENT_MVP_TOOLS.some((tool) => ['write_code', 'edit_code', 'setCode', 'deleteRange', 'complete_lesson', 'set_stage'].includes(tool.name))).toBe(false);
  });

  it('returns immediately for a purely conversational reply without burning tool steps', async () => {
    const { rt, session } = runtime();
    const reply = await runAgentLoop({ runtime: rt, sessionId: session.sessionId, ownerKey: owner, modelStep: async () => ({ say: 'أهلًا بك يا صديقي.' }) });
    expect(reply).toMatchObject({ ok: true, steps: 1, say: ['أهلًا بك يا صديقي.'], pendingClientCalls: [], results: [] });
  });

  it('emits a client tool as pending with NO fabricated success, retains its callId, and resumes only with the real UI result', async () => {
    const { rt, session } = runtime();
    const steps: AgentModelStep[] = [
      async () => ({ say: 'انظر إلى السطر الخامس.', calls: [{ id: 'call-1', name: 'focus', args: { target: 'line', line: 5 } }] }),
      async (ctx) => { expect(ctx.transcript.some((e) => e.role === 'tool' && e.callId === 'call-1' && e.result?.ok === true)).toBe(true); return { say: 'أحسنت.' }; },
    ];
    const first = await runAgentLoop({ runtime: rt, sessionId: session.sessionId, ownerKey: owner, modelStep: steps[0] });
    expect(first).toMatchObject({ ok: true, pendingClientCalls: [{ id: 'call-1', name: 'focus' }], results: [], steps: 1 });
    expect(first.transcript.some((entry) => entry.role === 'tool')).toBe(false);
    const resumed = await runAgentLoop({ runtime: rt, sessionId: session.sessionId, ownerKey: owner, modelStep: steps[1], previousTranscript: first.transcript, clientResults: [{ callId: 'call-1', ok: true, data: { focused: true } }] });
    expect(resumed).toMatchObject({ ok: true, say: ['أحسنت.'], pendingClientCalls: [], steps: 1 });
  });

  it('does not apply propose_edit without explicit student consent and feeds NEEDS_CONSENT back to the model', async () => {
    const { rt, session } = runtime();
    const transcript=await runAgentLoop({ runtime:rt,sessionId:session.sessionId,ownerKey:owner,modelStep:async()=>({ calls:[{id:'edit-1',name:'propose_edit',args:{baseVersion:1,changes:[]}}] }) });
    expect(transcript.results[0]).toMatchObject({ ok: false, error: { code: 'NEEDS_CONSENT', retryable: true } });
    expect(transcript.pendingClientCalls).toEqual([]);
  });

  it('returns a structured error for an unknown tool and lets the model correct itself with the same call id', async () => {
    const { rt, session } = runtime();
    let seen = 0;
    const out = await runAgentLoop({ runtime: rt, sessionId: session.sessionId, ownerKey: owner, modelStep: async (ctx) => {
      if (seen++ === 0) return { calls: [{ id: 'bad-1', name: 'write_code', args: {} }] };
      const tool = ctx.transcript.find((entry) => entry.role === 'tool')?.result;
      expect(tool).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
      return { say: 'لن أغيّر كودك؛ سألتك سؤالًا بدلًا من ذلك.', calls: [{ id: 'card-1', name: 'ask_card', args: { prompt: 'ماذا تتوقع؟' } }] };
    } });
    expect(out.ok).toBe(true);
    expect(out.pendingClientCalls.map((call) => call.name)).toEqual(['ask_card']);
    expect(out.results[0]).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
  });

  it('caps the loop at three model steps and reports STEP_BUDGET', async () => {
    const { rt, session } = runtime();
    let calls = 0;
    const out = await runAgentLoop({ runtime: rt, sessionId: session.sessionId, ownerKey: owner, modelStep: async () => { calls += 1; return { calls: [{ id: `v-${calls}`, name: 'verify_goal', args: {} }] }; } });
    expect(calls).toBe(3);
    expect(out).toMatchObject({ ok: false, steps: 3, error: { code: 'STEP_BUDGET' } });
    expect(out.results).toHaveLength(3);
    expect(out.say).toEqual([]);
  });

  it('does not execute a duplicate call id twice within one assistant message', async () => {
    const { rt, session } = runtime();
    let observed = 0;
    const out = await runAgentLoop({ runtime: rt, sessionId: session.sessionId, ownerKey: owner, modelStep: async (ctx) => {
      if (observed++ > 0) return { say: 'تم.' };
      expect(ctx.transcript.some((entry) => entry.result && !entry.result.ok && entry.result.error.code === 'DUPLICATE_CALL_ID')).toBe(false);
      return { calls: [{ id: 'save-1', name: 'verify_goal', args: {} }, { id: 'save-1', name: 'request_completion', args: {} }] };
    } });
    expect(out.results[0]).toMatchObject({ callId: 'save-1', ok: true });
    expect(out.results[1]).toMatchObject({ callId: 'save-1', ok: false, error: { code: 'DUPLICATE_CALL_ID' } });
    expect(out.say).toEqual(['تم.']);
  });

  it('does not award completion when goals are unmastered; the engine explains what is missing', async () => {
    const { rt, session } = runtime();
    const out = await runAgentLoop({ runtime: rt, sessionId: session.sessionId, ownerKey: owner, modelStep: async () => ({ calls: [{ id: 'done-1', name: 'request_completion', args: {} }] }) });
    expect(out.results[0]).toMatchObject({ ok: true, data: { accepted: false } });
    expect(rt.getSession(session.sessionId, owner)?.completed).toBe(false);
  });

  it('completes only after server-executed evidence masters all goals, and records the completion in the ledger', async () => {
    const spec: AgentLessonSpec = { id: 'test', release: 'test', starterCode: 'cout << "Hello";', goals: [{ id: 'g1', title: 'Change output', check: { kind: 'stdout_differs', from: 'Hello' } }] };
    const rt = new AgentRuntime(async () => output('hi')); const s = rt.createSession(owner, spec);
    const saved = rt.submitCode(s.sessionId, owner, 'cout << "hi";'); if (!saved.ok) throw new Error(saved.code);
    rt.submitCode(s.sessionId, owner, 'cout << "hi";');
    const ran = await rt.run(s.sessionId, owner, saved.docVersion); expect(ran.ok).toBe(true);
    let steps = 0;
    const out = await runAgentLoop({ runtime: rt, sessionId: s.sessionId, ownerKey: owner, modelStep: async () => { steps += 1; if (steps === 1) return { calls: [{ id: 'verify', name: 'verify_goal', args: { goalId: 'g1' } }] }; return { say: 'أحسنت، تحقق الهدف.', calls: [{ id: 'complete', name: 'request_completion', args: {} }] }; } });
    expect(out.results[0]).toMatchObject({ ok: true, data: { mastered: true } });
    expect(out.results[1]).toMatchObject({ ok: true, data: { accepted: true } });
    expect(rt.getSession(s.sessionId, owner)?.completed).toBe(true);
    expect(rt.getSession(s.sessionId, owner)?.ledger.at(-1)?.type).toBe('completion');
  });

  it('never turns a failed executor result into evidence, and reports model transport failures without role confusion', async () => {
    const rt = runtimeWith('Hello'); const s = rt.createSession(owner);
    const network = await runAgentLoop({ runtime: rt, sessionId: s.sessionId, ownerKey: owner, modelStep: async () => { throw new Error('timeout'); } });
    expect(network).toMatchObject({ ok: false, steps: 1, error: { code: 'MODEL_ERROR' } });
    expect(network.results).toEqual([]);
    const unauthorized = await runAgentLoop({ runtime: rt, sessionId: s.sessionId, ownerKey: 'someone-else', modelStep: async () => ({ say: 'forged' }) });
    expect(unauthorized.ok).toBe(false);
    expect(unauthorized.say).toEqual([]);
  });
});
