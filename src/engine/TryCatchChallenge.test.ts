import { describe, expect, it } from 'vitest';
import { executeSandbox } from '../../server/interactiveRunner';
import { projectIfCode, tryCatchChallenge } from '../packs/cpp/scenes/tryCatch';
import type { CheckCondition, ExecutionResult, Scene, SceneStep } from '../types/scene';
import { evaluateCheck, runMutateAndRunTests } from './checks';
import { evaluateCodeStructure } from './CodeStructure';

type Mutation = Extract<CheckCondition, { type: 'mutate_and_run' }>;

interface TaskTarget {
  scene: Scene;
  mutation: Mutation;
  conditions: CheckCondition[];
}

function conditionsOf(condition: CheckCondition): CheckCondition[] {
  if (condition.type === 'all' || condition.type === 'any') return [condition, ...condition.conditions.flatMap(conditionsOf)];
  if (condition.type === 'not') return [condition, ...conditionsOf(condition.condition)];
  return [condition];
}

function targets(): TaskTarget[] {
  return tryCatchChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => {
    if (!('give_task' in step)) return [];
    const conditions = conditionsOf(step.give_task.check);
    const mutation = conditions.find((condition): condition is Mutation => condition.type === 'mutate_and_run');
    return mutation ? [{ scene, mutation, conditions }] : [];
  }));
}

function task(id: string): TaskTarget {
  const target = targets().find((item) => item.scene.id === id || item.scene.id === `${id}-work`);
  if (!target) throw new Error(`Missing task ${id}`);
  return target;
}

function fullCheck(target: TaskTarget): CheckCondition {
  const step = target.scene.steps.find((item): item is Extract<SceneStep, { give_task: unknown }> => 'give_task' in item);
  if (!step) throw new Error(`Missing check ${target.scene.id}`);
  return step.give_task.check;
}

function starterFor(target: TaskTarget): string {
  const step = target.scene.steps.find((item): item is Extract<SceneStep, { set_code: unknown }> => 'set_code' in item);
  return step?.set_code.code ?? '';
}

function successfulExecution(output: string): ExecutionResult {
  return { ok: true, stdout: output, stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 0 };
}

async function executeLocal(code: string, input: string): Promise<ExecutionResult> {
  const result = await executeSandbox({ code, runs: [{ input }] });
  const run = result.results[0];
  return {
    ok: result.success,
    stdout: run?.stdout ?? '',
    stderr: run?.stderr ?? '',
    compileOutput: result.compileError ?? '',
    exitCode: run?.exitCode ?? null,
    signal: run?.signal ?? null,
    timedOut: run?.timedOut ?? false,
    durationMs: 0,
    error: run?.error,
  };
}

