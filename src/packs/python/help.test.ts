import { describe, expect, it } from 'vitest';
import { lessonHelp } from './help';

describe('lessonHelp', () => {
  it('يشرح المشهد الحالي حسب الكود', () => {
    expect(lessonHelp('py-variable', 'price = 5\nprint(price)', 'لم أفهم')).toContain('احفظ الرقم');
    expect(lessonHelp('py-variable', 'print(price * 2)', 'ما فهمت')).toContain('نضرب');
  });
  it('يؤجل ما سيأتي لاحقاً ويترك الأسئلة الأخرى للمعلم الذكي', () => {
    expect(lessonHelp('py-first', '', 'ما هو المتغير؟')).toContain('بعد قليل');
    expect(lessonHelp('py-first', '', 'هل بايثون مشهورة؟')).toBeUndefined();
  });
});
