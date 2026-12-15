import { describe, expect, it } from 'vitest';
import { filesChallenge } from '../packs/cpp/scenes/files';
import questions from '../packs/cpp/curriculum/checks/files.questions.json';
import bugs from '../packs/cpp/curriculum/checks/files.bugs.json';
import type { Challenge, CheckCondition, Scene, SceneStep } from '../types/scene';
import { evaluateCodeStructure, type CodeStructureCondition } from './CodeStructure';
import { executeSandbox } from '../../server/interactiveRunner';

interface FileRun {
  input: string;
  expectedFiles?: Record<string, string>;
  hidden?: boolean;
}

interface FileMutationTest {
  input: string;
  hidden?: boolean;
  initialFiles?: Record<string, string>;
  runs?: FileRun[];
}

interface FileMutationCondition {
  type: 'mutate_and_run';
  referenceCode: string;
  tests: FileMutationTest[];
}

interface QuestionEntry {
  id: string;
  options: Array<{ correct?: boolean; explanation?: string; misconception_id?: string }>;
}

interface BugEntry {
  id: string;
  buggyCode: string;
  fixedCode: string;
  hints: string[];
  trick?: boolean;
  bugRange: { line: number; from: number; to: number };
}

const taskIds = [
  'files-write-name',
  'files-write-scores',
  'files-read-scores',
  'files-append-name',
  'files-visits',
  'files-players-work',
  'files-project',
];

function flatten(condition: CheckCondition, found: CheckCondition[] = []): CheckCondition[] {
  found.push(condition);
  if (condition.type === 'all' || condition.type === 'any') {
    condition.conditions.forEach((child) => flatten(child, found));
  }
  if (condition.type === 'not') flatten(condition.condition, found);
  return found;
}

function sceneById(challenge: Challenge, id: string): Scene {
  const scene = challenge.scenes.find((candidate) => candidate.id === id);
  expect(scene, `المشهد غير موجود: ${id}`).toBeDefined();
  return scene!;
}

function taskCheck(id: string): CheckCondition {
  const scene = sceneById(filesChallenge, id);
  const step = scene.steps.find((candidate) => 'give_task' in candidate);
  expect(step, `مهمة بلا give_task: ${id}`).toBeDefined();
  return step && 'give_task' in step ? step.give_task.check : { type: 'all', conditions: [] };
}

function taskConditions(id: string): CheckCondition[] {
  return flatten(taskCheck(id));
}

function mutation(id: string): FileMutationCondition {
  const condition = taskConditions(id).find((candidate) => candidate.type === 'mutate_and_run');
  expect(condition, `مهمة بلا mutate_and_run: ${id}`).toBeDefined();
  return condition as unknown as FileMutationCondition;
}

function targets(step: SceneStep): string[] {
  if ('goto' in step) return [step.goto.scene_id];
  if ('ask_choice' in step) return step.ask_choice.options.flatMap((option) => option.next ? [option.next] : []);
  if ('give_task' in step) return [step.give_task.on_success, step.give_task.on_fail].filter((target): target is string => Boolean(target));
  if ('wait_for' in step) {
    return [
      step.wait_for.on_success,
      step.wait_for.on_fail,
      ...Object.values(step.wait_for.on_wrong_output ?? {}),
      ...Object.values(step.wait_for.on_error ?? {}),
    ].filter((target): target is string => Boolean(target));
  }
  return [];
}

function rangeText(bug: BugEntry): string {
  const line = bug.buggyCode.split('\n')[bug.bugRange.line - 1] ?? '';
  return line.slice(bug.bugRange.from - 1, bug.bugRange.to - 1);
}

