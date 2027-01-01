import type { Scene, WaitSpec } from '../types/scene';

/**
 * جواب «لم أفهم» حين يتعذر المعلم الذكي: يبنى من المشهد الحالي نفسه، فيذكر ما نفعله
 * والمطلوب من الطالب والزر الذي يضغطه. يصلح لكل درس دون كتابة خاصة به.
 */
export function stepHelp(scene: Scene, wait: WaitSpec | null | undefined, written?: string): string {
  // ما قيل قبل الخطوة الحالية فقط؛ كلام ما بعدها يشرح شيئاً لم يصل إليه الطالب.
  const reached = scene.steps.findIndex((step) => 'wait_for' in step && step.wait_for === wait);
  const said = scene.steps.slice(0, reached < 0 ? scene.steps.length : reached)
    .flatMap((step) => ('say' in step ? [step.say] : 'give_task' in step ? [step.give_task.text] : []));
  const parts = [`لا بأس. نحن الآن في: **${scene.title}**.`];
  const explanation = written ?? said.at(-1);
  if (explanation) parts.push(explanation);
  if (wait?.event === 'next') parts.push('خطوتك الآن: اقرأ الكلام، ثم اضغط «التالي».');
  else if (wait?.event === 'run') {
    const hint = wait.hints?.find((item) => item.trim());
    if (hint && !written) parts.push(hint);
    parts.push('خطوتك الآن: نفّذ المطلوب في المحرر، ثم اضغط **تشغيل**.');
  } else if (wait?.event === 'edit') parts.push('خطوتك الآن: عدّل الكود في المحرر كما هو مطلوب.');
  parts.push('إن بقي شيء غير واضح فاكتب لي في «اسأل عمرو» الكلمة أو السطر الذي لم تفهمه.');
  return parts.join('\n\n');
}
