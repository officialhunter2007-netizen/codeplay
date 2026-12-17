import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { switchChallenge } from '../packs/cpp/scenes/switch';
import questions from '../packs/cpp/curriculum/checks/switch.questions.json';
import bugs from '../packs/cpp/curriculum/checks/switch.bugs.json';
import type { Challenge, CheckCondition, ExecutionResult, Scene, SceneStep } from '../types/scene';
import { applyCodeReplacements, evaluateCheck, runMutateAndRunTests } from './checks';
import { codeRangeToOffsets } from './ranges';

interface QuestionOption {
  id: string;
  label: string;
  correct?: boolean;
  actualOutput?: string;
  misconception_id?: string;
  explanation?: string;
}
interface QuestionEntry {
  id: string;
  type: string;
  prompt: string;
  code?: string;
  expectedOutput?: string;
  options: QuestionOption[];
}
interface BugEntry {
  id: string;
  failure: 'compile' | 'wrong_output';
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  hints: string[];
  trick?: boolean;
  bugRange: { line: number; from: number; to: number };
}
type MutationCondition = Extract<CheckCondition, { type: 'mutate_and_run' }>;
type GiveTaskStep = Extract<SceneStep, { give_task: unknown }>;

const questionBank = questions as QuestionEntry[];
const bugBank = bugs as BugEntry[];
const tempDirectory = mkdtempSync(join('/tmp/kilo', 'switch-challenge-'));
const binaries = new Map<string, string>();
const executionCache = new Map<string, ExecutionResult>();
let programNumber = 0;

const successfulResult: ExecutionResult = {
  ok: true,
  stdout: '',
  stderr: '',
  compileOutput: '',
  exitCode: 0,
  timedOut: false,
  durationMs: 0,
};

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

const mutationTasks = tasksIn(switchChallenge);

