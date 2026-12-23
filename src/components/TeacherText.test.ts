import { describe, expect, it } from 'vitest';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { codeSpeechLabel, spokenTeacherText, TeacherInlineText } from './TeacherText';

function visibleText(element: Element): string {
  const visible = element.cloneNode(true) as Element;
  visible.querySelectorAll('.sr-only').forEach((speech) => speech.remove());
  return visible.textContent ?? '';
}

describe('TeacherText', () => {
  it('gives stream operators and C++ meaningful Arabic speech labels', () => {
    expect(codeSpeechLabel('<<')).toMatch(/إخراج/);
    expect(codeSpeechLabel('>>')).toMatch(/إدخال/);
    expect(codeSpeechLabel('C++')).toMatch(/سي بلس بلس/);
    expect(codeSpeechLabel('<<')).not.toBe('<<');
    expect(codeSpeechLabel('>>')).not.toBe('>>');
    expect(codeSpeechLabel('C++')).not.toBe('C++');
  });

  it('speaks Arabic code explanations without raw operators or backtick delimiters', () => {
    const speech = spokenTeacherText('استخدم `cout << "مرحبا" << endl;` ثم `cin >> name` في C++.');

    expect(speech).toContain('مرحبا');
    expect(speech).toMatch(/إخراج/);
    expect(speech).toMatch(/إدخال/);
    expect(speech).toMatch(/سي بلس بلس/);
    expect(speech).not.toContain('<<');
    expect(speech).not.toContain('>>');
    expect(speech).not.toContain('`');
    expect(speech).not.toContain('C++');
  });

  it('keeps a full stop attached to C++ inside its code phrase without losing text or duplicating speech', () => {
    const text = 'تعلّم C++.';
    const markup = renderToStaticMarkup(TeacherInlineText({ text }) as ReactElement);
    const document = new DOMParser().parseFromString(markup, 'text/html');
    const phrase = document.querySelector('.teacher-code-phrase');

    expect(phrase).not.toBeNull();
    expect(phrase?.getAttribute('dir')).toBe('rtl');
    expect(phrase?.querySelector('bdi')?.getAttribute('dir')).toBe('ltr');
    expect(phrase?.querySelector('code')?.textContent).toBe('C++');
    expect(phrase ? visibleText(phrase) : '').toBe('C++.');
    expect(visibleText(document.body)).toBe(text.replaceAll('`', ''));
    expect(phrase?.querySelectorAll('.sr-only')).toHaveLength(1);
    expect(phrase?.querySelector('.sr-only')?.textContent).toBe('سي بلس بلس');

    const speech = spokenTeacherText(text);
    expect(speech).toContain('تعلّم');
    expect(speech.match(/سي بلس بلس/g)).toHaveLength(1);
    expect(speech.match(/\./g)).toHaveLength(1);
    expect(speech).not.toContain('C++');
  });

  it('keeps punctuation attached to endl inside its code phrase without duplicating speech', () => {
    const text = 'أضف `<< endl`، ثم شغّل البرنامج.';
    const markup = renderToStaticMarkup(TeacherInlineText({ text }) as ReactElement);
    const document = new DOMParser().parseFromString(markup, 'text/html');
    const phrase = Array.from(document.querySelectorAll('.teacher-code-phrase'))
      .find((element) => element.textContent?.includes('endl'));

    expect(phrase).toBeDefined();
    expect(phrase?.textContent).toContain('<<');
    expect(phrase?.textContent).toContain('endl');
    expect(phrase?.textContent).toContain('،');
    expect(phrase?.querySelector('code')?.textContent).toBe('<< endl');
    expect(phrase ? visibleText(phrase) : '').toBe('<< endl،');
    expect(visibleText(document.body)).toBe(text.replaceAll('`', ''));
    expect(phrase?.querySelectorAll('.sr-only')).toHaveLength(1);

    const speech = spokenTeacherText(text);
    expect(speech.match(/عامل الإخراج/g)).toHaveLength(1);
    expect(speech.match(/إنهاء السطر/g)).toHaveLength(1);
    expect(speech.match(/،/g)).toHaveLength(1);
    expect(speech).not.toContain('endl');
    expect(speech).not.toContain('<<');
  });

  it('keeps quoted backtick content as one unsplit LTR chip', () => {
    const text = 'رسالة اليوم فيها `"عم"رو"` تحتاج مراجعة.';
    const markup = renderToStaticMarkup(TeacherInlineText({ text }) as ReactElement);
    const document = new DOMParser().parseFromString(markup, 'text/html');
    const chips = document.querySelectorAll('.teacher-code-token');

    expect(chips).toHaveLength(1);
    const chip = chips[0];
    expect(chip.getAttribute('dir')).toBe('ltr');
    expect(chip.querySelector('code')?.textContent).toBe('"عم"رو"');
    expect(chip.querySelector('.sr-only')?.textContent?.trim()).not.toBe('');
    expect(visibleText(chip)).toBe('"عم"رو"');
    expect(visibleText(document.body)).toBe(text.replaceAll('`', ''));
  });

  it('keeps a raw quote in prose from swallowing backticks or creating stray chips', () => {
    const text = '- `"عم"رو"` ← علامة " زائدة في المنتصف، اجعلها `"عمرو"`.';
    const markup = renderToStaticMarkup(TeacherInlineText({ text }) as ReactElement);
    const document = new DOMParser().parseFromString(markup, 'text/html');
    const chips = Array.from(document.querySelectorAll('.teacher-code-token'));

    expect(chips).toHaveLength(2);
    expect(chips.map((chip) => chip.querySelector('code')?.textContent)).toEqual(['"عم"رو"', '"عمرو"']);
    for (const chip of chips) {
      const codeText = chip.querySelector('code')?.textContent ?? '';
      expect(chip.getAttribute('dir')).toBe('ltr');
      expect(codeText).not.toContain('`');
      expect(codeText).not.toContain('زائدة');
      expect(codeText).not.toContain('اجعلها');
      expect(chip.querySelector('.sr-only')?.textContent?.trim()).not.toBe('');
      expect(visibleText(chip)).toBe(codeText);
    }
    expect(visibleText(document.body)).toBe(text.replaceAll('`', ''));
  });

  it('does not turn a semicolon, a full stop or a lone raw quote in prose into code chips', () => {
    const text = 'أضف فاصلة ; ثم نقطة . ثم علامة " هنا.';
    const markup = renderToStaticMarkup(TeacherInlineText({ text }) as ReactElement);
    const document = new DOMParser().parseFromString(markup, 'text/html');
    const chips = Array.from(document.querySelectorAll('.teacher-code-token'));

    expect(chips).toHaveLength(0);
    expect(visibleText(document.body)).toBe(text);
  });

  it('renders code as chips with one accessible spoken label and preserved Arabic prose', () => {
    const markup = renderToStaticMarkup(TeacherInlineText({
      text: 'في C++ استخدم `cout << "مرحبا"` و `cin >> name` بوضوح.',
    }) as ReactElement);
    const document = new DOMParser().parseFromString(markup, 'text/html');
    const chips = Array.from(document.querySelectorAll('.teacher-code-token'));
    const codeTexts = chips.map((chip) => chip.querySelector('code')?.textContent);
    const renderedCode = codeTexts.join(' ');

    expect(codeTexts).toContain('C++');
    expect(renderedCode).toContain('cout');
    expect(renderedCode).toContain('<<');
    expect(renderedCode).toContain('cin');
    expect(renderedCode).toContain('>>');
    expect(document.body.textContent).toContain('مرحبا');
    expect(document.body.textContent).toContain('بوضوح');
    expect(document.body.textContent).not.toContain('`');
    const prose = document.body.cloneNode(true) as HTMLElement;
    prose.querySelectorAll('.teacher-code-token').forEach((chip) => chip.remove());
    expect(prose.textContent).not.toMatch(/cout|cin|<<|>>|C\+\+/);

    for (const chip of chips) {
      const code = chip.querySelector('code');
      const spoken = chip.querySelector('.sr-only');
      expect(chip.getAttribute('dir')).toBe('ltr');
      expect(code?.getAttribute('aria-hidden')).toBe('true');
      expect(spoken?.textContent?.trim()).not.toBe('');
      expect(spoken?.textContent).not.toBe(code?.textContent);
    }
  });

  it('renders a bare quote quoted by the teacher as an isolated code chip instead of an ambiguous prose symbol', () => {
    const text = 'سبب ذلك السطر 5 في الكود: أمر cout يعرض النص المكتوب بين علامتي التنصيص «"». لا تحتاج إلى تعديل الآن.';
    const markup = renderToStaticMarkup(TeacherInlineText({ text }) as ReactElement);
    const document = new DOMParser().parseFromString(markup, 'text/html');
    const chips = Array.from(document.querySelectorAll('.teacher-code-token'));
    expect(chips.map((chip) => chip.querySelector('code')?.textContent)).toEqual(['cout', '"']);
    expect(chips.every((chip) => chip.getAttribute('dir') === 'ltr')).toBe(true);
    expect(chips.every((chip) => chip.closest('.teacher-code-phrase')?.getAttribute('dir') === 'rtl')).toBe(true);
    expect(visibleText(document.body)).toBe(text.replace('«"»', '"'));
    expect(visibleText(document.body)).not.toContain('`');
    expect(visibleText(chips[1])).toBe('"');
    expect(chips[1].querySelector('.sr-only')?.textContent).toBe('علامة تنصيص');
  });

  it('turns guillemet-quoted operators, literals and punctuation into LTR code chips without consuming Arabic quotes', () => {
    const text = 'الناقص هو «;» وبعد «"Good"» و«<<» اقرأ «مرحبا» ثم اضغط «التالي».';
    const markup = renderToStaticMarkup(TeacherInlineText({ text }) as ReactElement);
    const document = new DOMParser().parseFromString(markup, 'text/html');
    const chips = Array.from(document.querySelectorAll('.teacher-code-token'));
    expect(chips.map((chip) => chip.querySelector('code')?.textContent)).toEqual([';', '"Good"', '<<']);
    expect(visibleText(document.body)).toBe(text.replaceAll('«;»', ';').replaceAll('«"Good"»', '"Good"').replaceAll('«<<»', '<<'));
    const speech = spokenTeacherText(text);
    expect(speech).toContain('فاصلة منقوطة');
    expect(speech).toContain('النص Good');
    expect(speech).toContain('عامل الإخراج');
    expect(speech).toContain('مرحبا');
    expect(speech).toContain('التالي');
    expect(speech).not.toContain('`');
    expect(speech).not.toContain(';');
  });
});
