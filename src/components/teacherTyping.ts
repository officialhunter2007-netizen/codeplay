/** ما يغيّره المعلم في الكود، وسرعة كتابته أمام الطالب. */

export interface OffsetEdit {
  from: number;
  to: number;
  insert: string;
}

/** سرعات هادئة: يرى الطالب كل حرف دون أن يطول الانتظار. */
export const TYPING = {
  type: 130,
  space: 80,
  punctuation: 260,
  newline: 500,
  delete: 90,
  settle: 500,
  /** التغييرات الكبيرة تُسرَّع حتى لا تتجاوز هذه المدة تقريباً. */
  maxTotal: 30_000,
  minStep: 14,
} as const;

export function typePause(character: string): number {
  if (character === '\n') return TYPING.newline;
  if (/[.;,،؛:{}()]/.test(character)) return TYPING.punctuation;
  if (/\s/.test(character)) return TYPING.space;
  return TYPING.type;
}

/** إيقاع يد بشرية: لا تتساوى ضربتان، ويتوقف أحياناً لحظة قبل الكلمة التالية. */
export function humanRhythm(character: string, random: () => number = Math.random): number {
  if (/\s/.test(character) && random() < 0.15) return 2.6;
  return 0.65 + random() * 0.8;
}

/** معامل تسريع للتغييرات الطويلة (1 يعني السرعة العادية). */
export function typingScale(edits: OffsetEdit[]): number {
  const total = edits.reduce((sum, edit) => sum + (edit.to - edit.from) * TYPING.delete
    + Array.from(edit.insert).reduce((part, character) => part + typePause(character), 0), 0);
  return total > TYPING.maxTotal ? TYPING.maxTotal / total : 1;
}

const isHighSurrogate = (code: number) => code >= 0xd800 && code <= 0xdbff;

/** يقلّص التغيير إلى الأحرف المختلفة فعلاً. */
function trimEdit(before: string, from: number, to: number, insert: string): OffsetEdit | null {
  const old = before.slice(from, to);
  let start = 0;
  while (start < old.length && start < insert.length && old[start] === insert[start]) start += 1;
  if (start > 0 && isHighSurrogate(old.charCodeAt(start - 1))) start -= 1;
  let end = 0;
  while (end < old.length - start && end < insert.length - start && old[old.length - 1 - end] === insert[insert.length - 1 - end]) end += 1;
  if (end > 0 && isHighSurrogate(old.charCodeAt(old.length - end - 1))) end -= 1;
  const edit = { from: from + start, to: to - end, insert: insert.slice(start, insert.length - end) };
  return edit.from === edit.to && !edit.insert ? null : edit;
}

/**
 * أصغر تعديلات تحوّل النص الأول إلى الثاني، مرتبة من أعلى الملف.
 * المقارنة سطراً بسطر ثم حرفاً بحرف داخل السطر، فلا يُمسح ما لم يتغير.
 */
export function teacherDiff(before: string, after: string): OffsetEdit[] {
  if (before === after) return [];
  const split = (text: string) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const a = split(before);
  const b = split(after);
  const whole = () => {
    const edit = trimEdit(before, 0, before.length, after);
    return edit ? [edit] : [];
  };
  if (a.length * b.length > 250_000) return whole();

  // أطول تتابع مشترك من الأسطر.
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  const edits: OffsetEdit[] = [];
  let i = 0;
  let j = 0;
  let offset = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      offset += a[i].length;
      i += 1;
      j += 1;
      continue;
    }
    const from = offset;
    let insert = '';
    while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && a[i] === b[j])) {
      if (j >= b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) {
        offset += a[i].length;
        i += 1;
      } else {
        insert += b[j];
        j += 1;
      }
    }
    const edit = trimEdit(before, from, offset, insert);
    if (edit) edits.push(edit);
  }
  return edits;
}
