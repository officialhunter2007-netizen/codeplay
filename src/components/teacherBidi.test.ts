import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { challengesByNumber as cpp } from '../packs/cpp/scenes';
import { challengesByNumber as python } from '../packs/python/scenes';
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
  it('تسمي كل قوس منفرد في كل الدروس', () => {
    const bad: string[] = [];
    for (const challenge of [...cpp, ...python]) {
      for (const scene of challenge.scenes) {
        for (const step of scene.steps) {
          if (!('say' in step)) continue;
          const prose = step.say.replace(/```[\s\S]*?```/g, '');
          for (const match of prose.matchAll(/`[()[\]{}]`/g)) {
            if (!/قوس/.test(prose.slice(Math.max(0, match.index - 25), match.index))) bad.push(`${challenge.id}/${scene.id}: ${match[0]}`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });
});
