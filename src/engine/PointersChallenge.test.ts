import { describe, expect, it } from 'vitest';
import { executeSandbox } from '../../server/interactiveRunner';
import { pointersChallenge } from '../packs/cpp/scenes/pointers';
import questions from '../packs/cpp/curriculum/checks/pointers.questions.json';
import bugs from '../packs/cpp/curriculum/checks/pointers.bugs.json';
import type { Challenge, CheckCondition, ExecutionResult, Scene, SceneStep } from '../types/scene';
import { verifyAdvancedChallenge } from './AdvancedChallengeTestUtils';
import { applyCodeReplacements, runMutateAndRunTests } from './checks';
import { evaluateCodeStructure, type CodeStructureCondition } from './CodeStructure';
import { codeRangeToOffsets } from './ranges';

type MutationCondition = Extract<CheckCondition, { type: 'mutate_and_run' }>;
type GiveTaskStep = Extract<SceneStep, { give_task: unknown }>;

const taskIds = [
  'pointers-declare',
  'pointers-two-pointers',
  'pointers-double-pointer-work',
  'pointers-write',
  'pointers-double-score',
  'pointers-swap',
  'pointers-retarget',
  'pointers-choose-big',
  'pointers-raise-big',
  'pointers-small-zero-work',
  'pointers-array-element',
  'pointers-double-array-work',
  'pointers-null-safe',
  'pointers-project',
] as const;

const expectedOutputs: Record<string, string[]> = {
  'pointers-declare': ['1 30', '1 12', '1 -4'],
  'pointers-two-pointers': ['1\n1\n3 8', '1\n1\n0 1', '1\n1\n-2 5'],
  'pointers-double-pointer-work': ['3 3', '0.5 0.5', '-0.75 -0.75'],
  'pointers-write': ['7\n42 42', '0\n42 42', '-5\n42 42'],
  'pointers-double-score': ['30\n60', '0\n0', '-4\n-8'],
  'pointers-swap': ['5 9\n9 5', '2 2\n2 2'],
  'pointers-retarget': ['3\n8\n3 8', '0\n1\n0 1'],
  'pointers-choose-big': ['8', '9', '5'],
  'pointers-raise-big': ['3 108', '109 2'],
  'pointers-small-zero-work': ['0 8', '9 0', '0 5'],
  'pointers-array-element': ['100 2 3 4 5', '1 2 3 4 100', '1 2 100 4 5'],
  'pointers-double-array-work': ['1.5 4 4', '3 2 4', '1.5 2 8'],
  'pointers-null-safe': ['الدرجة: 80', 'لا درجة'],
};

const projectInputs = [
  '4\n6\n',
  '2\n4\n6\n',
  '1\n5\n77\n4\n6\n',
  '3\n5\n5\n2\n4\n3\n4\n6\n',
  '9\n6\n',
  '5\n6\n',
];

const hexAddress = /0x[0-9a-f]+|\b[0-9a-f]{12,16}\b/i;
const directAddressOutput = /cout\s*<<\s*(?:&\s*[A-Za-z_]\w*|(?:p|px|py|pa|pb|q|ptr|arr)\s*(?=<<|;))|%p/;
const executionCache = new Map<string, ExecutionResult>();

function expectNoAddress(value: string, label: string): void {
  expect(value, label).not.toMatch(hexAddress);
  expect(value, label).not.toMatch(directAddressOutput);
}

async function execute(code: string, stdin: string): Promise<ExecutionResult> {
  const key = `${code}\u0000${stdin}`;
  const cached = executionCache.get(key);
  if (cached) return cached;
  const startedAt = Date.now();
  const sandbox = await executeSandbox({ code, runs: [{ input: stdin }], timeoutMs: 5_000 });
  const run = sandbox.results[0];
  const result: ExecutionResult = {
    ok: sandbox.status === 'completed' && sandbox.success && run?.exitCode === 0 && !run.timedOut,
    stdout: run?.stdout ?? '',
    stderr: run?.stderr ?? '',
    compileOutput: sandbox.compileStderr || sandbox.compileStdout || sandbox.compileError || '',
    exitCode: run?.exitCode ?? null,
    signal: run?.signal ?? null,
    timedOut: run?.timedOut ?? sandbox.status === 'timeout',
    durationMs: Date.now() - startedAt,
    error: run?.error ?? sandbox.compileError,
  };
  executionCache.set(key, result);
  return result;
}

