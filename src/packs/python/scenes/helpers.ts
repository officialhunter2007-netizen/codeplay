import type {
  CheckCondition,
  Emotion,
  Scene,
  SceneStep,
} from '../../../types/scene';

export const runSuccessfully = { type: 'ran_without_error' } as const;

export function checks(...conditions: CheckCondition[]): CheckCondition {
  return { type: 'all', conditions };
}

export function checkedRun(...conditions: CheckCondition[]): CheckCondition {
  return checks(runSuccessfully, ...conditions);
}

export function behavior(
  referenceCode: string,
  tests: Array<{ input: string; hidden?: boolean }> = [{ input: '' }],
): CheckCondition {
  return { type: 'behaves_like', referenceCode, tests };
}

interface ReferenceSpec {
  code: string;
  label: string;
  stdin?: string;
}

interface TaskSceneOptions {
  id: string;
  title: string;
  code: string;
  instruction: string;
  check: CheckCondition;
  hints: string[];
  onSuccess: string;
  intro?: string;
  emotion?: Emotion;
  reference?: ReferenceSpec;
  setup?: SceneStep[];
  goal?: string;
  checkpoint?: boolean;
}

/** A task owns its starter code and always has an explicit successful continuation. */
export function taskScene(options: TaskSceneOptions): Scene {
  const steps: SceneStep[] = [
    { clear_highlights: true },
    { clear_spotlight: true },
    { unlock_ranges: true },
    { set_code: { code: options.code, mode: 'instant' } },
    { set_editable: true },
    ...(options.setup ?? []),
  ];

  if (options.intro) {
    steps.push({ say: options.intro, emotion: options.emotion ?? 'encouraging' });
  }
  if (options.reference) {
    steps.push({ reference_output: options.reference });
  }
  steps.push({
    give_task: {
      text: options.instruction,
      check: options.check,
      hints: options.hints,
      on_success: options.onSuccess,
    },
  });

  return {
    id: options.id,
    title: options.title,
    goal: options.goal,
    checkpoint: options.checkpoint,
    steps,
  };
}

interface SuccessSceneOptions {
  id: string;
  title: string;
  next: string;
  message: string;
  concepts?: string[];
  level?: 'small' | 'medium' | 'high';
}

export function successScene(options: SuccessSceneOptions): Scene {
  return {
    id: options.id,
    title: options.title,
    next: options.next,
    steps: [
      { clear_highlights: true },
      { clear_spotlight: true },
      { set_editable: false },
      { celebrate: { level: options.level ?? 'small' } },
      ...(options.concepts ?? []).map((conceptId) => ({
        mark_concept_learned: { concept_id: conceptId },
      })),
      { say: options.message, emotion: 'proud' },
      { wait_for: { event: 'next' } },
    ],
  };
}

interface ReferenceSceneOptions {
  id: string;
  title: string;
  next: string;
  reference: ReferenceSpec;
  message: string;
  editorCode?: string;
  emotion?: Emotion;
}

/** Runs an example without placing its solution in the student's editor. */
export function referenceScene(options: ReferenceSceneOptions): Scene {
  const steps: SceneStep[] = [
    { clear_highlights: true },
    { clear_spotlight: true },
    { set_editable: false },
  ];
  if (options.editorCode !== undefined) {
    steps.push({ set_code: { code: options.editorCode, mode: 'instant' } });
  }
  steps.push(
    { reference_output: options.reference },
    { say: options.message, emotion: options.emotion ?? 'thinking' },
    { wait_for: { event: 'next' } },
  );
  return { id: options.id, title: options.title, next: options.next, steps };
}

interface ClosingSceneOptions {
  messages: string[];
  concepts: string[];
}

export function closingScene(options: ClosingSceneOptions): Scene {
  const steps: SceneStep[] = [
    { clear_highlights: true },
    { clear_spotlight: true },
    { set_editable: false },
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    ...options.concepts.map((conceptId) => ({
      mark_concept_learned: { concept_id: conceptId },
    })),
  ];
  for (const message of options.messages) {
    steps.push(
      { say: message, emotion: 'proud' },
      { wait_for: { event: 'next' } },
    );
  }
  steps.push({ complete_challenge: true });
  return { id: 'closing', title: 'الخاتمة', steps };
}
