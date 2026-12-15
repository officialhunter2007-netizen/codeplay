import { describe, expect, it } from 'vitest';
import questionsJson from '../packs/cpp/curriculum/checks/pointers.questions.json';
import bugsJson from '../packs/cpp/curriculum/checks/pointers.bugs.json';
import { executeSandbox } from '../../server/interactiveRunner';
import { codeRangeToOffsets } from './ranges';

interface QuestionOption {
  id: string;
  correct?: boolean;
  actualOutput?: string;
  misconception_id?: string;
  explanation?: string;
}

interface QuestionEntry {
  id: string;
  concept: string;
  type: string;
  code?: string;
  expectedOutput?: string;
  options: QuestionOption[];
}

interface BugEntry {
  id: string;
  failure: 'compile' | 'wrong_output' | 'runtime';
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  stdin: string;
  hints: string[];
  trick?: boolean;
  bugRange: { line: number; from: number; to: number };
}

const questions = questionsJson as unknown as QuestionEntry[];
const bugs = bugsJson as unknown as BugEntry[];
const hexAddress = /0x[0-9a-f]+|\b[0-9a-f]{12,16}\b/i;
const directAddressOutput = /cout\s*<<\s*(?:&\s*[A-Za-z_]\w*|(?:p|q|ptr|arr)\s*(?=<<|;))|%p/;

function expectNoAddress(value: string, label: string): void {
  expect(value, label).not.toMatch(hexAddress);
  expect(value, label).not.toMatch(directAddressOutput);
}

function selectedRange(bug: BugEntry): string {
  const range = codeRangeToOffsets(bug.buggyCode, bug.bugRange);
  expect(range, `${bug.id}: نطاق صالح`).not.toBeNull();
  return bug.buggyCode.slice(range?.from, range?.to);
}

async function run(code: string, input: string) {
  return executeSandbox({ code, runs: [{ input }], timeoutMs: 2_000 });
}

