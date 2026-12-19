import { describe, expect, it } from 'vitest';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TeacherRichText } from '../components/TeacherRichText';
import { describeIssueCorrection, formatFullDiagnosisMessage, formatStructuredCorrection } from './HiddenPlanMessage';
import type { TeachingIssue, TeachingPlan } from './types';

const referenceCode = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عم"رو";;\n    return 0;\n}\n';
const referenceIssue: TeachingIssue = {
  id: 'stray_quote_inside_string',
  group: 'stray_quote_inside_string:5',
  cls: 'lexical',
  ranges: [{ line: 5, from: 13, to: 20 }],
  token: 'رو',
  hasFix: true,
};
const referencePlan: TeachingPlan = { issues: [referenceIssue], batch: [0], totalCount: 1, round: 1 };

function render(text: string): Document {
  const markup = renderToStaticMarkup(TeacherRichText({ text }) as ReactElement);
  return new DOMParser().parseFromString(markup, 'text/html');
}

describe('formatFullDiagnosisMessage', () => {
  it('renders the reference error as a من/إلى step without before/after labels or a corrected code block', () => {
    const correction = describeIssueCorrection(
      referenceIssue,
      { line: 5, from: 13, to: 20, replacement: '"عمرو"', errorId: 'stray_quote_inside_string' },
      referenceCode,
    );
    const message = formatFullDiagnosisMessage(referencePlan, referenceCode, [correction]);

    expect(message).toContain('الكود فيه خطأ صغير واحد، تعال نصلحه:');
    expect(message).toContain('- السطر 5 — علامة تنصيص زائدة في منتصف الكلمة');
    expect(message).toContain('اجعلها من `"عم"رو"` إلى `"عمرو"`.');
    expect(message).toContain('احذف علامة التنصيص الزائدة من منتصف الكلمة حتى يصبح النص كلمة واحدة.');
    expect(message).not.toContain('قبل:');
    expect(message).not.toContain('بعد:');
    expect(message).toContain('💡 تذكر: C++ دقيقة جدًا؛ اختم كل سطر بفاصلة منقوطة.');
    expect(message).not.toContain('الكود بعد التصحيح');
    expect(message).not.toContain('```cpp');
    expect(message).not.toContain('#include <iostream>');
    expect(message).not.toContain('cout << "عمرو";;');

    const prose = message.replace(/`[^`]*`/g, '');
    expect(prose).not.toContain('"');
    expect(prose).not.toContain(';');
    expect(prose).toContain('فاصلة منقوطة');

    const document = render(message);
    expect(document.querySelectorAll('ul.coach-text-list li')).toHaveLength(1);
    expect(document.querySelectorAll('p.coach-text-block')).toHaveLength(2);
    const itemText = document.querySelector('ul.coach-text-list li')?.textContent ?? '';
    expect(itemText).toContain('السطر 5');
    expect(itemText).toContain('اجعلها من');
    expect(itemText).toContain('إلى');
    expect(itemText).not.toContain('قبل:');
    expect(itemText).not.toContain('بعد:');
    expect(itemText).toContain('احذف علامة التنصيص الزائدة');
    const item = document.querySelector('ul.coach-text-list li')!;
    const visibleItem = item.cloneNode(true) as Element;
    visibleItem.querySelectorAll('.sr-only').forEach((speech) => speech.remove());
    expect(visibleItem.textContent ?? '').toMatch(/اجعلها من\s*"عم"رو"\s*إلى\s*"عمرو"\./);
    expect(item.querySelectorAll('.teacher-code-phrase')).toHaveLength(2);
    expect(item.querySelectorAll('.teacher-code-token[dir="ltr"]')).toHaveLength(2);
    expect(item.querySelectorAll('.teacher-code-phrase > bdi[dir="ltr"]')).toHaveLength(2);
    const chips = Array.from(document.querySelectorAll('.teacher-code-token code'), (chip) => chip.textContent ?? '');
    expect(chips).toContain('"عم"رو"');
    expect(chips).toContain('"عمرو"');
    expect(chips).not.toContain(';');
    expect(chips).not.toContain('"');
    expect(chips).not.toContain('.');
    const proseWithoutChips = document.body.cloneNode(true) as HTMLElement;
    proseWithoutChips.querySelectorAll('.teacher-code-token').forEach((chip) => chip.remove());
    const bodyProse = proseWithoutChips.textContent ?? '';
    expect(bodyProse).not.toContain('"');
    expect(bodyProse).not.toContain(';');
  });

  it('formats each correction as a structured list item with اجعلها/اجعله من ... إلى ... lines', () => {
    const issues: TeachingIssue[] = [
      { id: 'cout_not_declared', group: 'cout:5', cls: 'names', ranges: [{ line: 5, from: 5, to: 9 }], token: 'Cout', hasFix: true },
      { id: 'missing_semicolon', group: 'semi:6', cls: 'stream', ranges: [{ line: 6, from: 19, to: 19 }], token: '', hasFix: true },
    ];
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    Cout << "عمرو";\n    cout << "سلام"\n    return 0;\n}\n';
    const corrections = [
      describeIssueCorrection(issues[0], { line: 5, from: 5, to: 9, replacement: 'cout' }, code),
      describeIssueCorrection(issues[1], { line: 6, from: 19, to: 19, replacement: ';' }, code),
    ];
    const message = formatFullDiagnosisMessage({ issues, batch: [0, 1], totalCount: 2, round: 1 }, code, corrections);
    const document = render(message);

    expect(message).toContain('الكود فيه خطآن صغيران، تعال نصلحهما:');
    expect(message).not.toContain('الكود بعد التصحيح');
    const items = Array.from(document.querySelectorAll('ul.coach-text-list li'));
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('السطر 5 —');
    expect(items[0].textContent).toContain('اجعله من');
    expect(items[0].textContent).toContain('إلى');
    expect(items[0].textContent).not.toContain('قبل:');
    expect(items[0].textContent).not.toContain('بعد:');
    expect(items[1].textContent).toContain('السطر 6 —');
    expect(items[1].textContent).toContain('اجعلها من');
    expect(items[1].textContent).toContain('فاصلة منقوطة');
    expect(message).not.toContain('قبل:');
    expect(message).not.toContain('بعد:');
    const proseWithoutChips = document.body.cloneNode(true) as HTMLElement;
    proseWithoutChips.querySelectorAll('.teacher-code-token').forEach((chip) => chip.remove());
    const bodyProse = proseWithoutChips.textContent ?? '';
    expect(bodyProse).not.toContain('"');
    expect(bodyProse).not.toContain(';');
  });


  it('uses manual-review wording without قبل/بعد when no safe edit exists', () => {
    const manual = describeIssueCorrection(referenceIssue, undefined, referenceCode);
    expect(manual).toContain('السطر 5 — علامة تنصيص زائدة في منتصف الكلمة');
    expect(manual).toContain('هذا يحتاج إلى مراجعة يدوية:');
    expect(manual).not.toContain('قبل:');
    expect(manual).not.toContain('بعد:');
    expect(manual).not.toContain('اجعلها من');

    const structured = formatStructuredCorrection({
      line: 5,
      title: 'سلوك غير متوقع',
      before: 'cout << "مرحبا";',
      after: 'cout << "مرحبا";',
      guidance: 'راجع سبب الاختلاف.',
      manual: true,
    });
    expect(structured).toContain('هذا يحتاج إلى مراجعة يدوية: راجع سبب الاختلاف.');
    expect(structured).not.toContain('قبل:');
    expect(structured).not.toContain('بعد:');
    expect(structured).not.toContain('اجعلها من');

    const fixed = formatStructuredCorrection({
      line: 5,
      title: 'علامة تنصيص زائدة في منتصف الكلمة',
      issueId: 'stray_quote_inside_string',
      before: '"عم"رو"',
      after: '"عمرو"',
      guidance: 'احذف علامة التنصيص الزائدة من منتصف الكلمة.',
    });
    expect(fixed).toContain('اجعلها من `"عم"رو"` إلى `"عمرو"`.');
    expect(fixed).not.toContain('قبل:');
    expect(fixed).not.toContain('بعد:');
  });

});
