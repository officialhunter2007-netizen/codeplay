import { describe, expect, it } from 'vitest';
import { logicChallenge } from '../packs/cpp/scenes/logic';
import questions from '../packs/cpp/curriculum/checks/logic.questions.json';
import bugs from '../packs/cpp/curriculum/checks/logic.bugs.json';
import type { CheckCondition, Scene } from '../types/scene';
import { evaluateCheck } from './checks';

type MutationCondition = Extract<CheckCondition, { type: 'mutate_and_run' }>;

const taskIds = [
  'logic-gate',
  'logic-playground',
  'logic-free',
  'logic-weekend',
  'logic-score-range',
  'logic-estimate-work',
  'logic-coupon',
  'logic-project',
] as const;

function flatten(condition: CheckCondition, found: CheckCondition[] = []): CheckCondition[] {
  found.push(condition);
  if (condition.type === 'all' || condition.type === 'any') {
    condition.conditions.forEach((child) => flatten(child, found));
  }
  if (condition.type === 'not') flatten(condition.condition, found);
  return found;
}

function sceneById(id: string): Scene {
  const scene = logicChallenge.scenes.find((candidate) => candidate.id === id);
  if (!scene) throw new Error(`مشهد مفقود: ${id}`);
  return scene;
}

function taskConditions(id: string): CheckCondition[] {
  const step = sceneById(id).steps.find((candidate) => 'give_task' in candidate);
  if (!step || !('give_task' in step)) throw new Error(`مهمة مفقودة: ${id}`);
  return flatten(step.give_task.check);
}

function mutationFor(id: string): MutationCondition {
  const mutation = taskConditions(id).find((condition) => condition.type === 'mutate_and_run');
  if (!mutation || mutation.type !== 'mutate_and_run') throw new Error(`اختبار mutation مفقود: ${id}`);
  return mutation;
}

function starterFor(id: string): string {
  const step = sceneById(id).steps.find((candidate) => 'set_code' in candidate);
  if (!step || !('set_code' in step)) throw new Error(`كود البداية مفقود: ${id}`);
  return step.set_code.code;
}

function inputsFor(id: string): string[] {
  return mutationFor(id).tests.map((test) => test.input);
}

function targetsFor(scene: Scene): string[] {
  const targets = scene.next ? [scene.next] : [];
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
      targets.push(...Object.values(step.wait_for.on_wrong_output ?? {}));
      targets.push(...Object.values(step.wait_for.on_error ?? {}));
      targets.push(...Object.values(step.wait_for.on_level_change ?? {}).filter((target): target is string => Boolean(target)));
    }
    if ('branch_by_level' in step) {
      targets.push(...Object.values(step.branch_by_level.map).filter((target): target is string => Boolean(target)));
    }
  }
  return targets;
}

function expectStaticChecksAccept(id: string, code: string): void {
  const staticChecks = taskConditions(id).filter(
    (condition) => condition.type === 'code_structure' || condition.type === 'code_matches_regex',
  );
  expect(staticChecks.length, id).toBeGreaterThan(0);
  for (const condition of staticChecks) {
    expect(evaluateCheck(condition, { code, initialCode: '', output: '' }), `${id}: ${condition.type}`).toBe(true);
  }
}

