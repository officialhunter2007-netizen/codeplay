import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { referencesChallenge } from '../packs/cpp/scenes/references';
import questions from '../packs/cpp/curriculum/checks/references.questions.json';
import bugs from '../packs/cpp/curriculum/checks/references.bugs.json';
import type { Challenge, CheckCondition, ExecutionResult, Scene, SceneStep } from '../types/scene';
import { applyCodeReplacements, runMutateAndRunTests } from './checks';
import { evaluateCodeStructure } from './CodeStructure';
import { codeRangeToOffsets } from './ranges';

interface QuestionOption {
  id: string;
  correct?: boolean;
  actualOutput?: string;
  misconception_id?: string;
  explanation?: string;
}

interface QuestionEntry {
  id: string;
  type: string;
  code?: string;
  stdin?: string;
  expectedOutput?: string;
  options: QuestionOption[];
}

interface BugEntry {
  id: string;
  failure: 'compile' | 'wrong_output';
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  stdin?: string;
  hints: string[];
  trick?: boolean;
  bugRange: { line: number; from: number; to: number };
}

type MutationCondition = Extract<CheckCondition, { type: 'mutate_and_run' }>;
type GiveTaskStep = Extract<SceneStep, { give_task: unknown }>;

const questionBank = questions as QuestionEntry[];
const bugBank = bugs as BugEntry[];
const tempDirectory = mkdtempSync(join('/tmp/kilo', 'references-challenge-'));
const binaries = new Map<string, string>();
const executionCache = new Map<string, ExecutionResult>();
let programNumber = 0;

const taskIds = [
  'references-add-ten',
  'references-reset-score',
  'references-boost',
  'references-swap',
  'references-sort-two',
  'references-sort-three',
  'references-read-two',
  'references-read-person',
  'references-read-room',
  'references-stats',
  'references-player',
  'references-choice-work',
  'references-project',
  'references-rotate-work',
  'references-min-max-work',
] as const;

const expectedOutputs: Record<string, string[]> = {
  'references-add-ten': ['قبل: 5\nبعد: 15', 'قبل: 0\nبعد: 10', 'قبل: -3\nبعد: 7'],
  'references-reset-score': ['قبل: 85\nبعد: 0', 'قبل: 0\nبعد: 0', 'قبل: 120\nبعد: 0'],
  'references-boost': ['بعد الأولى: 7\nبعد الثانية: 15', 'بعد الأولى: 1\nبعد الثانية: 3', 'بعد الأولى: 3\nبعد الثانية: 7'],
  'references-swap': ['قبل: 5 9\nبعد: 9 5', 'قبل: 2 7\nبعد: 7 2', 'قبل: 4 4\nبعد: 4 4'],
  'references-sort-two': ['3 9', '2 8', '5 5'],
  'references-sort-three': ['1 2 3', '1 5 5', '1 2 3'],
  'references-read-two': ['10 20', '-4 7', '0 0'],
  'references-read-person': ['Sara 14', 'Omar 9'],
  'references-read-room': ['24', '1', '30'],
  'references-stats': ['10 4', '11 7', '10 0'],
  'references-player': ['Sara 100', 'Omar 90', 'Lina 91.5'],
  'references-choice-work': ['7\n12', '0\n5', '-2\n3'],
  'references-rotate-work': ['2 3 1', '5 1 5', '-1 2 0'],
  'references-min-max-work': ['2 8', '4 4', '-1 6'],
};

const projectInputs = [
  '1\n5\n',
  '2\n5\n',
  '3\n5\n',
  '4\n7\n2\n5\n',
  '1\n1\n2\n5\n',
  '9\n5\n',
  '5\n',
];

