import type { Challenge, CheckCondition, Scene } from '../types/scene';

export interface ChallengeContext {
  challengeId: string;
  challengeNumber?: number;
  challengeTitle: string;
  challengeDescription?: string;
  studentName?: string;
  concepts?: string;
  sceneId: string;
  sceneIndex?: number;
  sceneCount?: number;
  sceneTitle?: string;
  sceneGoal?: string;
  taskText?: string;
  sceneBrief?: string;
  hints: string[];
  expectedOutput?: string;
  forbiddenOutputs: string[];
  successCriteria: string[];
  targetLiterals: string[];
}

interface CheckSummary {
  expectedOutput?: string;
  forbiddenOutputs: string[];
  criteria: string[];
}

const MAX_CRITERIA = 10;
const MAX_LITERALS = 8;
const MAX_HINTS = 6;
const MAX_TEXT = 700;

function clip(value: string, max = MAX_TEXT): string {
  const clean = value.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function pushUnique(target: string[], value: string, max: number): void {
  const clean = clip(value);
  if (!clean || target.includes(clean)) return;
  if (target.length < max) target.push(clean);
}

function literalValue(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const clean = value.trim();
  if (!clean || /\{\{[^}]*\}\}/.test(clean)) return undefined;
  return clean;
}

function summarizeCondition(condition: CheckCondition, sink: CheckSummary): void {
  switch (condition.type) {
    case 'output_equals':
    case 'output_equals_trim_end': {
      const value = literalValue(condition.value);
      if (value !== undefined) {
        sink.expectedOutput = value;
        pushUnique(sink.criteria, `يجب أن يكون الناتج مطابقاً لـ «${clip(value, 160)}»`, MAX_CRITERIA);
      }
      break;
    }
    case 'output_contains':
      pushUnique(sink.criteria, `يجب أن يحتوي الناتج على «${clip(condition.value, 160)}»`, MAX_CRITERIA);
      break;
    case 'output_contains_all':
      for (const value of condition.values) {
        pushUnique(sink.criteria, `يجب أن يحتوي الناتج على «${clip(value, 160)}»`, MAX_CRITERIA);
      }
      break;
    case 'output_matches_regex':
      pushUnique(sink.criteria, `يجب أن يطابق الناتج النمط ${clip(condition.pattern, 160)}`, MAX_CRITERIA);
      break;
    case 'code_contains':
      pushUnique(sink.criteria, `يجب أن يحتوي الكود على ${clip(condition.value, 160)}`, MAX_CRITERIA);
      break;
    case 'code_not_contains':
      pushUnique(sink.criteria, `يجب ألا يحتوي الكود على ${clip(condition.value, 160)}`, MAX_CRITERIA);
      break;
    case 'code_matches_regex':
      pushUnique(sink.criteria, `يجب أن يطابق الكود النمط ${clip(condition.pattern, 160)}`, MAX_CRITERIA);
      break;
    case 'ran_without_error':
      pushUnique(sink.criteria, 'يجب أن يعمل البرنامج دون أخطاء', MAX_CRITERIA);
      break;
    case 'has_compile_error':
      pushUnique(sink.criteria, 'المطلوب في هذه الخطوة إظهار خطأ ترجمة مقصود', MAX_CRITERIA);
      break;
    case 'code_changed':
      pushUnique(sink.criteria, 'يجب أن يغيّر الطالب الكود قبل التشغيل', MAX_CRITERIA);
      break;
    case 'code_changed_in_range':
      pushUnique(sink.criteria, 'يجب أن يعدّل الطالب المقطع المحدد من الكود', MAX_CRITERIA);
      break;
    case 'input_count':
      pushUnique(sink.criteria, `يجب إدخال ${condition.count} قيمة`, MAX_CRITERIA);
      break;
    case 'output_lines_at_least':
      pushUnique(sink.criteria, `يجب أن يطبع البرنامج ${condition.count} أسطر على الأقل`, MAX_CRITERIA);
      break;
    case 'custom_tests': {
      const hiddenCount = condition.tests.filter((test) => test.hidden).length;
      pushUnique(sink.criteria, `يجب اجتياز ${condition.tests.length} اختباراً${hiddenCount ? ` (منها ${hiddenCount} مخفي)` : ''}`, MAX_CRITERIA);
      if (sink.expectedOutput === undefined) {
        const sample = condition.tests.find((test) => !test.hidden);
        const expected = sample ? literalValue(sample.expected) : undefined;
        if (expected !== undefined) sink.expectedOutput = expected;
      }
      break;
    }
    case 'behaves_like':
    case 'mutate_and_run': {
      const count = condition.tests.length;
      pushUnique(sink.criteria, `يجب أن يتصرف البرنامج مثل الحل المرجعي في ${count} حالة`, MAX_CRITERIA);
      break;
    }
    case 'code_structure':
      pushUnique(sink.criteria, `يجب أن يستخدم الكود تركيب ${condition.rule}${condition.name ? ` (${condition.name})` : ''}`, MAX_CRITERIA);
      break;
    case 'all':
      for (const child of condition.conditions) summarizeCondition(child, sink);
      break;
    case 'any':
      pushUnique(sink.criteria, 'يكفي تحقق أحد شروط المهمة البديلة', MAX_CRITERIA);
      for (const child of condition.conditions) summarizeCondition(child, sink);
      break;
    case 'not':
      if (condition.condition.type === 'output_equals' || condition.condition.type === 'output_equals_trim_end') {
        const value = literalValue(condition.condition.value);
        if (value !== undefined) {
          pushUnique(sink.forbiddenOutputs, value, 4);
          pushUnique(sink.criteria, `يجب ألا يبقى الناتج «${clip(value, 160)}»`, MAX_CRITERIA);
        }
      } else {
        summarizeCondition(condition.condition, sink);
      }
      break;
  }
}

