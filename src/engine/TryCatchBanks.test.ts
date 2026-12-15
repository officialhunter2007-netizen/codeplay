import { describe, expect, it } from 'vitest';
import questionsJson from '../packs/cpp/curriculum/checks/tryCatch.questions.json';
import bugsJson from '../packs/cpp/curriculum/checks/tryCatch.bugs.json';
import { executeSandbox } from '../../server/interactiveRunner';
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
  concept?: string;
  type: string;
  prompt: string;
  explanation: string;
  code?: string;
  stdin?: string;
  expectedOutput?: string;
  options: QuestionOption[];
}

type Failure = 'compile' | 'wrong_output' | 'runtime';

interface BugEntry {
  id: string;
  failure: Failure;
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  stdin: string;
  hints: string[];
  trick?: boolean;
  bugRange: { line: number; from: number; to: number };
}

const questionBank = questionsJson as unknown as QuestionEntry[];
const bugBank = bugsJson as unknown as BugEntry[];

const expectedFailures: Record<string, Failure> = {
  TC1: 'compile',
  TC2: 'runtime',
  TC3: 'runtime',
  TC4: 'wrong_output',
  TC5: 'wrong_output',
  TC6: 'wrong_output',
};

const selectedRangeText: Record<string, string> = {
  TC1: 'try',
  TC2: 'throw "عمر سالب"',
  TC3: 'int x',
  TC4: 'done = 1',
  TC5: '&&',
  TC6: 'done = 1',
};

const actualWrongOutput: Record<string, string> = {
  TC4: 'لا قسمة على صفر\ndone=1\n',
  TC5: 'العمر مقبول\n',
};

async function execute(code: string, stdin: string) {
  const sandbox = await executeSandbox({
    code,
    runs: [{ input: stdin }],
    timeoutMs: 5_000,
  });
  const run = sandbox.results[0];
  return {
    ok: sandbox.success,
    status: sandbox.status,
    stdout: run?.stdout ?? '',
    stderr: run?.stderr ?? '',
    compileOutput: `${sandbox.compileStdout}${sandbox.compileStderr}`,
    exitCode: run?.exitCode ?? null,
    signal: run?.signal ?? null,
    timedOut: run?.timedOut ?? false,
  };
}

