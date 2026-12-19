import type { FastifyInstance } from 'fastify';
import type { CodeRange, ExecutionResult } from '../src/types/scene';
import type { ChallengeContext } from '../src/teacher/ChallengeContext';
import { fixVerifier } from './fixVerifier';
import { explainWithModel } from './modelExplainer';
import { revealHiddenFix } from './hiddenFixer';
import { diagnoseHiddenFix } from './modelFirstDiagnosis';
import { flagsStore } from './flags';
import { logSessionEvent, sessionIdFromRequest } from './sessionLog';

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
function stringsOf(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.slice(0, maxLength));
}
function challengeContextOf(value: unknown): ChallengeContext | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const context = record(value);
  const challengeId = text(context.challengeId, 80);
  const challengeTitle = text(context.challengeTitle, 200);
  const sceneId = text(context.sceneId, 80);
  if (!challengeId && !challengeTitle && !sceneId) return undefined;
  const challengeNumber = typeof context.challengeNumber === 'number' && Number.isFinite(context.challengeNumber) ? context.challengeNumber : undefined;
  const sceneIndex = typeof context.sceneIndex === 'number' && Number.isFinite(context.sceneIndex) ? context.sceneIndex : undefined;
  const sceneCount = typeof context.sceneCount === 'number' && Number.isFinite(context.sceneCount) ? context.sceneCount : undefined;
  const optional = (key: string, max: number): string | undefined => {
    const valueText = text(context[key], max);
    return valueText ? valueText : undefined;
  };
  const expectedOutput = optional('expectedOutput', 4000);
  const challengeDescription = optional('challengeDescription', 400);
  const studentName = optional('studentName', 40);
  const concepts = optional('concepts', 400);
  const sceneTitle = optional('sceneTitle', 200);
  const sceneGoal = optional('sceneGoal', 400);
  const taskText = optional('taskText', 500);
  const sceneBrief = optional('sceneBrief', 700);
  return {
    challengeId,
    ...(challengeNumber !== undefined ? { challengeNumber } : {}),
    challengeTitle,
    ...(studentName ? { studentName } : {}),
    ...(challengeDescription ? { challengeDescription } : {}),
    ...(concepts ? { concepts } : {}),
    sceneId,
    ...(sceneIndex !== undefined ? { sceneIndex } : {}),
    ...(sceneCount !== undefined ? { sceneCount } : {}),
    ...(sceneTitle ? { sceneTitle } : {}),
    ...(sceneGoal ? { sceneGoal } : {}),
    ...(taskText ? { taskText } : {}),
    ...(sceneBrief ? { sceneBrief } : {}),
    hints: stringsOf(context.hints, 6, 300),
    ...(expectedOutput !== undefined ? { expectedOutput } : {}),
    forbiddenOutputs: stringsOf(context.forbiddenOutputs, 4, 200),
    successCriteria: stringsOf(context.successCriteria, 10, 300),
    targetLiterals: stringsOf(context.targetLiterals, 8, 200),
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
    const flags = flagsStore.evaluate(session).flags;
    if (!flags.HIDDEN_FIX && !flags.MODEL_FIRST) return { accepted: false, disabled: true };
    const code = text(body.code, 50_000);
    if (!code) return reply.code(400).send({ accepted: false, error: 'code_required' });
    const challengeContext = challengeContextOf(body.challengeContext);
    const input = {
      code,
      result: resultOf(body.result),
      goal: text(body.goal, 400),
      studentLevel: ['struggling', 'steady', 'flying'].includes(String(body.studentLevel)) ? body.studentLevel as 'struggling' | 'steady' | 'flying' : 'steady' as const,
      ...(typeof body.expectedOutput === 'string' ? { expectedOutput: text(body.expectedOutput, 12_000) } : {}),
      ...(typeof body.checkPassed === 'boolean' ? { checkPassed: body.checkPassed } : {}),
      ...(challengeContext ? { challengeContext } : {}),
    };
    const response = await diagnoseHiddenFix(input, {
      modelFirst: flags.MODEL_FIRST,
      allowModel: process.env.AI_MOCK !== 'true' && Boolean(process.env.DEEPSEEK_API_KEY),
    });
    logSessionEvent(session, 'teacher.hidden_plan', {
      source: response.source,
      accepted: response.accepted,
      errorCount: response.plan?.totalCount ?? response.remainingDiagnostics?.length ?? 0,
      editCount: response.edits?.length ?? 0,
      rounds: response.rounds,
      ...(response.usage ? {
        usageInput: response.usage.input,
        usageOutput: response.usage.output,
        usageDurationMs: response.usage.durationMs,
      } : {}),
      ...(response.modelFirst?.fallbackReason ? { fallbackReason: response.modelFirst.fallbackReason } : {}),
      ...(response.modelFirst?.modelErrors !== undefined ? { modelErrors: response.modelFirst.modelErrors } : {}),
      ...(response.modelFirst?.rejectedFixes !== undefined ? { rejectedFixes: response.modelFirst.rejectedFixes } : {}),
      ...(response.truncatedErrors ? { truncatedErrors: response.truncatedErrors } : {}),
    }, 'server');
    return response;
  });

  app.post('/api/teacher/hidden-fix/reveal', async (request, reply) => {
    const body = record(request.body);
    const session = sessionIdFromRequest(request, body);
    const flags = flagsStore.evaluate(session).flags;
    if (!flags.HIDDEN_FIX && !flags.MODEL_FIRST) return reply.code(403).send({ error: 'disabled' });
    const edit = revealHiddenFix(text(body.planToken, 80), text(body.issueId, 80), Number(body.level), body.consent === true);
    if (!edit) return { fix: null };
    return { fix: { line: edit.line, from: edit.from, to: edit.to, replacement: edit.replacement, errorId: edit.errorId } };
  });
}
