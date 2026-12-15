import { describe, expect, it } from 'vitest';
import { executeSandbox } from '../../server/interactiveRunner';
import { tryCatchChallenge } from '../packs/cpp/scenes/tryCatch';
import { shapeFunctionsChallenge } from '../packs/cpp/scenes/shapeFunctions';
import { referencesChallenge } from '../packs/cpp/scenes/references';
import { pointersChallenge } from '../packs/cpp/scenes/pointers';
import type { Challenge, CheckCondition } from '../types/scene';

interface PropertyCase { input: string; expected: string }

function referenceFor(challenge: Challenge, sceneId: string): string {
  const scene = challenge.scenes.find((item) => item.id === sceneId);
  const give = scene?.steps.find((step) => 'give_task' in step);
  const condition = give && 'give_task' in give ? give.give_task.check : undefined;
  const find = (value: CheckCondition | undefined): string | undefined => {
    if (!value) return undefined;
    if (value.type === 'mutate_and_run') return value.referenceCode;
    if (value.type === 'all' || value.type === 'any') {
      for (const child of value.conditions) { const found = find(child); if (found) return found; }
    }
    if (value.type === 'not') return find(value.condition);
    return undefined;
  };
  const code = find(condition);
  if (!code) throw new Error(`Missing reference ${challenge.id}/${sceneId}`);
  return code;
}

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state;
  };
}

async function verifyProperty(code: string, cases: PropertyCase[]): Promise<void> {
  expect(cases).toHaveLength(300);
  for (let start = 0; start < cases.length; start += 100) {
    const chunk = cases.slice(start, start + 100);
    const result = await executeSandbox({ code, runs: chunk.map((item) => ({ input: item.input })) });
    expect(result.compileError, result.compileError ?? '').toBeUndefined();
    expect(result.results).toHaveLength(chunk.length);
    for (let index = 0; index < chunk.length; index += 1) {
      const run = result.results[index];
      const testCase = chunk[index]!;
      expect(run?.exitCode, `case ${start + index}: ${JSON.stringify(testCase.input)}\n${run?.stderr ?? run?.error ?? ''}`).toBe(0);
      expect(run?.stdout, `case ${start + index}: ${JSON.stringify(testCase.input)}`).toBe(testCase.expected);
    }
  }
}

function repeat(text: string, count: number): string { return text.repeat(Math.max(0, count)); }
function triangle(n: number): string { let output = ''; for (let i = 1; i <= n; i += 1) output += `${repeat('*', i)}\n`; return output; }
function rectangle(w: number, h: number): string { return `${repeat('*', w)}\n`.repeat(h); }
function pyramid(n: number): string { let output = ''; for (let i = 1; i <= n; i += 1) output += `${repeat(' ', n - i)}${repeat('*', 2 * i - 1)}\n`; return output; }

function tryProjectCases(): PropertyCase[] {
  const random = rng(16);
  const cases: PropertyCase[] = [];
  const curated = ['1\n8\n2\n3\n', '1\n8\n0\n3\n', '2\n17\n5\n3\n', '2\n10\n0\n3\n', '9\n3\n', '3\n', '1\n9\n0\n1\n9\n3\n3\n'];
  const build = (input: string): PropertyCase => {
    const tokens = input.trim().split(/\s+/).map(Number);
    let cursor = 0;
    let choice = 0;
    let output = '';
    while (choice !== 3) {
      output += '1) قسمة  2) باقي  3) خروج\nاختر: ';
      choice = tokens[cursor++]!;
      if (choice === 1 || choice === 2) {
        output += 'اكتب رقمين: ';
        const a = tokens[cursor++]!;
        const b = tokens[cursor++]!;
        if (b === 0) output += choice === 1 ? 'تنبيه: لا يمكن القسمة على صفر\n' : 'تنبيه: لا يوجد باقي لصفر\n';
        else output += choice === 1 ? `الناتج: ${Math.trunc(a / b)}\n` : `الباقي: ${a % b}\n`;
      } else if (choice === 3) output += 'إلى اللقاء!\n';
      else output += 'تنبيه: اختيار غير موجود\n';
    }
    return { input, expected: output };
  };
  for (const input of curated) cases.push(build(input));
  while (cases.length < 300) {
    const tokens: number[] = [];
    const operations = 1 + random() % 4;
    for (let index = 0; index < operations; index += 1) {
      const choice = random() % 5 === 0 ? 9 : 1 + random() % 2;
      tokens.push(choice);
      if (choice !== 9) tokens.push(random() % 21, [0, 1, 2, 3, 5][random() % 5]);
    }
    tokens.push(3);
    cases.push(build(tokens.join('\n') + '\n'));
  }
  return cases;
}

function shapeProjectCases(): PropertyCase[] {
  const random = rng(17);
  const cases: PropertyCase[] = [];
  const build = (input: string): PropertyCase => {
    const tokens = input.trim().split(/\s+/).map(Number);
    let cursor = 0;
    let choice = 0;
    let output = '';
    while (choice !== 5) {
      output += '1) خط  2) مستطيل  3) مثلث  4) هرم  5) خروج\nاختر: ';
      choice = tokens[cursor++]!;
      if (choice >= 1 && choice <= 4) {
        output += 'الحجم (1 إلى 10): ';
        const size = tokens[cursor++]!;
        if (size < 1 || size > 10) output += 'تنبيه: الحجم خارج المدى\n';
        else if (choice === 1) output += `${repeat('*', size)}\n`;
        else if (choice === 2) output += rectangle(size, 3);
        else if (choice === 3) output += triangle(size);
        else output += pyramid(size);
      } else if (choice === 5) output += 'إلى اللقاء!\n';
      else output += 'تنبيه: اختيار غير موجود\n';
    }
    return { input, expected: output };
  };
  for (const input of ['1\n5\n5\n', '2\n4\n5\n', '3\n3\n5\n', '4\n3\n5\n', '4\n1\n5\n', '4\n10\n5\n', '1\n0\n5\n', '1\n11\n5\n', '9\n5\n', '4\n2\n3\n3\n5\n']) cases.push(build(input));
  while (cases.length < 300) {
    const tokens: number[] = [];
    const operations = 1 + random() % 4;
    for (let index = 0; index < operations; index += 1) {
      const choice = random() % 6 === 0 ? 9 : 1 + random() % 4;
      tokens.push(choice);
      if (choice !== 9) tokens.push((random() % 13) - 1);
    }
    tokens.push(5);
    cases.push(build(tokens.join('\n') + '\n'));
  }
  return cases;
}