function collectQuotedLiterals(sources: Array<string | undefined>): string[] {
  const literals: string[] = [];
  for (const source of sources) {
    if (!source) continue;
    for (const match of source.matchAll(/[«"]([^»"\n]{1,120})[»"]/g)) {
      const value = literalValue(match[1]);
      if (value && !/^(?:cout|cin|endl|اسمك|السطر|الكود|الفاصلة|علامة)$/.test(value)) {
        pushUnique(literals, value, MAX_LITERALS);
      }
    }
  }
  return literals;
}

export function buildChallengeContext(args: {
  challenge: Challenge;
  scene: Scene;
  expectedOutput?: string;
  studentName?: string;
}): ChallengeContext {
  const { challenge, scene, expectedOutput, studentName } = args;
  const sanitizedStudentName = typeof studentName === 'string'
    ? clip(studentName.replace(/["\\\r\n]/g, ''), 40)
    : '';
  const cleanStudentName = sanitizedStudentName && sanitizedStudentName !== 'صديقي'
    ? sanitizedStudentName
    : '';
  const sceneIndex = challenge.scenes.findIndex((item) => item.id === scene.id);
  const says = scene.steps
    .filter((step): step is Extract<typeof step, { say: string }> => 'say' in step)
    .map((step) => clip(step.say, 300));
  const giveTask = scene.steps.find((step): step is Extract<typeof step, { give_task: { text: string } }> => 'give_task' in step);
  const hints: string[] = [];
  const summary: CheckSummary = { forbiddenOutputs: [], criteria: [] };
  for (const step of scene.steps) {
    if (!('wait_for' in step)) continue;
    for (const hint of step.wait_for.hints ?? []) pushUnique(hints, clip(hint, 300), MAX_HINTS);
    if (step.wait_for.check) summarizeCondition(step.wait_for.check, summary);
  }
  const lastSay = says.at(-1);
  const taskText = clip(giveTask?.give_task.text ?? lastSay ?? scene.goal ?? '', 500);
  const sceneBrief = clip(says.slice(-2).join(' '), 700);
  const expected = literalValue(expectedOutput) ?? summary.expectedOutput;
  const targetLiterals: string[] = [];
  if (expected) pushUnique(targetLiterals, expected, MAX_LITERALS);
  if (cleanStudentName) pushUnique(targetLiterals, cleanStudentName, MAX_LITERALS);
  for (const literal of collectQuotedLiterals([taskText, sceneBrief, ...hints])) {
    if (!summary.forbiddenOutputs.includes(literal)) pushUnique(targetLiterals, literal, MAX_LITERALS);
  }
  return {
    challengeId: challenge.id,
    ...(Number.isFinite(challenge.number) ? { challengeNumber: challenge.number } : {}),
    challengeTitle: clip(challenge.title, 200),
    ...(cleanStudentName ? { studentName: cleanStudentName } : {}),
    ...(challenge.description ? { challengeDescription: clip(challenge.description, 400) } : {}),
    ...(challenge.learn ? { concepts: clip(challenge.learn, 400) } : {}),
    sceneId: scene.id,
    ...(sceneIndex >= 0 ? { sceneIndex: sceneIndex + 1, sceneCount: challenge.scenes.length } : {}),
    ...(scene.title ? { sceneTitle: clip(scene.title, 200) } : {}),
    ...(scene.goal ? { sceneGoal: clip(scene.goal, 400) } : {}),
    ...(taskText ? { taskText } : {}),
    ...(sceneBrief ? { sceneBrief } : {}),
    hints,
    ...(expected !== undefined ? { expectedOutput: expected } : {}),
    forbiddenOutputs: summary.forbiddenOutputs,
    successCriteria: summary.criteria,
    targetLiterals,
  };
}
