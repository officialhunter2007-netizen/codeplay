import { describe, expect, it } from 'vitest';
import questions from '../packs/cpp/curriculum/checks/references.questions.json';
import bugs from '../packs/cpp/curriculum/checks/references.bugs.json';
import { executeSandbox } from '../../server/interactiveRunner';

interface QuestionOption {
  id: string;
  correct?: boolean;
  actualOutput?: string;
  misconception_id?: string;
  explanation?: string;
}

interface QuestionEntry {
  id: string;
  type: string;
  code?: string;
  expectedOutput?: string;
  options: QuestionOption[];
}

interface BugEntry {
  id: string;
  failure: string;
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  stdin: string;
  bugRange: { line: number; from: number; to: number };
  hints: string[];
  explanation: string;
  trick?: boolean;
}

const questionBank = questions as QuestionEntry[];
const bugBank = bugs as BugEntry[];

const buggyOutputs: Record<string, string> = {
  RF2: '3 8\n',
  RF3: '8 8\n',
  RF4: '0 29\n',
  RF5: '4\n',
  RF6: '12\n',
};

const fixedOutputs: Record<string, string> = {
  RF1: '8 3\n',
  RF2: '8 3\n',
  RF3: '8 3\n',
  RF4: '17 29\n',
  RF5: '5\n',
  RF6: '12\n',
};

const expectedRanges: Record<string, { line: number; text: string }> = {
  RF1: { line: 11, text: '&x, &y' },
  RF2: { line: 3, text: 'int a, int b' },
  RF3: { line: 5, text: 'b = a' },
  RF4: { line: 3, text: 'int a' },
  RF5: { line: 6, text: 'Player p' },
  RF6: { line: 3, text: 'int& n' },
};

