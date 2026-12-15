import { expect } from 'vitest';
import type { Challenge, CheckCondition, SceneStep } from '../types/scene';

interface QuestionBankEntry {
  id: string;
  prompt: string;
  options: Array<{ correct?: boolean; explanation?: string; misconception_id?: string }>;
}
interface BugBankEntry {
  id: string;
  buggyCode: string;
  fixedCode: string;
  hints: string[];
  trick?: boolean;
  failure?: string;
  bugRange: { line: number; from: number; to: number };
}

type MutationTest = Extract<CheckCondition, { type: 'mutate_and_run' }>['tests'][number];

function walk(condition: CheckCondition, visit: (condition: CheckCondition) => void): void {
  visit(condition);
  if (condition.type === 'all' || condition.type === 'any') condition.conditions.forEach((child) => walk(child, visit));
  if (condition.type === 'not') walk(condition.condition, visit);
}

export function verifyAdvancedChallenge(
  challenge: Challenge,
  questions: QuestionBankEntry[],
  bugs: BugBankEntry[],
  bugPrefix: string,
): void {
  expect(challenge.number).toBeGreaterThanOrEqual(6);
  expect(challenge.number).toBeLessThanOrEqual(19);
  expect(challenge.starterCode).toContain('int main()');
  expect(challenge.scenes.length).toBeGreaterThanOrEqual(11);
  expect(challenge.scenes[0]?.id.endsWith('welcome')).toBe(true);
  const ids = challenge.scenes.map((scene) => scene.id);
  expect(new Set(ids).size).toBe(ids.length);
  const sceneIds = new Set(ids);
  const questionIds = new Set(questions.map((question) => question.id));
  const bugIds = new Set(bugs.map((bug) => bug.id));
  let mutationTasks = 0;
  let projectMutations = 0;
  let hasClosing = false;

  const checkTarget = (target: string | undefined) => {
    if (target !== undefined) expect(sceneIds.has(target), `هدف غير موجود: ${target}`).toBe(true);
  };
  const checkFiles = (files: Record<string, string> | undefined, label: string) => {
    if (files === undefined) return;
    expect(files, label).not.toBeNull();
    expect(Array.isArray(files), label).toBe(false);
    for (const [name, content] of Object.entries(files)) {
      expect(name.trim(), `${label}: اسم ملف فارغ`).not.toBe('');
      expect(typeof content, `${label}: ${name}`).toBe('string');
    }
  };
  const checkCondition = (condition: CheckCondition, project: boolean) => {
    walk(condition, (item) => {
      if (item.type !== 'mutate_and_run') return;
      mutationTasks += 1;
      if (project) projectMutations += 1;
      const test = item as unknown as { referenceCode: string; tests: MutationTest[] };
      expect(test.referenceCode).toContain('int main()');
      expect(test.tests.length).toBeGreaterThanOrEqual(2);
      expect(test.tests.some((entry) => entry.hidden)).toBe(true);
      // Preserve input/replacement uniqueness and extend it to sandbox behavior, not visibility flags.
      const variants = new Set(test.tests.map((entry) => JSON.stringify({
        input: entry.input,
        replacements: entry.replacements ?? [],
        randomValues: entry.randomValues,
        timeValue: entry.timeValue,
        initialFiles: entry.initialFiles,
        runs: entry.runs?.map((run) => ({ input: run.input, expectedFiles: run.expectedFiles })),
        expectedFiles: entry.expectedFiles,
      })));
      expect(variants.size).toBe(test.tests.length);
      for (const entry of test.tests) {
        expect(typeof entry.input, 'مدخل mutation التقليدي').toBe('string');
        checkFiles(entry.initialFiles, 'initialFiles');
        checkFiles(entry.expectedFiles, 'expectedFiles');
        if (entry.runs !== undefined) {
          expect(entry.runs.length, 'runs يجب ألا تكون فارغة').toBeGreaterThan(0);
          expect(entry.input, 'input التقليدي يطابق أول run').toBe(entry.runs[0]?.input);
        }
        for (const run of entry.runs ?? []) {
          expect(typeof run.input, 'مدخل run').toBe('string');
          checkFiles(run.expectedFiles, 'run.expectedFiles');
          if (run.hidden !== undefined) expect(typeof run.hidden).toBe('boolean');
        }
        for (const replacement of entry.replacements ?? []) {
          expect(replacement.from.length).toBeGreaterThan(0);
          expect(test.referenceCode, `مرساة mutation مفقودة: ${replacement.from}`).toContain(replacement.from);
        }
      }
    });
  };

  for (const scene of challenge.scenes) {
    const project = scene.id.endsWith('-project') || (scene.title ?? '').includes('مشروع');
    checkTarget(scene.next);
    for (const step of scene.steps as SceneStep[]) {
      if ('goto' in step) checkTarget(step.goto.scene_id);
      if ('ask_choice' in step) step.ask_choice.options.forEach((option) => checkTarget(option.next));
      if ('quick_check' in step && step.quick_check.question_id !== 'adaptive') {
        expect(questionIds.has(step.quick_check.question_id)).toBe(true);
      }
      if ('start_bug_hunt' in step) expect(bugIds.has(step.start_bug_hunt.bug_id)).toBe(true);
      if ('give_task' in step) {
        checkCondition(step.give_task.check, project);
        checkTarget(step.give_task.on_success);
        checkTarget(step.give_task.on_fail);
      }
      if ('wait_for' in step) {
        if (step.wait_for.check) checkCondition(step.wait_for.check, project);
        checkTarget(step.wait_for.on_success);
        checkTarget(step.wait_for.on_fail);
        Object.values(step.wait_for.on_wrong_output ?? {}).forEach(checkTarget);
        Object.values(step.wait_for.on_error ?? {}).forEach(checkTarget);
      }
      if ('complete_challenge' in step) hasClosing = true;
    }
  }
  const reachable = new Set<string>([ids[0]]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const scene of challenge.scenes) {
      if (!reachable.has(scene.id)) continue;
      const targets: string[] = [];
      if (scene.next) targets.push(scene.next);
      for (const step of scene.steps as SceneStep[]) {
        if ('goto' in step) targets.push(step.goto.scene_id);
        if ('ask_choice' in step) targets.push(...step.ask_choice.options.flatMap((option) => option.next ? [option.next] : []));
        if ('give_task' in step) targets.push(...[step.give_task.on_success, step.give_task.on_fail].flatMap((target) => target ? [target] : []));
        if ('wait_for' in step) {
          if (step.wait_for.on_success) targets.push(step.wait_for.on_success);
          if (step.wait_for.on_fail) targets.push(step.wait_for.on_fail);
          targets.push(...Object.values(step.wait_for.on_wrong_output ?? {}).flatMap((target) => target ? [target] : []));
          targets.push(...Object.values(step.wait_for.on_error ?? {}).flatMap((target) => target ? [target] : []));
        }
      }
      for (const target of targets) {
        if (sceneIds.has(target) && !reachable.has(target)) {
          reachable.add(target);
          changed = true;
        }
      }
    }
  }
  expect(ids.filter((id) => !reachable.has(id)), 'كل المشاهد يجب أن تكون قابلة للوصول من welcome').toEqual([]);
  expect(mutationTasks).toBeGreaterThanOrEqual(12); // give_task + wait_for for six or more real tasks
  expect(projectMutations).toBeGreaterThanOrEqual(2);
  expect(hasClosing).toBe(true);
  expect(questions.length).toBeGreaterThanOrEqual(4);
  for (const question of questions) {
    expect(question.options.filter((option) => option.correct).length).toBe(1);
    for (const option of question.options) {
      if (!option.correct) {
        expect(option.explanation).toBeTruthy();
        expect(option.misconception_id).toBeTruthy();
      }
    }
  }
  expect(bugs).toHaveLength(6);
  expect(bugs.filter((bug) => bug.trick)).toHaveLength(1);
  for (const bug of bugs) {
    expect(bug.id.startsWith(bugPrefix)).toBe(true);
    if (bug.failure !== undefined) {
      expect(['compile', 'wrong_output', 'runtime'], `${bug.id}: failure`).toContain(bug.failure);
    }
    expect(bug.hints).toHaveLength(4);
    if (!bug.trick) expect(bug.buggyCode).not.toBe(bug.fixedCode);
    const lines = bug.buggyCode.split('\n');
    expect(bug.bugRange.line).toBeGreaterThan(0);
    expect(bug.bugRange.line).toBeLessThanOrEqual(lines.length);
    expect(bug.bugRange.from).toBeGreaterThanOrEqual(1);
    expect(bug.bugRange.to).toBeGreaterThanOrEqual(bug.bugRange.from);
    // Range ends are exclusive and may point one column past the last character.
    expect(bug.bugRange.to, `${bug.id} range end`).toBeLessThanOrEqual(lines[bug.bugRange.line - 1].length + 1);
  }
}
