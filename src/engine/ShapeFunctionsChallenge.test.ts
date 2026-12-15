import { describe, expect, it } from 'vitest';
import { executeSandbox } from '../../server/interactiveRunner';
import { shapeFunctionsChallenge } from '../packs/cpp/scenes/shapeFunctions';
import questionsJson from '../packs/cpp/curriculum/checks/shapeFunctions.questions.json';
import bugsJson from '../packs/cpp/curriculum/checks/shapeFunctions.bugs.json';
import type { CheckCondition, ExecutionResult, Scene, SceneStep } from '../types/scene';
import { verifyAdvancedChallenge } from './AdvancedChallengeTestUtils';
import { applyCodeReplacements, runMutateAndRunTests } from './checks';
import { evaluateCodeStructure, type CodeStructureCondition } from './CodeStructure';

type MutationCondition = Extract<CheckCondition, { type: 'mutate_and_run' }>;
type GiveTaskStep = Extract<SceneStep, { give_task: unknown }>;

const taskIds = [
  'shape-functions-repeat',
  'shape-functions-banner',
  'shape-functions-dashed-work',
  'shape-functions-rectangle',
  'shape-functions-square',
  'shape-functions-strip',
  'shape-functions-triangle',
  'shape-functions-full-triangle',
  'shape-functions-inverted-triangle',
  'shape-functions-pyramid-guided',
  'shape-functions-pyramid',
  'shape-functions-tree',
  'shape-functions-frame-work',
  'shape-functions-project',
  'shape-functions-diamond-work',
] as const;

const demoIds = [
  'shape-functions-tree-demo',
  'shape-functions-rectangle-demo',
  'shape-functions-triangle-demo',
  'shape-functions-bug-demo',
  'shape-functions-project-demo',
] as const;

const executionCache = new Map<string, Promise<ExecutionResult>>();

function flatten(condition: CheckCondition, found: CheckCondition[] = []): CheckCondition[] {
  found.push(condition);
  if (condition.type === 'all' || condition.type === 'any') {
    condition.conditions.forEach((child) => flatten(child, found));
  }
  if (condition.type === 'not') flatten(condition.condition, found);
  return found;
}

function isGiveTask(step: SceneStep): step is GiveTaskStep {
  return 'give_task' in step;
}

function mutationIn(condition: CheckCondition): MutationCondition | undefined {
  return flatten(condition).find((entry): entry is MutationCondition => entry.type === 'mutate_and_run');
}

const mutationTasks = shapeFunctionsChallenge.scenes.flatMap((scene) => {
  const step = scene.steps.find(isGiveTask);
  if (!step) return [];
  const mutation = mutationIn(step.give_task.check);
  return mutation ? [{ scene, give: step.give_task, mutation }] : [];
});

function scene(id: string): Scene {
  const found = shapeFunctionsChallenge.scenes.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`مشهد مفقود: ${id}`);
  return found;
}

function task(id: string) {
  const found = mutationTasks.find((entry) => entry.scene.id === id);
  if (!found) throw new Error(`مهمة mutation مفقودة: ${id}`);
  return found;
}

async function execute(code: string, stdin: string): Promise<ExecutionResult> {
  const key = `${code}\u0000${stdin}`;
  const cached = executionCache.get(key);
  if (cached) return cached;
  const pending = executeSandbox({ code, runs: [{ input: stdin }], timeoutMs: 2_000 }).then((result) => {
    const run = result.runs[0];
    return {
      ok: result.success && result.status === 'completed' && run?.exitCode === 0 && !run.timedOut,
      stdout: run?.stdout ?? '',
      stderr: run?.stderr ?? result.compileStderr,
      compileOutput: result.compileError ?? `${result.compileStdout}${result.compileStderr}`,
      exitCode: run?.exitCode ?? null,
      signal: run?.signal ?? null,
      timedOut: result.status === 'timeout' || Boolean(run?.timedOut),
      durationMs: 0,
      error: run?.error,
    } satisfies ExecutionResult;
  });
  executionCache.set(key, pending);
  return pending;
}

function tokens(input: string): string[] {
  const trimmed = input.trim();
  return trimmed ? trimmed.split(/\s+/) : [];
}

function rectangle(w: number, h: number): string {
  return `${'*'.repeat(w)}\n`.repeat(h);
}

function triangle(n: number): string {
  let output = '';
  for (let i = 1; i <= n; i++) output += `${'*'.repeat(i)}\n`;
  return output;
}

