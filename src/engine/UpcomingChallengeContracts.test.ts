import { describe, expect, it } from 'vitest';
import type { Challenge, CheckCondition, Scene } from '../types/scene';
import { tryCatchChallenge } from '../packs/cpp/scenes/tryCatch';
import { shapeFunctionsChallenge } from '../packs/cpp/scenes/shapeFunctions';
import { referencesChallenge } from '../packs/cpp/scenes/references';
import { pointersChallenge } from '../packs/cpp/scenes/pointers';
import { filesChallenge } from '../packs/cpp/scenes/files';
import tryCatchQuestions from '../packs/cpp/curriculum/checks/tryCatch.questions.json';
import tryCatchBugs from '../packs/cpp/curriculum/checks/tryCatch.bugs.json';
import shapeFunctionsQuestions from '../packs/cpp/curriculum/checks/shapeFunctions.questions.json';
import shapeFunctionsBugs from '../packs/cpp/curriculum/checks/shapeFunctions.bugs.json';
import referencesQuestions from '../packs/cpp/curriculum/checks/references.questions.json';
import referencesBugs from '../packs/cpp/curriculum/checks/references.bugs.json';
import pointersQuestions from '../packs/cpp/curriculum/checks/pointers.questions.json';
import pointersBugs from '../packs/cpp/curriculum/checks/pointers.bugs.json';
import filesQuestions from '../packs/cpp/curriculum/checks/files.questions.json';
import filesBugs from '../packs/cpp/curriculum/checks/files.bugs.json';
import { evaluateCodeStructure, type CodeStructureCondition } from './CodeStructure';
import { executeSandbox } from '../../server/interactiveRunner';
import { verifyAdvancedChallenge } from './AdvancedChallengeTestUtils';

interface QuestionEntry {
  id: string;
  prompt: string;
  options: Array<{ correct?: boolean; explanation?: string; misconception_id?: string }>;
}

interface BugEntry {
  id: string;
  failure: 'compile' | 'wrong_output' | 'runtime';
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  stdin?: string;
  hints: string[];
  trick?: boolean;
  bugRange: { line: number; from: number; to: number };
}

interface ChallengeCase {
  id: string;
  number: number;
  bugPrefix: string;
  challenge: Challenge;
  questions: QuestionEntry[];
  bugs: BugEntry[];
  requiredAstRules: string[];
}

interface MutationEntry {
  scene: Scene;
  condition: Extract<CheckCondition, { type: 'mutate_and_run' }>;
  structures: CodeStructureCondition[];
  onSuccess?: string;
}

const cases: ChallengeCase[] = [
  {
    id: 'try-catch', number: 16, bugPrefix: 'TC', challenge: tryCatchChallenge,
    questions: tryCatchQuestions as unknown as QuestionEntry[], bugs: tryCatchBugs as unknown as BugEntry[],
    requiredAstRules: ['try', 'catch', 'throw'],
  },
  {
    id: 'shape-functions', number: 17, bugPrefix: 'SH', challenge: shapeFunctionsChallenge,
    questions: shapeFunctionsQuestions as unknown as QuestionEntry[], bugs: shapeFunctionsBugs as unknown as BugEntry[],
    requiredAstRules: ['return-outside-loop', 'function-calls-function'],
  },
  {
    id: 'references', number: 18, bugPrefix: 'RF', challenge: referencesChallenge,
    questions: referencesQuestions as unknown as QuestionEntry[], bugs: referencesBugs as unknown as BugEntry[],
    requiredAstRules: ['reference-parameter', 'function-calls-function'],
  },
  {
    id: 'pointers', number: 19, bugPrefix: 'PT', challenge: pointersChallenge,
    questions: pointersQuestions as unknown as QuestionEntry[], bugs: pointersBugs as unknown as BugEntry[],
    requiredAstRules: ['pointer-declaration', 'address-of', 'pointer-dereference', 'null-pointer-check'],
  },
];

function collectConditions(
  condition: CheckCondition,
  mutations: MutationEntry['condition'][] = [],
  structures: CodeStructureCondition[] = [],
): { mutations: MutationEntry['condition'][]; structures: CodeStructureCondition[] } {
  if (condition.type === 'mutate_and_run') mutations.push(condition);
  if (condition.type === 'code_structure') structures.push(condition as CodeStructureCondition);
  if (condition.type === 'all' || condition.type === 'any') {
    for (const child of condition.conditions) collectConditions(child, mutations, structures);
  }
  if (condition.type === 'not') collectConditions(condition.condition, mutations, structures);
  return { mutations, structures };
}

