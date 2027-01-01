import { describe, expect, it } from 'vitest';
import { evaluateCheck } from './checks';
import type { CheckCondition } from '../types/scene';

const check = (condition: CheckCondition, code: string, output: string) => evaluateCheck(condition, {
  code, initialCode: '', output,
  result: { ok: true, stdout: output, stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1 },
});
const equals = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });

describe('تسامح الإملاء بين علامتي التنصيص', () => {
  it('يقبل حالة الأحرف والحرف الناقص والمسافة والترقيم', () => {
    expect(check(equals('Welcome cafe'), 'print("welcome caf")', 'welcome caf\n')).toBe(true);
    expect(check(equals('Welcome cafe'), 'print("Welcome  Cafe!")', 'Welcome  Cafe!\n')).toBe(true);
    expect(check(equals('أهلاً بك'), 'print("اهلا بك")', 'اهلا بك\n')).toBe(true);
    expect(check(
      { type: 'code_matches_regex', pattern: String.raw`print\s*\(\s*['"]Welcome cafe['"]\s*\)` },
      'print("welcome caf")', '',
    )).toBe(true);
  });

  it('يبقى دقيقاً فيما يغير عمل البرنامج', () => {
    expect(check(equals('Total: 31'), 'print("total:", 30)', 'total: 30\n')).toBe(false);
    expect(check(equals('Welcome cafe'), 'print("Goodbye")', 'Goodbye\n')).toBe(false);
    expect(check(equals('MENU\nCoffee: 5'), 'print("coffee: 5")\nprint("menu")', 'coffee: 5\nmenu\n')).toBe(false);
    // نص يحسبه البرنامج لا يكتبه الطالب: لا تسامح فيه.
    expect(check(equals('HELLO'), 'print(word)', 'hello\n')).toBe(false);
    // اسم الأمر خارج علامتي التنصيص.
    expect(check({ type: 'code_matches_regex', pattern: String.raw`^print\(` }, 'Print("hi")', '')).toBe(false);
    // الرسوم تبقى بمسافاتها.
    expect(check(equals('  *   *'), 'print(" * *")', ' * *\n')).toBe(false);
  });

  it('لا يعد تصحيح الإملاء تعديلاً على الكود', () => {
    const code = 'print("welcom")';
    expect(evaluateCheck({ type: 'all', conditions: [{ type: 'code_changed' }, equals('welcome')] }, {
      code, initialCode: code, output: 'welcom\n',
    })).toBe(false);
  });
});

describe('النص المكتوب كله لا يُحاسَب على ترقيمه', () => {
  const label: CheckCondition = { type: 'code_matches_regex', pattern: String.raw`print\(\s*["']Coffee price:["']\s*,` };
  it.each(['coffee price', 'Coffee price', 'coffee  price.', 'Coffe price'])('يقبل «%s» في فحص الكود لكل الدروس', (text) => {
    expect(check(label, `print("${text}", price)`, `${text} 5\n`)).toBe(true);
  });
  it('لا يخلط بين الرقم السالب والموجب في الأسطر حرة الكلام', () => {
    const free: CheckCondition = { type: 'output_equals_trim_end', value: 'Change: 19', freeLabels: true };
    expect(check(free, 'print("left", -19)', 'left -19\n')).toBe(false);
    expect(check(free, 'print("left", 19)', 'left 19\n')).toBe(true);
  });
  it('يرفض كلاماً مختلف المعنى حين يطلبه الدرس بنصه', () => {
    expect(check(label, 'print("Tea", price)', 'Tea 5\n')).toBe(false);
  });
});

describe('كلمة ترد في المطلوب مرتين بصيغتين', () => {
  it('لا يُرفض الطالب لأن كلمته صحيحة في سطر آخر', () => {
    expect(check(equals('shipments?\nshipment list'), 'print("shipment?")\nprint("shipment list")', 'shipment?\nshipment list\n')).toBe(true);
  });
});
