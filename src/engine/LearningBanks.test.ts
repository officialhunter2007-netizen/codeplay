import { describe, expect, it } from 'vitest';
import questions from '../packs/cpp/curriculum/checks/questions.json';
import bugs from '../packs/cpp/curriculum/checks/bugs.json';
import { inspectCode } from './ErrorCoach';

interface QuestionOption { id: string; correct?: boolean; misconception_id?: string; explanation?: string; actualOutput?: string }
type BankQuestion = Omit<(typeof questions)[number], 'options' | 'correctLine'> & { options: QuestionOption[]; correctLine?: number };
const questionBank = questions as unknown as BankQuestion[];

describe('interactive learning banks', () => {
  it('has at least eight unique questions and exactly one correct option', () => {
    expect(questionBank.length).toBeGreaterThanOrEqual(8);
    expect(new Set(questionBank.map((question) => question.id)).size).toBe(questionBank.length);
    questionBank.forEach((question) => {
      if (question.type === 'tap_line') {
        expect(question.correctLine).toBeGreaterThan(0);
        expect(question.code?.split('\n')[(question.correctLine ?? 1) - 1]).toContain('cout');
        return;
      }
      const correct = question.options.filter((option: QuestionOption) => option.correct);
      expect(correct, question.id).toHaveLength(1);
      question.options.filter((option: QuestionOption) => !option.correct).forEach((option: QuestionOption) => {
        expect(option.misconception_id, `${question.id}:${option.id}`).toBeTruthy();
        expect(option.explanation, `${question.id}:${option.id}`).toBeTruthy();
      });
      if (question.type === 'output') expect(correct[0].actualOutput).toBe(question.expectedOutput);
    });
  });

  it('has at least five distinct, repairable bug hunts with four hints', () => {
    expect(bugs.length).toBeGreaterThanOrEqual(5);
    expect(new Set(bugs.map((bug) => bug.id)).size).toBe(bugs.length);
    bugs.forEach((bug) => {
      expect(bug.buggyCode).not.toBe(bug.fixedCode);
      expect(bug.hints).toHaveLength(4);
      expect(bug.expectedOutput.length).toBeGreaterThan(0);
      expect(bug.fixedCode.split('\n')[bug.bugRange.line - 1]).toBeTruthy();
      if (bug.failure === 'compile') expect(inspectCode(bug.buggyCode).length, bug.id).toBeGreaterThan(0);
      expect(inspectCode(bug.fixedCode).filter((finding) => finding.id === 'missing_semicolon'), `${bug.id}: fixed code`).toHaveLength(0);
    });
  });
});
