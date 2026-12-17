import { describe, expect, it } from 'vitest';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CoachMessage } from './coach/CoachMessage';
import { TeacherRichText, spokenTeacherMessage, teacherMessagePlainText } from './TeacherRichText';

const review = `**الأخطاء في كودك:**
- **السطر 5:** الرمز << غير مكتمل؛ أعد بناء أمر \`cout\` في سطر واحد.
- **السطر 6:** احذف هذا السطر الزائد بدلاً من تركه منفصلاً.

**الإصلاح المطلوب:**
1. أعد كتابة السطر الخامس كاملاً.
2. احذف السطر السادس، ثم شغّل البرنامج.

\`\`\`cpp
cout << "علي" << endl;
\`\`\`

بعد التعديل ستكون علامة التنصيص والفاصلة المنقوطة في موضعهما.`;

function renderRichText(text: string, revealing = false): Document {
  const markup = renderToStaticMarkup(TeacherRichText({ text, revealing }) as ReactElement);
  return new DOMParser().parseFromString(markup, 'text/html');
}

function visibleText(element: Element): string {
  const visible = element.cloneNode(true) as Element;
  visible.querySelectorAll('.sr-only').forEach((speech) => speech.remove());
  return visible.textContent ?? '';
}

describe('TeacherRichText', () => {
  it('turns a review like the reported message into headings, lists and one code block', () => {
    const document = renderRichText(review);
    const headings = Array.from(document.querySelectorAll('.coach-text-heading'));
    const unordered = document.querySelector('ul.coach-text-list');
    const ordered = document.querySelector('ol.coach-text-list');
    const codeBlock = document.querySelector('pre.coach-code-block');

    expect(headings.map((heading) => heading.textContent)).toEqual(['الأخطاء في كودك:', 'الإصلاح المطلوب:']);
    expect(headings[0].querySelector('.teacher-code-token')).toBeNull();
    expect(document.querySelectorAll('[data-teacher-code-pending="true"]')).toHaveLength(0);
    expect(unordered?.querySelectorAll('li')).toHaveLength(2);
    expect(ordered?.querySelectorAll('li')).toHaveLength(2);
    expect(codeBlock?.getAttribute('dir')).toBe('ltr');
    expect(codeBlock?.getAttribute('data-language')).toBe('cpp');
    expect(codeBlock?.querySelector('code')?.textContent).toBe('cout << "علي" << endl;');
    expect(document.body.textContent).toContain('بعد التعديل ستكون علامة التنصيص');
    expect(document.body.textContent).not.toContain('**');
    expect(document.body.textContent).not.toContain('```');
  });

  it('keeps ordinary Arabic prose free of code chips and bubble-like inline markup', () => {
    const document = renderRichText('هذه جملة عربية عادية بلا أي رمز برمجي.\nوهذه تكملة للجملة نفسها.');

    expect(document.querySelectorAll('p.coach-text-block')).toHaveLength(1);
    expect(document.querySelectorAll('code, .teacher-code-phrase, pre')).toHaveLength(0);
    expect(document.querySelector('p')?.textContent).toBe('هذه جملة عربية عادية بلا أي رمز برمجي.\nوهذه تكملة للجملة نفسها.');
  });

  it('preserves multiline code exactly and treats formatting markers inside inline code literally', () => {
    const codeDocument = renderRichText('```cpp\nint main() {\n    cout << "علي" << endl;\n}\n```');
    const inlineDocument = renderRichText('استخدم `2 ** 3` لحساب القوة في Python.');

    expect(codeDocument.querySelector('pre code')?.textContent).toBe('int main() {\n    cout << "علي" << endl;\n}');
    expect(inlineDocument.querySelectorAll('code').length).toBeGreaterThan(0);
    expect(inlineDocument.querySelector('strong')).toBeNull();
    expect(visibleText(inlineDocument.body)).toContain('2 ** 3');
  });

  it('does not expose incomplete bold, list, inline-code or fence markers during typewriter reveal', () => {
    const partialBold = renderRichText('**الأخطاء', true);
    const partialHeading = renderRichText('**الأخطاء في كودك:**', true);
    const partialListLabel = renderRichText('- **السطر 5:**', true);
    const partialList = renderRichText('**الأخطاء في كودك:**\n- **السطر 5:** استخدم `co', true);
    const partialFence = renderRichText('```cpp\ncout << "علي"', true);

    expect(partialBold.querySelector('strong')?.textContent).toBe('الأخطاء');
    expect(partialBold.body.textContent).not.toContain('**');
    expect(partialHeading.querySelectorAll('[data-teacher-code-pending="true"]')).toHaveLength(0);
    expect(partialHeading.querySelector('.coach-text-heading')?.textContent).toBe('الأخطاء في كودك:');
    expect(partialListLabel.querySelectorAll('[data-teacher-code-pending="true"]')).toHaveLength(0);
    expect(partialListLabel.querySelector('li')?.textContent).toBe('السطر 5:');
    expect(partialList.querySelectorAll('ul li')).toHaveLength(1);
    expect(partialList.body.textContent).toContain('السطر 5:');
    expect(partialList.body.textContent).not.toContain('**');
    expect(partialList.body.textContent).not.toContain('`');
    expect(partialFence.querySelector('pre code')?.textContent).toBe('cout << "علي"');
    expect(partialFence.body.textContent).not.toContain('```');
  });

  it('uses the same clean text for collapsed previews, history and speech', () => {
    const plain = teacherMessagePlainText(review);
    const speech = spokenTeacherMessage(review);

    expect(plain).toContain('الأخطاء في كودك:');
    expect(plain).toContain('السطر 5:');
    expect(plain).toContain('cout << "علي" << endl;');
    expect(plain).not.toMatch(/\*\*|```|`/);
    expect(speech).toContain('الأخطاء في كودك');
    expect(speech).toMatch(/سي أوت/);
    expect(speech).toMatch(/إنهاء السطر/);
    expect(speech).not.toMatch(/\*\*|```|`|cout|endl|<</);
  });

  it('renders the coach message as valid block content instead of nesting everything in one paragraph', () => {
    const markup = renderToStaticMarkup(CoachMessage({ text: review, revealing: false }) as ReactElement);
    const document = new DOMParser().parseFromString(markup, 'text/html');
    const message = document.querySelector('.coach-message');

    expect(message?.tagName).toBe('DIV');
    expect(message?.querySelector(':scope > .coach-rich-text')).not.toBeNull();
    expect(message?.querySelectorAll('p.coach-text-block')).toHaveLength(1);
    expect(message?.querySelectorAll('pre.coach-code-block')).toHaveLength(1);
  });

  it('escapes HTML-like text instead of turning model output into elements', () => {
    const document = renderRichText('<img src=x onerror=alert(1)> **نص آمن**');

    expect(document.querySelector('img')).toBeNull();
    expect(visibleText(document.body)).toContain('<img src=x onerror=alert(1)>');
    expect(document.querySelector('strong')?.textContent).toBe('نص آمن');
  });
});
