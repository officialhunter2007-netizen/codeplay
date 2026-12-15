import { describe, expect, it } from 'vitest';
import { executeSandbox } from '../../server/interactiveRunner';
import questionsJson from '../packs/cpp/curriculum/checks/shapeFunctions.questions.json';
import bugsJson from '../packs/cpp/curriculum/checks/shapeFunctions.bugs.json';
import { codeRangeToOffsets } from './ranges';

interface QuestionOption {
  id: string;
  label: string;
  correct?: boolean;
  actualOutput?: string;
  misconception_id?: string;
  explanation?: string;
}

interface QuestionEntry {
  id: string;
  concept: string;
  type: string;
  code: string;
  expectedOutput: string;
  options: QuestionOption[];
}

interface BugEntry {
  id: string;
  concept: string;
  level: string;
  failure: 'compile' | 'wrong_output';
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  bugRange: { line: number; from: number; to: number };
  hints: string[];
  trick?: boolean;
}

const questions = questionsJson as unknown as QuestionEntry[];
const bugs = bugsJson as unknown as BugEntry[];

const questionOutputs: Record<string, string> = {
  'sh-repeat': '----\n',
  'sh-cout': '***\n',
  'sh-return': '###\n',
  'sh-rows': '***\n***\n***\n***\n',
  'sh-row-stars': '*\n**\n***\n****\n',
  'sh-pyramid-spaces': '   *\n  ***\n *****\n*******\n',
  'sh-pyramid-stars': '  *\n ***\n*****\n',
};

const fixedOutputs: Record<string, string> = {
  SH1: '*****\n',
  SH2: '****\n',
  SH3: '*\n**\n***\n',
  SH4: '   *\n  ***\n *****\n*******\n',
  SH5: '   *\n  ***\n *****\n*******\n',
  SH6: '  *\n ***\n*****\n',
};

const buggyOutputs: Record<string, string> = {
  SH2: '*\n',
  SH3: '***\n',
  SH4: '*\n***\n*****\n*******\n',
  SH5: '   **\n  ****\n ******\n********\n',
  SH6: '  *\n ***\n*****\n',
};

const rangeAnchors: Record<string, string> = {
  SH1: 'repeat(5, "*")',
  SH2: 'return result;',
  SH3: 'result = "";',
  SH4: '0',
  SH5: '2 * i',
  SH6: '2 * i - 1',
};

function bug(id: string): BugEntry {
  const found = bugs.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`الجولة غير موجودة: ${id}`);
  return found;
}

function rangeText(entry: BugEntry): string {
  const line = entry.buggyCode.split('\n')[entry.bugRange.line - 1] ?? '';
  return line.slice(entry.bugRange.from - 1, entry.bugRange.to - 1);
}

