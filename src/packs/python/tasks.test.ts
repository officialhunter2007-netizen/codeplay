import { describe, expect, it } from 'vitest';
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