describe('التحدي الثاني عشر: الشرطان معاً', () => {
  it('يثبت الهوية والرحلة والمخططات المنطقية والدرجات الثلاث', () => {
    expect(logicChallenge).toMatchObject({ id: 'logic', number: 12, title: 'الشرطان معاً', shortTitle: 'و / أو' });
    expect(logicChallenge.starterCode).toContain('int main()');
    expect(logicChallenge.scenes.length).toBeGreaterThanOrEqual(11);
    expect(logicChallenge.scenes[0]?.id).toBe('welcome');
    expect(logicChallenge.scenes[0]?.steps.some((step) => 'show_target' in step && step.show_target.output?.includes('السعر: 30'))).toBe(true);

    const journey = [
      'welcome', 'logic-and-experiment', 'logic-truth-table', 'logic-and', 'logic-gate',
      'logic-or', 'logic-range', 'logic-not-parentheses', 'logic-estimate',
      'logic-bug', 'logic-project', 'logic-bonus', 'logic-closing',
    ];
    let previous = -1;
    for (const id of journey) {
      const index = logicChallenge.scenes.findIndex((scene) => scene.id === id);
      expect(index, id).toBeGreaterThan(previous);
      previous = index;
    }

    const firstCodeIndex = logicChallenge.scenes.findIndex((scene) => scene.steps.some((step) => 'set_code' in step));
    expect(logicChallenge.scenes[firstCodeIndex]?.id).toBe('logic-gate');
    expect(logicChallenge.scenes.findIndex((scene) => scene.id === 'logic-and-experiment')).toBeLessThan(firstCodeIndex);

    const diagrams = logicChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => 'show_diagram' in step ? [step.show_diagram] : []));
    expect(diagrams.length).toBeGreaterThanOrEqual(7);
    for (const diagram of diagrams) {
      expect(diagram.type).toBe('logic_flow');
      expect(diagram.data).toMatchObject({ title: expect.any(String), steps: expect.any(Array) });
    }
    const truth = sceneById('logic-truth-table').steps.find((step) => 'show_diagram' in step);
    expect(truth && 'show_diagram' in truth ? truth.show_diagram.data : undefined).toMatchObject({
      operator: '&&',
      rows: [
        { first: true, second: true, result: true },
        { first: true, second: false, result: false },
        { first: false, second: true, result: false },
        { first: false, second: false, result: false },
      ],
    });

    const awards = logicChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => 'award_stars' in step ? [{ scene: scene.id, count: step.award_stars.count }] : []));
    expect(awards).toEqual([
      { scene: 'logic-estimate-success', count: 1 },
      { scene: 'logic-closing', count: 2 },
    ]);
    expect(sceneById('logic-closing').steps.some((step) => 'complete_challenge' in step && step.complete_challenge)).toBe(true);
  });

  it('يتحقق من IDs والروابط وإمكانية الوصول إلى كل مشهد', () => {
    const ids = logicChallenge.scenes.map((scene) => scene.id);
    const idSet = new Set(ids);
    expect(idSet.size).toBe(ids.length);

    for (const scene of logicChallenge.scenes) {
      for (const target of targetsFor(scene)) {
        expect(idSet.has(target), `${scene.id} -> ${target}`).toBe(true);
      }
    }

    const reachable = new Set<string>(['welcome']);
    let changed = true;
    while (changed) {
      changed = false;
      for (const scene of logicChallenge.scenes) {
        if (!reachable.has(scene.id)) continue;
        for (const target of targetsFor(scene)) {
          if (idSet.has(target) && !reachable.has(target)) {
            reachable.add(target);
            changed = true;
          }
        }
      }
    }
    expect(ids.filter((id) => !reachable.has(id))).toEqual([]);
  });

  it('يتحقق من بنك الأسئلة ومراجع && و|| والمدى والأقواس وcase', () => {
    expect(questions.map((question) => question.id)).toEqual([
      'lg-and-before-code', 'lg-truth-table', 'lg-and-boundary', 'lg-or-boundary', 'lg-range', 'lg-parens', 'lg-case',
    ]);
    expect(new Set(questions.map((question) => question.id)).size).toBe(questions.length);
    const referenced = new Set<string>();
    for (const scene of logicChallenge.scenes) {
      for (const step of scene.steps) {
        if ('quick_check' in step) referenced.add(step.quick_check.question_id);
      }
    }
    for (const question of questions) {
      expect(referenced.has(question.id), question.id).toBe(true);
      expect(question.options.filter((option) => option.correct).length, question.id).toBe(1);
      for (const option of question.options.filter((candidate) => !candidate.correct)) {
        expect(option.misconception_id?.trim(), `${question.id}/${option.id}`).toBeTruthy();
        expect(option.explanation?.trim(), `${question.id}/${option.id}`).toBeTruthy();
      }
    }
    expect(questions.find((question) => question.id === 'lg-case')?.expectedOutput).toBe('عطلة\n');
  });

  it('يتحقق من LG1..LG6 وأربع تلميحات ونطاقات دقيقة وtrick سليم', () => {
    expect(bugs.map((bug) => bug.id)).toEqual(['LG1', 'LG2', 'LG3', 'LG4', 'LG5', 'LG6']);
    expect(bugs.filter((bug) => bug.trick).map((bug) => bug.id)).toEqual(['LG6']);
    const expectedRanges: Record<string, string> = {
      LG1: '&',
      LG2: '||',
      LG3: '||',
      LG4: '6',
      LG5: '(isVip || coupon == 1) && age >= 18',
      LG6: '(coupon == 1 && age >= 18)',
    };
    for (const bug of bugs) {
      expect(bug.hints, bug.id).toHaveLength(4);
      expect(bug.hints.every((hint) => hint.trim().length > 0), bug.id).toBe(true);
      expect(bug.fixedCode, bug.id).not.toBe(bug.buggyCode);
      expect(bug.expectedOutput.trim(), bug.id).toBeTruthy();
      const lines = bug.buggyCode.split('\n');
      const line = lines[bug.bugRange.line - 1];
      expect(line, bug.id).toBeDefined();
      expect(line.slice(bug.bugRange.from - 1, bug.bugRange.to - 1), bug.id).toBe(expectedRanges[bug.id]);
    }
    expect(bugs[4]?.buggyCode).toContain('(isVip || coupon == 1) && age >= 18');
    expect(bugs[4]?.fixedCode).toContain('isVip || (coupon == 1 && age >= 18)');
    expect(sceneById('logic-bug').steps.some((step) => 'start_bug_hunt' in step && step.start_bug_hunt.bug_id === 'LG5')).toBe(true);
  });

  it('يفرض ثماني مهام mutate_and_run متنوعة مع hidden وبنية if/else', () => {
    expect(taskIds.length).toBeGreaterThanOrEqual(6);
    for (const id of taskIds) {
      const conditions = taskConditions(id);
      const mutation = mutationFor(id);
      expect(mutation.referenceCode, id).toContain('#include <iostream>');
      expect(mutation.referenceCode, id).toContain('int main()');
      expect(mutation.tests.length, id).toBeGreaterThanOrEqual(5);
      expect(mutation.tests.some((test) => test.hidden), id).toBe(true);
      expect(new Set(mutation.tests.map((test) => test.input)).size, id).toBe(mutation.tests.length);
      expect(mutation.referenceCode, id).not.toMatch(/\b(?:bool|switch)\b/);
      expect(starterFor(id), id).not.toMatch(/\b(?:bool|switch)\b/);
      const requiredRules = id === 'logic-estimate-work' ? ['if'] : ['if', 'else'];
      for (const rule of requiredRules) {
        expect(conditions, `${id}/${rule}`).toEqual(expect.arrayContaining([
          expect.objectContaining({ type: 'code_structure', rule }),
        ]));
      }
      for (const condition of conditions.filter((candidate) => candidate.type === 'code_matches_regex')) {
        if (condition.type !== 'code_matches_regex') continue;
        expect(() => new RegExp(condition.pattern, condition.flags), id).not.toThrow();
        expect(new RegExp(condition.pattern, condition.flags).test(mutation.referenceCode), `${id}: ${condition.pattern}`).toBe(true);
      }
    }

    const mutationSteps = logicChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => {
      if ('give_task' in step) return flatten(step.give_task.check).filter((condition) => condition.type === 'mutate_and_run');
      if ('wait_for' in step && step.wait_for.check) return flatten(step.wait_for.check).filter((condition) => condition.type === 'mutate_and_run');
      return [];
    }));
    expect(mutationSteps.length).toBe(18);
  });

  it('يثبت قيم && الأربع وحدود الملعب والمجاني والعطلة', () => {
    expect(mutationFor('logic-gate').tests).toEqual([
      { input: '12\n125\n' },
      { input: '12\n100\n' },
      { input: '8\n125\n' },
      { input: '10\n120\n' },
      { input: '9\n120\n', hidden: true },
      { input: '10\n119\n', hidden: true },
    ]);
    expect(mutationFor('logic-gate').referenceCode).toContain('if (age >= 10 && height >= 120)');
    expect(mutationFor('logic-gate').referenceCode).toContain('cout << "تفضل"');
    expect(mutationFor('logic-gate').referenceCode).toContain('cout << "عذراً"');

    expect(inputsFor('logic-playground')).toEqual(['6\n1\n', '12\n1\n', '5\n1\n', '13\n1\n', '8\n0\n', '6\n0\n', '12\n0\n']);
    expect(inputsFor('logic-free')).toEqual(['4\n', '5\n', '59\n', '60\n', '0\n', '61\n']);
    expect(inputsFor('logic-weekend')).toEqual(['5\n', '6\n', '4\n', '7\n', '0\n']);
    expect(mutationFor('logic-playground').tests.slice(-2).every((test) => test.hidden)).toBe(true);
    expect(mutationFor('logic-free').tests.slice(-2).every((test) => test.hidden)).toBe(true);
    expect(mutationFor('logic-weekend').tests.slice(-2).every((test) => test.hidden)).toBe(true);
  });

  it('يغطي المدى 0..100 و8..21 والقسيمة مع الحدود المخفية', () => {
    expect(inputsFor('logic-score-range')).toEqual(['8\n', '21\n', '14\n', '7\n', '22\n', '0\n', '30\n']);
    expect(inputsFor('logic-estimate-work')).toEqual(['7\n', '22\n', '12\n', '8\n', '21\n', '0\n', '30\n']);
    expect(mutationFor('logic-score-range').referenceCode).toContain('hour >= 8 && hour <= 21');
    expect(mutationFor('logic-estimate-work').referenceCode).toContain('hour < 8 || hour > 21');
    expect(inputsFor('logic-coupon')).toEqual([
      '60\n0\n', '59\n0\n', '18\n1\n', '17\n1\n', '30\n1\n', '30\n0\n', '75\n0\n', '18\n0\n',
    ]);
    expect(mutationFor('logic-score-range').tests.slice(-2).every((test) => test.hidden)).toBe(true);
    expect(mutationFor('logic-estimate-work').tests.slice(-2).every((test) => test.hidden)).toBe(true);
    expect(mutationFor('logic-coupon').tests.slice(-3).every((test) => test.hidden)).toBe(true);
    expect(mutationFor('logic-coupon').referenceCode).toContain('age >= 60 || (coupon == 1 && age >= 18)');
    expect(sceneById('logic-or-truth-table').steps.some((step) => 'show_diagram' in step && JSON.stringify(step.show_diagram.data).includes('"operator":"||"'))).toBe(true);
    expect(sceneById('logic-not-small-work').steps.some((step) => 'give_task' in step)).toBe(true);
    expect(inputsFor('logic-not-small-work')).toEqual(['12\n', '30\n', '11\n']);
  });

  it('لا يرفض if المتداخلة السليمة في مهمتي المدى', () => {
    const nestedScore = `#include <iostream>
using namespace std;
int main() {
    int score;
    cin >> score;
    if (score >= 0) {
        if (score <= 100) cout << "درجة صحيحة" << endl;
        else cout << "خارج المدى" << endl;
    } else {
        cout << "خارج المدى" << endl;
    }
    return 0;
}`;
    const nestedAge = `#include <iostream>
using namespace std;
int main() {
    int hour;
    cin >> hour;
    if (hour < 8 || hour > 21) {
        cout << "خارج الساعات" << endl;
    }
    return 0;
}`;
    expect(nestedScore).not.toContain('&&');
    expect(nestedAge).not.toContain('&&');
    expectStaticChecksAccept('logic-score-range', nestedScore);
    expectStaticChecksAccept('logic-estimate-work', nestedAge);
  });

  it('يثبت حالات المشروع السبع وترتيب else if ومكافأة switch', () => {
    const project = mutationFor('logic-project');
    expect(project.tests).toEqual([
      { input: '12\n125\n0\n' },
      { input: '8\n110\n0\n' },
      { input: '4\n100\n1\n' },
      { input: '3\n90\n0\n' },
      { input: '10\n120\n0\n' },
      { input: '9\n125\n0\n', hidden: true },
      { input: '12\n119\n0\n', hidden: true },
    ]);
    expect(project.referenceCode).toContain('cout << "تذكرتك: مجانية"');
    expect(project.referenceCode).toContain('cout << "تذكرتك: دخول كامل"');
    expect(project.referenceCode).toContain('cout << "تذكرتك: ألعاب الصغار"');
    expect(project.referenceCode).toContain('cout << "السعر: 30"');
    const free = project.referenceCode.indexOf('if (age < 4)');
    const full = project.referenceCode.indexOf('else if (age >= 10 && height >= 120)');
    const fallback = project.referenceCode.indexOf('} else {', full);
    expect(free).toBeGreaterThanOrEqual(0);
    expect(full).toBeGreaterThan(free);
    expect(fallback).toBeGreaterThan(full);

    const bonusCode = sceneById('logic-bonus').steps.find((step) => 'set_code' in step);
    const code = bonusCode && 'set_code' in bonusCode ? bonusCode.set_code.code : '';
    expect(code).toContain('switch (day)');
    expect(code).toContain('case 5:');
    expect(code).toContain('case 6:');
    expect(code).toContain('default:');
    expect(code).toContain('break;');
  });
});
