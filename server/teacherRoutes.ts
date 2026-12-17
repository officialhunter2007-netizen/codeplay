import type { FastifyInstance } from 'fastify';
import type { CodeRange, ExecutionResult } from '../src/types/scene';
import { fixVerifier } from './fixVerifier';
import { explainWithModel } from './modelExplainer';
import { buildHiddenPlan, revealHiddenFix, type HiddenEdit } from './hiddenFixer';
import { flagsStore } from './flags';
import { sessionIdFromRequest } from './sessionLog';
import { requestTeacherModel } from './modelProfiles';

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}
function rangeOf(value: unknown): CodeRange | null {
  const range = record(value);
  if (!Number.isInteger(range.line) || !Number.isInteger(range.from) || !Number.isInteger(range.to)) return null;
  return {
    line: Number(range.line), from: Number(range.from), to: Number(range.to),
    ...(Number.isInteger(range.endLine) ? { endLine: Number(range.endLine) } : {}),
  };
}
function resultOf(value: unknown): ExecutionResult | null {
  if (!value || typeof value !== 'object') return null;
  const result = record(value);
  return {
    ok: result.ok === true,
    stdout: text(result.stdout, 12_000), stderr: text(result.stderr, 12_000), compileOutput: text(result.compileOutput, 12_000),
    exitCode: typeof result.exitCode === 'number' ? result.exitCode : null,
    timedOut: result.timedOut === true,
    durationMs: Number(result.durationMs) || 0,
    signal: typeof result.signal === 'string' ? result.signal as NodeJS.Signals : null,
  };
}

export async function registerTeacherRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/teacher/verify-fix', { config: { rateLimit: { max: 45, timeWindow: '1 minute' } } }, async (request, reply) => {
    const body = record(request.body);
    const session = sessionIdFromRequest(request, body);
    if (!flagsStore.evaluate(session).flags.FIX_COMPILE_VERIFY) return { accepted: false, disabled: true };
    const code = text(body.code, 50_000);
    const range = rangeOf(body.range);
    if (!code || !range) return reply.code(400).send({ accepted: false, error: 'invalid_fix' });
    return fixVerifier.verify({
      code, range,
      replacement: text(body.replacement, 500),
      rootErrorId: text(body.rootErrorId, 80),
      rootErrorLine: typeof body.rootErrorLine === 'number' ? body.rootErrorLine : null,
    });
  });

  app.post('/api/teacher/explain', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request, reply) => {
    const body = record(request.body);
    const session = sessionIdFromRequest(request, body);
    const code = text(body.code, 50_000);
    if (!code) return reply.code(400).send({ error: 'code_required' });
    if (!flagsStore.evaluate(session).flags.MODEL_EXPLAINER) {
      return { source: 'fallback', disabled: true };
    }
    const level = body.level === 2 || body.level === 3 ? body.level : 1;
    return explainWithModel({
      code,
      result: resultOf(body.result),
      level,
      fixAllowed: body.fixAllowed === true,
      localCandidate: record(body.localCandidate).id ? {
        id: text(record(body.localCandidate).id, 80),
        line: Number(record(body.localCandidate).line) || 1,
        range: rangeOf(record(body.localCandidate).range) ?? undefined,
      } : undefined,
    });
  });

  app.post('/api/teacher/hidden-fix', { config: { rateLimit: { max: 15, timeWindow: '1 minute' } } }, async (request, reply) => {
    const body = record(request.body);
    const session = sessionIdFromRequest(request, body);
    if (!flagsStore.evaluate(session).flags.HIDDEN_FIX) return { accepted: false, disabled: true };
    const code = text(body.code, 50_000);
    if (!code) return reply.code(400).send({ accepted: false, error: 'code_required' });
    const input = {
      code,
      result: resultOf(body.result),
      goal: text(body.goal, 400),
      studentLevel: ['struggling', 'steady', 'flying'].includes(String(body.studentLevel)) ? body.studentLevel as 'struggling' | 'steady' | 'flying' : 'steady' as const,
    };
    const deterministic = await buildHiddenPlan(input);
    if (deterministic.accepted) return deterministic;
    let edits: HiddenEdit[] | undefined;
    if (process.env.AI_MOCK !== 'true' && process.env.DEEPSEEK_API_KEY) {
      try {
        const response = await requestTeacherModel(
          'أنت محلل C++ يقترح أقل تعديلات لجعل الكود يترجم. أعد JSON فقط: {"edits":[{"line":5,"from":1,"to":1,"replacement":"..."}],"ambiguities":[]}. لا تغيّر أي نص عربي داخل علامات التنصيص.',
          `<student_data>${JSON.stringify({ code, goal: input.goal })}</student_data>`,
        );
        const parsed = JSON.parse(response.text) as { edits?: HiddenEdit[] };
        if (Array.isArray(parsed.edits)) edits = parsed.edits.slice(0, 8);
      } catch {
        edits = undefined;
      }
    }
    return edits ? buildHiddenPlan(input, edits) : deterministic;
  });

  app.post('/api/teacher/hidden-fix/reveal', async (request, reply) => {
    const body = record(request.body);
    const session = sessionIdFromRequest(request, body);
    if (!flagsStore.evaluate(session).flags.HIDDEN_FIX) return reply.code(403).send({ error: 'disabled' });
    const edit = revealHiddenFix(text(body.planToken, 80), text(body.issueId, 80), Number(body.level), body.consent === true);
    if (!edit) return { fix: null };
    return { fix: { line: edit.line, from: edit.from, to: edit.to, replacement: edit.replacement, errorId: edit.errorId } };
  });
}