describe('بنوك التحدي19: المؤشرات', () => {
  it('يثبت الأسئلة السبعة ومفاهيمها وإجاباتها ويمنع إخراج العناوين', () => {
    expect(questions.map((question) => question.id)).toEqual([
      'pt-address-of',
      'pt-pointer-declaration',
      'pt-dereference-write',
      'pt-retarget',
      'pt-array-address',
      'pt-null-check',
      'pt-reference-declaration',
    ]);
    expect(questions.map((question) => question.concept)).toEqual([
      'address_of_not_value',
      'pointer_stores_address',
      'dereference_reads_and_writes',
      'pointer_retarget',
      'array_element_address',
      'nullptr_guard',
      'reference_declaration_vs_address_of',
    ]);
    expect(new Set(questions.map((question) => question.id)).size).toBe(7);
    expectNoAddress(JSON.stringify(questions), 'نص بنك الأسئلة');

    for (const question of questions) {
      const correct = question.options.filter((option) => option.correct);
      expect(correct, question.id).toHaveLength(1);
      for (const option of question.options.filter((candidate) => !candidate.correct)) {
        expect(option.misconception_id, `${question.id}/${option.id}`).toBeTruthy();
        expect(option.explanation, `${question.id}/${option.id}`).toBeTruthy();
      }
      expectNoAddress(question.code ?? '', `${question.id}: code`);
      if (question.type === 'output') {
        expect(question.code, question.id).toBeTruthy();
        expect(question.expectedOutput, question.id).toBeTruthy();
        expect(correct[0]?.actualOutput, question.id).toBe(question.expectedOutput);
        expectNoAddress(question.expectedOutput ?? '', `${question.id}: expectedOutput`);
      }
    }
  });

  it('ينفذ كل أسئلة output ويقبل القيم ونتائج المقارنات فقط', async () => {
    const outputQuestions = questions.filter((question) => question.type === 'output');
    expect(outputQuestions.map((question) => question.id)).toEqual([
      'pt-dereference-write',
      'pt-retarget',
      'pt-array-address',
      'pt-null-check',
      'pt-reference-declaration',
    ]);

    for (const question of outputQuestions) {
      const result = await run(question.code ?? '', '');
      expect(result.status, `${question.id}: ${result.compileStderr}`).toBe('completed');
      expect(result.success, question.id).toBe(true);
      expect(result.results).toHaveLength(1);
      expect(result.results[0]?.timedOut, question.id).toBe(false);
      expect(result.results[0]?.exitCode, question.id).toBe(0);
      expect(result.results[0]?.stdout, question.id).toBe(question.expectedOutput);
      expectNoAddress(result.results[0]?.stdout ?? '', `${question.id}: stdout`);
      expectNoAddress(result.results[0]?.stderr ?? '', `${question.id}: stderr`);
    }
  }, 60_000);

  it('يثبت PT1..PT6 وfailure وstdin والمخرجات والنطاقات الدقيقة وأربع تلميحات', () => {
    expect(bugs.map((bug) => bug.id)).toEqual(['PT1', 'PT2', 'PT3', 'PT4', 'PT5', 'PT6']);
    expect(bugs.map((bug) => bug.failure)).toEqual([
      'compile', 'wrong_output', 'compile', 'compile', 'runtime', 'wrong_output',
    ]);
    expect(bugs.map((bug) => bug.stdin)).toEqual(['', '', '', '', '0\n', '']);
    expect(bugs.map((bug) => bug.expectedOutput)).toEqual([
      '12\n', '42\n', '50\n', '9\n', '0\n', '12\n',
    ]);
    expect(bugs.filter((bug) => bug.trick).map((bug) => bug.id)).toEqual(['PT6']);
    expect(bugs.map(selectedRange)).toEqual([
      'n', '(p == &n)', 'p = 50', '*p = &b', '*p', 'p = &b',
    ]);
    expectNoAddress(JSON.stringify(bugs), 'نص بنك الأخطاء');

    for (const bug of bugs) {
      expect(bug.hints, bug.id).toHaveLength(4);
      expect(bug.hints.every((hint) => hint.trim().length > 0), bug.id).toBe(true);
      if (!bug.trick) expect(bug.buggyCode, bug.id).not.toBe(bug.fixedCode);
      expect(bug.fixedCode, bug.id).toContain('int main()');
      expectNoAddress(bug.buggyCode, `${bug.id}: buggyCode`);
      expectNoAddress(bug.fixedCode, `${bug.id}: fixedCode`);
      expect(bug.fixedCode, `${bug.id}: لا مؤشر غير مهيأ`).not.toMatch(/\bint\s*\*\s*p\s*;/);
    }
    expect(bugs[0]?.fixedCode).toContain('int* p = &n;');
    expect(bugs[1]?.fixedCode).toContain('cout << *p << endl;');
    expect(bugs[2]?.fixedCode).toContain('*p = 50;');
    expect(bugs[3]?.fixedCode).toContain('p = &b;');
    expect(bugs[4]?.fixedCode).toContain('if (p != nullptr)');
    expect(bugs[5]?.fixedCode.split('\n').filter((line) => line.trim() !== '')).toEqual(
      bugs[5]?.buggyCode.split('\n').filter((line) => line.trim() !== ''),
    );
  });

  it('ينفذ buggy وfixed عبر executeSandbox ويثبت العطل والإصلاح دون عناوين أو UB غير مهيأ', async () => {
    for (const bug of bugs) {
      const fixed = await run(bug.fixedCode, bug.stdin);
      expect(fixed.status, `${bug.id}/fixed: ${fixed.compileStderr}`).toBe('completed');
      expect(fixed.success, `${bug.id}/fixed`).toBe(true);
      expect(fixed.results).toHaveLength(1);
      expect(fixed.results[0]?.exitCode, `${bug.id}/fixed`).toBe(0);
      expect(fixed.results[0]?.timedOut, `${bug.id}/fixed`).toBe(false);
      expect(fixed.results[0]?.stdout, `${bug.id}/fixed`).toBe(bug.expectedOutput);
      expectNoAddress(fixed.results[0]?.stdout ?? '', `${bug.id}/fixed stdout`);

      const buggy = await run(bug.buggyCode, bug.stdin);
      expectNoAddress(buggy.results[0]?.stdout ?? '', `${bug.id}/buggy stdout`);
      if (bug.failure === 'compile') {
        expect(buggy.status, `${bug.id}/buggy`).toBe('compile_error');
        expect(buggy.success, `${bug.id}/buggy`).toBe(false);
        expect(buggy.compileError, `${bug.id}/buggy`).toBeTruthy();
        expect(buggy.results, `${bug.id}/buggy`).toHaveLength(0);
      } else if (bug.trick) {
        expect(buggy.status, `${bug.id}/buggy`).toBe('completed');
        expect(buggy.success, `${bug.id}/buggy`).toBe(true);
        expect(buggy.results[0]?.stdout, `${bug.id}/buggy`).toBe(bug.expectedOutput);
      } else if (bug.id === 'PT5') {
        // فتح nullptr هنا فشل تشغيل مقصود، وليس wrong_output أو قيمة غير مهيأة.
        expect(buggy.status, 'PT5/buggy عند exists=0').toBe('runtime_error');
        expect(buggy.success, 'PT5/buggy').toBe(false);
        expect(buggy.results).toHaveLength(1);
        expect(buggy.results[0]?.timedOut, 'PT5/buggy').toBe(false);
        expect(buggy.results[0]?.exitCode, 'PT5/buggy').not.toBe(0);
        expect(buggy.results[0]?.signal, 'PT5/buggy').toBeTruthy();
      } else {
        expect(buggy.status, `${bug.id}/buggy`).toBe('completed');
        expect(buggy.success, `${bug.id}/buggy`).toBe(true);
        expect(buggy.results[0]?.stdout, `${bug.id}/buggy`).not.toBe(bug.expectedOutput);
        expect(buggy.results[0]?.stdout, `${bug.id}/buggy`).toBe('1\n');
      }
    }

    const nullBug = bugs.find((bug) => bug.id === 'PT5');
    expect(nullBug).toBeDefined();
    const buggyPresent = await run(nullBug?.buggyCode ?? '', '1\n');
    expect(buggyPresent.status, 'PT5/buggy عند exists=1').toBe('completed');
    expect(buggyPresent.results[0]?.stdout, 'PT5/buggy عند exists=1').toBe('30\n');
    const fixedPresent = await run(nullBug?.fixedCode ?? '', '1\n');
    expect(fixedPresent.status, 'PT5/fixed عند exists=1').toBe('completed');
    expect(fixedPresent.results[0]?.stdout, 'PT5/fixed عند exists=1').toBe('30\n');
  }, 120_000);
});
