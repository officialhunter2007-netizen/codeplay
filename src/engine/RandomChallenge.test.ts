import { describe, expect, it } from 'vitest';
import type { Challenge, CheckCondition, Scene, SceneStep } from '../types/scene';
import { randomChallenge } from '../packs/cpp/scenes/random';
import questionsJson from '../packs/cpp/curriculum/checks/random.questions.json';
import bugsJson from '../packs/cpp/curriculum/checks/random.bugs.json';
import { evaluateCheck } from './checks';

interface RandomTest {
  input: string;
  hidden?: boolean;
  randomValues: number[];
  timeValue?: number;
  replacements?: Array<{ from: string; to: string }>;
}

interface RandomMutation {
  type: 'mutate_and_run';
  referenceCode: string;
  tests: RandomTest[];
}

interface QuestionOption {
  id: string;
  correct?: boolean;
  misconception_id?: string;
  explanation?: string;
  actualOutput?: string;
}

interface QuestionEntry {
  id: string;
  type: string;
  code?: string;
  expectedOutput?: string;
  options: QuestionOption[];
}

interface BugEntry {
  id: string;
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  hints: string[];
  trick?: boolean;
  bugRange: { line: number; from: number; to: number };
}

const questions = questionsJson as unknown as QuestionEntry[];
const bugs = bugsJson as unknown as BugEntry[];
const challenge: Challenge = randomChallenge;

function flatten(condition: CheckCondition, result: CheckCondition[] = []): CheckCondition[] {
  result.push(condition);
  if (condition.type === 'all' || condition.type === 'any') {
    condition.conditions.forEach((child) => flatten(child, result));
  }
  if (condition.type === 'not') flatten(condition.condition, result);
  return result;
}

function task(id: string): { scene: Scene; check: CheckCondition; mutation: RandomMutation } {
  const scene = challenge.scenes.find((entry) =>
    (entry.id === id || entry.id === `${id}-work`) && entry.steps.some((step) => 'give_task' in step));
  if (!scene) throw new Error(`مشهد المهمة مفقود: ${id}`);
  const give = scene.steps.find((step): step is Extract<SceneStep, { give_task: unknown }> => 'give_task' in step);
  if (!give) throw new Error(`give_task مفقود: ${id}`);
  const mutation = flatten(give.give_task.check).find((condition) => condition.type === 'mutate_and_run');
  if (!mutation || mutation.type !== 'mutate_and_run') throw new Error(`mutate_and_run مفقود: ${id}`);
  return { scene, check: give.give_task.check, mutation: mutation as unknown as RandomMutation };
}

function allMutations(): Array<{ id: string; mutation: RandomMutation }> {
  return challenge.scenes.flatMap((scene) => {
    const give = scene.steps.find((step): step is Extract<SceneStep, { give_task: unknown }> => 'give_task' in step);
    if (!give) return [];
    return flatten(give.give_task.check)
      .filter((condition) => condition.type === 'mutate_and_run')
      .map((condition) => ({ id: scene.id, mutation: condition as unknown as RandomMutation }));
  });
}

const targetKeys = new Set(['next', 'on_success', 'on_fail', 'scene_id']);
const targetContainers = new Set(['on_wrong_output', 'on_error', 'on_level_change', 'branch_by_level']);

function collectTargets(value: unknown, targets: string[] = []): string[] {
  if (Array.isArray(value)) {
    value.forEach((child) => collectTargets(child, targets));
    return targets;
  }
  if (!value || typeof value !== 'object') return targets;
  for (const [key, child] of Object.entries(value)) {
    if (targetKeys.has(key) && typeof child === 'string' && child !== 'unknown') targets.push(child);
    if (targetContainers.has(key)) {
      const collectLeaves = (entry: unknown): void => {
        if (typeof entry === 'string' && entry !== 'unknown') targets.push(entry);
        else if (entry && typeof entry === 'object') Object.values(entry).forEach(collectLeaves);
      };
      collectLeaves(child);
    }
    collectTargets(child, targets);
  }
  return targets;
}

function setCode(scene: Scene | undefined): string {
  const step = scene?.steps.find((entry) => 'set_code' in entry);
  return step && 'set_code' in step ? step.set_code.code : '';
}

