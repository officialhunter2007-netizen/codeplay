import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { rejectReason } from '../../../server/lessonCoach';
import { evaluateCheck } from '../../engine/checks';
import { diagnoseLesson } from './mistakes';
import { invoiceChallenge } from './scenes/invoice';

/** يشغّل كود الطالب بـ Python حقيقي على مهمة التشغيل رقم task في المشهد. */
function attempt(sceneId: string, task: number, code: string, times = 1) {
  const scene = invoiceChallenge.scenes.find((item) => item.id === sceneId)!;
  const runs = scene.steps.flatMap((step, index) => ('wait_for' in step && step.wait_for.event === 'run' ? [{ wait: step.wait_for, index }] : []));
  const { wait, index } = runs[task];
  const starter = scene.steps.slice(0, index).reduce((last, step) => ('set_code' in step ? step.set_code.code : last), '');
  const run = spawnSync('python3', ['-I', '-c', code], { encoding: 'utf8' });
  return diagnoseLesson({ code, starter, stdout: run.stdout, stderr: run.stderr, ran: run.status === 0, check: wait.check, hints: wait.hints ?? [], attempt: times });
}

type Case = [name: string, scene: string, task: number, code: string, certain: boolean, ...expected: string[]];
const cases: Case[] = [
  ['لم يغير شيئاً', 'py-first', 1, 'print("Welcome")\n', true, 'دون تغيير'],
  ['كلمة ناقصة', 'py-first', 1, 'print("Welcome to cafe")', true, 'ينقص من كلامك: `our`'],
  ['كلمة زائدة', 'py-first', 1, 'print("Welcome to our big cafe")', true, 'زيادة: `big`'],
  ['علامة تنصيص ناقصة', 'py-first', 1, 'print("Welcome to our cafe)', true, 'علامة تنصيص واحدة', 'السطر `1`'],
  ['قوس ناقص', 'py-first', 1, 'print("Welcome to our cafe"', true, 'قوس'],
  ['Print بحرف كبير', 'py-first', 1, 'Print("Welcome to our cafe")', true, 'بحروف صغيرة'],
  ['علامة تنصيص عربية', 'py-first', 1, 'print(“Welcome to our cafe”)', true, 'الإنجليزية'],
  ['ترتيب الأسطر', 'py-order', 0, 'print("Coffee: 5")\nprint("MENU")\nprint("Cake: 8")', true, 'ترتيبها'],
  ['كتب الناتج بيده', 'py-math', 1, 'print("5 * 3")\nprint(5 * 3)\nprint(20)', true, 'كتبته بيدك'],
  ['وضع الحساب بين تنصيص', 'py-math', 1, 'print("5 * 3")\nprint(5 * 3)\nprint("4 * 5")', true, 'ولم يحسبه'],
  ['متغير: لم يعدل', 'py-variable', 2, 'price = 5\nprint(price)\nprint(price * 2)\n', true, 'دون تغيير'],
  ['متغير: رقم خاطئ', 'py-variable', 2, 'price = 7\nprint(price)\nprint(price * 2)', true, '6\n12', 'السطر الأول'],
  ['عدد الأكواب خاطئ', 'py-cups', 1, 'price = 5\ncups = 3\ntotal = price * cups\nprint(total)', true, 'غيّر قيمة `cups` فقط', '20'],
  ['لم يعد الحساب', 'py-trap', 1, 'price = 5\ncups = 2\ntotal = price * cups\ncups = 6\nprint(total)', true, 'أضف `total = price * cups`'],
  ['اسم غير معروف', 'py-label', 1, 'price = 5\nprint("Coffee price:", Price)', true, 'باسم `price`', 'السطر `2`'],
  ['خطأ Cups باق', 'py-error', 1, 'price = 5\ncups = 3\ntotal = price * Cups\nprint("Total:", total)', true, 'باسم `cups`', 'السطر `3`'],
  ['فاتورة: طرح معكوس', 'py-invoice', 0, 'coffee=5\ncake=8\ncoffees=3\ncakes=2\npaid=50\ntotal = coffee*coffees + cake*cakes\nchange = total - paid\nprint("Total:", total)\nprint("Change:", change)', true, 'الخطأ في الباقي فقط'],
  ['فاتورة: نسي سطر الباقي', 'py-invoice', 0, 'coffee=5\ncake=8\ncoffees=3\ncakes=2\npaid=50\ntotal = coffee*coffees + cake*cakes\nchange = paid - total\nprint("Total:", total)', true, 'بقي سطر `print` آخر'],
  ['فاتورة: أرقام جاهزة', 'py-invoice', 0, 'print("Total: 31")\nprint("Change: 19")', true, 'كتبت بعضها بيدك'],
  ['فاتورة: مجموع خاطئ', 'py-invoice', 0, 'coffee=5\ncake=8\ncoffees=3\ncakes=2\npaid=50\ntotal = coffee + cake\nchange = paid - total\nprint("Total:", total)\nprint("Change:", change)', true, 'سطر `Total` غير صحيح'],
];

describe('تشخيص أخطاء الطالب في درس الفاتورة', () => {
  it.each(cases)('%s', (_name, scene, task, code, certain, ...expected) => {
    const result = attempt(scene, task, code);
    if (process.env.SHOW) console.log(`### ${_name} [${result.certain ? 'certain' : 'model'}]\n${result.message}\n`);
    expect(result.certain).toBe(certain);
    for (const part of expected) expect(result.message).toContain(part);
    expect(result.message).not.toContain('تختلف قليلاً');
    expect(rejectReason(result.message)).toBeNull();
  });

  it('يضيء الكلمتين الخاطئتين في المحرر', () => {
    const { highlights } = attempt('py-first', 1, 'print("Goodbye to our shop")');
    expect(highlights.map((item) => [item.anchor, item.line])).toEqual([['Goodbye', 1], ['shop', 1]]);
  });

  it.each([
    ['حرف كبير وحرف ناقص', 'print("welcome to our caf")'],
    ['حرف زائد', 'print("Welcome to our caffe")'],
    ['مسافة زائدة وترقيم', 'print("Welcome  to our cafe!")'],
  ])('ينجح رغم %s', (_name, code) => {
    const scene = invoiceChallenge.scenes.find((item) => item.id === 'py-first')!;
    const wait = scene.steps.flatMap((step) => ('wait_for' in step && step.wait_for.event === 'run' ? [step.wait_for] : []))[1]!;
    const run = spawnSync('python3', ['-I', '-c', code], { encoding: 'utf8' });
    expect(evaluateCheck(wait.check!, {
      code, initialCode: '', output: run.stdout,
      result: { ok: true, stdout: run.stdout, stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1 },
    })).toBe(true);
  });
});

describe('فحص رد النموذج قبل عرضه', () => {
  it.each([
    ['', 'empty'],
    ['اكتب `print ثم شغّل', 'broken_code_marks'],
    ['请检查代码 ثم شغّل', 'foreign_script'],
    ['Check your code', 'not_arabic'],
    ['النتيجة تختلف قليلاً عن المطلوب', 'vague_or_leaked'],
  ])('يرفض %s', (answer, reason) => expect(rejectReason(answer)).toBe(reason));

  it('يرفض كشف حل الفاتورة ويقبل التلميح', () => {
    const solution = ['coffee * coffees + cake * cakes', 'paid - total'];
    expect(rejectReason('اكتب `total = coffee*coffees + cake*cakes` ثم `change = paid - total`', solution)).toBe('reveals_solution');
    expect(rejectReason('ابدأ بثمن القهوة: `coffee * coffees`', solution)).toBeNull();
  });
});