function expectCompleteProgram(code: string, id: string): void {
  expect(code, `${id}: include`).toContain('#include <iostream>');
  expect(code, `${id}: using`).toContain('using namespace std;');
  expect(code, `${id}: main`).toMatch(/\bint\s+main\s*\(\s*\)\s*\{/);
  expect(code, `${id}: return`).toContain('return 0;');
}

describe('بنوك التحدي 16: try/catch', () => {
  it('يثبت سبعة أسئلة وجواباً واحداً صحيحاً وشرحاً لكل خيار خاطئ', () => {
    expect(questionBank.map((question) => question.id)).toEqual([
      'tc-no-crash',
      'tc-after-throw',
      'tc-catch-needs-try',
      'tc-negative-age',
      'tc-divide-catch',
      'tc-done-flag',
      'tc-output',
    ]);
    expect(new Set(questionBank.map((question) => question.id)).size).toBe(questionBank.length);

    for (const question of questionBank) {
      expect(question.concept, question.id).toBeTruthy();
      expect(question.prompt.trim().length, question.id).toBeGreaterThan(10);
      expect(question.explanation.trim(), question.id).toBeTruthy();
      expect(new Set(question.options.map((option) => option.id)).size, question.id).toBe(question.options.length);
      const correct = question.options.filter((option) => option.correct);
      expect(correct, question.id).toHaveLength(1);
      for (const option of question.options.filter((item) => !item.correct)) {
        expect(option.misconception_id, `${question.id}/${option.id}`).toBeTruthy();
        expect(option.explanation, `${question.id}/${option.id}`).toBeTruthy();
      }
      if (question.type === 'output') {
        expectCompleteProgram(question.code ?? '', question.id);
        expect(typeof question.stdin, question.id).toBe('string');
        expect(typeof question.expectedOutput, question.id).toBe('string');
        expect(correct[0]?.actualOutput, question.id).toBe(question.expectedOutput);
      }
    }
    expect(questionBank.some((question) => question.type === 'output')).toBe(true);
  });

  it('ينفذ كل سؤال output عبر executeSandbox ويطابق ناتجه الحقيقي', async () => {
    const outputQuestions = questionBank.filter((question) => question.type === 'output');
    expect(outputQuestions.length).toBeGreaterThan(0);
    for (const question of outputQuestions) {
      const result = await execute(question.code ?? '', question.stdin ?? '');
      expect(result.ok, `${question.id}: ${result.compileOutput}${result.stderr}`).toBe(true);
      expect(result.status, question.id).toBe('completed');
      expect(result.timedOut, question.id).toBe(false);
      expect(result.stdout, question.id).toBe(question.expectedOutput);
    }
  }, 60_000);

  it('يثبت TC1..TC6 والتلميحات الأربعة ونصوص النطاقات one-based ذات النهاية exclusive', () => {
    expect(bugBank.map((bug) => bug.id)).toEqual(['TC1', 'TC2', 'TC3', 'TC4', 'TC5', 'TC6']);
    expect(bugBank.filter((bug) => bug.trick).map((bug) => bug.id)).toEqual(['TC6']);

    for (const bug of bugBank) {
      expect(bug.failure, bug.id).toBe(expectedFailures[bug.id]);
      expect(bug.hints, bug.id).toHaveLength(4);
      expect(bug.hints.every((hint) => hint.trim().length > 0), bug.id).toBe(true);
      if (!bug.trick) expect(bug.buggyCode, bug.id).not.toBe(bug.fixedCode);
      expect(typeof bug.stdin, bug.id).toBe('string');
      expect(bug.expectedOutput.length, bug.id).toBeGreaterThan(0);
      expectCompleteProgram(bug.buggyCode, `${bug.id}/buggy`);
      expectCompleteProgram(bug.fixedCode, `${bug.id}/fixed`);
      if (!bug.trick) expect(bug.fixedCode, bug.id).toMatch(/catch\s*\(\s*const\s+char\s*\*\s*[A-Za-z_]\w*\s*\)/);

      const range = codeRangeToOffsets(bug.buggyCode, bug.bugRange);
      expect(range, bug.id).not.toBeNull();
      expect(bug.buggyCode.slice(range?.from, range?.to), `${bug.id}: نص bugRange`).toBe(selectedRangeText[bug.id]);
    }
    expect(bugBank.find((bug) => bug.id === 'TC4')?.stdin).toBe('15\n0\n7\n');
  });

  it('ينفذ كل buggy/fixed ويثبت نوع الفشل وسلامة الإصلاح والجولة الخادعة', async () => {
    for (const bug of bugBank) {
      const fixed = await execute(bug.fixedCode, bug.stdin);
      expect(fixed.ok, `${bug.id}/fixed: ${fixed.compileOutput}${fixed.stderr}`).toBe(true);
      expect(fixed.status, `${bug.id}/fixed`).toBe('completed');
      expect(fixed.timedOut, `${bug.id}/fixed`).toBe(false);
      expect(fixed.stdout, `${bug.id}/fixed`).toBe(bug.expectedOutput);

      const buggy = await execute(bug.buggyCode, bug.stdin);
      if (bug.trick) {
        expect(buggy.ok, `${bug.id}/trick: ${buggy.compileOutput}${buggy.stderr}`).toBe(true);
        expect(buggy.status, `${bug.id}/trick`).toBe('completed');
        expect(buggy.stdout, `${bug.id}/trick`).toBe(bug.expectedOutput);
        continue;
      }

      expect(buggy.timedOut, `${bug.id}/buggy`).toBe(false);
      if (bug.failure === 'compile') {
        expect(buggy.ok, `${bug.id}/buggy`).toBe(false);
        expect(buggy.status, bug.id).toBe('compile_error');
        expect(buggy.compileOutput.trim(), bug.id).toBeTruthy();
      } else if (bug.failure === 'runtime') {
        expect(buggy.ok, `${bug.id}/buggy`).toBe(false);
        expect(buggy.status, bug.id).toBe('runtime_error');
        expect(buggy.stderr, `${bug.id}: uncaught exception`).toContain('terminate called after throwing an instance');
        expect(buggy.stderr, `${bug.id}: const char*`).toContain('char const*');
        expect(buggy.signal === 'SIGABRT' || (buggy.exitCode ?? 0) !== 0, `${bug.id}: abnormal exit`).toBe(true);
      } else {
        expect(buggy.ok, `${bug.id}/buggy`).toBe(true);
        expect(buggy.status, bug.id).toBe('completed');
        expect(buggy.stdout, `${bug.id}: wrong output`).toBe(actualWrongOutput[bug.id]);
        expect(buggy.stdout, bug.id).not.toBe(bug.expectedOutput);
      }
    }
  }, 120_000);
});