const projectStates = [
  ['x = 5, y = 9', 'x = 6, y = 9'],
  ['x = 5, y = 9', 'x = 9, y = 5'],
  ['x = 5, y = 9', 'x = 0, y = 0'],
  ['x = 5, y = 9', 'x = 7, y = 2'],
  ['x = 5, y = 9', 'x = 6, y = 9', 'x = 7, y = 9', 'x = 9, y = 7'],
  ['x = 5, y = 9', 'x = 5, y = 9'],
  ['x = 5, y = 9'],
];

afterAll(() => {
  rmSync(tempDirectory, { recursive: true, force: true });
});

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

const mutationTasks = tasksIn(referencesChallenge);

function scene(id: string): Scene {
  const found = referencesChallenge.scenes.find((item) => item.id === id);
  if (!found) throw new Error(`مشهد مفقود: ${id}`);
  return found;
}

function task(id: string) {
  const found = mutationTasks.find((item) => item.scene.id === id);
  if (!found) throw new Error(`مهمة mutation مفقودة: ${id}`);
  return found;
}

function compileProgram(code: string): string {
  const cached = binaries.get(code);
  if (cached) return cached;
  const stem = `program-${programNumber++}`;
  const source = join(tempDirectory, `${stem}.cpp`);
  const binary = join(tempDirectory, stem);
  writeFileSync(source, code, 'utf8');
  const compiled = spawnSync('g++', ['-std=c++17', source, '-o', binary], {
    encoding: 'utf8',
    timeout: 10_000,
    maxBuffer: 256 * 1024,
  });
  if (compiled.error || compiled.status !== 0) {
    throw new Error(`فشل g++: ${compiled.error?.message ?? ''}\n${compiled.stderr ?? ''}`);
  }
  binaries.set(code, binary);
  return binary;
}