describe('التحدي السادس عشر: الأخطاء الأنيقة', () => {
  it('يثبت الهوية والرحلة والوصول والدرجات والمهام الاختيارية', () => {
    expect(tryCatchChallenge).toMatchObject({ id: 'try-catch', number: 16, title: 'الأخطاء الأنيقة', shortTitle: 'المحاولة والاحتياط' });
    const items = targets();
    expect(items.length).toBeGreaterThanOrEqual(14);
    expect(items.some((item) => item.scene.id === 'try-catch-project')).toBe(true);
    expect(tryCatchChallenge.scenes.some((scene) => scene.id.endsWith('-work'))).toBe(true);
    for (const { scene, mutation } of items) {
      expect(mutation.referenceCode, scene.id).toContain('int main()');
      expect(mutation.tests.length, scene.id).toBeGreaterThanOrEqual(2);
      expect(mutation.tests.some((test) => test.hidden), scene.id).toBe(true);
      const success = tryCatchChallenge.scenes.find((item) => item.id === `${scene.id.replace(/-work$/, '')}-success`);
      expect(success?.steps.filter((step) => 'award_stars' in step && step.award_stars.count === 2), scene.id).toHaveLength(1);
    }
    const ids = new Set(tryCatchChallenge.scenes.map((scene) => scene.id));
    const reachable = new Set(['welcome']);
    let changed = true;
    const visit = (scene: Scene) => {
      const targets = new Set<string>();
      for (const step of scene.steps) {
        if ('goto' in step) targets.add(step.goto.scene_id);
        if ('give_task' in step) {
          if (step.give_task.on_success) targets.add(step.give_task.on_success);
          if (step.give_task.on_fail) targets.add(step.give_task.on_fail);
        }
        if ('wait_for' in step) {
          const wait = step.wait_for;
          if (wait.on_success) targets.add(wait.on_success);
          if (wait.on_fail) targets.add(wait.on_fail);
          for (const value of Object.values(wait.on_wrong_output ?? {})) if (typeof value === 'string') targets.add(value);
        }
        if ('ask_choice' in step) for (const option of step.ask_choice.options) if (option.next) targets.add(option.next);
      }
      for (const target of targets) if (!reachable.has(target) && ids.has(target)) { reachable.add(target); return true; }
      return false;
    };
    while (changed) { changed = false; for (const id of [...reachable]) { const scene = tryCatchChallenge.scenes.find((item) => item.id === id); if (scene && visit(scene)) changed = true; } }
    expect([...ids].filter((id) => !reachable.has(id))).toEqual([]);
    expect(tryCatchChallenge.scenes.find((scene) => scene.id === 'try-catch-closing')?.steps.some((step) => 'complete_challenge' in step)).toBe(true);
  });

  it('يجعل الأمثلة حقيقية بلا بطاقات هدف أو فرق، وينفذ SIGFPE بأمان', async () => {
    for (const scene of tryCatchChallenge.scenes) {
      expect(scene.steps.some((step) => 'show_target' in step || 'diff_output' in step), scene.id).toBe(false);
    }
    const demos = tryCatchChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => 'teacher_demo' in step ? [{ scene: scene.id, code: step.teacher_demo.code }] : []));
    expect(demos.length).toBeGreaterThanOrEqual(5);
    const inputs: Record<string, string> = {
      'try-catch-safe-demo': '8\n0\n', 'try-catch-age-demo': '200\n', 'try-catch-repeat-demo': '15\n0\n7\n',
      'try-catch-project-demo': '1\n8\n0\n2\n17\n5\n9\n3\n', 'try-catch-bonus': '4\n',
    };
    expect(demos.map((demo) => demo.scene)).toEqual([
      'try-catch-crash-demo', 'try-catch-safe-demo', 'try-catch-age-demo', 'try-catch-function-demo',
      'try-catch-repeat-demo', 'try-catch-bug-demo', 'try-catch-project-demo',
    ]);
    for (const demo of demos) {
      expect(demo.code).toContain('int main()');
      if (demo.scene === 'try-catch-crash-demo' || demo.scene === 'try-catch-bug-demo') continue;
      const result = await executeLocal(demo.code, inputs[demo.scene] ?? '8\n2\n');
      expect(result.ok, `${demo.scene}: ${result.compileOutput}${result.error ?? ''}`).toBe(true);
    }
    const bugCrash = await executeLocal(demos.find((demo) => demo.scene === 'try-catch-bug-demo')!.code, '-1\n');
    expect(bugCrash.ok).toBe(false);
    expect(bugCrash.signal).toBe('SIGABRT');
    const crash = await executeLocal(demos.find((demo) => demo.scene === 'try-catch-crash-demo')!.code, '8\n0\n');
    expect(crash.ok).toBe(false);
    expect(crash.signal).toBe('SIGFPE');
    expect(crash.stdout).not.toContain('انتهى البرنامج بسلام');
  }, 60_000);

  it('يتحقق من AST ومن رفض البنية المفقودة دون regex', () => {
    for (const { scene, mutation, conditions } of targets()) {
      expect(conditions.some((condition) => condition.type === 'code_matches_regex'), scene.id).toBe(false);
      for (const condition of conditions) {
        if (condition.type === 'code_structure') expect(evaluateCodeStructure(condition, mutation.referenceCode), `${scene.id}:${condition.rule}`).toBe(true);
        if (condition.type === 'code_contains') expect(mutation.referenceCode, `${scene.id}:${condition.value}`).toContain(condition.value);
      }
    }
    for (const id of ['try-catch-three', 'try-catch-two-messages', 'try-catch-month', 'try-catch-attempts']) {
      const target = task(id);
      expect(starterFor(target), `${id}: starter must require work`).not.toBe(target.mutation.referenceCode);
    }
    const safe = task('try-catch-safe-divide');
    const functionCondition = safe.conditions.find((condition) => condition.type === 'code_structure' && condition.rule === 'function');
    expect(functionCondition?.type).toBe('code_structure');
    if (functionCondition?.type === 'code_structure') expect(evaluateCodeStructure(functionCondition, 'int main(){return 0;}')).toBe(false);
  });

  it('ينفذ كل mutate_and_run بكل الحالات الظاهرة والخفية', async () => {
    for (const { scene, mutation } of targets()) {
      const result = await runMutateAndRunTests(mutation.referenceCode, mutation, executeLocal);
      expect(result.customTestResults, `${scene.id}: ${result.referenceOutputs.join('\n---\n')}`).toEqual(mutation.tests.map(() => true));
    }
  }, 180_000);

  it('يثبت الاستمرار بعد الخطأ وقبول مشروع if-only سلوكياً', async () => {
    const project = task('try-catch-project').mutation;
    const recovered = await executeLocal(project.referenceCode, '1\n9\n0\n1\n9\n3\n3\n');
    expect(recovered.ok).toBe(true);
    expect(recovered.stdout).toContain('تنبيه: لا يمكن القسمة على صفر');
    expect(recovered.stdout).toContain('الناتج: 3');
    expect(recovered.stdout.indexOf('تنبيه: لا يمكن القسمة على صفر')).toBeLessThan(recovered.stdout.indexOf('الناتج: 3'));

    const referenceBehavior = await runMutateAndRunTests(project.referenceCode, project, executeLocal);
    const alternative = await runMutateAndRunTests(projectIfCode, project, executeLocal);
    expect(alternative.customTestResults).toEqual(project.tests.map(() => true));
    for (const [code, behavioral] of [[project.referenceCode, referenceBehavior], [projectIfCode, alternative]] as const) {
      const context = {
        code,
        initialCode: code,
        output: behavioral.referenceOutputs[0] ?? '',
        result: successfulExecution(behavioral.referenceOutputs[0] ?? ''),
        customTestResults: behavioral.customTestResults,
        referenceOutputs: behavioral.referenceOutputs,
      };
      expect(evaluateCheck(fullCheck(task('try-catch-project')), context)).toBe(true);
    }
  }, 60_000);

  it('يرفض نوع catch المخالف حتى لو تطابق الناتج السلوكي', async () => {
    const target = task('try-catch-net');
    const variant = target.mutation.referenceCode
      .replace('catch (const char* msg)', 'catch (...)')
      .replace('cout << "تنبيه: " << msg << endl;', 'cout << "تنبيه: لا يمكن القسمة على صفر" << endl;');
    const behavioral = await runMutateAndRunTests(variant, target.mutation, executeLocal);
    expect(behavioral.customTestResults).toEqual(target.mutation.tests.map(() => true));
    expect(evaluateCheck(fullCheck(target), {
      code: variant,
      initialCode: variant,
      output: behavioral.referenceOutputs[0] ?? '',
      result: successfulExecution(behavioral.referenceOutputs[0] ?? ''),
      customTestResults: behavioral.customTestResults,
      referenceOutputs: behavioral.referenceOutputs,
    })).toBe(false);
  }, 60_000);

  it('يثبت done والمحاولات وقيم الحدود والرسائل المختارة', async () => {
    const repeat = task('try-catch-repeat').mutation;
    const valid = await executeLocal(repeat.referenceCode, '15\n0\n7\n');
    expect(valid.stdout.match(/تنبيه:/g)).toHaveLength(2);
    expect(valid.stdout).toContain('شكراً! اخترت 7');
    const attempts = task('try-catch-attempts').mutation;
    const exhausted = await executeLocal(attempts.referenceCode, '15\n20\n30\n');
    expect(exhausted.stdout.match(/تنبيه:/g)).toHaveLength(3);
    expect(exhausted.stdout).toContain('انتهت المحاولات');
    const score = task('try-catch-score').mutation;
    for (const input of ['0\n', '100\n']) expect((await executeLocal(score.referenceCode, input)).ok).toBe(true);
    expect((await executeLocal(score.referenceCode, '101\n')).stdout).toContain('تنبيه:');
  }, 60_000);
});
