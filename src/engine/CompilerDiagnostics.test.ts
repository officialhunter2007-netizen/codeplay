import { describe, expect, it } from 'vitest';
import { parseCompilerDiagnostics } from '../../server/runner';
import { parseCompilerErrors } from './ErrorCoach';
import { firstWordChallenge } from '../packs/cpp/scenes/firstWord';
import firstWordQuestions from '../packs/cpp/curriculum/checks/questions.json' with { type: 'json' };
import type { ExecutionResult } from '../types/scene';

describe('compiler diagnostics', () => {
  it('prioritizes a missing terminating quote and removes duplicate diagnostics', () => {
    const raw = [
      "main.cpp:5:20: error: expected ';' before '<<'",
      'main.cpp:5:13: error: missing terminating " character',
      'main.cpp:5:13: error: missing terminating " character',
    ].join('\n');

    const diagnostics = parseCompilerDiagnostics(raw);
    const messages = diagnostics.map((diagnostic) => diagnostic.message);
    const missingQuote = messages.findIndex((message) => /missing terminating/.test(message));
    const semicolon = messages.findIndex((message) => /expected ';'/.test(message));

    expect(missingQuote).toBe(0);
    expect(semicolon).toBeGreaterThan(missingQuote);
    expect(messages.filter((message) => /missing terminating/.test(message))).toHaveLength(1);
    expect(diagnostics[missingQuote]).toMatchObject({ line: 5, column: 13, severity: 'error' });
  });

  it('classifies the actual main.cpp.cpp diagnostic used by the logged runner', () => {
    const result: ExecutionResult = {
      ok: false, stdout: '', stderr: '', exitCode: 1, timedOut: false, durationMs: 1,
      compileOutput: "main.cpp.cpp:5:25: error: expected primary-expression before ';' token\n    5 |     cout << \"مرحبا\" <;;",
    };
    const [error] = parseCompilerErrors(result);
    expect(error).toMatchObject({ error_id: 'stray_stream_operator', line: 5, column: 25 });
    expect(parseCompilerDiagnostics(result.compileOutput)).toEqual([
      expect.objectContaining({ line: 5, column: 25, severity: 'error' }),
    ]);
  });
});

describe('first challenge coaching guidance', () => {
  it('starts without endl and asks for a real output prediction before the second-print task', () => {
    expect(firstWordChallenge.starterCode).not.toContain('endl');
    const sceneIds = firstWordChallenge.scenes.map((scene) => scene.id);
    const taskEndl = firstWordChallenge.scenes.find((scene) => scene.id === 'task-endl');
    const quickCheck = taskEndl?.steps.find((step) => 'quick_check' in step);
    expect(quickCheck && 'quick_check' in quickCheck ? quickCheck.quick_check.question_id : '').toBe('output-joined');
    expect(sceneIds.indexOf('task-endl')).toBeLessThan(sceneIds.indexOf('task-more'));

    const question = firstWordQuestions.find((item) => item.id === 'output-joined');
    expect(question?.code).toContain('cout << "مرحبا";');
    expect(question?.code).toContain('cout << "أنا أتعلم C++";');
    expect(question?.code).not.toContain('endl');
    expect(question?.prompt).toContain('ماذا تتوقع');
    expect(question?.options[0]).toMatchObject({
      correct: true,
      output: 'مرحباأنا أتعلم C++',
    });
    expect(question?.options[1]).toMatchObject({
      correct: false,
      output: 'مرحبا\nأنا أتعلم C++',
    });
  });

  it('introduces endl at the second-print task while preserving structure and the manual bug round', () => {
    const explain = firstWordChallenge.scenes.find((scene) => scene.id === 'explain');
    const explainText = explain?.steps.map((step) => 'say' in step ? step.say : '').join('\n') ?? '';
    expect(explainText).toContain('int main()');
    expect(explainText).toContain('#include <iostream>');
    expect(explainText).toContain('return 0;');
    expect(explainText).toContain('`<<`');
    expect(explainText).not.toContain('`endl`');

    const taskMore = firstWordChallenge.scenes.find((scene) => scene.id === 'task-more');
    const taskText = taskMore?.steps.map((step) => 'say' in step ? step.say : '').join('\n') ?? '';
    expect(taskText).toContain('`<< endl`');
    expect(taskText).toContain('أنا أتعلم C++');
    const moreSuccess = firstWordChallenge.scenes.find((scene) => scene.id === 'more-success');
    const tapLine = moreSuccess?.steps.find((step) => 'tap_line_question' in step);
    expect(tapLine && 'tap_line_question' in tapLine ? tapLine.tap_line_question.question : '').toContain('اكتب رقم السطر');

    const bugRound = firstWordChallenge.scenes.find((scene) => scene.id === 'bug-round');
    expect(bugRound?.steps.some((step) => 'start_bug_hunt' in step)).toBe(true);
    expect(bugRound?.steps.some((step) => 'wait_for' in step)).toBe(false);
  });
});