describe('بنوك التحدي الثامن عشر: المراجع', () => {
  it('يثبت سبعة أسئلة وإجابة واحدة وشرح كل misconception ومخرجات output', () => {
    expect(questionBank.map((question) => question.id)).toEqual([
      'rf-copy-output',
      'rf-amp-position',
      'rf-swap-two-refs',
      'rf-readtwo',
      'rf-player-ref',
      'rf-return-alias',
      'rf-read-copy',
    ]);
    expect(new Set(questionBank.map((question) => question.id)).size).toBe(7);
    expect(questionBank.filter((question) => question.type === 'output').map((question) => question.id)).toEqual([
      'rf-copy-output', 'rf-return-alias',
    ]);

    for (const question of questionBank) {
      const correct = question.options.filter((option) => option.correct === true);
      expect(correct, question.id).toHaveLength(1);
      expect(new Set(question.options.map((option) => option.id)).size, question.id).toBe(question.options.length);
      for (const option of question.options.filter((candidate) => candidate.correct !== true)) {
        expect(option.correct, `${question.id}:${option.id}`).toBe(false);
        expect(option.misconception_id?.trim(), `${question.id}:${option.id}`).toBeTruthy();
        expect(option.explanation?.trim(), `${question.id}:${option.id}`).toBeTruthy();
      }
      if (question.type === 'output') {
        expect(question.code, question.id).toContain('int main()');
        expect(question.expectedOutput, question.id).toBeTruthy();
        expect(correct[0]?.actualOutput, question.id).toBe(question.expectedOutput);
      }
    }
  });

  it('يثبت RF1..RF6 وأنواع الفشل والمدخلات والمخرجات وأربعة hints والنطاقات الدقيقة', () => {
    expect(bugBank.map((bug) => bug.id)).toEqual(['RF1', 'RF2', 'RF3', 'RF4', 'RF5', 'RF6']);
    expect(bugBank.filter((bug) => bug.trick).map((bug) => bug.id)).toEqual(['RF6']);

    for (const bug of bugBank) {
      expect(bug.failure, bug.id).toBe(bug.id === 'RF1' ? 'compile' : 'wrong_output');
      expect(bug.expectedOutput, bug.id).toBe(fixedOutputs[bug.id]);
      expect(bug.stdin, bug.id).toBe(bug.id === 'RF4' ? '17\n29\n' : '');
      expect(bug.hints, bug.id).toHaveLength(4);
      expect(bug.hints.every((hint) => hint.trim().length > 0), bug.id).toBe(true);
      expect(bug.explanation.trim(), bug.id).toBeTruthy();
      if (!bug.trick) expect(bug.buggyCode, bug.id).not.toBe(bug.fixedCode);
      expect(bug.fixedCode, bug.id).toContain('int main()');

      const expected = expectedRanges[bug.id];
      expect(expected, bug.id).toBeDefined();
      const lines = bug.buggyCode.split('\n');
      const line = lines[bug.bugRange.line - 1];
      expect(line, bug.id).toBeDefined();
      expect(bug.bugRange.line, bug.id).toBe(expected.line);
      expect(bug.bugRange.from, bug.id).toBeGreaterThanOrEqual(1);
      expect(bug.bugRange.to, bug.id).toBeLessThanOrEqual(line.length + 1);
      expect(bug.bugRange.to - bug.bugRange.from, bug.id).toBe(expected.text.length);
      expect(line.slice(bug.bugRange.from - 1, bug.bugRange.to - 1), bug.id).toBe(expected.text);
    }
  });

  it('ينفذ أسئلة output فعلياً ويطابق stdout مع الإجابة الصحيحة', async () => {
    const outputQuestions = questionBank.filter((question) => question.type === 'output');
    for (const question of outputQuestions) {
      const result = await executeSandbox({ code: question.code!, runs: [{}] });
      expect(result.success, `${question.id}: ${result.compileError ?? ''}`).toBe(true);
      expect(result.status, question.id).toBe('completed');
      expect(result.results[0]?.stdout, question.id).toBe(question.expectedOutput);
    }
  }, 60_000);

  it('ينفذ buggy/fixed ويثبت ثبات الأصل مع النسخ وتغيره الصحيح بعد الإصلاح', async () => {
    const observed: Record<string, { buggy: string | null; fixed: string }> = {};

    for (const bug of bugBank) {
      const [buggy, fixed] = await Promise.all([
        executeSandbox({ code: bug.buggyCode, runs: [{ input: bug.stdin }] }),
        executeSandbox({ code: bug.fixedCode, runs: [{ input: bug.stdin }] }),
      ]);

      if (bug.failure === 'compile') {
        expect(buggy.success, bug.id).toBe(false);
        expect(buggy.status, bug.id).toBe('compile_error');
        expect(buggy.compileError, bug.id).toBeTruthy();
        expect(buggy.results, bug.id).toHaveLength(0);
      } else {
        expect(buggy.success, `${bug.id}: ${buggy.compileError ?? ''}`).toBe(true);
        expect(buggy.status, bug.id).toBe('completed');
        expect(buggy.results[0]?.stdout, `${bug.id}: buggy`).toBe(buggyOutputs[bug.id]);
      }

      expect(fixed.success, `${bug.id}: ${fixed.compileError ?? ''}`).toBe(true);
      expect(fixed.status, `${bug.id}: fixed`).toBe('completed');
      expect(fixed.results[0]?.stdout, `${bug.id}: fixed`).toBe(bug.expectedOutput);
      observed[bug.id] = {
        buggy: buggy.results[0]?.stdout ?? null,
        fixed: fixed.results[0]?.stdout ?? '',
      };
    }

    expect(observed.RF1).toEqual({ buggy: null, fixed: '8 3\n' });
    expect(observed.RF2).toEqual({ buggy: '3 8\n', fixed: '8 3\n' });
    expect(observed.RF3).toEqual({ buggy: '8 8\n', fixed: '8 3\n' });
    expect(observed.RF4).toEqual({ buggy: '0 29\n', fixed: '17 29\n' });
    expect(observed.RF5).toEqual({ buggy: '4\n', fixed: '5\n' });
    expect(observed.RF6).toEqual({ buggy: '12\n', fixed: '12\n' });
  }, 120_000);
});
