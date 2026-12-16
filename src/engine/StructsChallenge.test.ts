import { describe, expect, it } from 'vitest';
import { structsChallenge } from '../packs/cpp/scenes/structs';
import questions from '../packs/cpp/curriculum/checks/structs.questions.json';
import bugs from '../packs/cpp/curriculum/checks/structs.bugs.json';
import type { CheckCondition, Scene } from '../types/scene';
import { evaluateCodeStructure } from './CodeStructure';

interface QuestionOption {
  id: string;
  correct?: boolean;
  actualOutput?: string;
  misconception_id?: string;
  explanation?: string;
}

interface BankQuestion {
  id: string;
  type: string;
  expectedOutput?: string;
  options: QuestionOption[];
}

interface BankBug {
  id: string;
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  hints: string[];
  trick?: boolean;
  bugRange: { line: number; from: number; to: number };
}

type MutationCondition = Extract<CheckCondition, { type: 'mutate_and_run' }>;

const questionBank = questions as unknown as BankQuestion[];
const bugBank = bugs as unknown as BankBug[];
const taskIds = [
  'structs-book',
  'structs-pet',
  'structs-larger',
  'structs-team',
  'structs-average-work',
  'structs-print-pet',
  'structs-price',
  'structs-best-work',
  'structs-project',
];

const expectedInputs: Record<string, string[]> = {
  'structs-book': ['', ''],
  'structs-pet': ['Tom\n3\n4.5\n', 'Max\n7\n10\n', 'Zoe\n1\n2.5\n'],
  'structs-larger': [
    'Tom\n3\n4.5\nMax\n7\n10\n',
    'Max\n7\n10\nZoe\n1\n2.5\n',
    'Zoe\n4\n6.5\nTom\n4\n5\n',
  ],
  'structs-team': [
    'Sara\n7\n98.5\nOmar\n5\n80\nLina\n9\n91.5\n',
    'Ali\n3\n70\nDan\n8\n85.5\nEva\n6\n60\n',
    'A\n1\n10\nB\n2\n20\nC\n3\n30\n',
  ],
  'structs-average-work': [
    'Sara\n1\n60\nOmar\n2\n60\nLina\n3\n90\n',
    'Ali\n4\n60\nDan\n5\n90\nEva\n6\n90\n',
    'A\n7\n50\nB\n8\n75\nC\n9\n100\n',
  ],
  'structs-print-pet': ['Tom\n3\n4.5\n', 'Max\n7\n10\n', 'Zoe\n1\n2.5\n'],
  'structs-price': ['Sara\n7\n98.5\n', 'Omar\n5\n80\n', 'Lina\n9\n91.5\n'],
  'structs-best-work': [
    'Sara\n7\n30\nOmar\n5\n50\nLina\n9\n20\n',
    'Ali\n3\n15\nDan\n8\n25\nEva\n6\n40\n',
    'Sam\n4\n10\nMax\n4\n20\nZed\n2\n30\n',
  ],
  'structs-project': [
    '3\nSara\n7\n98.5\nOmar\n5\n80\nLina\n9\n91.5\n',
    '2\nAli\n3\n70\nDan\n8\n85.5\n',
    '1\nEva\n6\n60\n',
    '4\nA\n1\n10\nB\n2\n30\nC\n3\n20\nD\n4\n30\n',
  ],
};

const expectedTargets: Record<string, string> = {
  'structs-book': 'Moon\n120',
  'structs-pet': 'Tom 3 4.5',
  'structs-larger': 'Max',
  'structs-team': '1) Sara - مستوى 7 - نقاط 98.5\n2) Omar - مستوى 5 - نقاط 80\n3) Lina - مستوى 9 - نقاط 91.5',
  'structs-average-work': '80',
  'structs-print-pet': 'Tom 3 4.5',
  'structs-price': '168.5',
  'structs-best-work': 'Lina',
  'structs-project': '=== دفتر اللاعبين ===\n1) Sara - مستوى 7 - نقاط 98.5\n2) Omar - مستوى 5 - نقاط 80\n3) Lina - مستوى 9 - نقاط 91.5\nالأفضل: Sara',
};

function flattenConditions(condition: CheckCondition, found: CheckCondition[] = []): CheckCondition[] {
  found.push(condition);
  if (condition.type === 'all' || condition.type === 'any') {
    condition.conditions.forEach((child) => flattenConditions(child, found));
  }
  if (condition.type === 'not') flattenConditions(condition.condition, found);
  return found;
}

function getScene(id: string): Scene {
  const scene = structsChallenge.scenes.find((entry) => entry.id === id);
  if (!scene) throw new Error(`Missing scene: ${id}`);
  return scene;
}