function scene(id: string): Scene {
  const found = switchChallenge.scenes.find((item) => item.id === id);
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
      timeout: 1_000,
      maxBuffer: 128 * 1024,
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

function staticConditions(condition: CheckCondition): CheckCondition[] {
  return walk(condition).filter((item) => [
    'code_structure', 'code_matches_regex', 'code_contains', 'code_not_contains',
  ].includes(item.type));
}

function expectStaticChecksPass(condition: CheckCondition, code: string, label: string): void {
  for (const item of staticConditions(condition)) {
    expect(evaluateCheck(item, {
      code,
      initialCode: '',
      output: '',
      result: successfulResult,
    }), `${label}: ${item.type}`).toBe(true);
  }
}

const elseIfCalculatorCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    int choice = 0;
    while (choice != 5) {
        cout << "1) جمع  2) طرح  3) ضرب  4) قسمة  5) خروج" << endl;
        cout << "اختر: ";
        cin >> choice;
        if (choice >= 1 && choice <= 4) {
            double a, b;
            cout << "الرقم الأول: ";
            cin >> a;
            cout << "الرقم الثاني: ";
            cin >> b;
            if (choice == 1) {
                cout << "الناتج: " << a + b << endl;
            } else if (choice == 2) {
                cout << "الناتج: " << a - b << endl;
            } else if (choice == 3) {
                cout << "الناتج: " << a * b << endl;
            } else if (b == 0) {
                cout << "لا يمكن القسمة على صفر" << endl;
            } else {
                cout << "الناتج: " << a / b << endl;
            }
        } else if (choice == 5) {
            cout << "إلى اللقاء!" << endl;
        } else {
            cout << "اختيار غير موجود" << endl;
        }
    }
    return 0;
}
`;

describe('التحدي الثالث عشر: القوائم الذكية', () => {
  it('يثبت الهوية والمشاهد والتحولات والوصول والدرجات والمخططات', () => {
    expect(switchChallenge).toMatchObject({ id: 'switch', number: 13, title: 'القوائم الذكية', shortTitle: 'switch' });
    expect(switchChallenge.scenes.length).toBeGreaterThanOrEqual(11);
    expect(switchChallenge.scenes[0]?.id).toBe('welcome');
    const ids = switchChallenge.scenes.map((item) => item.id);
    const known = new Set(ids);
    expect(known.size).toBe(ids.length);

    const targetsFor = (item: Scene): string[] => item.steps.flatMap((step) => {
      const targets: string[] = [];
      if ('goto' in step) targets.push(step.goto.scene_id);
      if ('ask_choice' in step) targets.push(...step.ask_choice.options.flatMap((option) => option.next ? [option.next] : []));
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
      return targets;
    });

    const reachable = new Set<string>(['welcome']);
    let changed = true;
    while (changed) {
      changed = false;
      for (const item of switchChallenge.scenes) {
        if (!reachable.has(item.id)) continue;
        const targets = [...(item.next ? [item.next] : []), ...targetsFor(item)];
        for (const target of targets) {
          expect(known.has(target), `هدف غير موجود من ${item.id}: ${target}`).toBe(true);
          if (!reachable.has(target)) {
            reachable.add(target);
            changed = true;
          }
        }
      }
    }
    expect(ids.filter((id) => !reachable.has(id))).toEqual([]);
    expect(scene('switch-closing').steps.some((step) => 'complete_challenge' in step && step.complete_challenge)).toBe(true);
    expect(scene('switch-function').steps.some((step) => 'ask_choice' in step)).toBe(true);
    expect(scene('switch-weather').steps.some((step) => 'ask_choice' in step)).toBe(false);
    expect(scene('switch-days').steps.some((step) => 'ask_choice' in step)).toBe(false);

    const switchDiagrams = switchChallenge.scenes.flatMap((item) => item.steps.flatMap((step) =>
      'show_diagram' in step && step.show_diagram.type === 'switch_flow'
        ? [{ scene: item.id, data: step.show_diagram.data }]
        : []));
    expect(switchDiagrams.length).toBeGreaterThanOrEqual(4);
    for (const diagram of switchDiagrams) {
      const buttons = (diagram.data as { buttons?: Array<{ label?: unknown }> }).buttons;
      expect(Array.isArray(buttons), `أزرار مفقودة في ${diagram.scene}`).toBe(true);
      expect(buttons?.length).toBeGreaterThanOrEqual(3);
      for (const button of buttons ?? []) expect(String(button.label)).toMatch(/^[1-9][0-9]*$/);
    }
    expect(scene('welcome').steps.some((step) => 'show_target' in step && step.show_target.output?.includes('الناتج: 13'))).toBe(true);
  });

  it('يتحقق من عقود mutation والمراسي والقواعد المرجعية والاختبارات الخفية', () => {
    expect(mutationTasks.map((item) => item.scene.id)).toEqual([
      'switch-weather', 'switch-days', 'switch-break', 'switch-levels', 'switch-colors',
      'switch-songs', 'switch-counter', 'switch-function-work', 'switch-project',
    ]);
    for (const { scene: item, give, mutation } of mutationTasks) {
      expect(mutation.referenceCode, item.id).toContain('int main()');
      expect(mutation.tests.length, item.id).toBeGreaterThanOrEqual(2);
      expect(mutation.tests.some((test) => test.hidden), `hidden مفقود في ${item.id}`).toBe(true);
      const variants = new Set(mutation.tests.map((test) => `${test.input}|${JSON.stringify(test.replacements ?? [])}`));
      expect(variants.size, item.id).toBe(mutation.tests.length);
      for (const test of mutation.tests) {
        for (const replacement of test.replacements ?? []) {
          expect(replacement.from.length, item.id).toBeGreaterThan(0);
          expect(mutation.referenceCode, `${item.id}: ${replacement.from}`).toContain(replacement.from);
          expect(applyCodeReplacements(mutation.referenceCode, [replacement]), item.id).not.toBeNull();
        }
      }
      expectStaticChecksPass(give.check, mutation.referenceCode, item.id);
      const wait = item.steps.find((step): step is Extract<SceneStep, { wait_for: unknown }> => 'wait_for' in step);
      expect(wait?.wait_for.check ? mutationIn(wait.wait_for.check)?.referenceCode : undefined, item.id)
        .toBe(mutation.referenceCode);
    }
  });

  it('يترجم كل المراجع ويشغل mutations الظاهرة والخفية حتى الإنهاء', async () => {
    for (const { scene: item, mutation } of mutationTasks) {
      const results = await runMutateAndRunTests(mutation.referenceCode, mutation, executeLocal);
      expect(results.customTestResults, `${item.id}: ${results.referenceOutputs.join('\n---\n')}`)
        .toEqual(mutation.tests.map(() => true));
      for (const output of results.referenceOutputs) expect(output.trim().length, item.id).toBeGreaterThan(0);
    }
  }, 60_000);

  it('يغطي مشروع الحاسبة كل العمليات والحماية وdefault والخروج والدورات', async () => {
    const { give, mutation } = task('switch-project');
    expect(mutation.tests.map((test) => test.input)).toEqual([
      '1\n8\n5\n5\n',
      '3\n6\n7\n5\n',
      '2\n10\n4\n5\n',
      '4\n9\n2\n5\n',
      '4\n9\n0\n5\n',
      '9\n5\n',
      '5\n',
      '1\n8\n5\n3\n6\n7\n2\n10\n4\n4\n9\n2\n5\n',
      '9\n1\n2\n3\n4\n8\n0\n2\n7\n3\n5\n',
    ]);
    expect(mutation.referenceCode).toContain('double a, b;');
    for (const token of ['a + b', 'a - b', 'a * b', 'a / b', 'b == 0', 'اختيار غير موجود', 'إلى اللقاء!']) {
      expect(mutation.referenceCode).toContain(token);
    }
    expectStaticChecksPass(give.check, mutation.referenceCode, 'switch-project');
    expect(scene('switch-project').steps.some((step) => 'reference_output' in step && step.reference_output.expectedOutput?.includes('الناتج: 42'))).toBe(true);

    const floatCode = mutation.referenceCode.replace('double a, b;', 'float a, b;');
    const staticChecks = staticConditions(task('switch-project').give.check).filter(
      (condition) => condition.type === 'code_structure' || condition.type === 'code_matches_regex',
    );
    expect(staticChecks.some((condition) => !evaluateCheck(condition, { code: floatCode, initialCode: '', output: '' }))).toBe(true);

    const examples = [
      ['1\n8\n5\n5\n', 'الناتج: 13'],
      ['3\n6\n7\n5\n', 'الناتج: 42'],
      ['2\n10\n4\n5\n', 'الناتج: 6'],
      ['4\n9\n2\n5\n', 'الناتج: 4.5'],
      ['4\n9\n0\n5\n', 'لا يمكن القسمة على صفر'],
      ['9\n5\n', 'اختيار غير موجود'],
      ['5\n', 'إلى اللقاء!'],
    ] as const;
    for (const [input, output] of examples) {
      const result = await executeLocal(mutation.referenceCode, input);
      expect(result.ok, `${input}: ${result.compileOutput}${result.error ?? ''}`).toBe(true);
      expect(result.stdout).toContain(output);
      expect(result.stdout).toContain('إلى اللقاء!');
    }
    const invalid = await executeLocal(mutation.referenceCode, '9\n5\n');
    expect(invalid.stdout).not.toContain('الرقم الأول:');
    const exitOnly = await executeLocal(mutation.referenceCode, '5\n');
    expect(exitOnly.stdout).not.toContain('الرقم الأول:');
    const multiple = await executeLocal(mutation.referenceCode, '1\n8\n5\n3\n6\n7\n2\n10\n4\n4\n9\n2\n5\n');
    for (const output of ['الناتج: 13', 'الناتج: 42', 'الناتج: 6', 'الناتج: 4.5']) expect(multiple.stdout).toContain(output);
    expect(multiple.stdout.match(/1\) جمع/g)).toHaveLength(5);
  }, 30_000);

  it('لا يفرض switch في الختامي ويقبل else if السليمة على كل المدخلات', async () => {
    const { give, mutation } = task('switch-project');
    const patterns = staticConditions(give.check).flatMap((condition) =>
      condition.type === 'code_matches_regex' ? [condition.pattern] : []);
    expect(patterns.some((pattern) => /switch|case|default/.test(pattern))).toBe(false);
    expectStaticChecksPass(give.check, elseIfCalculatorCode, 'else-if-calculator');
    const results = await runMutateAndRunTests(elseIfCalculatorCode, mutation, executeLocal);
    expect(results.customTestResults, results.referenceOutputs.join('\n---\n')).toEqual(mutation.tests.map(() => true));
  }, 30_000);

  it('يتحقق من أسئلة SW ونواتجها الفعلية', async () => {
    expect(questionBank.map((question) => question.id)).toEqual([
      'sw-case', 'sw-default', 'sw-break', 'sw-while', 'sw-return', 'sw-if-switch',
    ]);
    const referenced = switchChallenge.scenes.flatMap((item) => item.steps.flatMap((step) =>
      'quick_check' in step ? [step.quick_check.question_id] : []));
    expect(new Set(referenced)).toEqual(new Set(questionBank.map((question) => question.id)));
    for (const question of questionBank) {
      expect(question.prompt.length).toBeGreaterThan(10);
      expect(question.options.length).toBeGreaterThanOrEqual(3);
      expect(new Set(question.options.map((option) => option.id)).size).toBe(question.options.length);
      expect(question.options.filter((option) => option.correct)).toHaveLength(1);
      for (const option of question.options.filter((item) => !item.correct)) {
        expect(option.misconception_id, `${question.id}/${option.id}`).toBeTruthy();
        expect(option.explanation, `${question.id}/${option.id}`).toBeTruthy();
      }
      if (question.type === 'output') {
        expect(question.expectedOutput).toBeDefined();
        expect(question.options.find((option) => option.correct)?.actualOutput).toBe(question.expectedOutput);
        const result = await executeLocal(question.code ?? '', '');
        expect(result.ok, `${question.id}: ${result.compileOutput}`).toBe(true);
        expect(result.stdout).toBe(question.expectedOutput);
      }
    }
  }, 30_000);

  it('يتحقق من بنك SW1..SW6 والتلميحات والنطاقات والإصلاحات والجولة السليمة', async () => {
    expect(bugBank.map((bug) => bug.id)).toEqual(['SW1', 'SW2', 'SW3', 'SW4', 'SW5', 'SW6']);
    expect(bugBank.filter((bug) => bug.trick)).toHaveLength(1);
    expect(scene('switch-bugs').steps.some((step) => 'start_bug_hunt' in step && step.start_bug_hunt.bug_id === 'SW2')).toBe(true);
    const selectedText: Record<string, string> = {
      SW1: 'case 1', SW2: 'case 2:', SW3: 'default (choice == 9):',
      SW4: 'choice = choice;', SW5: 'return;', SW6: 'case 2:',
    };
    for (const bug of bugBank) {
      expect(bug.hints, bug.id).toHaveLength(4);
      expect(bug.buggyCode).not.toBe(bug.fixedCode);
      const range = codeRangeToOffsets(bug.buggyCode, bug.bugRange);
      expect(range, bug.id).not.toBeNull();
      expect(bug.buggyCode.slice(range?.from, range?.to), `${bug.id} range`).toBe(selectedText[bug.id]);

      const fixed = await executeLocal(bug.fixedCode, '');
      expect(fixed.ok, `${bug.id}: ${fixed.compileOutput}`).toBe(true);
      expect(fixed.stdout.trimEnd(), bug.id).toBe(bug.expectedOutput.trimEnd());
      const buggy = await executeLocal(bug.buggyCode, '');
      if (bug.trick) {
        expect(buggy.ok, bug.id).toBe(true);
        expect(buggy.stdout.trimEnd(), bug.id).toBe(bug.expectedOutput.trimEnd());
      } else if (bug.failure === 'compile') {
        expect(buggy.ok, bug.id).toBe(false);
      } else {
        expect(buggy.ok && buggy.stdout.trimEnd() === bug.expectedOutput.trimEnd(), bug.id).toBe(false);
      }
    }
  }, 30_000);

  it('يحتوي على تدريب while والدالة الاختيارية ومكافأة struct', () => {
    for (const id of ['switch-colors', 'switch-songs', 'switch-counter', 'switch-project']) {
      const rules = walk(task(id).give.check).filter((condition) => condition.type === 'code_structure');
      expect(rules, id).toEqual(expect.arrayContaining([
        expect.objectContaining({ rule: 'while' }),
        expect.objectContaining({ rule: 'cin-in-loop' }),
      ]));
    }
    const functionRules = walk(task('switch-function-work').give.check)
      .filter((condition) => condition.type === 'code_structure');
    expect(functionRules).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: 'function', name: 'levelName', beforeMain: true, parameters: 1, returnsValue: true }),
      expect.objectContaining({ rule: 'return', minimum: 4 }),
    ]));
    const bonusCode = scene('switch-bonus').steps.find((step) => 'set_code' in step);
    expect(bonusCode && 'set_code' in bonusCode ? bonusCode.set_code.code : '').toContain('struct Player');
  });
});
