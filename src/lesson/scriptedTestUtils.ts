import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyCodeReplacements, behavioralConditionKey, evaluateCheck } from '../engine/checks';
import type { Challenge, CheckCondition, Scene } from '../types/scene';

/** يشغّل مهام درس مكتوب بمترجم حقيقي كما يفعل زر «تشغيل». */
const directory = mkdtempSync(join(tmpdir(), 'vectors-'));
const cache = new Map<string, string>();
function execute(code: string, input: string) {
  let binary = cache.get(code);
  if (!binary) {
    binary = join(directory, `p${cache.size}`);
    writeFileSync(`${binary}.cpp`, code);
    const built = spawnSync('g++', ['-std=c++17', `${binary}.cpp`, '-o', binary], { encoding: 'utf8' });
    if (built.status !== 0) return { ok: false, stdout: built.stderr };
    cache.set(code, binary);
  }
  const ran = spawnSync(binary, { input, encoding: 'utf8', timeout: 2000 });
  return { ok: ran.status === 0, stdout: ran.stdout };
}
const trim = (text: string) => text.replace(/[ \t]+$/gm, '').trimEnd();
const behavioral = (check: CheckCondition): Array<Extract<CheckCondition, { type: 'mutate_and_run' | 'custom_tests' }>> => (
  check.type === 'all' ? check.conditions.flatMap(behavioral)
    : check.type === 'mutate_and_run' || check.type === 'custom_tests' ? [check] : []);

/** يحاكي ضغط «تشغيل» على كود الطالب: الناتج ثم الحالات المخفية. */
export function passes(check: CheckCondition, code: string, input = '') {
  const result = execute(code, input);
  const byCondition = Object.fromEntries(behavioral(check).map((condition) => {
    const customTestResults = condition.tests.map((test) => {
      if (condition.type === 'custom_tests') {
        const student = execute(code, test.input);
        return student.ok && trim(student.stdout) === trim((test as { expected: string }).expected);
      }
      const replacements = (test as { replacements?: Array<{ from: string; to: string }> }).replacements;
      const student = applyCodeReplacements(code, replacements);
      const reference = applyCodeReplacements(condition.referenceCode, replacements);
      if (!student || !reference) return false;
      const a = execute(student, test.input);
      const b = execute(reference, test.input);
      return a.ok && b.ok && trim(a.stdout) === trim(b.stdout);
    });
    return [behavioralConditionKey(condition), { customTestResults, referenceOutputs: customTestResults.map(() => '') }];
  }));
  return evaluateCheck(check, {
    code, initialCode: '', output: result.stdout,
    result: { ok: result.ok, stdout: result.stdout, stderr: '', compileOutput: result.ok ? '' : result.stdout, exitCode: 0, timedOut: false, durationMs: 1 },
    behavioralResultsByCondition: byCondition,
  });
}

export interface Task { scene: Scene; starter: string; check: CheckCondition }
export function scriptedTasks(challenge: Challenge): Task[] {
  const tasks: Task[] = [];
  let editor = '';
  for (const scene of challenge.scenes) {
    for (const step of scene.steps) {
      if ('set_code' in step) editor = step.set_code.code;
      if ('wait_for' in step && step.wait_for.event === 'run') tasks.push({ scene, starter: editor, check: step.wait_for.check! });
    }
  }
  return tasks;
}

export const cleanUp = () => rmSync(directory, { recursive: true, force: true });
