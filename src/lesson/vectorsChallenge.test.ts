import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyCodeReplacements, behavioralConditionKey, evaluateCheck } from '../engine/checks';
import { questionBanks } from '../packs/cpp/curriculum/checks';
import { vectorsChallenge } from '../packs/cpp/scenes/vectors';
import { diagnoseVectorMistake } from '../teacher/VectorFeedback';
import type { CheckCondition, Scene } from '../types/scene';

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
function passes(check: CheckCondition, code: string, input = '') {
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
    result: { ok: result.ok, stdout: result.stdout, stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1 },
    behavioralResultsByCondition: byCondition,
  });
}

interface Task { scene: Scene; starter: string; check: CheckCondition }
const tasks: Task[] = [];
let editor = '';
for (const scene of vectorsChallenge.scenes) {
  for (const step of scene.steps) {
    if ('set_code' in step) editor = step.set_code.code;
    if ('wait_for' in step && step.wait_for.event === 'run') tasks.push({ scene, starter: editor, check: step.wait_for.check! });
  }
}

/** يضيف سطور الطالب مكان خانة الكتابة، أو قبل return 0. */
const fill = (code: string, lines: string) => (/\/\/.*$/m.test(code)
  ? code.replace(/\/\/.*$/m, lines.replace(/\n/g, '\n    '))
  : code.replace('    return 0;', `    ${lines.replace(/\n/g, '\n    ')}\n    return 0;`));
const loop = (name: string) => `for (int i = 0; i < ${name}.size(); i++) cout << ${name}[i] << endl;`;
const pushes = (...values: string[]) => values.map((value) => `expenses.push_back(${value});`).join('\n');

const solutions: Array<(starter: string, previous: string) => string> = [
  (s) => s.replace(/\/\/.*$/m, 'vector<int> scores;').replace(/\/\/.*$/m, 'vector<double> prices;'),
  (s) => s.replace(/\/\/.*$/m, '#include <vector>').replace(/\/\/.*$/m, 'vector<string> cities;'),
  (s) => fill(s, pushes('12.00', '7.50', '15')),
  (s) => fill(s, pushes('15.00', '12', '7.5')),
  (s) => fill(s, pushes('5.00', '9.50')),
  (_s, previous) => previous.replace('expenses.push_back(9.50);', 'expenses.push_back(9.50);\n    expenses.push_back(3.25);'),
  (s) => fill(s, 'cout << expenses.size() << endl;\nexpenses.push_back(20);\ncout << expenses.size() << endl;'),
  (s) => fill(s, 'cout << orderNumbers[3];'),
  (s) => fill(s, 'cout << visits[0] << endl;\ncout << visits[visits.size() - 1];'),
  (s) => fill(s, 'cout << requests[1] << endl << requests[3] << endl;'),
  (s) => fill(s, `quantities[2] = 18;\n${loop('quantities')}`),
  (s) => fill(s, `stock[0] = 7;\n${loop('stock')}`),
  (s) => fill(s, loop('scores')),
  (_s, previous) => previous.replace('scores.push_back(68);', 'scores.push_back(68);\n    scores.push_back(80);\n    scores.push_back(99);'),
  (s) => fill(s, `bookings.pop_back();\ncout << bookings.size() << endl;\n${loop('bookings')}`),
  (s) => s.replace('bookings.pop_back();', 'if (bookings.size() > 0) {\n        bookings.pop_back();\n    }'),
  (s) => fill(s, 'for (int i = 0; i < numberOfShipments; i++) {\n    int quantity;\n    cin >> quantity;\n    quantities.push_back(quantity);\n}'),
  (_s, previous) => fill(previous, `cout << endl;\ncout << "Original shipment records:" << endl;\n${loop('quantities')}`),
  (_s, previous) => fill(previous, 'if (quantities.size() >= 2) {\n    quantities[1] = 25;\n}'),
  (_s, previous) => fill(previous, 'if (!quantities.empty()) {\n    quantities.pop_back();\n}'),
  (_s, previous) => fill(previous, `int total = 0;\nfor (int i = 0; i < quantities.size(); i++) total += quantities[i];\ncout << endl;\ncout << "Final shipment records:" << endl;\n${loop('quantities')}\ncout << "Number of shipments: " << quantities.size() << endl;\ncout << "Total quantity: " << total << endl;`),
];

describe('درس vector', () => {
  it('كل مهمة تقبل الحل الصحيح وترفض الكود قبل التعديل', () => {
    expect(solutions).toHaveLength(tasks.length);
    let previous = '';
    tasks.forEach(({ scene, starter, check }, index) => {
      const solution = solutions[index]!(starter, previous);
      const input = scene.id === 'vx-project' ? '4\n15\n20\n8\n12\n' : '';
      expect(passes(check, solution, input), `المهمة ${index + 1} (${scene.id})`).toBe(true);
      expect(passes(check, index && starter === tasks[index - 1]!.starter ? previous : starter, input), `دون تعديل ${index + 1}`).toBe(false);
      previous = solution;
    });
    rmSync(directory, { recursive: true, force: true });
  }, 240_000);

  it('كل سؤال يشير إليه مشهد موجود وله إجابة صحيحة واحدة', () => {
    const bank = questionBanks.vectors as Array<{ id: string; options: Array<{ correct?: boolean }> }>;
    const used = vectorsChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => ('quick_check' in step ? [step.quick_check.question_id] : [])));
    expect([...used].sort()).toEqual(bank.map((question) => question.id).sort());
    for (const question of bank) expect(question.options.filter((option) => option.correct)).toHaveLength(1);
  });

  it('يسمي الخطأ الشائع بسببه', () => {
    const d = (scene: string, code: string) => diagnoseVectorMistake(scene, `#include <vector>\n${code}`, '', true);
    expect(d('vx-create', 'vector expenses;')).toContain('نوع القيم');
    expect(d('vx-index', 'cout << orderNumbers[4];')).toContain('الخامس');
    expect(d('vx-update', 'quantities.push_back(18);')).toContain('أضفت');
    expect(d('vx-project', 'quantities[3] = 0;')).toContain('بكمية صفر');
    expect(d('vx-project', 'quantities.push_back(quantity);')).toBeNull();
  });
});
