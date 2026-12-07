import { describe, expect, it } from 'vitest';
import { coachError, detectTriangleMistake, diffOutput, errorDictionary, inspectCode, parseCompilerErrors } from './ErrorCoach';
import type { ExecutionResult } from '../types/scene';

const failed = (compileOutput: string): ExecutionResult => ({ ok: false, stdout: '', stderr: '', compileOutput, exitCode: 1, timedOut: false, durationMs: 1 });

describe('ErrorCoach', () => {
  it('ships at least 25 useful error entries with three hints and varied wording', () => {
    expect(errorDictionary.size).toBeGreaterThanOrEqual(25);
    errorDictionary.forEach((entry) => {
      expect(entry.hints.length).toBeGreaterThanOrEqual(3);
      expect(entry.variants.length).toBeGreaterThanOrEqual(3);
      expect(entry.explanation.length).toBeGreaterThan(20);
    });
  });

  it('moves a missing-semicolon highlight to the previous line ending', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl\n    return 0;\n}\n';
    const [error] = parseCompilerErrors(failed("main.cpp:6:5: error: expected ';' before 'return'"), code);
    expect(error.error_id).toBe('missing_semicolon');
    expect(error.highlight.line).toBe(5);
    expect(error.highlight.to).toBeGreaterThan(20);
    expect(coachError(error, 1).offerGhost).toBe(false);
    expect(coachError(error, 3).offerGhost).toBe(true);
    expect(coachError(error, 1).message).not.toBe(coachError(error, 2).message);
  });

  it('finds syntax mistakes statically without executing code', () => {
    const ids = inspectCode('int main() {\n Cout < "مرحبا"\n}').map((finding) => finding.id);
    expect(ids).toEqual(expect.arrayContaining(['missing_iostream', 'missing_namespace_std', 'cout_not_declared', 'single_stream_operator', 'missing_semicolon']));
  });

  it('shows exact line and whitespace differences', () => {
    const diff = diffOutput('  *\n ***', '  *\n  **', true);
    expect(diff).toHaveLength(2);
    expect(diff[0].expected[0].value).toContain('·');
    expect(diff[1].actual.some((part) => part.type === 'added')).toBe(true);
  });

  it('classifies all expected triangle mistakes locally', () => {
    const expected = '  *\n ***\n*****';
    expect(detectTriangleMistake('cout', '*\n***\n*****', expected)).toBe('missing_leading_spaces');
    expect(detectTriangleMistake('cout', '  * *** *****', expected)).toBe('missing_endl');
    expect(detectTriangleMistake('cout', '  *\n **\n*****', expected)).toBe('wrong_star_count');
    expect(detectTriangleMistake('for(;;){}', expected, expected)).toBe('copied_pattern_loop');
  });
});
