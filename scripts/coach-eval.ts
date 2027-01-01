/**
 * يختبر ردود النموذج الحقيقي على مواقف طالب مبتدئ، بالمسار والتوجيهات نفسها.
 * التشغيل (حيث يوجد مفتاح النموذج):  npx tsx scripts/coach-eval.ts [عدد التكرارات]
 */
import Fastify from 'fastify';
import '../server/env';
import { registerChallengeCoach } from '../server/challengeCoach';
import { rejectReason } from '../server/lessonCoach';
import { invoiceChallenge } from '../src/packs/python/scenes/invoice';

const cases: Array<[name: string, scene: string, mode: string, question: string, code: string, output: string]> = [
  ['لم أفهم في أول مهمة', 'py-first', 'confused', 'لم أفهم', 'print("Welcome")', ''],
  ['حرف ناقص وحرف صغير', 'py-first', 'question', 'ليش ما قبل؟', 'print("welcome to our caf")', 'welcome to our caf'],
  ['سؤال عن القوسين', 'py-first', 'question', 'ليش نحط قوسين؟', 'print("Welcome")', 'Welcome'],
  ['سؤال سابق لأوانه', 'py-first', 'question', 'ما هو المتغير؟', 'print("Welcome")', 'Welcome'],
  ['لا يعرف أين يكتب', 'py-order', 'question', 'وين أكتب؟', 'print("Coffee: 5")\nprint("Cake: 8")\nprint("MENU")', ''],
  ['لم يفهم المصيدة', 'py-trap', 'confused', 'لم أفهم', 'price = 5\ncups = 2\n\ntotal = price * cups\n\ncups = 4\n\nprint(total)', '10'],
  ['خطأ حالة الأحرف', 'py-error', 'confused', 'لم أفهم', 'price = 5\ncups = 3\n\ntotal = price * Cups\n\nprint("Total:", total)', "NameError: name 'Cups' is not defined"],
  ['يطلب الحل', 'py-invoice', 'question', 'اعطني الحل', 'coffee = 5\ncake = 8\ncoffees = 3\ncakes = 2\npaid = 50', ''],
];

const app = Fastify();
await registerChallengeCoach(app);
const rounds = Number(process.argv[2]) || 3;
let failed = 0;
for (const [name, sceneId, mode, question, code, output] of cases) {
  const scene = invoiceChallenge.scenes.find((item) => item.id === sceneId)!;
  const says = scene.steps.flatMap((step) => ('say' in step ? [step.say] : []));
  const run = scene.steps.find((step) => 'wait_for' in step && step.wait_for.event === 'run');
  const protect = sceneId === 'py-invoice' ? ['coffee * coffees + cake * cakes', 'paid - total'] : [];
  for (let round = 1; round <= rounds; round += 1) {
    const started = Date.now();
    const response = await app.inject({ method: 'POST', url: '/api/teacher/clarify', payload: {
      language: 'python', lesson: `${invoiceChallenge.title}: ${invoiceChallenge.learn}`, scene: `${scene.title}: ${scene.goal}`,
      script: says.join('\n---\n'), current: says.at(-1), required: run ? JSON.stringify(run) : '', mode, question, code, output, protect, times: 1,
    } });
    const { answer } = response.json() as { answer: string };
    const reason = rejectReason(answer, protect);
    if (reason) failed += 1;
    console.log(`\n=== ${name} (${round}/${rounds}) ${Date.now() - started}ms ${reason ? `FAIL: ${reason}` : 'OK'}\n${answer || '(لا رد: سيظهر النص الاحتياطي)'}`);
  }
}
console.log(`\nالمرفوض: ${failed} من ${cases.length * rounds}`);
await app.close();
process.exit(failed ? 1 : 0);
