/** Typed, bounded tool loop for the opt-in Amr agent pilot. Pure core: model transport and UI bridge are adapters. */
import type { AgentRuntime } from './agentRuntime';

export type AgentErrorCode = 'NOT_FOUND' | 'NOT_ALLOWED' | 'NEEDS_CONSENT' | 'BUSY' | 'BUDGET' | 'TIMEOUT' | 'INVALID_ARGS' | 'STALE_STATE' | 'DUPLICATE_CALL_ID';
export type AgentToolError = { code: AgentErrorCode; hint: string; retryable: boolean };
export type AgentToolResult = { callId: string; ok: true; data?: unknown } | { callId: string; ok: false; error: AgentToolError };
export interface AgentToolCall { id: string; name: string; args?: Record<string, unknown> }
export interface AgentModelOutput { say?: string; calls?: AgentToolCall[]; waitFor?: string }
export interface AgentContext { sessionId: string; ownerKey: string; transcript: Array<{ role: 'assistant' | 'tool'; text?: string; calls?: AgentToolCall[]; callId?: string; result?: AgentToolResult }>; availableTools: string[]; remainingSteps: number }
export type AgentModelStep = (context: AgentContext) => Promise<AgentModelOutput>;

interface ServerTool {
  name: string; description: string; permission: 'free' | 'engine-only'; returnsEvidence: boolean;
  execute(args: Record<string, unknown>, ctx: { sessionId: string; ownerKey: string }): Promise<{ ok: true; data?: unknown } | { ok: false; error: AgentToolError }>;
}
export interface AgentToolSpec { name: string; description: string; permission: 'free' | 'consent' | 'engine-only'; returnsEvidence: boolean; side: 'server' | 'client' }

/** The only six tools exposed to the first agent MVP. Raw editor mutation is deliberately absent. */
export const AGENT_MVP_TOOLS: AgentToolSpec[] = [
  { name: 'focus', description: 'وجّه انتباه الطالب إلى عنصر أو كود أو ناتج واحد؛ لا يغيّر الكود.', permission: 'free', returnsEvidence: false, side: 'client' },
  { name: 'ask_card', description: 'اعرض سؤال اختيار من متعدد أو توقعًا، ثم انتظر اختيار الطالب.', permission: 'free', returnsEvidence: false, side: 'client' },
  { name: 'show_example', description: 'اعرض مثالًا في منطقة منفصلة دون لمس كود الطالب؛ يعيد نتيجة التشغيل الحقيقية.', permission: 'free', returnsEvidence: true, side: 'client' },
  { name: 'propose_edit', description: 'اقترح تعديلًا محددًا يوافق عليه الطالب؛ لا يطبّق شيئًا قبل موافقته.', permission: 'consent', returnsEvidence: true, side: 'client' },
  { name: 'verify_goal', description: 'اقرأ دليل المحرك الحالي عن الهدف النشط؛ نتيجة القراءة فقط.', permission: 'free', returnsEvidence: true, side: 'server' },
  { name: 'request_completion', description: 'اطلب من المحرك التحقق من كل الأهداف وإكمال الدرس؛ المحرك يقبل أو يرفض بسبب.', permission: 'free', returnsEvidence: true, side: 'server' },
];
export const CLIENT_TOOL_NAMES = new Set(AGENT_MVP_TOOLS.filter((tool) => tool.side === 'client').map((tool) => tool.name));

const invalid = (callId: string, hint: string): AgentToolResult => ({ callId, ok: false, error: { code: 'INVALID_ARGS', hint, retryable: true } });

/** Server truth tools are generated from the same registry the model is shown. */
export function createServerTools(runtime: AgentRuntime): Map<string, ServerTool> {
  return new Map<string, ServerTool>([
    ['verify_goal', {
      name: 'verify_goal', description: AGENT_MVP_TOOLS[4].description, permission: 'free', returnsEvidence: true,
      async execute(args, ctx) {
        const view = runtime.getSession(ctx.sessionId, ctx.ownerKey);
        if (!view) return { ok: false, error: { code: 'NOT_FOUND', hint: 'الجلسة غير موجودة.', retryable: false } };
        const wanted = typeof args.goalId === 'string' ? args.goalId : view.activeGoalId;
        const goal = view.goals.find((item) => item.id === wanted);
        if (!goal) return { ok: false, error: { code: 'NOT_FOUND', hint: 'لا يوجد هدف بهذا المعرّف.', retryable: false } };
        return { ok: true, data: { id: goal.id, title: goal.title, mastered: goal.mastered, metOnLastRun: goal.metOnLastRun ?? null, why: goal.why ?? 'لا يوجد تشغيل بعد.', evidenceId: goal.evidenceId ?? null } };
      },
    }],
    ['request_completion', {
      name: 'request_completion', description: AGENT_MVP_TOOLS[5].description, permission: 'free', returnsEvidence: true,
      async execute(_args, ctx) { return { ok: true, data: runtime.requestCompletion(ctx.sessionId, ctx.ownerKey) }; },
    }],
  ]);
}

export interface AgentLoopResult { ok: boolean; say: string[]; pendingClientCalls: AgentToolCall[]; results: AgentToolResult[]; steps: number; transcript: AgentContext['transcript']; error?: { code: 'MODEL_ERROR' | 'STEP_BUDGET'; hint: string } }
export type AgentLoopEvent = (event: { type: 'say'; text: string } | { type: 'tool_result'; result: AgentToolResult } | { type: 'step'; index: number }) => void;

/**
 * Hard cap three model steps, idempotent call ids, truthful results. A client
 * tool is yielded exactly as requested and has NO success result yet; the
 * caller must execute it in the browser and resume with the real result.
 */