function invertedTriangle(n: number): string {
  let output = '';
  for (let i = n; i >= 1; i--) output += `${'*'.repeat(i)}\n`;
  return output;
}

function pyramid(n: number): string {
  let output = '';
  for (let i = 1; i <= n; i++) {
    output += `${' '.repeat(n - i)}${'*'.repeat(2 * i - 1)}\n`;
  }
  return output;
}

function tree(n: number): string {
  return `${pyramid(n)}${`${' '.repeat(n - 1)}|\n`.repeat(2)}`;
}

function frame(w: number, h: number): string {
  let output = '';
  for (let row = 1; row <= h; row++) {
    for (let column = 1; column <= w; column++) {
      output += row === 1 || row === h || column === 1 || column === w ? '*' : ' ';
    }
    output += '\n';
  }
  return output;
}

function diamond(n: number): string {
  let output = '';
  for (let i = 1; i <= n; i++) output += `${' '.repeat(n - i)}${'*'.repeat(2 * i - 1)}\n`;
  for (let i = n - 1; i >= 1; i--) output += `${' '.repeat(n - i)}${'*'.repeat(2 * i - 1)}\n`;
  return output;
}

const projectMenu = '1) خط  2) مستطيل  3) مثلث  4) هرم  5) خروج\nاختر: ';

function project(input: string): string {
  const inputTokens = tokens(input);
  let cursor = 0;
  let choice = 0;
  let output = '';
  while (choice !== 5) {
    output += projectMenu;
    choice = Number(inputTokens[cursor++]);
    if (choice >= 1 && choice <= 4) {
      output += 'الحجم (1 إلى 10): ';
      const size = Number(inputTokens[cursor++]);
      if (size < 1 || size > 10) {
        output += 'تنبيه: الحجم خارج المدى\n';
        continue;
      }
      if (choice === 1) output += `${'*'.repeat(size)}\n`;
      if (choice === 2) output += rectangle(size, 3);
      if (choice === 3) output += triangle(size);
      if (choice === 4) output += pyramid(size);
    } else if (choice === 5) {
      output += 'إلى اللقاء!\n';
    } else {
      output += 'تنبيه: اختيار غير موجود\n';
    }
  }
  return output;
}

function expectedOutput(id: string, input: string): string {
  const values = tokens(input);
  if (id === 'shape-functions-repeat') return `${'*'.repeat(Number(values[0]))}\n`;
  if (id === 'shape-functions-banner') {
    const width = Number(values[0]);
    return `${'='.repeat(width)}\n${values[1]}\n${'='.repeat(width)}\n`;
  }
  if (id === 'shape-functions-dashed-work') return `${'-*'.repeat(Number(values[0]))}-\n`;
  if (id === 'shape-functions-rectangle' || id === 'shape-functions-strip') {
    return rectangle(Number(values[0]), Number(values[1]));
  }
  if (id === 'shape-functions-square') return rectangle(Number(values[0]), Number(values[0]));
  if (id === 'shape-functions-triangle' || id === 'shape-functions-full-triangle') return triangle(Number(values[0]));
  if (id === 'shape-functions-inverted-triangle') return invertedTriangle(Number(values[0]));
  if (id === 'shape-functions-pyramid-guided' || id === 'shape-functions-pyramid') return pyramid(Number(values[0]));
  if (id === 'shape-functions-tree') return tree(Number(values[0]));
  if (id === 'shape-functions-frame-work') return frame(Number(values[0]), Number(values[1]));
  if (id === 'shape-functions-project') return project(input);
  if (id === 'shape-functions-diamond-work') return diamond(Number(values[0]));
  throw new Error(`لا يوجد oracle للمهمة: ${id}`);
}

function targetsFor(item: Scene): string[] {
  const targets: string[] = [];
  for (const step of item.steps) {
    if ('goto' in step) targets.push(step.goto.scene_id);
    if ('ask_choice' in step) targets.push(...step.ask_choice.options.flatMap((option) => option.next ? [option.next] : []));
    if ('give_task' in step) targets.push(...[step.give_task.on_success, step.give_task.on_fail].filter((target): target is string => Boolean(target)));
    if ('wait_for' in step) {
      targets.push(...[step.wait_for.on_success, step.wait_for.on_fail].filter((target): target is string => Boolean(target)));
      targets.push(...Object.values(step.wait_for.on_wrong_output ?? {}).filter((target): target is string => Boolean(target)));
    }
  }
  return targets;
}