function walk(condition: CheckCondition, found: CheckCondition[] = []): CheckCondition[] {
  found.push(condition);
  if (condition.type === 'all' || condition.type === 'any') {
    condition.conditions.forEach((child) => walk(child, found));
  }
  if (condition.type === 'not') walk(condition.condition, found);
  return found;
}

function isGiveTaskStep(step: SceneStep): step is GiveTaskStep {
  return 'give_task' in step;
}

function mutationIn(condition: CheckCondition): MutationCondition | undefined {
  return walk(condition).find((item): item is MutationCondition => item.type === 'mutate_and_run');
}

function tasksIn(challenge: Challenge) {
  return challenge.scenes.flatMap((scene) => {
    const step = scene.steps.find(isGiveTaskStep);
    if (!step) return [];
    const mutation = mutationIn(step.give_task.check);
    return mutation ? [{ scene, give: step.give_task, mutation }] : [];
  });
}

const mutationTasks = tasksIn(pointersChallenge);

function scene(id: string): Scene {
  const found = pointersChallenge.scenes.find((item) => item.id === id);
  if (!found) throw new Error(`مشهد مفقود: ${id}`);
  return found;
}

function task(id: string) {
  const found = mutationTasks.find((item) => item.scene.id === id);
  if (!found) throw new Error(`مهمة mutation مفقودة: ${id}`);
  return found;
}

function targetsFor(item: Scene): string[] {
  const targets = item.next ? [item.next] : [];
  for (const step of item.steps) {
    if ('goto' in step) targets.push(step.goto.scene_id);
    if ('ask_choice' in step) {
      targets.push(...step.ask_choice.options.flatMap((option) => option.next ? [option.next] : []));
    }
    if ('give_task' in step) {
      targets.push(...[step.give_task.on_success, step.give_task.on_fail].flatMap((target) => target ? [target] : []));
    }
    if ('wait_for' in step) {
      targets.push(...[step.wait_for.on_success, step.wait_for.on_fail].flatMap((target) => target ? [target] : []));
      targets.push(...Object.values(step.wait_for.on_wrong_output ?? {}).flatMap((target) => target ? [target] : []));
      targets.push(...Object.values(step.wait_for.on_error ?? {}).flatMap((target) => target ? [target] : []));
      targets.push(...Object.values(step.wait_for.on_level_change ?? {}).flatMap((target) => target ? [target] : []));
    }
    if ('rewind_scene' in step) targets.push(step.rewind_scene.scene_id);
  }
  return targets;
}

function codeOutsideBonus(): string[] {
  const code: string[] = [];
  for (const item of pointersChallenge.scenes) {
    if (item.id === 'pointers-bonus') continue;
    for (const step of item.steps) {
      if ('set_code' in step) code.push(step.set_code.code);
      if ('teacher_demo' in step) code.push(step.teacher_demo.code);
      if ('give_task' in step) {
        const mutation = mutationIn(step.give_task.check);
        if (mutation) code.push(mutation.referenceCode);
      }
    }
  }
  return code;
}

