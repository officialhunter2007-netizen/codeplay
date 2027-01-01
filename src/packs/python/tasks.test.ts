import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { evaluateCheck } from '../../engine/checks';
import { diagnoseLesson } from './mistakes';
import { lessonHelp } from './help';
import { invoiceChallenge } from './scenes/invoice';

const steps = invoiceChallenge.scenes.flatMap((scene) => scene.steps.map((step, index) => ({ scene, step, index })));
const tasks = steps.flatMap(({ scene, step, index }) => ('wait_for' in step && step.wait_for.event === 'run' ? [{ scene, wait: step.wait_for, index }] : []));

describe('وضوح المهام', () => {
  it.each(['py-math', 'py-label'])('%s: عمرو يفرّغ المحرر قبل طلب الكتابة من الصفر', (id) => {
    const task = tasks.filter((item) => item.scene.id === id).at(-1)!;
    const before = task.scene.steps.slice(0, task.index);
    const last = before.flatMap((step) => ('set_code' in step ? [step.set_code.code] : [])).at(-1);
    expect(last).toBe('');
    expect(before.flatMap((step) => ('say' in step ? [step.say] : [])).at(-1)).toContain('فارغ');
  });

  it('لكل مهمة تشغيل خطوات «لم أفهم» خاصة بها، دون شرط أو تخمين', () => {
    for (const { scene, wait } of tasks) {
      const help = lessonHelp(scene.id, '', 'لم أفهم', wait)!;
      expect(help).toContain('تشغيل');
      expect(help).not.toMatch(/إن طلبتُ|هل طلبتُ/);
    }
  });

  it('أثناء القراءة يطلب «التالي» فقط', () => {
    for (const { scene, step } of steps) {
      if (!('wait_for' in step) || step.wait_for.event !== 'next') continue;
      const help = lessonHelp(scene.id, '', 'لم أفهم', step.wait_for);
      if (help) expect(help).toContain('**التالي**');
    }
  });
});

describe('الكلام قبل القيمة من اختيار الطالب', () => {
  const task = tasks.filter((item) => item.scene.id === 'py-label').at(-1)!;
  const attempt = (code: string) => {
    const run = spawnSync('python3', ['-I', '-X', 'utf8', '-c', code], { encoding: 'utf8' });
    const result = { ok: run.status === 0, stdout: run.stdout, stderr: run.stderr, compileOutput: '', exitCode: run.status, timedOut: false, durationMs: 1 };
    return {
      passed: evaluateCheck(task.wait.check!, { code, initialCode: '', output: run.stdout, result }),
      message: diagnoseLesson({ code, starter: '', stdout: run.stdout, stderr: run.stderr, ran: result.ok, check: task.wait.check, hints: task.wait.hints ?? [], attempt: 1 }).message,
    };
  };
  it.each([
    'print("coffee price", price)', 'print("Coffee price:", price)', "print('the price is', price)",
    'print("سعر القهوة", price)', 'print("Price =", price)', 'print(f"Coffee {price}")',
  ])('ينجح: %s', (line) => expect(attempt(`price = 5\n\n${line}`).passed).toBe(true));
  it.each(['print(price)', 'print("Coffee price: 5")', 'print("coffee price", "price")'])('لا ينجح: %s', (line) => {
    expect(attempt(`price = 5\n${line}`).passed).toBe(false);
  });
  it('عند رقم خاطئ يذكر الرقم ولا يذكر إملاء الكلام', () => {
    const { message } = attempt('price = 6\nprint("coffee prise", price)');
    expect(message).toContain('بالرقم `5`');
    expect(message).not.toMatch(/prise|نقطتان|كبير/);
  });
});

describe('المشهد الأخير: كل خطوة تنجح بحلها المطلوب', () => {
  const steps3 = tasks.filter((item) => item.scene.id === 'py-invoice');
  const first = 'price = 5\ncount = 3\npaid = 50\n\ntotal = price * count\nprint("المجموع", total)';
  const second = `${first}\nrest = paid - total\nprint("الباقي", rest)`;
  it.each([[0, first], [1, second], [2, second.replace('count = 3', 'count = 4')]])('الخطوة %i', (task, code) => {
    const run = spawnSync('python3', ['-I', '-X', 'utf8', '-c', code], { encoding: 'utf8' });
    expect(evaluateCheck(steps3[task]!.wait.check!, { code, initialCode: '', output: run.stdout,
      result: { ok: true, stdout: run.stdout, stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1 } })).toBe(true);
  });
});