function taskCondition(id: string): CheckCondition {
  const step = getScene(id).steps.find((entry) => 'give_task' in entry);
  if (!step || !('give_task' in step)) throw new Error(`Missing give_task: ${id}`);
  return step.give_task.check;
}

function mutationIn(condition: CheckCondition, id: string): MutationCondition {
  const mutation = flattenConditions(condition).find((entry) => entry.type === 'mutate_and_run');
  if (!mutation || mutation.type !== 'mutate_and_run') throw new Error(`Missing mutate_and_run: ${id}`);
  return mutation;
}

function mutationFor(id: string): MutationCondition {
  return mutationIn(taskCondition(id), id);
}

function waitMutationFor(id: string): MutationCondition {
  const step = getScene(id).steps.find((entry) => 'wait_for' in entry);
  if (!step || !('wait_for' in step) || !step.wait_for.check) throw new Error(`Missing checked wait_for: ${id}`);
  return mutationIn(step.wait_for.check, id);
}

function targetFor(id: string): string | undefined {
  const step = getScene(id).steps.find((entry) => 'reference_output' in entry);
  return step && 'reference_output' in step ? step.reference_output.expectedOutput : undefined;
}

function sceneTargets(scene: Scene): string[] {
  const targets: string[] = [];
  if (scene.next) targets.push(scene.next);
  for (const step of scene.steps) {
    if ('goto' in step) targets.push(step.goto.scene_id);
    if ('ask_choice' in step) {
      step.ask_choice.options.forEach((option) => {
        if (option.next) targets.push(option.next);
      });
    }
    if ('give_task' in step) {
      if (step.give_task.on_success) targets.push(step.give_task.on_success);
      if (step.give_task.on_fail) targets.push(step.give_task.on_fail);
    }
    if ('wait_for' in step) {
      if (step.wait_for.on_success) targets.push(step.wait_for.on_success);
      if (step.wait_for.on_fail) targets.push(step.wait_for.on_fail);
      targets.push(...Object.values(step.wait_for.on_wrong_output ?? {}).filter((target): target is string => Boolean(target)));
      targets.push(...Object.values(step.wait_for.on_error ?? {}).filter((target): target is string => Boolean(target)));
    }
  }
  return targets;
}