describe('التحدي التاسع عشر: العنوان المحفوظ في صندوق', () => {
  it('يثبت الهوية والرحلة م0–م10 والوصول والبنوك والخاتمة', () => {
    expect(pointersChallenge).toMatchObject({
      id: 'pointers', number: 19, title: 'العنوان المحفوظ في صندوق', shortTitle: 'المؤشرات',
    });
    verifyAdvancedChallenge(pointersChallenge, questions, bugs, 'PT');
    expect(pointersChallenge.scenes[0]?.id).toBe('welcome');
    const ids = pointersChallenge.scenes.map((item) => item.id);
    const known = new Set(ids);
    expect(known.size).toBe(ids.length);
    for (const item of pointersChallenge.scenes) {
      for (const target of targetsFor(item)) expect(known.has(target), `${item.id} -> ${target}`).toBe(true);
    }

    const reachable = new Set<string>(['welcome']);
    let changed = true;
    while (changed) {
      changed = false;
      for (const item of pointersChallenge.scenes) {
        if (!reachable.has(item.id)) continue;
        for (const target of targetsFor(item)) {
          if (!reachable.has(target)) {
            reachable.add(target);
            changed = true;
          }
        }
      }
    }
    expect(ids.filter((id) => !reachable.has(id))).toEqual([]);
    expect(scene('pointers-closing').steps.some((step) => 'complete_challenge' in step && step.complete_challenge)).toBe(true);

    const referencedQuestions = pointersChallenge.scenes.flatMap((item) => item.steps.flatMap((step) =>
      'quick_check' in step ? [step.quick_check.question_id] : []));
    expect(new Set(referencedQuestions)).toEqual(new Set(questions.map((question) => question.id)));
    expect(scene('pointers-bug').steps.some((step) => 'start_bug_hunt' in step && step.start_bug_hunt.bug_id === 'PT1')).toBe(true);
    expect(bugs.map((bug) => bug.id)).toEqual(['PT1', 'PT2', 'PT3', 'PT4', 'PT5', 'PT6']);
    for (const bug of bugs) {
      const range = codeRangeToOffsets(bug.buggyCode, bug.bugRange);
      expect(range, bug.id).not.toBeNull();
      expect(range!.to, bug.id).toBeGreaterThan(range!.from);
      expectNoAddress(bug.buggyCode, `${bug.id}/buggyCode`);
      expectNoAddress(bug.fixedCode, `${bug.id}/fixedCode`);
    }
  });

  it('ينفذ العروض الخمسة الحقيقية في م1/م4/م7/م9/م10 بلا target أو diff أو blur', async () => {
    const demos = pointersChallenge.scenes.flatMap((item) => item.steps.flatMap((step) =>
      'teacher_demo' in step ? [{ scene: item, code: step.teacher_demo.code }] : []));
    expect(demos.map((demo) => demo.scene.id)).toEqual([
      'pointers-need-demo',
      'pointers-dereference-demo',
      'pointers-array-demo',
      'pointers-bug-demo',
      'pointers-project-demo',
    ]);

    for (const item of pointersChallenge.scenes) {
      expect(item.steps.some((step) => 'show_target' in step || 'diff_output' in step), item.id).toBe(false);
      if (item.id !== 'pointers-bonus') {
        expect(item.steps.some((step) => 'blur' in step), item.id).toBe(false);
      }
    }

    for (const demo of demos) {
      expect(demo.code).toContain('int main()');
      expectNoAddress(demo.code, `${demo.scene.id}/code`);
      const result = await execute(demo.code, demo.scene.id === 'pointers-project-demo' ? '1\n5\n77\n4\n2\n4\n6\n' : '');
      expect(result.ok, `${demo.scene.id}: ${result.compileOutput}${result.error ?? ''}`).toBe(true);
      expect(result.timedOut, demo.scene.id).toBe(false);
      expectNoAddress(result.stdout, `${demo.scene.id}/stdout`);
      expectNoAddress(result.stderr, `${demo.scene.id}/stderr`);
    }

    const projectDemo = await execute(demos[4]!.code, '1\n5\n77\n4\n2\n4\n6\n');
    expect(projectDemo.stdout).toContain('القيمة: 77');
    expect(projectDemo.stdout).toContain('القيمة: 20');
    expect(projectDemo.stdout).toContain('إلى اللقاء!');
    const bugDemo = await execute(demos[3]!.code, '');
    expect(bugDemo.stdout.trimEnd()).toBe('12');
  }, 60_000);

  it('يثبت 14 مهمة ودرجتين لكل نجاح وثلاث درجات اختيارية وmutation مخفي', () => {
    expect(mutationTasks.map((item) => item.scene.id)).toEqual(taskIds);
    for (const { scene: item, mutation } of mutationTasks) {
      expect(mutation.referenceCode, item.id).toContain('int main()');
      expect(mutation.tests.length, item.id).toBeGreaterThanOrEqual(2);
      expect(mutation.tests.some((test) => test.hidden), item.id).toBe(true);
      expect(new Set(mutation.tests.map((test) => JSON.stringify(test))).size, item.id).toBe(mutation.tests.length);
      for (const test of mutation.tests) {
        for (const replacement of test.replacements ?? []) {
          expect(replacement.from.length, item.id).toBeGreaterThan(0);
          expect(applyCodeReplacements(mutation.referenceCode, [replacement]), `${item.id}: ${replacement.from}`).not.toBeNull();
        }
      }
      const success = scene(item.id.replace(/-work$/, '') + '-success');
      expect(success.steps.filter((step) => 'award_stars' in step && step.award_stars.count === 2), item.id).toHaveLength(1);
      const wait = item.steps.find((step): step is Extract<SceneStep, { wait_for: unknown }> => 'wait_for' in step);
      expect(wait?.wait_for.check ? mutationIn(wait.wait_for.check)?.referenceCode : undefined, item.id)
        .toBe(mutation.referenceCode);
      expectNoAddress(mutation.referenceCode, `${item.id}/referenceCode`);
      const starter = item.steps.find((step) => 'set_code' in step);
      if (starter && 'set_code' in starter) expectNoAddress(starter.set_code.code, `${item.id}/starter`);
    }

    for (const [choiceId, workId, next] of [
      ['pointers-double-pointer', 'pointers-double-pointer-work', 'pointers-dereference-demo'],
      ['pointers-small-zero', 'pointers-small-zero-work', 'pointers-array-demo'],
      ['pointers-double-array', 'pointers-double-array-work', 'pointers-null-intro'],
    ]) {
      const choice = scene(choiceId).steps.find((step) => 'ask_choice' in step);
      expect(choice && 'ask_choice' in choice ? choice.ask_choice.options : []).toEqual([
        expect.objectContaining({ id: 'try', next: workId }),
        expect.objectContaining({ id: 'skip', next }),
      ]);
    }
  });

  it('يطابق AST والشروط مع المراجع ويمنع regex والعمليات المؤجلة من المهام', () => {
    const seenRules = new Set<string>();
    for (const { scene: item, give, mutation } of mutationTasks) {
      const conditions = walk(give.check);
      expect(conditions.some((condition) => condition.type === 'code_matches_regex' || condition.type === 'output_matches_regex'), item.id).toBe(false);
      for (const condition of conditions) {
        if (condition.type === 'code_structure') {
          seenRules.add(condition.rule);
          expect(
            evaluateCodeStructure(condition as CodeStructureCondition, mutation.referenceCode),
            `${item.id}/${condition.rule}`,
          ).toBe(true);
        }
        if (condition.type === 'code_contains') expect(mutation.referenceCode, item.id).toContain(condition.value);
      }
      const starter = item.steps.find((step) => 'set_code' in step);
      const studentCode = starter && 'set_code' in starter ? starter.set_code.code : '';
      for (const code of [mutation.referenceCode, studentCode]) {
        expect(code, item.id).not.toMatch(/\bnew\b|\bdelete\b|->/);
        expect(code, item.id).not.toMatch(/\b(?:p|px|py|pa|pb)\s*\+\s*1\b/);
      }
    }
    for (const rule of ['pointer-declaration', 'address-of', 'pointer-dereference', 'null-pointer-check', 'try', 'catch']) {
      expect(seenRules.has(rule), `قاعدة AST غير مستخدمة: ${rule}`).toBe(true);
    }
    for (const code of codeOutsideBonus()) expect(code).not.toMatch(/\bnew\b|\bdelete\b/);
  });

  it('يثبت القيم والحالات المطلوبة وmutations وsmall=0 وarr double والمشروع الست', () => {
    expect(task('pointers-declare').mutation.referenceCode).toContain('int* p = &score;');
    expect(task('pointers-declare').mutation.referenceCode).toContain('(p == &score)');
    expect(task('pointers-two-pointers').mutation.referenceCode).toContain('int* px = &x;');
    expect(task('pointers-two-pointers').mutation.referenceCode).toContain('int* py = &y;');
    expect(task('pointers-double-pointer-work').mutation.referenceCode).toContain('double* p = &score;');
    expect(task('pointers-double-score').mutation.tests.map((test) => test.replacements?.[0]?.to ?? '')).toEqual([
      '', 'int score = 0;', 'int score = -4;',
    ]);
    expect(task('pointers-swap').mutation.tests.map((test) => test.replacements?.map((entry) => entry.to) ?? [])).toEqual([
      [], ['int a = 2;', 'int b = 2;'],
    ]);
    expect(task('pointers-retarget').mutation.tests.map((test) => test.replacements?.map((entry) => entry.to) ?? [])).toEqual([
      [], ['int x = 0;', 'int y = 1;'],
    ]);
    expect(task('pointers-choose-big').mutation.tests.map((test) => test.replacements?.map((entry) => entry.to) ?? [])).toEqual([
      [], ['int a = 9;', 'int b = 2;'], ['int a = 5;', 'int b = 5;'],
    ]);
    expect(task('pointers-raise-big').mutation.tests.map((test) => test.replacements?.map((entry) => entry.to) ?? [])).toEqual([
      [], ['int a = 9;', 'int b = 2;'],
    ]);
    expect(task('pointers-small-zero-work').mutation.referenceCode).toContain('*p = 0;');
    expect(task('pointers-array-element').mutation.referenceCode).toContain('int arr[5] = {1, 2, 3, 4, 5};');
    expect(task('pointers-array-element').mutation.tests.map((test) => test.replacements?.[0]?.to ?? '')).toEqual([
      '', 'int i = 4;', 'int i = 2;',
    ]);
    expect(task('pointers-double-array-work').mutation.referenceCode).toContain('double arr[3]');
    expect(task('pointers-project').mutation.tests.map((test) => test.input)).toEqual(projectInputs);
    expect(task('pointers-project').mutation.referenceCode).toContain('int a = 10;');
    expect(task('pointers-project').mutation.referenceCode).toContain('int b = 20;');
    expect(task('pointers-project').mutation.referenceCode).toContain('int c = 30;');
    expect(task('pointers-project').mutation.referenceCode).toContain('int* p = nullptr;');
    expect(task('pointers-project').mutation.referenceCode).toContain('*p = value;');
    for (const token of ['while (choice != 6)', 'switch (choice)', 'try {', 'catch (const char* msg)', 'default:']) {
      expect(task('pointers-project').mutation.referenceCode).toContain(token);
    }
  });

  it('ينفذ كل المراجع وكل mutations عبر executeSandbox ويثبت الأصل والنواتج بلا hex', async () => {
    for (const { scene: item, mutation } of mutationTasks) {
      const results = await runMutateAndRunTests(mutation.referenceCode, mutation, execute);
      expect(
        results.customTestResults,
        `${item.id}: ${results.referenceOutputs.join('\n---\n')}`,
      ).toEqual(mutation.tests.map(() => true));
      expect(results.referenceOutputs, item.id).toHaveLength(mutation.tests.length);
      for (const output of results.referenceOutputs) expectNoAddress(output, `${item.id}/output`);
      if (item.id !== 'pointers-project') {
        expect(results.referenceOutputs.map((output) => output.trimEnd()), item.id).toEqual(expectedOutputs[item.id]);
      }
    }
  }, 180_000);

  it('يثبت أن الكتابة عبر *p شرط بنيوي وأن حذف حارس nullptr يفشل عند exists=0', async () => {
    const write = task('pointers-write');
    const writeRule = walk(write.give.check).find((condition) => condition.type === 'code_structure'
      && (condition as unknown as CodeStructureCondition).rule === 'pointer-dereference');
    const directWrite = write.mutation.referenceCode.replace('*p = 42;', 'score = 42;');
    expect(writeRule?.type).toBe('code_structure');
    if (writeRule?.type === 'code_structure') {
      expect(evaluateCodeStructure(writeRule as CodeStructureCondition, write.mutation.referenceCode)).toBe(true);
      expect(evaluateCodeStructure(writeRule as CodeStructureCondition, directWrite)).toBe(false);
    }

    const nullTask = task('pointers-null-safe');
    const nullRule = walk(nullTask.give.check).find((condition) => condition.type === 'code_structure'
      && (condition as unknown as CodeStructureCondition).rule === 'null-pointer-check');
    const unsafe = nullTask.mutation.referenceCode.replace('if (p != nullptr)', 'if (true)');
    expect(nullRule?.type).toBe('code_structure');
    if (nullRule?.type === 'code_structure') {
      expect(evaluateCodeStructure(nullRule as CodeStructureCondition, unsafe)).toBe(false);
    }
    const safeAbsent = await execute(nullTask.mutation.referenceCode, '0\n');
    expect(safeAbsent.ok, safeAbsent.compileOutput).toBe(true);
    expect(safeAbsent.stdout.trimEnd()).toBe('لا درجة');
    const safePresent = await execute(nullTask.mutation.referenceCode, '1\n');
    expect(safePresent.ok, safePresent.compileOutput).toBe(true);
    expect(safePresent.stdout.trimEnd()).toBe('الدرجة: 80');
    const unsafeAbsent = await execute(unsafe, '0\n');
    expect(unsafeAbsent.ok, 'فتح nullptr يجب أن يفشل تشغيلاً').toBe(false);
    expect(unsafeAbsent.timedOut).toBe(false);
    expect(unsafeAbsent.exitCode).not.toBe(0);
    expectNoAddress(unsafeAbsent.stdout, 'nullptr/unsafe stdout');
  }, 30_000);

  it('ينفذ تسلسلات دليل البيوت الست ويثبت 20 ثم 5 وعدم التغيير عند الفراغ', async () => {
    const { mutation } = task('pointers-project');
    const cases = [
      ['الورقة فارغة، لا أفتح شيئاً'],
      ['القيمة: 20'],
      ['القيمة: 77'],
      ['القيمة: 20', 'القيمة: 5'],
      ['تنبيه: اختيار غير موجود'],
      ['الورقة فارغة، لا أغيّر شيئاً'],
    ];

    for (const [index, input] of projectInputs.entries()) {
      const expected = cases[index]!;
      const result = await execute(mutation.referenceCode, input);
      expect(result.ok, `${input}: ${result.compileOutput}${result.error ?? ''}`).toBe(true);
      expect(result.timedOut, input).toBe(false);
      for (const message of expected) expect(result.stdout, input).toContain(message);
      expect(result.stdout, input).toContain('إلى اللقاء!');
      expectNoAddress(result.stdout, `${input}/stdout`);
    }

    const changedC = await execute(mutation.referenceCode, '3\n5\n5\n2\n4\n3\n4\n6\n');
    const twenty = changedC.stdout.indexOf('القيمة: 20');
    const five = changedC.stdout.indexOf('القيمة: 5');
    expect(twenty).toBeGreaterThanOrEqual(0);
    expect(five, 'فتح b يعرض 20 ثم فتح c يثبت تغيرها إلى 5').toBeGreaterThan(twenty);

    const emptyChange = await execute(mutation.referenceCode, '5\n6\n');
    expect(emptyChange.stdout).toContain('الورقة فارغة، لا أغيّر شيئاً');
    expect(emptyChange.stdout).not.toContain('القيمة الجديدة');
    for (const direct of ['a = value;', 'b = value;', 'c = value;']) {
      expect(mutation.referenceCode).not.toContain(direct);
    }
  }, 30_000);

  it('يخفي مكافأة new/delete وينفذها بلا عنوان ويمنع تسربها إلى المهام', async () => {
    const bonus = scene('pointers-bonus');
    expect(bonus.steps.some((step) => 'blur' in step && step.blur.target === 'editor')).toBe(true);
    expect(bonus.steps.some((step) => 'unblur' in step && step.unblur.target === 'editor')).toBe(true);
    const setCode = bonus.steps.find((step) => 'set_code' in step);
    const code = setCode && 'set_code' in setCode ? setCode.set_code.code : '';
    expect(code).toContain('new int(19)');
    expect(code).toContain('delete p;');
    expect(codeOutsideBonus().join('\n')).not.toMatch(/\bnew\b|\bdelete\b/);
    const result = await execute(code, '');
    expect(result.ok, result.compileOutput).toBe(true);
    expect(result.stdout.trimEnd()).toBe('المكافأة: 19');
    expectNoAddress(code, 'bonus/code');
    expectNoAddress(result.stdout, 'bonus/stdout');
  }, 30_000);
});
