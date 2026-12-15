import { describe, expect, it } from 'vitest';
import { parseCompilerDiagnostics } from '../../server/runner';
import { parseCompilerErrors } from './ErrorCoach';
import { firstWordChallenge } from '../packs/cpp/scenes/firstWord';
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
  it('keeps the numeric line question and explains complete and partial endl deletion', () => {
    const moreSuccess = firstWordChallenge.scenes.find((scene) => scene.id === 'more-success');
    const tapLine = moreSuccess?.steps.find((step) => 'tap_line_question' in step);
    expect(tapLine && 'tap_line_question' in tapLine ? tapLine.tap_line_question.question : '').toContain('اكتب رقم السطر');

    const taskEndl = firstWordChallenge.scenes.find((scene) => scene.id === 'task-endl');
    const text = taskEndl?.steps.map((step) => 'say' in step ? step.say : '').join('\n') ?? '';
    expect(text).toContain('أضئت لك بضوء هادئ');
    expect(text).toContain('احذفهما معاً');
    expect(text).toContain('cout << "مرحبا";');
    expect(text).toContain('`;`');
  });

  it('keeps the structural explanations, whole << endl highlight and manual bug round', () => {
    const explain = firstWordChallenge.scenes.find((scene) => scene.id === 'explain');
    const explainText = explain?.steps.map((step) => 'say' in step ? step.say : '').join('\n') ?? '';
    expect(explainText).toContain('int main()');
    expect(explainText).toContain('#include <iostream>');
    expect(explainText).toContain('return 0;');
    expect(explainText).toContain('`<<`');
    expect(explainText).not.toContain('`<< endl` هي');

    const taskEndl = firstWordChallenge.scenes.find((scene) => scene.id === 'task-endl');
    const highlights = taskEndl?.steps.filter((step) => 'highlight_ranges' in step) ?? [];
    const ranges = highlights.flatMap((step) => 'highlight_ranges' in step ? step.highlight_ranges.ranges : []);
    expect(ranges).toEqual([
      { line: 5, from: 21, to: 23 },
      { line: 5, from: 24, to: 28 },
    ]);

    const bugRound = firstWordChallenge.scenes.find((scene) => scene.id === 'bug-round');
    expect(bugRound?.steps.some((step) => 'start_bug_hunt' in step)).toBe(true);
    expect(bugRound?.steps.some((step) => 'wait_for' in step)).toBe(false);
  });
});
