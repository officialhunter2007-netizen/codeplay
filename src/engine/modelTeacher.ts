import { telemetrySessionId } from './telemetry';
import type { LessonProgress, LessonView, LessonWatchKind } from '../lesson/firstWordLesson';
import type { VariablesProgress, VariablesTurn } from '../lesson/variablesLesson';
import type { Challenge, ExecutionResult, Scene } from '../types/scene';

export interface ModelTeacherAction {
  type: string;
  [key: string]: unknown;
}

export interface ModelTeacherState {
  code: string;
  numberedCode: string;
  execution: {
    ok: boolean;
    stdout: string;
    stderr: string;
    compileOutput: string;
    exitCode: number | null;
    timedOut: boolean;
  } | null;
  attempts: number;
  level?: string;
  studentName?: string;
  editable: boolean;
  stage?: number;
  tourStep?: number;
  ui?: { nextAvailable?: boolean; questionInput?: boolean; viewport?: string };
  lastActions?: string[];
}

export interface ModelTeacherHistoryEntry {
  role: 'teacher' | 'student';
  text: string;
}

export interface ModelTeacherRequest {
  trigger: 'start' | 'run' | 'question' | 'hint' | 'help' | 'next' | 'answer' | 'consent' | 'decline' | 'watch';
  question?: string;
  watch?: LessonWatchKind;
  previousCode?: string;
  challengeBrief: Record<string, unknown>;
  state: ModelTeacherState;
  history: ModelTeacherHistoryEntry[];
  lesson?: LessonProgress | VariablesProgress | null;
  answer?: { questionId: string; optionId: string };
}

export interface ModelTeacherResponse {
  message: string;
  emotion: string;
  actions: ModelTeacherAction[];
  usage?: { durationMs: number; inputTokens: number; outputTokens: number };
  nextReady?: boolean;
  fallback?: boolean;
  silent?: boolean;
  lesson?: LessonView | VariablesTurn['lesson'];
}

function summarizeCheck(condition: unknown, depth = 0): unknown {
  if (!condition || typeof condition !== 'object' || depth > 5) return undefined;
  const raw = condition as Record<string, unknown>;
  const type = typeof raw.type === 'string' ? raw.type : '';
  if (!type) return undefined;
  if (type === 'all' || type === 'any') {
    const children = Array.isArray(raw.conditions) ? raw.conditions.slice(0, 12).map((child) => summarizeCheck(child, depth + 1)).filter(Boolean) : [];
    return { type, conditions: children };
  }
  if (type === 'not') return { type, condition: summarizeCheck(raw.condition, depth + 1) };
  if (type === 'custom_tests' || type === 'behaves_like' || type === 'mutate_and_run') {
    const tests = Array.isArray(raw.tests) ? raw.tests : [];
    return {
      type,
      tests: tests.slice(0, 24).map((test) => {
        const item = test && typeof test === 'object' ? test as Record<string, unknown> : {};
        return {
          ...(typeof item.input === 'string' ? { input: item.input.slice(0, 160) } : {}),
          ...(typeof item.expected === 'string' ? { expected: item.expected.slice(0, 200) } : {}),
          ...(typeof item.hidden === 'boolean' ? { hidden: item.hidden } : {}),
        };
      }),
    };
  }
  const summary: Record<string, unknown> = { type };
  for (const key of ['value', 'values', 'pattern', 'count', 'rule', 'name', 'min', 'max', 'time_sec']) {
    if (raw[key] !== undefined) {
      const value = raw[key];
      summary[key] = typeof value === 'string' ? value.slice(0, 240) : Array.isArray(value) ? value.slice(0, 12).map((entry) => typeof entry === 'string' ? entry.slice(0, 160) : entry) : value;
    }
  }
  return summary;
}

export function buildModelChallengeBrief(challenge: Challenge, starterCode: string, language: string): Record<string, unknown> {
  // التحدي الأول يديره مدير المراحل؛ لا تُرسل المشاهد القديمة المتعارضة معه.
  if (challenge.id === 'first-word' || (challenge.id === 'variables' && language !== 'python')) return { language, id: challenge.id, title: challenge.title };
  return {
    language,
    id: challenge.id,
    number: challenge.number,
    title: challenge.title,
    description: challenge.description ?? '',
    learningGoal: challenge.learn ?? '',
    starterCode,
    scenes: challenge.scenes.slice(0, 24).map((scene: Scene, index: number) => ({
      order: index + 1,
      id: scene.id,
      title: scene.title ?? '',
      goal: scene.goal ?? '',
      notes: scene.steps.flatMap((step) => {
        if ('say' in step) return [step.say];
        if ('give_task' in step) return [step.give_task.text];
        if ('wait_for' in step) return [...(step.wait_for.hints ?? []), ...(step.wait_for.check ? [`شرط مرجعي: ${JSON.stringify(summarizeCheck(step.wait_for.check))}`] : [])];
        return [];
      }).slice(0, 8).map((item) => item.slice(0, 600)),
    })),
  };
}

export async function driveModelTeacher(request: ModelTeacherRequest): Promise<ModelTeacherResponse> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch('/api/teacher/drive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-codeplay-session': telemetrySessionId() },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('model_teacher_unavailable');
    const data = await response.json() as Partial<ModelTeacherResponse>;
    if (data.silent) return { message: '', emotion: 'calm', actions: [], silent: true };
    const message = typeof data.message === 'string' ? data.message.trim() : '';
    if (!message) throw new Error('model_teacher_empty');
    return {
      message,
      emotion: typeof data.emotion === 'string' ? data.emotion : 'encouraging',
      actions: Array.isArray(data.actions) ? data.actions as ModelTeacherAction[] : [],
      nextReady: data.nextReady === true,
      ...(data.usage ? { usage: data.usage } : {}),
      ...(data.fallback ? { fallback: true } : {}),
      ...(data.lesson ? { lesson: data.lesson } : {}),
    };
  } catch {
    return {
      message: 'لحظة انقطاع قصيرة في الاتصال بالمعلم. حاول إرسال رسالتك أو تشغيل الكود مرة أخرى بعد قليل.',
      emotion: 'empathetic',
      actions: [],
      nextReady: false,
      fallback: true,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}
