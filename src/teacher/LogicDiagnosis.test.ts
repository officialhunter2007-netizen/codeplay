import { describe, expect, it } from 'vitest';
import type { CheckContext, ExecutionResult } from '../types/scene';
import { diagnoseLogicFailure } from './LogicDiagnosis';
import type { EngineCheckCondition } from '../engine/checks';

const wrap = (body: string) => `#include <iostream>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}\n`;
const resultFor = (stdout: string): ExecutionResult => ({
  ok: true, stdout, stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1,
});

describe('diagnoseLogicFailure', () => {
  it('explains the task-more joined output using the real failed line-count condition and exact code lines', () => {
    const code = wrap('    cout << "مرحبا";\n    cout << "أهلا";\n    cout << "عمرو";');
    const output = 'مرحباأهلاعمرو';
    const context: CheckContext = { code, initialCode: code, output, result: resultFor(output), inputCount: 0 };
    const check: EngineCheckCondition = { type: 'all', conditions: [{ type: 'ran_without_error' }, { type: 'output_lines_at_least', count: 2 }] };
    const diagnosis = diagnoseLogicFailure({ code, initialCode: code, output, check, context });
    expect(diagnosis).not.toBeNull();
    expect(diagnosis!.message).toContain('الناتج ظهر كله في سطر واحد: `مرحباأهلاعمرو`');
    expect(diagnosis!.message).toContain('الأسطر 5 و6 و7');
    expect(diagnosis!.message).toContain('`<< endl`');
    expect(diagnosis!.message).toContain('السطر 5');
    expect(diagnosis!.message).toContain('سطرين على الأقل');
    expect(diagnosis!.message).not.toContain('أنا أتعلم C++');
    expect(diagnosis!.message).not.toContain('تعديل واحد فقط');
    expect(diagnosis!.highlights.map((range) => range.line)).toEqual([5, 6, 7]);
    const line5 = code.split('\n')[4];
    expect(diagnosis!.highlights[0]).toEqual({ line: 5, from: line5.lastIndexOf(';') + 1, to: line5.lastIndexOf(';') + 1, style: 'error' });
    expect(diagnosis!.context).toMatchObject({ outputLineCount: 1, requiredOutputLines: 2, coutLinesMissingNewline: [5, 6, 7] });
  });

  it('asks for a second output line when only one cout exists', () => {
    const code = wrap('    cout << "مرحبا";');
    const output = 'مرحبا';
    const context: CheckContext = { code, initialCode: code, output, result: resultFor(output), inputCount: 0 };
    const check: EngineCheckCondition = { type: 'output_lines_at_least', count: 2 };
    const diagnosis = diagnoseLogicFailure({ code, initialCode: code, output, check, context });
    expect(diagnosis!.message).toContain('المطلوب سطرين على الأقل');
    expect(diagnosis!.message).toContain('سطر `cout` جديداً');
    expect(diagnosis!.message).toContain('السطر 5');
    expect(diagnosis!.highlights.map((range) => range.line)).toEqual([5]);
  });

  it('shows the exact differing line against expected output and highlights the output panel', () => {
    const code = wrap('    cout << "مرحبا" << endl;\n    cout << "يا عالم";');
    const output = 'مرحبا\nيا عالم';
    const expectedOutput = 'مرحبا\nعالم';
    const context: CheckContext = { code, initialCode: code, output, result: resultFor(output), inputCount: 0, expectedOutput };
    const check: EngineCheckCondition = { type: 'output_equals_trim_end', value: '{{expected_output}}' };
    const diagnosis = diagnoseLogicFailure({ code, initialCode: code, output, check, context, expectedOutput });
    expect(diagnosis!.message).toContain('السطر 2');
    expect(diagnosis!.message).toContain('`يا عالم`');
    expect(diagnosis!.message).toContain('`عالم`');
    expect(diagnosis!.highlightOutput).toBe(true);
  });

  it('falls back to the failed criterion for code-shape requirements', () => {
    const code = wrap('    cout << "مرحبا";');
    const output = 'مرحبا';
    const context: CheckContext = { code, initialCode: code, output, result: resultFor(output), inputCount: 0 };
    const check: EngineCheckCondition = { type: 'code_contains', value: '<< endl' };
    const diagnosis = diagnoseLogicFailure({ code, initialCode: code, output, check, context });
    expect(diagnosis!.message).toContain('المطلوب لم يكتمل بعد');
    expect(diagnosis!.message).toContain('يجب أن يحتوي الكود على `<< endl`');
    expect(diagnosis!.context.failedCriteria[0]).toContain('<< endl');
  });
});
