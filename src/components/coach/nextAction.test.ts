import { describe, expect, it } from 'vitest';
import { nextActionSentence, withNextAction } from './nextAction';

describe('teacher next action text', () => {
  it('keeps an existing explicit instruction instead of duplicating it', () => {
    const text = 'احذف `<<` واضغط تشغيل.';
    expect(withNextAction(text, { event: 'run' })).toBe(text);
  });

  it('corrects a wrong run command inside the same natural message', () => {
    expect(withNextAction('اضغط تشغيل لتجربة الكود.', { event: 'next' }))
      .toBe('اضغط «التالي».');
    expect(withNextAction('ثم اضغط «التالي».', { event: 'run' }))
      .toBe('ثم أصلحه ثم شغّل.');
  });

  it('leaves a structured diagnosis message untouched even while waiting for a run', () => {
    const text = 'الكود فيه خطأ صغير واحد، تعال نصلحه:\n\n- السطر 5 — علامة تنصيص زائدة في منتصف الكلمة\n  اجعلها من `"عم"رو"` إلى `"عمرو"`.\n  احذف علامة التنصيص الزائدة من منتصف الكلمة حتى يصبح النص كلمة واحدة.\n\n💡 تذكر: C++ دقيقة جدًا؛ اختم كل سطر بفاصلة منقوطة.';
    expect(withNextAction(text, { event: 'run' })).toBe(text);
  });

  it('normalizes an imperative run into next while waiting for next', () => {
    expect(withNextAction('شغّل البرنامج الآن.', { event: 'next' })).toBe('اضغط «التالي».');
  });

  it('preserves an explicit warning not to run yet', () => {
    const text = 'هذا زر التشغيل. لا تضغطه الآن؛ سيأتي وقته. اضغط «التالي» في الأسفل.';
    expect(withNextAction(text, { event: 'next' })).toBe(text);
  });

  it('adds the correct natural next action inside the same message', () => {
    expect(withNextAction('هذا ينقل الكتابة إلى سطر جديد.', { event: 'next' }))
      .toBe('هذا ينقل الكتابة إلى سطر جديد. اضغط «التالي».');
    expect(withNextAction('هذا ينقل الكتابة إلى سطر جديد.', { event: 'choice' }))
      .toBe('هذا ينقل الكتابة إلى سطر جديد. اختر أحد الخيارات.');
    expect(withNextAction('هذا ينقل الكتابة إلى سطر جديد.', { event: 'line' }))
      .toBe('هذا ينقل الكتابة إلى سطر جديد. اكتب رقم السطر وأرسله.');
  });
});