function referenceProjectCases(): PropertyCase[] {
  const random = rng(18);
  const cases: PropertyCase[] = [];
  const build = (input: string): PropertyCase => {
    const tokens = input.trim().split(/\s+/).map(Number);
    let cursor = 0;
    let x = 5;
    let y = 9;
    let choice = 0;
    let output = '';
    while (choice !== 5) {
      output += `x = ${x}, y = ${y}\n1) زِد x  2) بدّل  3) صفّر  4) اقرأ جديدين  5) خروج\nاختر: `;
      choice = tokens[cursor++]!;
      if (choice === 1) x += 1;
      else if (choice === 2) [x, y] = [y, x];
      else if (choice === 3) { x = 0; y = 0; }
      else if (choice === 4) {
        output += 'اكتب الأول: ';
        x = tokens[cursor++]!;
        output += 'اكتب الثاني: ';
        y = tokens[cursor++]!;
      } else if (choice === 5) output += 'إلى اللقاء!\n';
      else output += 'تنبيه: اختيار غير موجود\n';
    }
    return { input, expected: output };
  };
  for (const input of ['1\n5\n', '2\n5\n', '3\n5\n', '4\n7\n2\n5\n', '1\n1\n2\n5\n', '9\n5\n', '5\n']) cases.push(build(input));
  while (cases.length < 300) {
    const tokens: number[] = [];
    const operations = 1 + random() % 5;
    for (let index = 0; index < operations; index += 1) {
      const choice = random() % 7 === 0 ? 9 : 1 + random() % 4;
      tokens.push(choice);
      if (choice === 4) tokens.push(random() % 21, random() % 21);
    }
    tokens.push(5);
    cases.push(build(tokens.join('\n') + '\n'));
  }
  return cases;
}

function pointerProjectCases(): PropertyCase[] {
  const random = rng(19);
  const cases: PropertyCase[] = [];
  const build = (input: string): PropertyCase => {
    const tokens = input.trim().split(/\s+/).map(Number);
    let cursor = 0;
    const houses = [10, 20, 30];
    let pointer: number | null = null;
    let choice = 0;
    let output = 'بيوت: a = 10, b = 20, c = 30\n';
    while (choice !== 6) {
      if (pointer === null) output += 'الورقة لا تشير إلى شيء\n';
      output += '1) وجّه إلى a  2) وجّه إلى b  3) وجّه إلى c  4) افتح  5) غيّر  6) خروج\nاختر: ';
      choice = tokens[cursor++]!;
      if (choice >= 1 && choice <= 3) {
        pointer = choice - 1;
        output += `الورقة تشير إلى ${['a', 'b', 'c'][pointer]}\n`;
      } else if (choice === 4) output += pointer === null ? 'الورقة فارغة، لا أفتح شيئاً\n' : `القيمة: ${houses[pointer]}\n`;
      else if (choice === 5) {
        if (pointer === null) output += 'الورقة فارغة، لا أغيّر شيئاً\n';
        else {
          output += 'القيمة الجديدة: ';
          houses[pointer] = tokens[cursor++]!;
          output += 'تم\n';
        }
      } else if (choice === 6) output += 'إلى اللقاء!\n';
      else output += 'تنبيه: اختيار غير موجود\n';
    }
    return { input, expected: output };
  };
  for (const input of ['4\n6\n', '2\n4\n6\n', '1\n5\n77\n4\n6\n', '3\n5\n5\n2\n4\n3\n4\n6\n', '9\n6\n', '5\n6\n']) cases.push(build(input));
  while (cases.length < 300) {
    const tokens: number[] = [];
    const operations = 1 + random() % 6;
    for (let index = 0; index < operations; index += 1) {
      const choice = random() % 8 === 0 ? 9 : 1 + random() % 5;
      tokens.push(choice);
      if (choice === 5) tokens.push(random() % 101);
    }
    tokens.push(6);
    cases.push(build(tokens.join('\n') + '\n'));
  }
  return cases;
}

describe('خصائص المشاريع 16–19: 300 تسلسلاً لكل مشروع', () => {
  it('حاسبة الأمان: سليم وصفر واختيار خاطئ واستمرار', async () => {
    await verifyProperty(referenceFor(tryCatchChallenge, 'try-catch-project'), tryProjectCases());
  }, 120_000);

  it('مصنع الأشكال: كل الأشكال والأحجام والحدود والاستمرار', async () => {
    await verifyProperty(referenceFor(shapeFunctionsChallenge, 'shape-functions-project'), shapeProjectCases());
  }, 120_000);

  it('صندوق البريد: حالة الأصل تتغير عبر العمليات', async () => {
    await verifyProperty(referenceFor(referencesChallenge, 'references-project'), referenceProjectCases());
  }, 120_000);

  it('دليل البيوت: التوجيه والفتح والتغيير وnullptr', async () => {
    await verifyProperty(referenceFor(pointersChallenge, 'pointers-project'), pointerProjectCases());
  }, 120_000);
});