describe('بنوك التحدي السابع عشر: فريق الدوال', () => {
  it('يثبت أسئلة output السبعة والإجابة الوحيدة وشروح misconceptions والمخرجات الحرفية', () => {
    expect(questions.map((question) => question.id)).toEqual([
      'sh-repeat',
      'sh-cout',
      'sh-return',
      'sh-rows',
      'sh-row-stars',
      'sh-pyramid-spaces',
      'sh-pyramid-stars',
    ]);
    expect(new Set(questions.map((question) => question.id)).size).toBe(questions.length);

    for (const question of questions) {
      expect(question.type, question.id).toBe('output');
      expect(question.code, question.id).toContain('int main()');
      expect(question.expectedOutput, question.id).toBe(questionOutputs[question.id]);
      const correct = question.options.filter((option) => option.correct);
      expect(correct, question.id).toHaveLength(1);
      expect(correct[0]?.actualOutput, question.id).toBe(question.expectedOutput);
      for (const option of question.options.filter((candidate) => !candidate.correct)) {
        expect(option.misconception_id, `${question.id}/${option.id}`).toBeTruthy();
        expect(option.explanation, `${question.id}/${option.id}`).toBeTruthy();
      }
    }

    expect(questions[0]?.code).toContain("repeat('-', 4)");
    expect(questions[1]?.code).toContain('cout << makeStamp()');
    expect(questions[2]?.code).toContain('    return result;');
    expect(questions[3]?.code).toContain('i <= h');
    expect(questions[4]?.code).toContain('j <= i');
    expect(questions[5]?.code).toContain('n - i');
    expect(questions[6]?.code).toContain('2 * i - 1');
  });

  it('يثبت SH1..SH6 والفشل المقصود وtrick والنطاقات 1-based المنتهية الاستبعاد', () => {
    expect(bugs.map((entry) => entry.id)).toEqual(['SH1', 'SH2', 'SH3', 'SH4', 'SH5', 'SH6']);
    expect(bugs.map((entry) => entry.failure)).toEqual([
      'compile', 'wrong_output', 'wrong_output', 'wrong_output', 'wrong_output', 'wrong_output',
    ]);
    expect(bugs.filter((entry) => entry.trick).map((entry) => entry.id)).toEqual(['SH6']);

    for (const entry of bugs) {
      expect(entry.expectedOutput, entry.id).toBe(fixedOutputs[entry.id]);
      expect(entry.hints, entry.id).toHaveLength(4);
      expect(entry.hints.every((hint) => hint.trim().length > 0), entry.id).toBe(true);
      if (!entry.trick) expect(entry.buggyCode, entry.id).not.toBe(entry.fixedCode);
      expect(entry.fixedCode, entry.id).toContain('int main()');

      const lines = entry.buggyCode.split('\n');
      const line = lines[entry.bugRange.line - 1];
      expect(line, entry.id).toBeDefined();
      expect(entry.bugRange.from, entry.id).toBeGreaterThanOrEqual(1);
      expect(entry.bugRange.to, entry.id).toBeGreaterThan(entry.bugRange.from);
      expect(entry.bugRange.to, entry.id).toBeLessThanOrEqual((line?.length ?? 0) + 1);
      expect(rangeText(entry), entry.id).toBe(rangeAnchors[entry.id]);

      const offsets = codeRangeToOffsets(entry.buggyCode, entry.bugRange);
      expect(offsets, entry.id).not.toBeNull();
      expect(entry.buggyCode.slice(offsets!.from, offsets!.to), entry.id).toBe(rangeAnchors[entry.id]);

      if (entry.trick) expect(entry.fixedCode, entry.id).toBe(entry.buggyCode);
      else expect(entry.fixedCode.trim(), entry.id).not.toBe(entry.buggyCode.trim());
    }

    expect(bug('SH1').buggyCode).toContain('repeat(5, "*")');
    expect(bug('SH2').buggyCode).toContain('        return result;');
    expect(bug('SH3').buggyCode).toContain('        result = "";');
    expect(bug('SH4').buggyCode).toContain('repeat(" ", 0)');
    expect(bug('SH5').buggyCode).toContain('repeat("*", 2 * i)');
    expect(bug('SH4').bugRange.to - bug('SH4').bugRange.from).toBe(1);
    expect(bug('SH5').bugRange.to - bug('SH5').bugRange.from).toBeGreaterThan(1);
    expect(bug('SH4').expectedOutput.startsWith('   *\n  ***')).toBe(true);
    expect(bug('SH6').expectedOutput.startsWith('  *\n ***')).toBe(true);
  });

  it('ينفذ كل برامج الأسئلة عبر executeSandbox ويطابق stdout بلا قص للمسافات', async () => {
    for (const question of questions) {
      const result = await executeSandbox({ code: question.code, timeoutMs: 2_000 });
      expect(result.status, question.id).toBe('completed');
      expect(result.success, question.id).toBe(true);
      expect(result.runs, question.id).toHaveLength(1);
      expect(result.runs[0]?.timedOut, question.id).toBe(false);
      expect(result.runs[0]?.exitCode, question.id).toBe(0);
      expect(result.runs[0]?.stdout, question.id).toBe(question.expectedOutput);
    }
  }, 120_000);

  it('ينفذ الأزواج الستة عبر executeSandbox ويثبت compile وwrong_output والإصلاح وtrick', async () => {
    for (const entry of bugs) {
      const [buggyResult, fixedResult] = await Promise.all([
        executeSandbox({ code: entry.buggyCode, timeoutMs: 2_000 }),
        executeSandbox({ code: entry.fixedCode, timeoutMs: 2_000 }),
      ]);

      if (entry.failure === 'compile') {
        expect(buggyResult.status, entry.id).toBe('compile_error');
        expect(buggyResult.success, entry.id).toBe(false);
        expect(buggyResult.compileError, entry.id).toBeTruthy();
        expect(buggyResult.runs, entry.id).toHaveLength(0);
      } else {
        expect(buggyResult.status, entry.id).toBe('completed');
        expect(buggyResult.success, entry.id).toBe(true);
        expect(buggyResult.runs, entry.id).toHaveLength(1);
        expect(buggyResult.runs[0]?.timedOut, entry.id).toBe(false);
        expect(buggyResult.runs[0]?.exitCode, entry.id).toBe(0);
        expect(buggyResult.runs[0]?.stdout, entry.id).toBe(buggyOutputs[entry.id]);
        if (entry.trick) expect(buggyResult.runs[0]?.stdout, entry.id).toBe(entry.expectedOutput);
        else expect(buggyResult.runs[0]?.stdout, entry.id).not.toBe(entry.expectedOutput);
      }

      expect(fixedResult.status, `${entry.id}/fixed`).toBe('completed');
      expect(fixedResult.success, `${entry.id}/fixed`).toBe(true);
      expect(fixedResult.runs, `${entry.id}/fixed`).toHaveLength(1);
      expect(fixedResult.runs[0]?.timedOut, `${entry.id}/fixed`).toBe(false);
      expect(fixedResult.runs[0]?.exitCode, `${entry.id}/fixed`).toBe(0);
      expect(fixedResult.runs[0]?.stdout, `${entry.id}/fixed`).toBe(entry.expectedOutput);
    }

    expect(buggyOutputs.SH2).toBe('*\n');
    expect(buggyOutputs.SH4).toBe('*\n***\n*****\n*******\n');
    expect(buggyOutputs.SH5).toBe('   **\n  ****\n ******\n********\n');
  }, 120_000);
});