export async function runAgentLoop(input: {
  runtime: AgentRuntime; sessionId: string; ownerKey: string; modelStep: AgentModelStep;
  clientResults?: AgentToolResult[]; previousTranscript?: AgentContext['transcript']; onEvent?: AgentLoopEvent;
}): Promise<AgentLoopResult> {
  const { runtime, sessionId, ownerKey, modelStep } = input;
  if (!runtime.getSession(sessionId, ownerKey)) return { ok: false, say: [], pendingClientCalls: [], results: [], steps: 0, transcript: [], error: { code: 'MODEL_ERROR', hint: 'الجلسة غير موجودة.' } };
  const serverTools = createServerTools(runtime);
  const transcript = [...(input.previousTranscript ?? [])];
  const results: AgentToolResult[] = [];
  const executed = new Map<string, AgentToolResult>();
  const seenIds = new Set<string>();
  if (input.clientResults) {
    for (const result of input.clientResults) {
      const call = [...transcript].reverse().find((entry) => entry.role === 'tool' && entry.callId === result.callId);
      if (call) continue; // Already recorded; never award twice.
      transcript.push({ role: 'tool', callId: result.callId, result });
      executed.set(result.callId, result);
      seenIds.add(result.callId);
      results.push(result);
      input.onEvent?.({ type: 'tool_result', result });
    }
  }
  const say: string[] = [];
  for (let index = 0; index < 3; index += 1) {
    input.onEvent?.({ type: 'step', index });
    let out: AgentModelOutput;
    try { out = await modelStep({ sessionId, ownerKey, transcript: [...transcript], availableTools: [...serverTools.keys()], remainingSteps: 3 - index }); }
    catch { return { ok: false, say, pendingClientCalls: [], results, steps: index + 1, transcript, error: { code: 'MODEL_ERROR', hint: 'تعذر استدعاء النموذج.' } }; }
    if (out.say?.trim()) { say.push(out.say.trim()); transcript.push({ role: 'assistant', text: out.say.trim() }); input.onEvent?.({ type: 'say', text: out.say.trim() }); }
    const calls = Array.isArray(out.calls) ? out.calls : [];
    if (calls.length === 0) return { ok: true, say, pendingClientCalls: [], results, steps: index + 1, transcript };
    transcript.push({ role: 'assistant', calls });
    const clientCalls: AgentToolCall[] = [];
    let shouldObserve = false;
    for (const call of calls) {
      if (!call || typeof call.id !== 'string' || !call.id.trim() || typeof call.name !== 'string') continue;
      if (seenIds.has(call.id)) {
        const result: AgentToolResult = { callId: call.id, ok: false, error: { code: 'DUPLICATE_CALL_ID', hint: 'استُخدم هذا المعرّف سابقًا؛ لا تنفّذ الأداة مرتين.', retryable: true } };
        results.push(result); transcript.push({ role: 'tool', callId: call.id, result }); input.onEvent?.({ type: 'tool_result', result }); shouldObserve = true; continue;
      }
      seenIds.add(call.id);
      const args = call.args && typeof call.args === 'object' ? call.args : {};
      if (CLIENT_TOOL_NAMES.has(call.name)) {
        // Be honest about permissions to the model itself; final authorization still belongs to the UI bridge.
        if (call.name === 'propose_edit' && args.consent !== true) {
          const result: AgentToolResult = { callId: call.id, ok: false, error: { code: 'NEEDS_CONSENT', hint: 'اطلب موافقة الطالب أولًا ثم أعد المحاولة مع consent:true.', retryable: true } };
          results.push(result); transcript.push({ role: 'tool', callId: call.id, result }); executed.set(call.id, result); input.onEvent?.({ type: 'tool_result', result }); shouldObserve = true; continue;
        }
        clientCalls.push({ id: call.id, name: call.name, args });
        continue; // no fabricated success; UI bridge must execute and report.
      }
      const tool = serverTools.get(call.name);
      let result: AgentToolResult;
      if (!tool) result = { callId: call.id, ok: false, error: { code: 'NOT_FOUND', hint: 'الأداة غير متاحة في هذا الإصدار.', retryable: false } };
      else if (tool.name === 'verify_goal' && args.goalId !== undefined && typeof args.goalId !== 'string') result = invalid(call.id, 'goalId يجب أن يكون نصًا.');
      else {
        try { const r = await tool.execute(args, { sessionId, ownerKey }); result = r.ok ? { callId: call.id, ok: true, data: r.data } : { callId: call.id, ok: false, error: r.error }; }
        catch { result = { callId: call.id, ok: false, error: { code: 'TIMEOUT', hint: 'فشل تنفيذ الأداة؛ أعد المحاولة أو تابع بالكلام.', retryable: true } }; }
      }
      results.push(result); executed.set(call.id, result); transcript.push({ role: 'tool', callId: call.id, result }); input.onEvent?.({ type: 'tool_result', result });
      if (!result.ok || tool?.returnsEvidence === true) shouldObserve = true;
    }
    if (clientCalls.length > 0) return { ok: true, say, pendingClientCalls: clientCalls, results, steps: index + 1, transcript };
    if (!shouldObserve) return { ok: true, say, pendingClientCalls: [], results, steps: index + 1, transcript };
    if (index === 2) return { ok: false, say, pendingClientCalls: [], results, steps: 3, transcript, error: { code: 'STEP_BUDGET', hint: 'استُنفدت الخطوات الثلاث؛ أنهِ الدور وانتظر حدثًا جديدًا.' } };
  }
  return { ok: false, say, pendingClientCalls: [], results, steps: 3, transcript, error: { code: 'MODEL_ERROR', hint: 'تعذر إكمال الدور.' } };
}
