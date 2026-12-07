import { describe, expect, it } from 'vitest';
import { evaluateCheck } from './checks';
import type { CheckContext, ExecutionResult } from '../types/scene';

const successful: ExecutionResult = {
  ok: true,
  stdout: 'سارة\nأنا أتعلم C++\n* * *\n',
  stderr: '',
  compileOutput: '',
  exitCode: 0,
  timedOut: false,
  durationMs: 300,
};

const context: CheckContext = {
  code: '#include <iostream>\nint main() { cout << "سارة" << endl; return 0; }',
  initialCode: '#include <iostream>\nint main() { cout << "مرحبا" << endl; return 0; }',
  output: successful.stdout,
  result: successful,
};

describe('local challenge checks', () => {
  it('normalizes whitespace for output equality', () => {
    expect(evaluateCheck({ type: 'output_equals', value: ' سارة   أنا أتعلم C++ * * * ' }, context)).toBe(true);
    expect(evaluateCheck({ type: 'output_equals', value: 'مرحبا' }, context)).toBe(false);
  });

  it('checks output fragments and line counts', () => {
    expect(evaluateCheck({ type: 'output_contains_all', values: ['سارة', 'C++'] }, context)).toBe(true);
    expect(evaluateCheck({ type: 'output_lines_at_least', count: 3 }, context)).toBe(true);
    expect(evaluateCheck({ type: 'output_lines_at_least', count: 4 }, context)).toBe(false);
  });

  it('checks code changes and safe regular expressions', () => {
    expect(evaluateCheck({ type: 'code_changed' }, context)).toBe(true);
    expect(evaluateCheck({ type: 'code_matches_regex', pattern: 'cout\\s*<<' }, context)).toBe(true);
    expect(evaluateCheck({ type: 'code_matches_regex', pattern: '[' }, context)).toBe(false);
  });

  it('supports all, any, and not composition', () => {
    expect(evaluateCheck({ type: 'all', conditions: [
      { type: 'ran_without_error' },
      { type: 'not', condition: { type: 'output_equals', value: 'مرحبا' } },
    ] }, context)).toBe(true);
    expect(evaluateCheck({ type: 'any', conditions: [
      { type: 'has_compile_error' },
      { type: 'output_contains', value: 'سارة' },
    ] }, context)).toBe(true);
  });

  it('recognizes compilation errors separately from runtime failures', () => {
    const failed = { ...context, result: { ...successful, ok: false, exitCode: 1, compileOutput: "main.cpp:2: error: expected ';'" } };
    expect(evaluateCheck({ type: 'has_compile_error' }, failed)).toBe(true);
    expect(evaluateCheck({ type: 'ran_without_error' }, failed)).toBe(false);
  });
});
