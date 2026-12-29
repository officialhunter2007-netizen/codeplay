import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyCodeReplacements, behavioralConditionKey, evaluateCheck } from '../engine/checks';
import { questionBanks } from '../packs/cpp/curriculum/checks';
import { savingChallenge } from '../packs/cpp/scenes/saving';
import { diagnoseSavingMistake } from '../teacher/SavingFeedback';
import type { CheckCondition, Scene } from '../types/scene';

const directory = mkdtempSync(join(tmpdir(), 'saving-'));
const cache = new Map<string, string>();
type Files = Record<string, string>;
let disks = 0;
/** مثل صندوق المنفّذ: مجلد جديد فيه الملفات المحددة، ثم ما بقي فيه بعد التشغيل. */
function execute(code: string, input: string, initial: Files = {}) {
  let binary = cache.get(code);
  if (!binary) {
    binary = join(directory, `p${cache.size}`);
    writeFileSync(`${binary}.cpp`, code);
    const built = spawnSync('g++', ['-std=c++17', `${binary}.cpp`, '-o', binary], { encoding: 'utf8' });
    if (built.status !== 0) return { ok: false, stdout: built.stderr, files: {} as Files };
    cache.set(code, binary);
  }
  const cwd = join(directory, `disk${disks++}`);
  mkdirSync(cwd);
  for (const [name, content] of Object.entries(initial)) writeFileSync(join(cwd, name), content);
  const ran = spawnSync(binary, { cwd, input, encoding: 'utf8', timeout: 2000 });
  const files: Files = Object.fromEntries(readdirSync(cwd).map((name) => [name, readFileSync(join(cwd, name), 'utf8')]));
  return { ok: ran.status === 0, stdout: ran.stdout, files };
}
const trim = (text: string) => text.replace(/[ \t]+$/gm, '').trimEnd();
type Behavioral = Extract<CheckCondition, { type: 'mutate_and_run' }>;
const behavioral = (check: CheckCondition): Behavioral[] => (
  check.type === 'all' ? check.conditions.flatMap(behavioral) : check.type === 'mutate_and_run' ? [check] : []);

function passes(check: CheckCondition, code: string, input: string) {
  const first = behavioral(check)[0]?.tests[0];
  const result = execute(code, input, first?.initialFiles);
  const byCondition = Object.fromEntries(behavioral(check).map((condition) => {
    const customTestResults = condition.tests.map((test) => {
      const student = execute(code, test.input, test.initialFiles);
      const reference = execute(condition.referenceCode, test.input, test.initialFiles);
      const filesOk = Object.entries(test.expectedFiles ?? {}).every(([name, content]) => (
        student.files[name] !== undefined && trim(student.files[name]!) === trim(content)
        && trim(reference.files[name] ?? '') === trim(content)));
      return student.ok && reference.ok && trim(student.stdout) === trim(reference.stdout) && filesOk;
    });
    return [behavioralConditionKey(condition), { customTestResults, referenceOutputs: customTestResults.map(() => '') }];
  }));
  return evaluateCheck(check, {
    code, initialCode: '', output: result.stdout,
    result: { ok: result.ok, stdout: result.stdout, stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1 },
    behavioralResultsByCondition: byCondition,
  });
}

interface Task { scene: Scene; starter: string; check: CheckCondition; editable: boolean }
const tasks: Task[] = [];
let editor = '';
let editable = false;
for (const scene of savingChallenge.scenes) {
  for (const step of scene.steps) {
    if ('set_code' in step) editor = step.set_code.code;
    if ('set_editable' in step) editable = step.set_editable;
    if ('wait_for' in step && step.wait_for.event === 'run') tasks.push({ scene, starter: editor, check: step.wait_for.check!, editable });
  }
}

/** يكتب حل الطالب مكان خانة الكتابة. */
const fill = (code: string, lines: string) => {
  expect(code).toMatch(/\/\/.*$/m);
  return code.replace(/\/\/.*$/m, () => lines.replace(/\n/g, '\n    '));
};
const openOr = (file: string, message: string) => `ifstream file("${file}");\nif (!file.is_open()) {\n    cout << "${message}";\n    return 0;\n}`;
const reportLines = 'string item;\ndouble amount, total = 0;\ncout << "Expense Report\\n\\n";\nwhile (file >> item >> amount) { cout << item << ": " << amount << endl; total += amount; }\ncout << "\\nTotal: " << total;';

