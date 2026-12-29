import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyCodeReplacements, behavioralConditionKey, evaluateCheck } from '../engine/checks';
import { questionBanks } from '../packs/cpp/curriculum/checks';
import { textChallenge } from '../packs/cpp/scenes/text';
import { diagnoseTextMistake } from '../teacher/TextFeedback';
import type { CheckCondition, Scene } from '../types/scene';

const directory = mkdtempSync(join(tmpdir(), 'text-'));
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
for (const scene of textChallenge.scenes) {
  for (const step of scene.steps) {
    if ('set_code' in step) editor = step.set_code.code;
    if ('wait_for' in step && step.wait_for.event === 'run') tasks.push({ scene, starter: editor, check: step.wait_for.check! });
  }
}

/** يكتب حل الطالب مكان خانة الكتابة. */
const fill = (code: string, lines: string) => {
  expect(code).toMatch(/\/\/.*$/m);
  return code.replace(/\/\/.*$/m, () => lines.replace(/\n/g, '\n    '));
};
/** يضيف الكتلة قبل return 0 (مراحل المشروع). */
const add = (code: string, lines: string) => code.replace('    return 0;', () => `    ${lines.replace(/\n/g, '\n    ')}\n    return 0;`);
const searchFor = (word: string, found: string, missing: string) =>
  `if (customerMessage.find("${word}") != string::npos) cout << "${found}"; else cout << "${missing}";`;

type Solve = (starter: string, previous: string) => string;
const solutions: Solve[] = [
  // 1
  (s) => fill(s, 'int productCount = 25; double price = 14.5; string phoneNumber = "0501234567"; string productCode = "00482";'),
  (s) => fill(s, 'string invoiceNumber = "000917"; double weight = 2.75; string plate = "KSA 4821"; int pieces = 340; string postalCode = "00967";'),
  // 2
  (s) => fill(s, 'cout << "Length: " << shelfCode.length();'),
  (s) => fill(s, 'if (shelfCode.length() == 7) cout << "Code accepted"; else cout << "Incorrect code length";'),
  (s) => fill(s, 'if (shelfCode.length() == 9) cout << "Code accepted"; else cout << "Incorrect code length";'),
  // 3
  (s) => fill(s, 'cout << code[0] << endl << code[2] << endl << code[3] << endl << code[6] << endl;'),
  (s) => fill(s, 'cout << code[3] << endl << code[6] << endl;'),
  // 4
  (s) => fill(s, 'cout << orderCode.substr(9, 4);'),
  (s) => fill(s, 'cout << parcelCode.substr(3, 4);'),
  (s) => fill(s, 'cout << shopCode.substr(5, 4);'),
  // 5
  (s) => s.replace('arrived damaged', 'arrived safely'),
  (s) => fill(s, searchFor('delayed', 'Delay report detected', 'No delay keyword found')),
  (s) => fill(s, searchFor('broken', 'Broken item report', 'No broken keyword found')),
  // 6
  (s) => fill(s, "productCode[0] = 'E';"),
  (s) => fill(s, "if (productCode[0] != 'E') productCode[0] = 'E';"),
  (s) => fill(s, "productCode[3] = '0';"),
  // 7
  (s) => fill(s, 'deliveryNote += " - Keep upright";'),
  (_s, previous) => previous.replace('upright";', 'upright";\n    deliveryNote += " - Call on arrival";'),
  (s) => fill(s, 'deliveryNote += " - Ring twice";'),
  (s) => fill(s, 'status = "Delivered";'),
  // 8
  (s) => s,
  (s) => s.replace('cin >> address;', 'getline(cin, address);'),
  (s) => s,
  (s) => s.replace('getline(cin, streetName);', 'getline(cin >> ws, streetName);'),
  (s) => fill(s, 'getline(cin, recipient); getline(cin, street); getline(cin, instructions);'),
  // 9
  (s) => fill(s, 'if (trackingCode.length() != 12) {\ncout << "Incorrect tracking code length";\n}'),
  (_s, previous) => add(previous, 'else if (trackingCode.find("PK-") != 0) {\ncout << "Incorrect tracking code prefix";\n}'),
  (_s, previous) => add(previous, 'else {\nstring year = trackingCode.substr(3, 4);\ncout << "Shipment year: " << year << endl;\n/*END*/}'),
  (_s, previous) => previous.replace('/*END*/', () => 'if (deliveryNote.find("fragile") != string::npos) deliveryNote += " - HANDLE WITH CARE";\ncout << "Delivery instructions: " << deliveryNote << endl;\n'),
  (_s, previous) => previous.replace('cout << "Shipment year: "', () => 'cout << "\\n--- Shipment Report ---" << endl;\ncout << "Tracking code: " << trackingCode << endl;\ncout << "Shipment year: "'),
  (_s, previous) => previous.replace('find("fragile")', 'find("urgent")').replace('HANDLE WITH CARE', 'PRIORITY DELIVERY'),
  (s) => fill(s, 'if (pickupCode.length() != 10) cout << "Incorrect pickup code length";\nelse if (pickupCode.find("RT-") != 0) cout << "Incorrect pickup code prefix";\nelse {\nif (pickupNote.find("cold") != string::npos) pickupNote += " - KEEP REFRIGERATED";\ncout << "\\nPickup year: " << pickupCode.substr(3, 4) << endl;\ncout << "Pickup instructions: " << pickupNote << endl;\n}'),
];