describe('التحدي الرابع عشر: الصندوق الذي يجمع أشياء مختلفة', () => {
  it('يثبت الهوية والرحلة التعليمية والمخططات والخاتمة', () => {
    expect(structsChallenge).toEqual(expect.objectContaining({
      id: 'structs',
      number: 14,
      title: 'الصندوق الذي يجمع أشياء مختلفة',
      shortTitle: 'struct',
    }));
    expect(structsChallenge.starterCode).toContain('int main()');
    expect(structsChallenge.scenes.length).toBeGreaterThanOrEqual(11);
    expect(structsChallenge.scenes[0]?.id).toBe('welcome');
    expect(new Set(structsChallenge.scenes.map((scene) => scene.id)).size).toBe(structsChallenge.scenes.length);

    for (const id of ['welcome', 'structs-scattered', 'structs-anatomy', 'structs-pet-intro', 'structs-team-explain', 'structs-function-explain']) {
      expect(getScene(id).steps.some((step) => 'show_diagram' in step), id).toBe(true);
    }
    expect(getScene('structs-closing').steps.some((step) => 'complete_challenge' in step && step.complete_challenge)).toBe(true);
  });

  it('يربط كل الانتقالات بمشاهد موجودة ويجعل جميع المشاهد قابلة للوصول', () => {
    const ids = new Set(structsChallenge.scenes.map((scene) => scene.id));
    for (const scene of structsChallenge.scenes) {
      for (const target of sceneTargets(scene)) expect(ids.has(target), `${scene.id} -> ${target}`).toBe(true);
    }

    const reachable = new Set<string>(['welcome']);
    let changed = true;
    while (changed) {
      changed = false;
      for (const scene of structsChallenge.scenes) {
        if (!reachable.has(scene.id)) continue;
        for (const target of sceneTargets(scene)) {
          if (ids.has(target) && !reachable.has(target)) {
            reachable.add(target);
            changed = true;
          }
        }
      }
    }
    expect([...ids].filter((id) => !reachable.has(id))).toEqual([]);
  });

  it('يستخدم أسئلة struct الأربعة ويشرح كل إجابة خاطئة ويثبت expected outputs', () => {
    expect(questionBank.map((question) => question.id)).toEqual(['st-semicolon', 'st-dot', 'st-team-dot', 'st-function']);
    const referenced = new Set<string>();
    for (const scene of structsChallenge.scenes) {
      for (const step of scene.steps) {
        if ('quick_check' in step) referenced.add(step.quick_check.question_id);
      }
    }
    expect(referenced).toEqual(new Set(questionBank.map((question) => question.id)));

    const outputs: Record<string, string> = { 'st-dot': 'Sara\n', 'st-team-dot': 'Omar\n' };
    for (const question of questionBank) {
      const correct = question.options.filter((option) => option.correct);
      expect(correct, question.id).toHaveLength(1);
      for (const option of question.options.filter((entry) => !entry.correct)) {
        expect(option.misconception_id, `${question.id}/${option.id}`).toBeTruthy();
        expect(option.explanation, `${question.id}/${option.id}`).toBeTruthy();
      }
      if (question.type === 'output') {
        expect(question.expectedOutput, question.id).toBe(outputs[question.id]);
        expect(correct[0]?.actualOutput, question.id).toBe(question.expectedOutput);
      }
    }
  });

  it('يثبت بنك ST1..ST6 ونطاقاته الدقيقة ومخرجاته وجولة trick الوحيدة', () => {
    expect(bugBank.map((bug) => bug.id)).toEqual(['ST1', 'ST2', 'ST3', 'ST4', 'ST5', 'ST6']);
    expect(bugBank.filter((bug) => bug.trick).map((bug) => bug.id)).toEqual(['ST6']);
    expect(getScene('structs-bug').steps.some((step) => 'start_bug_hunt' in step && step.start_bug_hunt.bug_id === 'ST5')).toBe(true);

    const outputs: Record<string, string> = {
      ST1: 'Sara\n', ST2: 'Tom\n', ST3: 'Omar\n', ST4: '168.5\n', ST5: 'B\n', ST6: 'Moon 120\n',
    };
    const rangeText: Record<string, string> = {
      ST1: '}', ST2: 'name', ST3: 'team.name[0]', ST4: 'score', ST5: '>=', ST6: 'b.title',
    };
    for (const bug of bugBank) {
      expect(bug.hints, bug.id).toHaveLength(4);
      expect(bug.hints.every((hint) => hint.trim().length > 0), bug.id).toBe(true);
      expect(bug.fixedCode, bug.id).not.toBe(bug.buggyCode);
      expect(bug.expectedOutput, bug.id).toBe(outputs[bug.id]);
      expect(bug.fixedCode).toContain('int main()');
      const lines = bug.buggyCode.split('\n');
      const line = lines[bug.bugRange.line - 1];
      expect(line, bug.id).toBeDefined();
      expect(bug.bugRange.from, bug.id).toBeGreaterThanOrEqual(1);
      expect(bug.bugRange.to, bug.id).toBeLessThanOrEqual(line.length + 1);
      expect(line.slice(bug.bugRange.from - 1, bug.bugRange.to - 1), bug.id).toBe(rangeText[bug.id]);
    }
  });

  it('يحتوي تسع مهام mutate_and_run مع hidden وروابط انتظار ومراسي replacements صحيحة', () => {
    expect(taskIds.length).toBeGreaterThanOrEqual(6);
    for (const id of taskIds) {
      const mutation = mutationFor(id);
      expect(waitMutationFor(id), id).toEqual(mutation);
      expect(mutation.referenceCode, id).toContain('int main()');
      expect(mutation.tests.length, id).toBeGreaterThanOrEqual(2);
      expect(mutation.tests.some((test) => test.hidden), id).toBe(true);
      const variants = mutation.tests.map((test) => `${test.input}|${JSON.stringify(test.replacements ?? [])}`);
      expect(new Set(variants).size, id).toBe(variants.length);
      for (const test of mutation.tests) {
        for (const replacement of test.replacements ?? []) {
          expect(replacement.from.length, id).toBeGreaterThan(0);
          expect(mutation.referenceCode, `${id}: ${replacement.from}`).toContain(replacement.from);
        }
      }
    }
  });

  it('يثبت جميع قيم Book وPet وteam والمتوسط والدوال وأفضل لاعب والمشروع', () => {
    for (const id of taskIds) {
      expect(mutationFor(id).tests.map((test) => test.input), id).toEqual(expectedInputs[id]);
      expect(targetFor(id), id).toBe(expectedTargets[id]);
    }
    const bookTests = mutationFor('structs-book').tests;
    expect(bookTests[0]?.hidden).toBeUndefined();
    expect(bookTests[1]).toEqual(expect.objectContaining({
      hidden: true,
      replacements: [{ from: '"Moon"', to: '"Sun"' }, { from: '120', to: '80' }],
    }));
    expect(mutationFor('structs-pet').tests.at(-1)?.hidden).toBe(true);
    expect(mutationFor('structs-project').tests.map((test) => Boolean(test.hidden))).toEqual([false, false, false, true]);
  });

  it('يطابق كل قواعد البنية والتعابير النمطية مع الحلول المرجعية', () => {
    for (const id of taskIds) {
      const reference = mutationFor(id).referenceCode;
      for (const condition of flattenConditions(taskCondition(id))) {
        if (condition.type === 'code_structure') {
          expect(evaluateCodeStructure(condition, reference), `${id}: ${condition.rule}`).toBe(true);
        }
        if (condition.type === 'code_matches_regex') {
          expect(new RegExp(condition.pattern, condition.flags).test(reference), `${id}: ${condition.pattern}`).toBe(true);
        }
      }
    }
  });

  it('لا يمنع صناديق منفصلة في مهمة Book ويجعل المتوسط وأفضل لاعب اختياريين', () => {
    const bookRules = flattenConditions(taskCondition('structs-book'))
      .filter((condition) => condition.type === 'code_structure' || condition.type === 'code_matches_regex');
    expect(bookRules).toEqual([]);

    for (const [id, work, next] of [
      ['structs-average', 'structs-average-work', 'structs-function-explain'],
      ['structs-best', 'structs-best-work', 'structs-bug'],
    ]) {
      const choice = getScene(id).steps.find((step) => 'ask_choice' in step);
      if (!choice || !('ask_choice' in choice)) throw new Error(`Missing optional choice: ${id}`);
      expect(choice.ask_choice.options).toEqual([
        expect.objectContaining({ id: 'try', next: work }),
        expect.objectContaining({ id: 'skip', next }),
      ]);
    }
  });

  it('يفرض بنية المشروع team[10] وn وprintRow وbestIndex وأول الأعلى', () => {
    const conditions = flattenConditions(taskCondition('structs-project'));
    const structures = conditions.filter((condition) => condition.type === 'code_structure');
    expect(structures).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: 'function', name: 'printRow', beforeMain: true, parameters: 2, returnsValue: false }),
      expect.objectContaining({ rule: 'function', name: 'bestIndex', beforeMain: true, parameters: 2, returnsValue: true }),
      expect.objectContaining({ rule: 'call', name: 'printRow' }),
      expect.objectContaining({ rule: 'call', name: 'bestIndex' }),
      expect.objectContaining({ rule: 'return' }),
      expect.objectContaining({ rule: 'for', minimum: 2 }),
      expect.objectContaining({ rule: 'if' }),
      expect.objectContaining({ rule: 'array-access', name: 'team', minimum: 2 }),
      expect.objectContaining({ rule: 'variable-outside-loop', name: 'best' }),
    ]));
    const patterns = conditions.flatMap((condition) => condition.type === 'code_matches_regex' ? [condition.pattern] : []);
    expect(patterns).toEqual(expect.arrayContaining([
      'Player\\s+team\\s*\\[\\s*10\\s*\\]',
      '\\bint\\s+n\\s*;',
      'team\\s*\\[\\s*i\\s*\\]\\s*\\.\\s*score\\s*>\\s*team\\s*\\[\\s*best\\s*\\]\\s*\\.\\s*score',
    ]));
    const reference = mutationFor('structs-project').referenceCode;
    expect(reference).toContain('void printRow(int index, Player p)');
    expect(reference).toContain('int bestIndex(Player team[], int n)');
    expect(reference).toContain('int winner = bestIndex(team, n);');
    expect(reference).toContain('cout << "الأفضل: " << team[winner].name << endl;');
    expect(reference).toContain('double score;');
    const starterStep = getScene('structs-project').steps.find((step) => 'set_code' in step);
    const starter = starterStep && 'set_code' in starterStep ? starterStep.set_code.code : '';
    expect(starter).toContain('قارن النقاط');
    expect(starter).not.toContain('قارن المستويات');
  });

  it('يتحقق من المقارنة الصارمة للتعادل ومكافأة fstream', () => {
    const bestConditions = flattenConditions(taskCondition('structs-best-work'));
    expect(bestConditions).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'code_structure', rule: 'if' }),
      expect.objectContaining({ type: 'code_structure', rule: 'variable-outside-loop', name: 'best' }),
    ]));
    expect(mutationFor('structs-best-work').referenceCode).toContain('team[i].level > team[best].level');

    const bonus = getScene('structs-bonus');
    const setCode = bonus.steps.find((step) => 'set_code' in step);
    const code = setCode && 'set_code' in setCode ? setCode.set_code.code : '';
    expect(code).toContain('#include <fstream>');
    expect(code).toContain('ofstream output("players.txt")');
    expect(code).toContain('ifstream input("players.txt")');
    expect(sceneTargets(bonus)).toContain('structs-closing');
  });
});