async function executeLocal(code: string, stdin: string): Promise<ExecutionResult> {
  const key = `${code}\u0000${stdin}`;
  const cached = executionCache.get(key);
  if (cached) return cached;
  const startedAt = Date.now();
  let result: ExecutionResult;
  try {
    const binary = compileProgram(code);
    const run = spawnSync(binary, [], {
      input: stdin,
      encoding: 'utf8',
      timeout: 2_000,
      maxBuffer: 256 * 1024,
    });
    const timedOut = (run.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT' || run.signal === 'SIGTERM';
    result = {
      ok: !run.error && run.status === 0,
      stdout: run.stdout ?? '',
      stderr: run.stderr ?? '',
      compileOutput: '',
      exitCode: run.status,
      timedOut,
      durationMs: Date.now() - startedAt,
      error: run.error?.message,
    };
  } catch (error) {
    result = {
      ok: false,
      stdout: '',
      stderr: '',
      compileOutput: error instanceof Error ? error.message : String(error),
      exitCode: null,
      timedOut: false,
      durationMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : String(error),
    };
  }
  executionCache.set(key, result);
  return result;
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

function stateLines(output: string): string[] {
  return output.match(/x = -?\d+, y = -?\d+/g) ?? [];
}

describe('التحدي الثامن عشر: ساعي البريد', () => {
  it('يثبت الهوية والرحلة الكاملة والوصول والخاتمة', () => {
    expect(referencesChallenge).toMatchObject({
      id: 'references', number: 18, title: 'ساعي البريد', shortTitle: 'المراجع &',
    });
    expect(referencesChallenge.starterCode).toContain('int main()');
    expect(referencesChallenge.scenes[0]?.id).toBe('welcome');
    expect(referencesChallenge.scenes.length).toBeGreaterThanOrEqual(11);
    const ids = referencesChallenge.scenes.map((item) => item.id);
    const known = new Set(ids);
    expect(known.size).toBe(ids.length);

    for (const item of referencesChallenge.scenes) {
      for (const target of targetsFor(item)) expect(known.has(target), `${item.id} -> ${target}`).toBe(true);
    }
    const reachable = new Set<string>(['welcome']);
    let changed = true;
    while (changed) {
      changed = false;
      for (const item of referencesChallenge.scenes) {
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
    expect(scene('references-closing').steps.some((step) => 'complete_challenge' in step && step.complete_challenge)).toBe(true);
  });

  it('يجعل العروض الأربعة teacher_demo حقيقياً بلا أهداف ثابتة أو diff أو blur أثناء الكتابة', async () => {
    const demos = referencesChallenge.scenes.flatMap((item) => item.steps.flatMap((step) =>
      'teacher_demo' in step ? [{ scene: item, code: step.teacher_demo.code }] : []));
    expect(demos.map((demo) => demo.scene.id)).toEqual([
      'references-copy-demo', 'references-swap-demo', 'references-bug-demo', 'references-project-demo',
    ]);
    for (const demo of demos) {
      expect(demo.code).toContain('int main()');
      expect(demo.code).not.toContain('{{');
      expect(demo.scene.steps.some((step) => 'show_target' in step || 'diff_output' in step || 'blur' in step)).toBe(false);
      const input = demo.scene.id === 'references-project-demo' ? '1\n1\n2\n5\n' : '';
      const result = await executeLocal(demo.code, input);
      expect(result.ok, `${demo.scene.id}: ${result.compileOutput}${result.error ?? ''}`).toBe(true);
      expect(result.timedOut, demo.scene.id).toBe(false);
    }
    expect(stateLines((await executeLocal(demos[3]!.code, '1\n1\n2\n5\n')).stdout)).toEqual(projectStates[4]);
    for (const item of referencesChallenge.scenes) {
      expect(item.steps.some((step) => 'show_target' in step || 'diff_output' in step), item.id).toBe(false);
      if (item.id !== 'references-bonus') expect(item.steps.some((step) => 'blur' in step), item.id).toBe(false);
    }
  });

  it('يربط أسئلة المراجع السبعة ويتحقق من إجاباتها ونواتجها الفعلية', async () => {
    expect(questionBank.map((question) => question.id)).toEqual([
      'rf-copy-output', 'rf-amp-position', 'rf-swap-two-refs', 'rf-readtwo',
      'rf-player-ref', 'rf-return-alias', 'rf-read-copy',
    ]);
    const referenced = referencesChallenge.scenes.flatMap((item) => item.steps.flatMap((step) =>
      'quick_check' in step ? [step.quick_check.question_id] : []));
    expect(new Set(referenced)).toEqual(new Set(questionBank.map((question) => question.id)));
    for (const question of questionBank) {
      expect(question.options.filter((option) => option.correct), question.id).toHaveLength(1);
      for (const option of question.options.filter((entry) => !entry.correct)) {
        expect(option.misconception_id, `${question.id}/${option.id}`).toBeTruthy();
        expect(option.explanation, `${question.id}/${option.id}`).toBeTruthy();
      }
      if (question.type !== 'output') continue;
      expect(question.expectedOutput, question.id).toBeDefined();
      expect(question.options.find((option) => option.correct)?.actualOutput, question.id).toBe(question.expectedOutput);
      const result = await executeLocal(question.code ?? '', question.stdin ?? '');
      expect(result.ok, `${question.id}: ${result.compileOutput}`).toBe(true);
      expect(result.stdout, question.id).toBe(question.expectedOutput);
    }
  });

  it('يثبت RF1 وبنك RF1..RF6 ونطاقاته وتلميحاته وجولة trick', async () => {
    expect(bugBank.map((bug) => bug.id)).toEqual(['RF1', 'RF2', 'RF3', 'RF4', 'RF5', 'RF6']);
    expect(bugBank.filter((bug) => bug.trick).map((bug) => bug.id)).toEqual(['RF6']);
    expect(scene('references-bug').steps.some((step) => 'start_bug_hunt' in step && step.start_bug_hunt.bug_id === 'RF1')).toBe(true);
    for (const bug of bugBank) {
      expect(bug.hints, bug.id).toHaveLength(4);
      expect(bug.hints.every((hint) => hint.trim().length > 0), bug.id).toBe(true);
      if (!bug.trick) expect(bug.buggyCode, bug.id).not.toBe(bug.fixedCode);
      const range = codeRangeToOffsets(bug.buggyCode, bug.bugRange);
      expect(range, bug.id).not.toBeNull();
      expect(range!.to, bug.id).toBeGreaterThan(range!.from);
    }
    const rf1 = bugBank[0]!;
    const fixed = await executeLocal(rf1.fixedCode, rf1.stdin ?? '');
    expect(fixed.ok, rf1.fixedCode).toBe(true);
    expect(fixed.stdout.trimEnd()).toBe(rf1.expectedOutput.trimEnd());
    const buggy = await executeLocal(rf1.buggyCode, rf1.stdin ?? '');
    if (rf1.failure === 'compile') expect(buggy.ok).toBe(false);
    else expect(buggy.ok && buggy.stdout.trimEnd() === rf1.expectedOutput.trimEnd()).toBe(false);
  });

  it('يحتوي كل المهام على mutation وhidden ودرجتين وروابط انتظار متطابقة', () => {
    expect(mutationTasks.map((item) => item.scene.id)).toEqual(taskIds);
    for (const { scene: item, mutation } of mutationTasks) {
      expect(mutation.referenceCode, item.id).toContain('int main()');
      expect(mutation.tests.length, item.id).toBeGreaterThanOrEqual(2);
      expect(mutation.tests.some((test) => test.hidden), item.id).toBe(true);
      const variants = new Set(mutation.tests.map((test) => `${test.input}|${JSON.stringify(test.replacements ?? [])}`));
      expect(variants.size, item.id).toBe(mutation.tests.length);
      for (const test of mutation.tests) {
        for (const replacement of test.replacements ?? []) {
          expect(replacement.from.length, item.id).toBeGreaterThan(0);
          expect(applyCodeReplacements(mutation.referenceCode, [replacement]), `${item.id}: ${replacement.from}`).not.toBeNull();
        }
      }
      const wait = item.steps.find((step): step is Extract<SceneStep, { wait_for: unknown }> => 'wait_for' in step);
      expect(wait?.wait_for.check ? mutationIn(wait.wait_for.check)?.referenceCode : undefined, item.id)
        .toBe(mutation.referenceCode);
      const success = scene(item.id.replace(/-work$/, '') + '-success');
      expect(success.steps.filter((step) => 'award_stars' in step && step.award_stars.count === 2), item.id).toHaveLength(1);
    }
  });

  it('يستخدم AST للمراجع والنداءات وtry/catch بلا regex للبنية', () => {
    for (const { scene: item, give, mutation } of mutationTasks) {
      const conditions = walk(give.check);
      expect(conditions.some((condition) => condition.type === 'code_matches_regex'), item.id).toBe(false);
      expect(conditions.some((condition) => condition.type === 'code_structure'
        && (condition as unknown as { rule: string }).rule === 'reference-parameter'), item.id).toBe(true);
      for (const condition of conditions) {
        if (condition.type === 'code_structure') {
          expect(evaluateCodeStructure(condition, mutation.referenceCode), `${item.id}: ${condition.rule}`).toBe(true);
        }
        if (condition.type === 'code_contains') expect(mutation.referenceCode, item.id).toContain(condition.value);
      }
    }
    const sortThreeRules = walk(task('references-sort-three').give.check);
    expect(sortThreeRules).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: 'function-calls-function', functionName: 'sortThree', name: 'sortTwo', minimum: 3 }),
    ]));
    const projectRules = walk(task('references-project').give.check);
    expect(projectRules).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: 'function-calls-function', functionName: 'main', name: 'show' }),
      expect.objectContaining({ rule: 'try', inMain: true, insideLoop: true }),
      expect.objectContaining({ rule: 'catch', inMain: true, insideLoop: true }),
      expect.objectContaining({ rule: 'while' }),
    ]));
    const project = task('references-project').mutation.referenceCode;
    for (const token of ['switch (choice)', 'case 1:', 'case 2:', 'case 3:', 'case 4:', 'case 5:', 'default:', 'break;', 'try {', 'catch (const char* msg)']) {
      expect(project).toContain(token);
    }
  });

  it('يرفض AST المعامل بالقيمة والنداء المفقود وغياب try/catch', () => {
    const addTen = task('references-add-ten');
    const referenceRule = walk(addTen.give.check).find((condition) => condition.type === 'code_structure'
      && (condition as unknown as { rule: string }).rule === 'reference-parameter');
    expect(referenceRule?.type).toBe('code_structure');
    if (referenceRule?.type === 'code_structure') {
      expect(evaluateCodeStructure(referenceRule, addTen.mutation.referenceCode.replace('int& n', 'int n'))).toBe(false);
    }
    const sortThree = task('references-sort-three');
    const callRule = walk(sortThree.give.check).find((condition) => condition.type === 'code_structure'
      && (condition as unknown as { rule: string }).rule === 'function-calls-function');
    if (callRule?.type === 'code_structure') {
      expect(evaluateCodeStructure(callRule, sortThree.mutation.referenceCode.replace(
        '    sortTwo(a, b);\n    sortTwo(b, c);\n    sortTwo(a, b);', '',
      ))).toBe(false);
    }
    const projectRule = walk(task('references-project').give.check).find((condition) => condition.type === 'code_structure'
      && (condition as unknown as { rule: string }).rule === 'try');
    if (projectRule?.type === 'code_structure') {
      expect(evaluateCodeStructure(projectRule, 'int main() { return 0; }')).toBe(false);
    }
  });

  it('يترجم كل المراجع وينفذ جميع الحالات الظاهرة والخفية بالنواتج المطلوبة', async () => {
    for (const { scene: item, mutation } of mutationTasks) {
      const results = await runMutateAndRunTests(mutation.referenceCode, mutation, executeLocal);
      expect(results.customTestResults, `${item.id}: ${results.referenceOutputs.join('\n---\n')}`)
        .toEqual(mutation.tests.map(() => true));
      if (item.id !== 'references-project') {
        expect(results.referenceOutputs.map((output) => output.trimEnd()), item.id).toEqual(expectedOutputs[item.id]);
      }
    }
  }, 120_000);

  it('يثبت أن النسخة لا تغيّر الأصل بينما int& يغيّره في الحالات نفسها', async () => {
    const { mutation } = task('references-add-ten');
    const copyCode = mutation.referenceCode.replace('int& n', 'int n');
    const copied = await runMutateAndRunTests(copyCode, mutation, executeLocal);
    expect(copied.customTestResults).toEqual([false, false, false]);
    const original = await executeLocal(mutation.referenceCode, '');
    const copy = await executeLocal(copyCode, '');
    expect(original.stdout.trimEnd()).toBe('قبل: 5\nبعد: 15');
    expect(copy.stdout.trimEnd()).toBe('قبل: 5\nبعد: 5');

    const player = task('references-player').mutation;
    const playerCopy = player.referenceCode.replace('Player& player', 'Player player');
    const playerResults = await runMutateAndRunTests(playerCopy, player, executeLocal);
    expect(playerResults.customTestResults).toEqual([false, false, true]);
  }, 30_000);

  it('يثبت قيم swap والترتيب وboost وreadTwo والسجلات وstats حرفياً', () => {
    expect(task('references-add-ten').mutation.tests.map((test) => test.replacements?.[0]?.to ?? '')).toEqual([
      '', 'int score = 0;', 'int score = -3;',
    ]);
    expect(task('references-boost').mutation.tests.map((test) => test.replacements?.[0]?.to ?? '')).toEqual([
      '', 'int power = 0;', 'int power = 1;',
    ]);
    expect(task('references-read-person').mutation.tests.map((test) => test.input)).toEqual(['Sara\n14\n', 'Omar\n9\n']);
    expect(task('references-read-room').mutation.tests.map((test) => test.input)).toEqual(['4\n6\n', '1\n1\n', '10\n3\n']);
    expect(task('references-stats').mutation.tests.map((test) => test.input)).toEqual(['7\n3\n', '2\n9\n', '5\n5\n']);
    expect(task('references-player').mutation.tests.map((test) => test.input)).toEqual([
      'Sara\n98.5\n1.5\n', 'Omar\n80\n10\n', 'Lina\n91.5\n0\n',
    ]);
    expect(task('references-sort-three').mutation.referenceCode).toContain('sortTwo(a, b);\n    sortTwo(b, c);\n    sortTwo(a, b);');
  });

  it('ينفذ تسلسلات المشروع السبع ويحتفظ بالحالة بين العمليات', async () => {
    const { mutation } = task('references-project');
    expect(mutation.tests.map((test) => test.input)).toEqual(projectInputs);
    expect(mutation.referenceCode).toContain('int x = 5;');
    expect(mutation.referenceCode).toContain('int y = 9;');
    expect(mutation.referenceCode).toContain('void show(int x, int y)');
    for (const [index, input] of projectInputs.entries()) {
      const result = await executeLocal(mutation.referenceCode, input);
      expect(result.ok, `${input}: ${result.compileOutput}${result.error ?? ''}`).toBe(true);
      expect(result.timedOut, input).toBe(false);
      expect(stateLines(result.stdout), input).toEqual(projectStates[index]);
      expect(result.stdout, input).toContain('إلى اللقاء!');
    }
    const repeated = await executeLocal(mutation.referenceCode, '1\n1\n2\n5\n');
    expect(stateLines(repeated.stdout).slice(1)).toEqual(['x = 6, y = 9', 'x = 7, y = 9', 'x = 9, y = 7']);
    const invalid = await executeLocal(mutation.referenceCode, '9\n5\n');
    expect(invalid.stdout).toContain('تنبيه: اختيار غير موجود');
    expect(stateLines(invalid.stdout)).toEqual(['x = 5, y = 9', 'x = 5, y = 9']);
    const exitOnly = await executeLocal(mutation.referenceCode, '5\n');
    expect(exitOnly.stdout).not.toContain('اختيار غير موجود');
    expect(stateLines(exitOnly.stdout)).toEqual(['x = 5, y = 9']);
  }, 30_000);

  it('يجعل اختيار النسخة وrotate وminMax اختيارية ويخفي مكافأة المؤشر', async () => {
    for (const [choiceId, workId, next] of [
      ['references-choice', 'references-choice-work', 'references-bug-demo'],
      ['references-rotate', 'references-rotate-work', 'references-min-max'],
      ['references-min-max', 'references-min-max-work', 'references-bonus'],
    ]) {
      const choice = scene(choiceId).steps.find((step) => 'ask_choice' in step);
      expect(choice && 'ask_choice' in choice ? choice.ask_choice.options : []).toEqual([
        expect.objectContaining({ id: 'try', next: workId }),
        expect.objectContaining({ id: 'skip', next }),
      ]);
    }
    const bonus = scene('references-bonus');
    expect(bonus.steps.some((step) => 'blur' in step && step.blur.target === 'editor')).toBe(true);
    expect(bonus.steps.some((step) => 'unblur' in step && step.unblur.target === 'editor')).toBe(true);
    const setCode = bonus.steps.find((step) => 'set_code' in step);
    const code = setCode && 'set_code' in setCode ? setCode.set_code.code : '';
    expect(code).toContain('int* key = &letters;');
    expect(code).toContain('*key');
    const result = await executeLocal(code, '');
    expect(result.ok, result.compileOutput).toBe(true);
    expect(result.stdout).toContain('42');
  });
});