/** الحلول لمهام الكتابة فقط؛ بقية المهام تشغيل دون تعديل. */
type Solve = (starter: string, previous: string) => string;
const solutions: Partial<Record<number, Solve>> = {
  3: (s) => fill(s, 'ofstream out("daily_sales.txt");\nout << total << endl;'),
  4: (s) => fill(s, 'ifstream in("daily_sales.txt");\nin >> total;'),
  8: (s) => fill(s, 'file >> product >> quantity >> price;'),
  14: (s) => fill(s, 'while (file >> student >> grade) { cout << student << ": " << grade << endl; }'),
  17: (s) => fill(s, 'if (!file.is_open()) { cout << "Error: Cannot open inventory file."; return 0; }'),
  19: (s) => fill(s, `${openOr('prices.txt', 'Cannot open prices.txt')}\nstring item;\ndouble price;\nwhile (file >> item >> price) cout << item << " " << price << endl;`),
  20: (s) => fill(s, 'for (int i = 0; i < 3; i++) { Expense e; cin >> e.item >> e.amount; expenses.push_back(e); }\nofstream out("expenses.txt");\nfor (auto e : expenses) out << e.item << " " << e.amount << endl;'),
  21: (s) => fill(s, reportLines),
  23: (_s, previous) => previous.replace('string item;', () => 'if (!file.is_open()) { cout << "Cannot open expenses file"; return 0; }\n    string item;'),
  26: (s) => fill(s, 'ofstream out("staff.txt");\nstring n; int g;\nfor (int i = 0; i < 3; i++) { cin >> n >> g; out << n << " " << g << endl; }'),
  27: (s) => fill(s, `${openOr('staff.txt', 'Cannot open staff file')}\nstring n; int g;\nwhile (file >> n >> g) cout << n << ": " << g << endl;`),
};
const typed: Record<number, string> = { 0: '100\n250\n150\n', 1: '0\n0\n0\n', 3: '100\n250\n150\n', 20: 'Paper 15\nInk 40\nTransport 20\n', 26: 'Ali 90\nSara 85\nOmar 77\n' };

describe('درس الملفات', () => {
  it('كل مهمة تقبل الحل الصحيح، ومهام الكتابة ترفض الكود الفارغ', () => {
    let previous = '';
    tasks.forEach(({ scene, starter, check, editable: canEdit }, index) => {
      const solve = solutions[index];
      // مهمة بلا حل: تشغيل الكود المعروض كما هو، أو كود الطالب السابق في المشهد نفسه.
      const carries = canEdit && starter === tasks[index - 1]?.starter;
      const code = solve ? solve(starter, previous) : carries ? previous : starter;
      expect(passes(check, code, typed[index] ?? ''), `المهمة ${index + 1} (${scene.id})\n${code}`).toBe(true);
      if (solve) expect(passes(check, carries ? previous : starter, typed[index] ?? ''), `دون تعديل ${index + 1}`).toBe(false);
      previous = code;
    });
    expect(Object.keys(solutions).every((key) => tasks[Number(key)]?.editable)).toBe(true);
    rmSync(directory, { recursive: true, force: true });
  }, 150_000);

  it('كل سؤال يشير إليه مشهد موجود وله إجابة صحيحة واحدة', () => {
    const bank = questionBanks.saving as Array<{ id: string; options: Array<{ correct?: boolean }> }>;
    const used = savingChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => ('quick_check' in step ? [step.quick_check.question_id] : [])));
    expect([...used].sort()).toEqual(bank.map((question) => question.id).sort());
    for (const question of bank) expect(question.options.filter((option) => option.correct)).toHaveLength(1);
  });

  it('يفرق بين الخطأ الإملائي وخطأ الوجهة وخطأ الأداة', () => {
    const d = diagnoseSavingMistake;
    expect(d('fi-write', 'ofstrem report("a.txt");')).toContain('إملائي');
    expect(d('fi-write', '#include <fstream>\nofstream report("daily_sales.txt");\ncout << total;')).toContain('الشاشة');
    expect(d('fi-write', 'ofstream report("daily_sales.txt");\nreport >> total;')).toContain('للكتابة');
    expect(d('fi-read', 'ifstream report("daily_sales.txt");\nreport << total;')).toContain('للقراءة');
    expect(d('fi-read', '#include <fstream>\nifstream report("daily_sales.txt");\nreport >> total;')).toBeNull();
  });
});