describe('التحدي الخامس عشر: الملفات الحقيقية', () => {
  it('يثبت الهوية والمشاهد والتحولات والوصول والخاتمة', () => {
    expect(filesChallenge).toMatchObject({
      id: 'files', number: 15, title: 'الملفات الحقيقية', shortTitle: 'الحفظ والقراءة',
    });
    expect(filesChallenge.scenes.length).toBeGreaterThanOrEqual(11);
    expect(filesChallenge.scenes[0]?.id).toBe('welcome');
    expect(filesChallenge.starterCode).toContain('int main()');

    const ids = filesChallenge.scenes.map((scene) => scene.id);
    const known = new Set(ids);
    expect(known.size).toBe(ids.length);
    for (const scene of filesChallenge.scenes) {
      for (const step of scene.steps) {
        for (const target of targets(step)) expect(known.has(target), `هدف غير موجود: ${target}`).toBe(true);
      }
    }

    const reachable = new Set<string>(['welcome']);
    let changed = true;
    while (changed) {
      changed = false;
      for (const scene of filesChallenge.scenes) {
        if (!reachable.has(scene.id)) continue;
        for (const step of scene.steps) {
          for (const target of targets(step)) {
            if (known.has(target) && !reachable.has(target)) {
              reachable.add(target);
              changed = true;
            }
          }
        }
      }
    }
    expect(ids.filter((id) => !reachable.has(id))).toEqual([]);
    expect(filesChallenge.scenes.some((scene) => scene.steps.some((step) => 'complete_challenge' in step))).toBe(true);

    const optionalChoices = filesChallenge.scenes.filter((scene) => scene.steps.some((step) => 'ask_choice' in step));
    expect(optionalChoices.map((scene) => scene.id)).toEqual(['files-players', 'files-players-help']);
    expect(sceneById(filesChallenge, 'files-bug').steps.some((step) => 'start_bug_hunt' in step && step.start_bug_hunt.bug_id === 'FL2')).toBe(true);
  });

  it('يتحقق من بنكي الأسئلة والأخطاء ونطاقات FL الدقيقة والجولة الخادعة', () => {
    const questionBank = questions as QuestionEntry[];
    expect(questionBank.length).toBeGreaterThanOrEqual(4);
    const questionIds = new Set(questionBank.map((question) => question.id));
    for (const question of questionBank) {
      expect(question.options.filter((option) => option.correct)).toHaveLength(1);
      for (const option of question.options.filter((candidate) => !candidate.correct)) {
        expect(option.explanation).toBeTruthy();
        expect(option.misconception_id).toBeTruthy();
      }
    }
    for (const scene of filesChallenge.scenes) {
      for (const step of scene.steps) {
        if ('quick_check' in step) expect(questionIds.has(step.quick_check.question_id)).toBe(true);
      }
    }

    const bugBank = bugs as BugEntry[];
    expect(bugBank.map((bug) => bug.id)).toEqual(['FL1', 'FL2', 'FL3', 'FL4', 'FL5', 'FL6']);
    expect(bugBank.filter((bug) => bug.trick).map((bug) => bug.id)).toEqual(['FL6']);
    for (const bug of bugBank) {
      expect(bug.hints).toHaveLength(4);
      expect(bug.buggyCode).not.toBe(bug.fixedCode);
      expect(bug.fixedCode).toContain('int main()');
      const lines = bug.buggyCode.split('\n');
      expect(bug.bugRange.line).toBeGreaterThan(0);
      expect(bug.bugRange.line).toBeLessThanOrEqual(lines.length);
      expect(bug.bugRange.from).toBeGreaterThanOrEqual(1);
      expect(bug.bugRange.to).toBeLessThanOrEqual((lines[bug.bugRange.line - 1]?.length ?? 0) + 1);
    }
    expect(bugBank.map(rangeText)).toEqual([
      '"name"',
      'in >> score',
      'ofstream out("names.txt")',
      'int total = 0',
      'in.close()',
      'ofstream out("names.txt", ios::app)',
    ]);
  });

  it('يحفظ initialFiles وruns وexpectedFiles وinput التقليدي وhidden في المهام السبع', () => {
    for (const id of taskIds) {
      const check = mutation(id);
      expect(check.referenceCode, id).toContain('int main()');
      expect(check.tests.length, id).toBeGreaterThanOrEqual(2);
      expect(check.tests.some((test) => test.hidden), `hidden مطلوب في ${id}`).toBe(true);
      expect(check.tests.some((test) => test.runs?.some((run) => run.hidden)), `run مخفي مطلوب في ${id}`).toBe(true);
      expect(new Set(check.tests.map((test) => JSON.stringify(test))).size).toBe(check.tests.length);
      for (const test of check.tests) {
        expect(test.initialFiles, `initialFiles مطلوب في ${id}`).toBeDefined();
        expect(test.runs?.length, `runs مطلوب في ${id}`).toBeGreaterThan(0);
        expect(test.input, `input التقليدي لا يطابق أول run في ${id}`).toBe(test.runs?.[0]?.input);
        for (const run of test.runs ?? []) {
          expect(typeof run.input).toBe('string');
          expect(run.expectedFiles, `expectedFiles مطلوب في ${id}`).toBeDefined();
          expect(Object.keys(run.expectedFiles ?? {}).length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('يطابق فحوص البنية والتعابير النمطية مع المراجع لا مع كلام الشرح فقط', () => {
    for (const id of taskIds) {
      const referenceCode = mutation(id).referenceCode;
      for (const condition of taskConditions(id)) {
        if (condition.type === 'code_structure') {
          expect(evaluateCodeStructure(condition as CodeStructureCondition, referenceCode), `${id}/${condition.rule}`).toBe(true);
        }
        if (condition.type === 'code_matches_regex') {
          expect(new RegExp(condition.pattern, condition.flags).test(referenceCode), `${id}/${condition.pattern}`).toBe(true);
        }
      }
    }

    expect(taskConditions('files-read-scores')).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'code_structure', rule: 'while' }),
      expect.objectContaining({ type: 'code_structure', rule: 'variable-outside-loop', name: 'total' }),
      expect.objectContaining({ type: 'code_structure', rule: 'variable-outside-loop', name: 'count' }),
    ]));
    expect(taskConditions('files-players-work')).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'code_structure', rule: 'function', name: 'savePlayer', beforeMain: true, parameters: 1 }),
      expect.objectContaining({ type: 'code_structure', rule: 'call', name: 'savePlayer' }),
    ]));
  });

  it('يفحص الكتابة والقراءة والإضافة والعداد بمحتوى الملفات الفعلي', () => {
    const names = mutation('files-write-name').tests;
    expect(names.map((test) => test.input)).toEqual(['Sara\n', 'Omar\n']);
    expect(names[0]?.runs?.[0]?.expectedFiles).toEqual({ 'name.txt': 'Sara\n' });
    expect(names[1]?.runs?.[0]?.expectedFiles).toEqual({ 'name.txt': 'Omar\n' });

    const scores = mutation('files-write-scores').tests;
    for (const test of scores) {
      const contents = test.runs?.[0]?.expectedFiles?.['scores.txt'] ?? '';
      expect(contents.trimEnd().split('\n')).toHaveLength(3);
    }

    const reads = mutation('files-read-scores').tests;
    expect(reads.map((test) => test.initialFiles?.['scores.txt'])).toEqual([
      '80\n90\n70\n', '10\n20\n30\n40\n', '5\n15\n25\n35\n45\n',
    ]);
    for (const test of reads) expect(test.runs?.[0]?.expectedFiles).toEqual(test.initialFiles);

    const appended = mutation('files-append-name').tests;
    expect(appended[0]?.initialFiles).toEqual({ 'names.txt': 'Sara\n' });
    expect(appended[0]?.runs?.[0]?.expectedFiles).toEqual({ 'names.txt': 'Sara\nOmar\n' });

    const visits = mutation('files-visits').tests;
    expect(visits[0]?.runs?.map((run) => run.expectedFiles?.['visits.txt'])).toEqual(['1\n', '2\n']);
    expect(visits[1]?.runs?.map((run) => run.expectedFiles?.['visits.txt'])).toEqual(['5\n', '6\n']);

    const players = mutation('files-players-work').tests;
    expect(players[0]?.runs?.map((run) => run.expectedFiles?.['players.txt'])).toEqual([
      'Sara 90\n', 'Sara 90\nOmar 85\n',
    ]);
    expect(players[1]?.runs?.[0]?.expectedFiles).toEqual({ 'players.txt': 'Existing 50\nLina 100\n' });
  });

  it('يفرض مشروع الدفتر الدائم ويثبت الدوام والفراغ وإضافة لاعبين وdefault', () => {
    const checks = taskConditions('files-project');
    expect(checks).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'code_structure', rule: 'function', name: 'addPlayer', beforeMain: true, parameters: 0 }),
      expect.objectContaining({ type: 'code_structure', rule: 'function', name: 'showBook', beforeMain: true, parameters: 0 }),
      expect.objectContaining({ type: 'code_structure', rule: 'call', name: 'addPlayer' }),
      expect.objectContaining({ type: 'code_structure', rule: 'call', name: 'showBook' }),
      expect.objectContaining({ type: 'code_structure', rule: 'while' }),
      expect.objectContaining({ type: 'code_structure', rule: 'if' }),
      expect.objectContaining({ type: 'code_structure', rule: 'variable-outside-loop', name: 'choice' }),
    ]));
    const patterns = checks.flatMap((condition) => condition.type === 'code_matches_regex' ? [condition.pattern] : []);
    expect(patterns).toEqual(expect.arrayContaining([
      'while\\s*\\(\\s*choice\\s*!=\\s*3\\s*\\)',
      'switch\\s*\\(\\s*choice\\s*\\)',
      'case\\s+1\\s*:',
      'case\\s+2\\s*:',
      'default\\s*:',
    ]));

    const project = mutation('files-project');
    expect(project.referenceCode).toContain('الدفتر فارغ');
    expect(project.referenceCode).toContain('ios::app');
    const persistence = project.tests[0];
    expect(persistence?.runs?.map((run) => run.input)).toEqual(['1\nSara\n98.5\n3\n', '2\n3\n']);
    expect(persistence?.runs?.map((run) => run.expectedFiles?.['scores.txt'])).toEqual(['Sara 98.5\n', 'Sara 98.5\n']);

    const twoPlayers = project.tests.find((test) => test.input.includes('Omar'));
    expect(twoPlayers?.runs?.[0]?.expectedFiles).toEqual({ 'scores.txt': 'Omar 87\nLina 92.25\n' });
    const empty = project.tests.find((test) => test.input === '2\n3\n');
    expect(empty?.runs?.[0]?.expectedFiles).toEqual({ 'scores.txt': '' });
    const invalid = project.tests.find((test) => test.input === '9\n3\n');
    expect(invalid?.hidden).toBe(true);
    expect(invalid?.runs?.[0]).toMatchObject({ hidden: true, expectedFiles: { 'scores.txt': '' } });
  });

  it('ينفذ الدفتر فعلياً ويثبت بقاء الملف ومنع default عند الخروج', async () => {
    const project = mutation('files-project');
    const result = await executeSandbox({
      code: project.referenceCode,
      initialFiles: { 'scores.txt': '' },
      runs: [
        { input: '1\nSara\n98.5\n3\n', expectedFiles: { 'scores.txt': 'Sara 98.5\n' } },
        { input: '2\n3\n', expectedFiles: { 'scores.txt': 'Sara 98.5\n' } },
      ],
    });
    expect(result.success).toBe(true);
    expect(result.files['scores.txt']).toBe('Sara 98.5\n');
    const output = result.results.map((run) => run.stdout).join('');
    expect(output).toContain('Sara 98.5');
    expect(output).toContain('وداعاً');
    expect(output).not.toContain('اختيار غير صحيح');
  }, 30_000);

  it('يعرض مكافأة try/catch ويختم التحدي', () => {
    const bonus = sceneById(filesChallenge, 'files-bonus');
    const setCode = bonus.steps.find((step) => 'set_code' in step);
    const code = setCode && 'set_code' in setCode ? setCode.set_code.code : '';
    expect(code).toContain('try {');
    expect(code).toContain('catch (const exception& error)');
    expect(code).toContain('ifstream in("scores.txt")');
    const closing = sceneById(filesChallenge, 'files-closing');
    expect(closing.steps.some((step) => 'award_stars' in step)).toBe(true);
    expect(closing.steps.some((step) => 'complete_challenge' in step)).toBe(true);
  });
});
