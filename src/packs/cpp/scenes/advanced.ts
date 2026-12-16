import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

export interface MutationTest {
  input?: string;
  hidden?: boolean;
  replacements?: Array<{ from: string; to: string }>;
}

export function cpp(body: string, includes = ''): string {
  return `#include <iostream>\n#include <string>\n${includes}using namespace std;\n\nint main() {\n${body.trim()}\n    return 0;\n}\n`;
}

export const program = cpp;

export function mutate(referenceCode: string, tests: MutationTest[]): CheckCondition {
  return {
    type: 'mutate_and_run',
    referenceCode,
    tests: tests.map((test) => ({ ...test, input: test.input ?? '' })),
  } as unknown as CheckCondition;
}

export function structure(rule: string, options: Record<string, unknown> = {}): CheckCondition {
  return { type: 'code_structure', rule, ...options } as unknown as CheckCondition;
}

interface TaskOptions {
  id: string;
  title: string;
  intro: string;
  task: string;
  starter: string;
  reference: string;
  tests: MutationTest[];
  next: string;
  checks?: CheckCondition[];
  hints?: string[];
  optional?: boolean;
  concept?: string;
  target?: string;
  targetInput?: string;
  diagram?: { type: string; data: unknown };
  level?: string;
}

export function taskScenes(options: TaskOptions): Scene[] {
  const { id, title, intro, task, starter, reference, tests, next, optional = false } = options;
  const success = `${id}-success`;
  const help = `${id}-help`;
  const hints = options.hints ?? [
    'قسّم المهمة إلى خطوة واحدة صغيرة، ثم شغّل بعدها.',
    'أضئ الجزء الذي يتغير في كل مرة، ولا تكتب الناتج بيدك.',
    'قارن الكود بالحل المتحرك، ثم جرّب نسخة قريبة بأرقام أخرى.',
    'اكتب الحلقة أو الدالة كاملة، وتأكد من مكان الصندوق والقوسين.',
  ];
  const check: CheckCondition = {
    type: 'all',
    conditions: [
      { type: 'ran_without_error' },
      mutate(reference, tests),
      ...(options.checks ?? []),
    ],
  };
  const taskId = optional ? `${id}-work` : id;
  const taskScene: Scene = {
    id: taskId,
    title,
    steps: [
      { set_code: { code: starter, mode: 'instant' } },
      ...(options.target ? [{ reference_output: {
        code: reference,
        stdin: options.targetInput ?? tests.find((test) => !test.hidden)?.input ?? '',
        expectedOutput: options.target,
        label: 'نتيجة المعلم للمقارنة',
      } } as SceneStep] : []),
      ...(options.diagram ? [{ show_diagram: options.diagram } as SceneStep] : []),
      { say: intro },
      { set_editable: true },
      {
        give_task: {
          text: task,
          check,
          hints,
          on_success: success,
          on_fail: optional ? help : id,
        },
      },
      {
        wait_for: {
          event: 'run', check, on_success: success, on_fail: optional ? help : id,
          on_wrong_output: {
            off_by_one_count: optional ? help : taskId,
            total_reset_inside: optional ? help : taskId,
            count_reset_inside: optional ? help : taskId,
            loop_goes_too_far: optional ? help : taskId,
          },
        },
      },
    ],
  };
  const successScene: Scene = {
    id: success,
    title: 'فوز مستحق',
    steps: [
      { set_editable: false },
      { say: optional ? 'أنجزت الدرجة الاختيارية! طريقتك تعمل على بيانات مختلفة، لا على مثال واحد.' : 'نجح الحل على بيانات مختلفة. لم ننسخ ناتجاً واحداً، بل بنينا قاعدة تعمل.' },
      { celebrate: { level: 'small' } },
      ...(options.concept ? [{ mark_concept_learned: { concept_id: options.concept } } as SceneStep] : []),
      { goto: { scene_id: next } },
    ],
  };
  const helpSteps: SceneStep[] = [{ say: hints[0] }, { say: hints[1] }];
  if (optional) {
    helpSteps.push({
      ask_choice: {
        question: 'هل تريد محاولة أخرى أم متابعة الرحلة؟ هذه الدرجة اختيارية.',
        options: [
          { id: 'retry', label: 'أحاول مرة أخرى', next: taskId },
          { id: 'skip', label: 'أتابع الآن', next },
        ],
      },
    });
  } else {
    helpSteps.push({ say: hints[2] }, { say: hints[3] }, { goto: { scene_id: id } });
  }
  const choiceScene: Scene = {
    id,
    title: 'درجة اختيارية',
    steps: [{
      ask_choice: {
        question: 'هذه درجة إضافية ولن تغلق طريقك. هل تريد تجربتها؟',
        options: [
          { id: 'try', label: 'أجرب الدرجة', next: taskId },
          { id: 'skip', label: 'أتابع الآن', next },
        ],
      },
    }],
  };
  return optional
    ? [choiceScene, taskScene, { id: help, title: 'نسخة أبسط', steps: helpSteps }, successScene]
    : [taskScene, successScene];
}