describe('التحدي السابع عشر: فريق الدوال', () => {
  it('يثبت الهوية والعقود العامة والروابط والوصول والخاتمة', () => {
    expect(shapeFunctionsChallenge).toMatchObject({
      id: 'shape-functions', number: 17, title: 'فريق الدوال', shortTitle: 'مصنع الأشكال',
    });
    verifyAdvancedChallenge(shapeFunctionsChallenge, questionsJson, bugsJson, 'SH');
    expect(shapeFunctionsChallenge.scenes[0]?.id).toBe('welcome');
    const ids = shapeFunctionsChallenge.scenes.map((item) => item.id);
    const known = new Set(ids);
    for (const item of shapeFunctionsChallenge.scenes) {
      for (const target of targetsFor(item)) expect(known.has(target), `${item.id} -> ${target}`).toBe(true);
    }
    expect(scene('shape-functions-closing').steps.some((step) => 'complete_challenge' in step && step.complete_challenge)).toBe(true);
    expect(scene('shape-functions-bug').steps.some((step) => 'start_bug_hunt' in step && step.start_bug_hunt.bug_id === 'SH1')).toBe(true);
  });

  it('يربط الأسئلة السبعة ويؤخر صيغة الهرم حتى بعد الجدول النصي', () => {
    const referenced = shapeFunctionsChallenge.scenes.flatMap((item) => item.steps.flatMap((step) =>
      'quick_check' in step ? [step.quick_check.question_id] : []));
    expect(new Set(referenced)).toEqual(new Set(questionsJson.map((question) => question.id)));
    expect(referenced).toHaveLength(questionsJson.length);

    const table = scene('shape-functions-pyramid-table');
    const tableText = table.steps.flatMap((step) => 'say' in step ? [step.say] : []).join('\n');
    expect(tableText).toContain('الصف i | المسافات البادئة | النجوم');
    expect(tableText).toContain('1 | 3 | 1');
    expect(tableText).toContain('4 | 0 | 7');
    expect(tableText).not.toContain('2 * i - 1');
    const ids = shapeFunctionsChallenge.scenes.map((item) => item.id);
    expect(ids.indexOf('shape-functions-pyramid-table')).toBeLessThan(ids.indexOf('shape-functions-pyramid-spaces'));
    expect(ids.indexOf('shape-functions-pyramid-spaces')).toBeLessThan(ids.indexOf('shape-functions-pyramid-stars'));
  });

  it('يثبت خمسة teacher_demo حقيقية في م1/م4/م6/م9/م10 بلا target أو diff أو blur', async () => {
    const demos = shapeFunctionsChallenge.scenes.flatMap((item) => item.steps.flatMap((step) =>
      'teacher_demo' in step ? [{ scene: item, code: step.teacher_demo.code }] : []));
    expect(demos.map((demo) => demo.scene.id)).toEqual(demoIds);
    for (const item of shapeFunctionsChallenge.scenes) {
      expect(item.steps.some((step) => 'show_target' in step || 'diff_output' in step), item.id).toBe(false);
      if (item.id !== 'shape-functions-bonus') expect(item.steps.some((step) => 'blur' in step), item.id).toBe(false);
    }
    const demoInputs: Record<string, string> = { 'shape-functions-project-demo': '1\n2\n5\n' };
    const demoOutputs: Record<string, string> = {
      'shape-functions-tree-demo': '  *\n ***\n*****\n'.repeat(2),
      'shape-functions-rectangle-demo': rectangle(4, 3),
      'shape-functions-triangle-demo': triangle(4),
      'shape-functions-bug-demo': '*****\n',
      'shape-functions-project-demo': project('1\n2\n5\n'),
    };
    for (const demo of demos) {
      expect(demo.code).toContain('int main()');
      expect(demo.code).not.toContain('{{');
      expect(demo.scene.steps.some((step) => 'set_editable' in step && step.set_editable === false)).toBe(true);
      expect(demo.scene.steps.some((step) => 'blur' in step)).toBe(false);
      const result = await execute(demo.code, demoInputs[demo.scene.id] ?? '');
      expect(result.ok, `${demo.scene.id}: ${result.compileOutput}${result.error ?? ''}`).toBe(true);
      expect(result.timedOut, demo.scene.id).toBe(false);
      expect(result.stdout, demo.scene.id).toBe(demoOutputs[demo.scene.id]);
    }
  }, 60_000);

  it('يفرض mutate_and_run وhidden ودرجتين لكل مهمة إلزامية واختيارية', () => {
    expect(mutationTasks.map((entry) => entry.scene.id)).toEqual(taskIds);
    for (const { scene: item, give, mutation } of mutationTasks) {
      expect(mutation.referenceCode, item.id).toContain('int main()');
      expect(mutation.tests.length, item.id).toBeGreaterThanOrEqual(3);
      expect(mutation.tests.some((test) => test.hidden), item.id).toBe(true);
      expect(new Set(mutation.tests.map((test) => JSON.stringify(test))).size, item.id).toBe(mutation.tests.length);
      for (const test of mutation.tests) {
        for (const replacement of test.replacements ?? []) {
          expect(applyCodeReplacements(mutation.referenceCode, [replacement]), item.id).not.toBeNull();
        }
      }
      const wait = item.steps.find((step): step is Extract<SceneStep, { wait_for: unknown }> => 'wait_for' in step);
      expect(wait?.wait_for.check ? mutationIn(wait.wait_for.check)?.referenceCode : undefined, item.id).toBe(mutation.referenceCode);
      const success = scene(give.on_success!);
      expect(success.steps.filter((step) => 'award_stars' in step && step.award_stars.count === 2), item.id).toHaveLength(1);
    }
    expect(task('shape-functions-repeat').mutation.tests.map((test) => test.input)).toEqual(['5\n', '1\n', '8\n', '0\n']);
    expect(task('shape-functions-project').mutation.tests.map((test) => test.input)).toEqual([
      '1\n5\n5\n', '2\n4\n5\n', '3\n3\n5\n', '4\n3\n5\n', '4\n1\n5\n', '4\n10\n5\n',
      '1\n0\n5\n', '1\n11\n5\n', '9\n5\n', '4\n2\n3\n3\n5\n',
    ]);
  });

  it('يطابق كل قواعد AST مع المراجع ويغطي return والنداءات وtry/catch/throw', () => {
    const seen = new Set<string>();
    for (const { scene: item, give, mutation } of mutationTasks) {
      const conditions = flatten(give.check);
      for (const condition of conditions) {
        if (condition.type !== 'code_structure') continue;
        seen.add(condition.rule);
        expect(evaluateCodeStructure(condition as CodeStructureCondition, mutation.referenceCode), `${item.id}/${condition.rule}`).toBe(true);
      }
    }
    for (const rule of ['return-outside-loop', 'function-calls-function', 'try', 'catch', 'throw', 'while']) {
      expect(seen.has(rule), `قاعدة AST غير مستعملة: ${rule}`).toBe(true);
    }
    const projectConditions = flatten(task('shape-functions-project').give.check);
    expect(projectConditions).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: 'try', inMain: true, insideLoop: true }),
      expect.objectContaining({ rule: 'catch', inMain: true, insideLoop: true }),
      expect.objectContaining({ rule: 'throw', inMain: true, insideLoop: true, minimum: 2 }),
    ]));
  });

  it('يستخدم throw لنص وcatch لـconst char* بلا استثناءات غير مناسبة للمستوى', () => {
    for (const { scene: item, mutation } of mutationTasks) {
      expect(mutation.referenceCode, item.id).not.toMatch(/\b(?:runtime_error|invalid_argument|(?:std::)?exception)\b/);
      expect(mutation.referenceCode, item.id).not.toMatch(/catch\s*\(\s*\.\.\.\s*\)/);
      for (const clause of mutation.referenceCode.match(/throw\s+[^;]+;/g) ?? []) {
        expect(clause, item.id).toMatch(/^throw\s+"/);
      }
      for (const clause of mutation.referenceCode.match(/catch\s*\([^)]*\)/g) ?? []) {
        expect(clause, item.id).toMatch(/^catch\s*\(\s*const\s+char\s*\*\s*[A-Za-z_]\w*\s*\)$/);
      }
    }
    const code = task('shape-functions-project').mutation.referenceCode;
    expect(code).toContain('throw "الحجم خارج المدى";');
    expect(code).toContain('throw "اختيار غير موجود";');
    expect(code).toContain('catch (const char* msg)');
  });

  it('يرفض return داخل الحلقة والنداء المفقود وغياب try', () => {
    const repeatTask = task('shape-functions-repeat');
    const returnRule = flatten(repeatTask.give.check).find((condition) => condition.type === 'code_structure'
      && (condition as CodeStructureCondition).rule === 'return-outside-loop') as CodeStructureCondition;
    const earlyReturn = repeatTask.mutation.referenceCode.replace(
      '    }\n    return result;\n}',
      '        return result;\n    }\n}',
    );
    expect(evaluateCodeStructure(returnRule, earlyReturn)).toBe(false);

    const squareTask = task('shape-functions-square');
    const callRule = flatten(squareTask.give.check).find((condition) => condition.type === 'code_structure'
      && (condition as CodeStructureCondition).rule === 'function-calls-function') as CodeStructureCondition;
    expect(evaluateCodeStructure(callRule, squareTask.mutation.referenceCode.replace('    printRectangle(n, n);', ''))).toBe(false);

    const tryRule = flatten(task('shape-functions-project').give.check).find((condition) => condition.type === 'code_structure'
      && (condition as CodeStructureCondition).rule === 'try') as CodeStructureCondition;
    expect(evaluateCodeStructure(tryRule, 'int main() { return 0; }')).toBe(false);
  });

  it('ينفذ كل المراجع وكل حالات mutate_and_run عبر executeSandbox مع oracle مستقل وحفظ المسافات', async () => {
    for (const { scene: item, mutation } of mutationTasks) {
      const results = await runMutateAndRunTests(mutation.referenceCode, mutation, execute);
      expect(results.customTestResults, `${item.id}: ${results.referenceOutputs.join('\n---\n')}`)
        .toEqual(mutation.tests.map(() => true));
      expect(results.referenceOutputs, item.id).toEqual(mutation.tests.map((test) => expectedOutput(item.id, test.input)));
    }
  }, 300_000);

  it('يقبل الهرم بالحلقات المتداخلة سلوكياً وبنفس شروط AST', async () => {
    const { give, mutation } = task('shape-functions-pyramid');
    const nestedAlternative = mutation.referenceCode.replace(
      `void printPyramid(int n) {
    for (int i = 1; i <= n; i++) {
        cout << repeat(" ", n - i);
        cout << repeat("*", 2 * i - 1) << endl;
    }
}`,
      `void printPyramid(int n) {
    for (int i = 1; i <= n; i++) {
        for (int j = 1; j <= n - i; j++) {
            cout << " ";
        }
        for (int j = 1; j <= 2 * i - 1; j++) {
            cout << "*";
        }
        cout << endl;
    }
}`,
    );
    expect(nestedAlternative).not.toBe(mutation.referenceCode);
    for (const condition of flatten(give.check)) {
      if (condition.type === 'code_structure') {
        expect(evaluateCodeStructure(condition as CodeStructureCondition, nestedAlternative), condition.rule).toBe(true);
      }
    }
    const results = await runMutateAndRunTests(nestedAlternative, mutation, execute);
    expect(results.customTestResults).toEqual(mutation.tests.map(() => true));
    expect(results.referenceOutputs).toEqual(mutation.tests.map((test) => pyramid(Number(test.input.trim()))));
  }, 60_000);

  it('يثبت رسالتي الخطأ وتتابع العمليات والمكافأة swapNums تنفيذياً', async () => {
    const projectTask = task('shape-functions-project').mutation;
    const zero = await execute(projectTask.referenceCode, '1\n0\n5\n');
    const eleven = await execute(projectTask.referenceCode, '1\n11\n5\n');
    const missing = await execute(projectTask.referenceCode, '9\n5\n');
    const sequence = await execute(projectTask.referenceCode, '4\n2\n3\n3\n5\n');
    expect(zero.stdout).toContain('تنبيه: الحجم خارج المدى');
    expect(eleven.stdout).toContain('تنبيه: الحجم خارج المدى');
    expect(missing.stdout).toContain('تنبيه: اختيار غير موجود');
    expect(sequence.stdout).toBe(project('4\n2\n3\n3\n5\n'));
    expect(sequence.stdout.indexOf(pyramid(2))).toBeLessThan(sequence.stdout.indexOf(triangle(3), pyramid(2).length));

    const bonus = scene('shape-functions-bonus');
    const setCode = bonus.steps.find((step): step is Extract<SceneStep, { set_code: unknown }> => 'set_code' in step);
    const code = setCode?.set_code.code ?? '';
    expect(code).toContain('void swapNums(int& a, int& b)');
    const result = await execute(code, '');
    expect(result.ok, result.compileOutput).toBe(true);
    expect(result.stdout).toBe('قبل: 5 9\nبعد: 9 5\n');
  }, 60_000);

  it('يرفض نوع catch غير المطابق للرسالة عند الحالات التي ترمي', async () => {
    const mutation = task('shape-functions-project').mutation;
    const wrongCatch = mutation.referenceCode.replace('catch (const char* msg)', 'catch (int value)');
    const results = await runMutateAndRunTests(wrongCatch, mutation, execute);
    expect(results.customTestResults.some((passed) => !passed)).toBe(true);
  }, 60_000);
});