function expectCpp(code: string): void {
  expect(code).toContain('#include <iostream>');
  expect(code).toContain('#include <cstdlib>');
  expect(code).toContain('#include <ctime>');
  expect(code).toMatch(/\bint\s+main\s*\(\s*\)\s*\{/);
}

function dice(value: number): number {
  return value % 6 + 1;
}

function shuffled(values: number[]): string {
  const numbers = [1, 2, 3, 4];
  for (let i = 3; i > 0; i--) {
    const j = values[3 - i] % (i + 1);
    [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
  }
  return numbers.join(' ');
}

function countOutput(values: number[]): string {
  const counts = Array<number>(7).fill(0);
  values.forEach((value) => { counts[dice(value)] += 1; });
  return `${Array.from({ length: 6 }, (_, index) => `${index + 1}: ${counts[index + 1]}`).join('\n')}\n`;
}

function guessingOutput(randomValue: number, input: string, project = false): string {
  const secret = randomValue % 100 + 1;
  const guesses = input.trim().split(/\s+/).filter(Boolean).map(Number);
  let output = project ? 'خمّنت رقماً من 1 إلى 100\n' : '';
  let attempts = 0;
  for (const guess of guesses) {
    attempts += 1;
    output += 'خمّن: ';
    if (guess > secret) output += 'رقمك كبير، جرّب أصغر\n';
    else if (guess < secret) output += 'رقمك صغير، جرّب أكبر\n';
    else break;
  }
  output += `أحسنت! خمّنت الرقم بعد ${attempts} محاولات\n`;
  if (project) {
    output += attempts <= 7
      ? 'ممتاز! أنت تفكر مثل المبرمجين\n'
      : 'أحسنت! في المرة القادمة ستكون أسرع\n';
  }
  return output;
}

describe('التحدي الحادي عشر: النرد والحظ', () => {
  it('يثبت الهوية والبداية والمشاهد الاختيارية والإغلاق', () => {
    expect(challenge.id).toBe('random');
    expect(challenge.number).toBe(11);
    expect(challenge.title).toBe('النرد والحظ');
    expect(challenge.shortTitle).toBe('الأرقام العشوائية');
    expect(challenge.duration).toBe('٢٦–٣٤ دقيقة');
    expect(challenge.scenes.length).toBeGreaterThanOrEqual(11);
    expect(challenge.scenes[0]?.id).toBe('welcome');
    expectCpp(challenge.starterCode);

    const ids = challenge.scenes.map((scene) => scene.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['random-coin', 'random-five-rolls', 'random-array-count']) {
      const choice = challenge.scenes.find((scene) => scene.id === id);
      expect(choice?.steps.some((step) => 'ask_choice' in step), id).toBe(true);
      expect(ids).toContain(`${id}-work`);
      expect(ids).toContain(`${id}-help`);
      expect(ids).toContain(`${id}-success`);
    }
    const closing = challenge.scenes.find((scene) => scene.id === 'random-closing');
    expect(closing?.steps.some((step) => 'complete_challenge' in step && step.complete_challenge)).toBe(true);
  });

  it('يتحقق من كل الروابط ومن الوصول إلى جميع المشاهد', () => {
    const ids = new Set(challenge.scenes.map((scene) => scene.id));
    for (const scene of challenge.scenes) {
      for (const target of collectTargets(scene)) {
        expect(ids.has(target), `${scene.id} -> ${target}`).toBe(true);
      }
    }

    const reachable = new Set<string>(['welcome']);
    let changed = true;
    while (changed) {
      changed = false;
      for (const scene of challenge.scenes) {
        if (!reachable.has(scene.id)) continue;
        for (const target of collectTargets(scene)) {
          if (ids.has(target) && !reachable.has(target)) {
            reachable.add(target);
            changed = true;
          }
        }
      }
    }
    expect([...ids].filter((id) => !reachable.has(id))).toEqual([]);
  });

  it('يربط فحوص RN الأربعة ويشرح كل إجابة خاطئة', () => {
    expect(questions.map((question) => question.id)).toEqual([
      'rn-rand-plus-one', 'rn-srand-once', 'rn-secret-before-loop', 'rn-while-not-equal',
    ]);
    const referenced = new Set<string>();
    for (const scene of challenge.scenes) {
      for (const step of scene.steps) {
        if ('quick_check' in step) referenced.add(step.quick_check.question_id);
        if ('start_bug_hunt' in step) expect(bugs.some((bug) => bug.id === step.start_bug_hunt.bug_id)).toBe(true);
      }
    }
    expect(referenced).toEqual(new Set(questions.map((question) => question.id)));
    for (const question of questions) {
      expect(question.options.filter((option) => option.correct)).toHaveLength(1);
      if (question.code) expectCpp(question.code);
      for (const option of question.options.filter((entry) => !entry.correct)) {
        expect(option.misconception_id, `${question.id}/${option.id}`).toBeTruthy();
        expect(option.explanation, `${question.id}/${option.id}`).toBeTruthy();
      }
      if (question.type === 'output') {
        expect(question.options.find((option) => option.correct)?.actualOutput).toBe(question.expectedOutput);
      }
    }
  });

  it('يثبت بنك RN1..RN6 ونطاقاته 1-based ذات النهاية المستبعدة', () => {
    const anchors: Record<string, string> = {
      RN1: 'randomValue % 6',
      RN2: 'coin == 0',
      RN3: 'hi - lo',
      RN4: 'int attempts = 0;',
      RN5: 'guess == secret',
      RN6: 'guess != secret',
    };
    expect(bugs.map((bug) => bug.id)).toEqual(['RN1', 'RN2', 'RN3', 'RN4', 'RN5', 'RN6']);
    expect(bugs.filter((bug) => bug.trick).map((bug) => bug.id)).toEqual(['RN6']);
    for (const bug of bugs) {
      expect(bug.hints, bug.id).toHaveLength(4);
      expect(bug.hints.every((hint) => hint.trim().length > 0), bug.id).toBe(true);
      expect(bug.expectedOutput.trim().length, bug.id).toBeGreaterThan(0);
      expect(bug.fixedCode, bug.id).not.toBe(bug.buggyCode);
      expectCpp(bug.buggyCode);
      expectCpp(bug.fixedCode);
      const line = bug.buggyCode.split('\n')[bug.bugRange.line - 1];
      expect(line, bug.id).toBeDefined();
      expect(bug.bugRange.from, bug.id).toBeGreaterThanOrEqual(1);
      expect(bug.bugRange.to, bug.id).toBeLessThanOrEqual(line.length + 1);
      expect(line.slice(bug.bugRange.from - 1, bug.bugRange.to - 1), bug.id).toBe(anchors[bug.id]);
      if (bug.trick) expect(bug.fixedCode.trim()).toBe(bug.buggyCode.trim());
      else expect(bug.fixedCode.trim()).not.toBe(bug.buggyCode.trim());
    }
  });

  it('يستخدم mutate مع randomValues المتسلسلة وtimeValue بلا replacements ويتحقق من الشروط على المراجع', () => {
    const mutations = allMutations();
    expect(mutations.length).toBeGreaterThanOrEqual(6);
    expect(mutations.map((entry) => entry.id)).toEqual([
      'random-dice', 'random-two-dice', 'random-coin-work', 'random-modulo', 'random-range',
      'random-five-rolls-work', 'random-shuffle', 'random-guess', 'random-array-count-work', 'random-project',
    ]);
    expect(mutations.some(({ mutation }) => mutation.tests.some((test) => test.timeValue !== undefined))).toBe(true);

    const taskIds = [
      'random-dice', 'random-two-dice', 'random-coin', 'random-modulo', 'random-range',
      'random-five-rolls', 'random-shuffle', 'random-guess', 'random-array-count', 'random-project',
    ];
    for (const id of taskIds) {
      const { check, mutation } = task(id);
      expectCpp(mutation.referenceCode);
      expect(mutation.tests.length, id).toBeGreaterThanOrEqual(2);
      expect(mutation.tests.some((test) => test.hidden), id).toBe(true);
      const variants = new Set(mutation.tests.map((test) => JSON.stringify({
        input: test.input, randomValues: test.randomValues, timeValue: test.timeValue,
      })));
      expect(variants.size, id).toBe(mutation.tests.length);
      for (const test of mutation.tests) {
        expect(Array.isArray(test.randomValues), id).toBe(true);
        expect(test.randomValues.length, id).toBeGreaterThan(0);
        expect(test.randomValues.every((value) => Number.isInteger(value) && value >= 0), id).toBe(true);
        expect('replacements' in test, id).toBe(false);
        if (mutation.referenceCode.includes('time(0)')) expect(Number.isFinite(test.timeValue), id).toBe(true);
      }
      for (const condition of flatten(check)) {
        if (condition.type !== 'code_structure' && condition.type !== 'code_matches_regex') continue;
        expect(evaluateCheck(condition, {
          code: mutation.referenceCode,
          initialCode: '',
          output: '',
        }), `${id}: ${condition.type}`).toBe(true);
      }
    }

    expectCpp(setCode(challenge.scenes.find((scene) => scene.id === 'random-bonus')));
    for (const scene of challenge.scenes) {
      for (const step of scene.steps) {
        if ('set_code' in step) expectCpp(step.set_code.code);
      }
    }
  });

  it('يثبت النردين والعملة بالقيم المطلوبة', () => {
    const single = task('random-dice').mutation;
    expect(single.tests.map((test) => dice(test.randomValues[0]))).toEqual([2, 6, 1]);
    expect(single.tests.map((test) => test.randomValues)).toEqual([[13], [5], [0]]);
    expect(single.referenceCode).toContain('int dice = rand() % 6 + 1;');

    const two = task('random-two-dice').mutation;
    expect(two.tests.map((test) => {
      const first = dice(test.randomValues[0]);
      const second = dice(test.randomValues[1]);
      return `${first} ${second} ${first + second}`;
    })).toEqual(['2 6 8', '1 1 2', '5 4 9']);
    expect(two.tests[0].randomValues).toEqual([13, 5]);

    const coin = task('random-coin').mutation;
    expect(coin.tests.map((test) => test.randomValues[0] % 2 === 1 ? 'كتابة' : 'صورة'))
      .toEqual(['كتابة', 'صورة', 'صورة']);
    expect(coin.tests.map((test) => test.randomValues[0])).toEqual([3, 4, 0]);
  });

  it('يثبت rand%n والمدى الشامل والرميات الخمس', () => {
    const modulo = task('random-modulo').mutation;
    expect(modulo.tests.map((test) => test.randomValues[0] % Number(test.input.trim()) + 1)).toEqual([8, 3, 1]);
    expect(modulo.tests.map((test) => [test.randomValues[0], test.input.trim()])).toEqual([[17, '10'], [17, '5'], [0, '1']]);

    const range = task('random-range').mutation;
    expect(range.tests.map((test) => {
      const [lo, hi] = test.input.trim().split(/\s+/).map(Number);
      return lo + test.randomValues[0] % (hi - lo + 1);
    })).toEqual([2, 6, 27]);
    expect(range.referenceCode).toContain('lo + rand() % (hi - lo + 1)');

    const rolls = task('random-five-rolls').mutation;
    expect(rolls.tests.map((test) => test.randomValues.map(dice).join(' '))).toEqual([
      '1 2 3 4 5', '6 5 4 3 2', '2 2 2 2 2',
    ]);
    expect(rolls.tests[0].randomValues).toEqual([0, 1, 2, 3, 4]);
  });

  it('يتحقق من خلط فيشر–ييتس وعدّ المصفوفة الاختياري', () => {
    const shuffle = task('random-shuffle').mutation;
    expect(shuffle.tests.map((test) => shuffled(test.randomValues))).toEqual([
      '2 3 4 1', '1 2 3 4', '4 1 2 3',
    ]);
    expect(shuffle.referenceCode).toContain('int j = rand() % (i + 1);');
    expect(shuffle.referenceCode).toContain('int temporary = numbers[i];');

    const counts = task('random-array-count').mutation;
    expect(counts.tests.map((test) => countOutput(test.randomValues))).toEqual([
      '1: 2\n2: 1\n3: 1\n4: 0\n5: 1\n6: 1\n',
      '1: 0\n2: 0\n3: 0\n4: 0\n5: 0\n6: 6\n',
      '1: 1\n2: 1\n3: 1\n4: 1\n5: 1\n6: 1\n',
    ]);
  });

  it('يفرض بنية لعبة التخمين والسر الثابت والمحاولات خارج الحلقة', () => {
    const { check, mutation } = task('random-guess');
    const conditions = flatten(check);
    expect(conditions).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'code_structure', rule: 'while' }),
      expect.objectContaining({ type: 'code_structure', rule: 'if' }),
      expect.objectContaining({ type: 'code_structure', rule: 'variable-outside-loop', name: 'attempts' }),
    ]));
    expect(mutation.referenceCode.indexOf('int secret = rand() % 100 + 1;'))
      .toBeLessThan(mutation.referenceCode.indexOf('while (guess != secret)'));
    expect(mutation.referenceCode.indexOf('int secret = rand() % 100 + 1;')).toBeGreaterThanOrEqual(0);
    expect(mutation.tests.map((test) => guessingOutput(test.randomValues[0], test.input))).toEqual([
      'خمّن: رقمك كبير، جرّب أصغر\nخمّن: رقمك صغير، جرّب أكبر\nخمّن: أحسنت! خمّنت الرقم بعد 3 محاولات\n',
      'خمّن: أحسنت! خمّنت الرقم بعد 1 محاولات\n',
      'خمّن: رقمك صغير، جرّب أكبر\nخمّن: أحسنت! خمّنت الرقم بعد 2 محاولات\n',
    ]);
  });

  it('يتحقق من المشروع الكامل: 3 ممتاز و1 فورية و9 مع نصيحة أسرع', () => {
    const { scene, check, mutation } = task('random-project');
    expect(scene.title).toContain('مشروع');
    const conditions = flatten(check);
    expect(conditions).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'code_structure', rule: 'while' }),
      expect.objectContaining({ type: 'code_structure', rule: 'if', minimum: 2 }),
      expect.objectContaining({ type: 'code_structure', rule: 'variable-outside-loop', name: 'attempts' }),
    ]));
    expect(mutation.tests.map((test) => test.randomValues)).toEqual([[41], [0], [98]]);
    expect(mutation.tests[2].hidden).toBe(true);
    expect(mutation.tests[2].input.trim().split(/\s+/)).toHaveLength(9);
    expect(mutation.referenceCode).toContain('if (attempts <= 7)');
    expect(mutation.referenceCode).toContain('ممتاز! أنت تفكر مثل المبرمجين');
    expect(mutation.referenceCode).toContain('أحسنت! في المرة القادمة ستكون أسرع');

    const outputs = mutation.tests.map((test) => guessingOutput(test.randomValues[0], test.input, true));
    expect(outputs[0]).toBe('خمّنت رقماً من 1 إلى 100\nخمّن: رقمك كبير، جرّب أصغر\nخمّن: رقمك صغير، جرّب أكبر\nخمّن: أحسنت! خمّنت الرقم بعد 3 محاولات\nممتاز! أنت تفكر مثل المبرمجين\n');
    expect(outputs[1]).toBe('خمّنت رقماً من 1 إلى 100\nخمّن: أحسنت! خمّنت الرقم بعد 1 محاولات\nممتاز! أنت تفكر مثل المبرمجين\n');
    expect(outputs[2]).toBe(`خمّنت رقماً من 1 إلى 100\n${'خمّن: رقمك صغير، جرّب أكبر\n'.repeat(8)}خمّن: أحسنت! خمّنت الرقم بعد 9 محاولات\nأحسنت! في المرة القادمة ستكون أسرع\n`);
  });

  it('يعرض مكافأة && ثم يكمل التحدي', () => {
    const bonus = challenge.scenes.find((scene) => scene.id === 'random-bonus');
    expect(setCode(bonus)).toContain('dice >= 4 && coin == 1');
    expect(bonus?.steps.some((step) => 'goto' in step && step.goto.scene_id === 'random-closing')).toBe(true);
  });
});