function mutationEntries(challenge: Challenge): MutationEntry[] {
  const entries: MutationEntry[] = [];
  for (const scene of challenge.scenes) {
    for (const step of scene.steps) {
      if (!('give_task' in step)) continue;
      const { mutations, structures } = collectConditions(step.give_task.check);
      for (const condition of mutations) {
        entries.push({ scene, condition, structures, onSuccess: step.give_task.on_success });
      }
    }
  }
  return entries;
}

function sceneById(challenge: Challenge, id: string): Scene {
  const scene = challenge.scenes.find((candidate) => candidate.id === id);
  expect(scene, `المشهد غير موجود: ${challenge.id}/${id}`).toBeDefined();
  return scene!;
}

function normalizedBugCode(code: string): string {
  // الجولة الخادعة قد تختلف بأسطر فارغة فقط؛ لا نقبل اختلافاً برمجياً آخر.
  return code.replace(/\r\n/g, '\n').split('\n').filter((line) => line.trim().length > 0).join('\n').trim();
}

describe.each(cases)('عقود التحدي القادم $id', (entry) => {
  it('يثبت الهوية والوصول والروابط والاختبارات المخفية والبنوك', () => {
    expect(entry.challenge.id).toBe(entry.id);
    expect(entry.challenge.number).toBe(entry.number);
    verifyAdvancedChallenge(entry.challenge, entry.questions, entry.bugs, entry.bugPrefix);
    expect(mutationEntries(entry.challenge).length).toBeGreaterThanOrEqual(6);
  });

  it('يفرض مشروعاً باسم id-project ومنح درجتين لكل مهمة مع درجات اختيارية', () => {
    const tasks = mutationEntries(entry.challenge);
    const project = tasks.find((task) => task.scene.id === `${entry.id}-project`);
    expect(project, `${entry.id}-project`).toBeDefined();
    expect(project!.condition.tests.some((test) => test.hidden)).toBe(true);

    for (const task of tasks) {
      expect(task.onSuccess, `${task.scene.id}: مشهد النجاح`).toBeTruthy();
      const success = sceneById(entry.challenge, task.onSuccess!);
      expect(
        success.steps.some((step) => 'award_stars' in step && step.award_stars.count === 2),
        `${task.scene.id}: درجتان عند النجاح`,
      ).toBe(true);
    }

    const optionalChoices = entry.challenge.scenes.filter((scene) => (
      scene.title === 'درجة اختيارية' && scene.steps.some((step) => 'ask_choice' in step)
    ));
    expect(optionalChoices.length, `${entry.id}: optional`).toBeGreaterThanOrEqual(1);
    for (const scene of optionalChoices) {
      const choices = scene.steps.flatMap((step) => 'ask_choice' in step ? step.ask_choice.options : []);
      expect(choices.some((option) => option.next?.endsWith('-work')), `${scene.id}: مسار العمل الاختياري`).toBe(true);
      expect(choices.some((option) => option.next && !option.next.endsWith('-work')), `${scene.id}: مسار التخطي`).toBe(true);
    }
  });

  it('يمنع الهدف وdiff الثابتين ويثبت عروض teacher_demo الحقيقية', () => {
    const demos: string[] = [];
    for (const scene of entry.challenge.scenes) {
      for (const step of scene.steps) {
        expect('show_target' in step, `${scene.id}: show_target`).toBe(false);
        expect('diff_output' in step, `${scene.id}: diff_output`).toBe(false);
        if ('teacher_demo' in step) demos.push(step.teacher_demo.code);
      }
    }
    expect(demos.length, `${entry.id}: teacher_demo`).toBeGreaterThan(0);
    for (const code of demos) {
      expect(code.trim().length).toBeGreaterThan(0);
      expect(code).toContain('int main()');
      expect(code).not.toMatch(/\{\{[^}]+\}\}/);
      expect(code).not.toMatch(/\bistringstream\b|\bcin\s*\.\s*rdbuf\s*\(/);
    }
  });

  it('يبقي الاستثناءات ضمن throw لنص وcatch لـconst char* فقط', () => {
    for (const task of mutationEntries(entry.challenge)) {
      const code = task.condition.referenceCode;
      expect(code, `${task.scene.id}: runtime_error/invalid_argument`).not.toMatch(/\b(?:runtime_error|invalid_argument)\b/);
      expect(code, `${task.scene.id}: exception`).not.toMatch(/\b(?:std::)?exception\b/);
      expect(code, `${task.scene.id}: catch(...)`).not.toMatch(/catch\s*\(\s*\.\.\.\s*\)/);
      const catches = code.match(/catch\s*\([^)]*\)/g) ?? [];
      for (const clause of catches) {
        expect(clause, `${task.scene.id}: ${clause}`).toMatch(/^catch\s*\(\s*const\s+char\s*\*\s*[A-Za-z_]\w*\s*\)$/);
      }
      const throws = code.match(/throw\s+[^;]+;/g) ?? [];
      for (const clause of throws) expect(clause, `${task.scene.id}: ${clause}`).toMatch(/^throw\s+"/);
    }
  });

  it('يطابق كل قواعد AST مع referenceCode ويغطي قواعد المحطة الجديدة', () => {
    const tasks = mutationEntries(entry.challenge);
    const seenRules = new Set<string>();
    let checks = 0;
    for (const task of tasks) {
      for (const condition of task.structures) {
        checks += 1;
        seenRules.add(condition.rule);
        expect(
          evaluateCodeStructure(condition, task.condition.referenceCode),
          `${entry.id}/${task.scene.id}/${condition.rule}: المرجع لا يجتاز AST`,
        ).toBe(true);
      }
    }
    expect(checks, `${entry.id}: code_structure`).toBeGreaterThan(0);
    for (const rule of entry.requiredAstRules) expect(seenRules.has(rule), `${entry.id}: ${rule}`).toBe(true);
  });

  it('يثبت ستة أخطاء وجولة trick السليمة ويقبل فشل runtime الصريح', () => {
    expect(entry.bugs).toHaveLength(6);
    const tricks = entry.bugs.filter((bug) => bug.trick);
    expect(tricks).toHaveLength(1);
    expect(normalizedBugCode(tricks[0]!.buggyCode)).toBe(normalizedBugCode(tricks[0]!.fixedCode));
    for (const bug of entry.bugs) {
      expect(['compile', 'wrong_output', 'runtime']).toContain(bug.failure);
      expect(bug.expectedOutput.trim().length, bug.id).toBeGreaterThan(0);
      expect(bug.fixedCode).toContain('int main()');
      if (bug.failure === 'runtime') expect(bug.stdin?.trim().length, `${bug.id}: runtime stdin`).toBeGreaterThan(0);
    }
  });
});

