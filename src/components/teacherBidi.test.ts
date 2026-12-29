import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TeacherRichText } from './TeacherRichText';

const render = (text: string) => renderToStaticMarkup(createElement(TeacherRichText, { text }));
const tokens = (html: string) => [...html.matchAll(/<code class="teacher-inline-code"[^>]*>(.*?)<\/code>/g)]
  .map((match) => match[1]!.replace(/<[^>]+>/g, ''));

describe('رموز كلام المعلم داخل النص العربي', () => {
  it('تبقى العملية الحسابية قطعة واحدة', () => {
    expect(tokens(render('حسب `35 * 2` = 70، ثم `20 + 70` = **90**.'))).toEqual(['35 * 2 = 70', '20 + 70 = 90']);
  });
  it('لا تعزل أقواس الجملة العربية', () => {
    expect(tokens(render('خصم 5 (أي ننقص 5).'))).toEqual([]);
  });
  it('تعرض اسم كل قوس منفرد معه', () => {
    const html = render('اكتب `(` ثم `)` ثم `{` و`}`.');
    for (const name of ['قوس فتح', 'قوس إغلاق', 'قوس معقوف للفتح', 'قوس معقوف للإغلاق']) expect(html).toContain(name);
  });
});