/** ما يكتبه الطالب في لوحة التشغيل لكل مهمة تقرأ مدخلاً. */
const typed: Record<number, string> = { 20: '14 King Street, Apartment 3\n', 21: '14 King Street, Apartment 3\n', 22: '14\n', 23: '14\nKing Street\n', 24: 'A B\nC D\nE F\n' };
/** مهمتا «شغّل ولاحظ»: لا تعديل مطلوباً فيهما. */
const observeOnly = new Set([20, 22]);

describe('درس النصوص', () => {
  it('كل مهمة تقبل الحل الصحيح وترفض الكود قبل التعديل', () => {
    expect(solutions).toHaveLength(tasks.length);
    let previous = '';
    tasks.forEach(({ scene, starter, check }, index) => {
      const solution = solutions[index]!(starter, previous);
      const input = typed[index] ?? (scene.id === 'tx-project' ? 'PK-2026-0418\nLeave at reception\n' : '');
      expect(passes(check, solution, input), `المهمة ${index + 1} (${scene.id})\n${solution}`).toBe(true);
      if (!observeOnly.has(index)) {
        const untouched = index && starter === tasks[index - 1]!.starter ? previous : starter;
        expect(passes(check, untouched, input), `دون تعديل ${index + 1}`).toBe(false);
      }
      previous = solution;
    });
    rmSync(directory, { recursive: true, force: true });
  }, 240_000);

  it('كل سؤال يشير إليه مشهد موجود وله إجابة صحيحة واحدة', () => {
    const bank = questionBanks.text as Array<{ id: string; options: Array<{ correct?: boolean }> }>;
    const used = textChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => ('quick_check' in step ? [step.quick_check.question_id] : [])));
    expect([...used].sort()).toEqual(bank.map((question) => question.id).sort());
    for (const question of bank) expect(question.options.filter((option) => option.correct)).toHaveLength(1);
  });

  it('يسمي الخطأ الشائع بسببه', () => {
    const d = (scene: string, code: string) => diagnoseTextMistake(scene, code);
    expect(d('tx-phone', 'int productCode = 00482;')).toContain('أصفارها');
    expect(d('tx-length', 'cout << shelfCode.length;')).toContain('القوسين');
    expect(d('tx-find', 'if (m.find("damaged") == string::npos) {}')).toContain('المعاكسة');
    expect(d('tx-update', 'productCode[0] = "E";')).toContain('المفرد');
    expect(d('tx-append', 'deliveryNote = "Keep upright";')).toContain('يستبدل');
    expect(d('tx-project', 'string year = trackingCode.substr(3, 4);')).toBeNull();
  });
});