export function explanationScene(
  id: string,
  title: string,
  messages: string[],
  diagramType: string,
  next: string,
  questionId?: string,
  target?: { output: string; label: string },
): Scene {
  return {
    id,
    title,
    steps: [
      ...messages.map((say) => ({ say })),
      ...(target ? [{ show_target: target } as SceneStep] : []),
      { show_diagram: { type: diagramType, data: { title, steps: messages } } },
      ...(questionId ? [{ quick_check: { question_id: questionId } } as SceneStep] : []),
      ...(id === 'welcome' ? [{ wait_for: { event: 'next' } } as SceneStep] : []),
      { goto: { scene_id: next } },
    ],
  };
}

export interface TeacherExampleOptions {
  id: string;
  title: string;
  /** Complete, executable C++ shown and run by the existing teacher_demo host. */
  code: string;
  next: string;
  intro?: string;
  explanation?: string;
}

/** A real editor/run example; deliberately has no target, diff, or diagram step. */
export function teacherExampleScene(options: TeacherExampleOptions): Scene {
  return {
    id: options.id,
    title: options.title,
    steps: [
      ...(options.intro ? [{ say: options.intro } as SceneStep] : []),
      { set_editable: false },
      { teacher_demo: { code: options.code } },
      ...(options.explanation ? [{ say: options.explanation } as SceneStep] : []),
      { wait_for: { event: 'next' } },
      { goto: { scene_id: options.next } },
    ],
  };
}

export function questionScene(id: string, questionId: string, next: string, intro?: string): Scene {
  return {
    id,
    title: 'فحص فهم سريع',
    steps: [
      ...(intro ? [{ say: intro } as SceneStep] : []),
      { quick_check: { question_id: questionId } },
      { goto: { scene_id: next } },
    ],
  };
}

export function bugScene(id: string, bugId: string, next: string): Scene {
  const check: CheckCondition = {
    type: 'all',
    conditions: [
      { type: 'ran_without_error' },
      { type: 'output_equals_trim_end', value: '{{expected_output}}' },
    ],
  };
  return {
    id,
    title: 'مطاردة المشتبه به',
    steps: [
      { say: 'الكود يبدو قريباً من الصواب. حدد السطر المشتبه به أولاً، ثم أصلحه وشغّل.' },
      { start_bug_hunt: { bug_id: bugId } },
      {
        give_task: {
          text: 'اكتب رقم السطر في حقل سؤال المعلم، ثم أصلح الكود وشغّل.',
          check,
          hints: ['اقرأ الناتج أولاً.', 'المشتبه به في نطاق صغير من الكود.', 'راجع العلامة أو الحد أو مكان الصندوق.', 'أضئ السطر ثم قارنه بالحل.'],
          on_success: next,
          on_fail: id,
        },
      },
      { wait_for: { event: 'run', check, on_success: next, on_fail: id } },
    ],
  };
}

export function bonusScene(id: string, title: string, code: string, next: string, input = ''): Scene {
  return {
    id,
    title,
    steps: [
      { set_code: { code, mode: 'instant' } },
      { say: 'جرّب البرنامج السحري، ثم أعد التشغيل بقيمة أخرى. الكود مخفي الآن، وستراه إن اخترت «أرني السر».' },
      { blur: { target: 'editor' } },
      { run: { auto_input: input } },
      { unblur: { target: 'editor' } },
      { say: 'هذا تشويق للتحدي القادم. لا يلزمك فهم السطر الجديد الآن؛ نشرحه خطوة خطوة.' },
      { goto: { scene_id: next } },
    ],
  };
}

export function closingScene(id: string, concepts: string[], next = ''): Scene {
  return {
    id,
    title: 'ورقة ما تعلمته',
    steps: [
      { say: 'صنعت برنامجك بيدك وجرّبته على قيم مختلفة. هذه هي القوة الحقيقية: قاعدة واحدة تعمل كل مرة.' },
      ...concepts.map((concept) => ({ mark_concept_learned: { concept_id: concept } } as SceneStep)),
      { award_stars: { count: 2 } },
      { celebrate: { level: 'high' } },
      ...(next ? [{ goto: { scene_id: next } } as SceneStep] : [{ complete_challenge: true } as SceneStep]),
    ],
  };
}

const icons: Record<string, string> = {
  loops: 'repeat', functions: 'wand', arrays: 'list', strings: 'text', chars: 'key',
};

export function challengeBase(id: string, number: number, title: string, shortTitle: string, description: string, scenes: Scene[]): Challenge {
  return {
    id,
    number,
    title,
    shortTitle,
    description,
    learn: description,
    duration: '٢٦–٣٤ دقيقة',
    icon: icons[id] ?? 'map',
    starterCode: cpp('    // سنبدأ خطوة خطوة مع عمرو'),
    scenes,
  };
}

export function advancedChallenge(input: {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
  description: string;
  scenes: Scene[];
}): Challenge {
  return challengeBase(input.id, input.number, input.title, input.shortTitle, input.description, input.scenes);
}