describe('توافق أداة العقود مع sandbox', () => {
  it('يفحص initialFiles وruns وexpectedFiles دون إسقاط قيود mutations', () => {
    const tasks = mutationEntries(filesChallenge);
    const tests = tasks.flatMap((task) => task.condition.tests);
    expect(tests.some((test) => test.initialFiles !== undefined)).toBe(true);
    expect(tests.some((test) => test.runs && test.runs.length > 1)).toBe(true);
    expect(tests.some((test) => test.expectedFiles !== undefined
      || test.runs?.some((run) => run.expectedFiles !== undefined))).toBe(true);
    verifyAdvancedChallenge(
      filesChallenge,
      filesQuestions as unknown as QuestionEntry[],
      filesBugs as unknown as BugEntry[],
      'FL',
    );
  });

  it('ينفذ initialFiles وruns وexpectedFiles عبر sandbox ويثبت بقاء الملف', async () => {
    const task = mutationEntries(filesChallenge).find((item) => item.condition.tests.some((test) =>
      test.initialFiles && test.runs && test.runs.length > 1
      && test.runs.some((run) => run.expectedFiles && 'scores.txt' in run.expectedFiles)));
    expect(task).toBeDefined();
    const test = task!.condition.tests.find((item) => item.initialFiles && item.runs && item.runs.length > 1
      && item.runs.some((run) => run.expectedFiles && 'scores.txt' in run.expectedFiles));
    expect(test).toBeDefined();
    const result = await executeSandbox({
      code: task!.condition.referenceCode,
      initialFiles: test!.initialFiles,
      runs: test!.runs!.map((run) => ({ input: run.input, expectedFiles: run.expectedFiles })),
    });
    expect(result.success).toBe(true);
    expect(result.results).toHaveLength(test!.runs!.length);
    expect(result.results.at(-1)?.files?.['scores.txt']).toBe('Sara 98.5\n');
  }, 30_000);
});
