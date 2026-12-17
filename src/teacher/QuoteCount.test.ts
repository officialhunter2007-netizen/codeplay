import { describe, expect, it } from 'vitest';
import { executeSandbox } from '../../server/interactiveRunner';
import { buildHiddenPlan } from '../../server/hiddenFixer';
import type { ExecutionResult } from '../types/scene';

const wrap = (body: string) => `#include <iostream>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}\n`;
const lines = (...body: string[]) => wrap(body.map((line) => `    ${line}`).join('\n'));

const cases: Array<[string, string, number]> = [
  ['extra_middle_reference', lines('cout << "عم"رو";;'), 1],
  ['extra_middle_marhaba', lines('cout << "مر"حبا";;'), 1],
  ['extra_middle_ahla', lines('cout << "أه"لا";'), 1],
  ['extra_middle_salam', lines('cout << "س"لام";;'), 1],
  ['extra_middle_program', lines('cout << "برن"امج";'), 1],
  ['extra_middle_book', lines('cout << "ك"تاب";'), 1],
  ['extra_middle_cycle', lines('cout << "دو"رة";;'), 1],
  ['extra_middle_error', lines('cout << "خط"أ";;'), 1],
  ['unclosed_semicolon', lines('cout << "مرحبا;'), 1],
  ['unclosed_semicolon_two', lines('cout << "أهلا;'), 1],
  ['missing_opening_marhaba', lines('cout << مرحبا";'), 1],
  ['missing_opening_salam', lines('cout << سلام";'), 1],
  ['unclosed_code', lines('cout << "كود;'), 1],
  ['missing_opening_program', lines('cout << برنامج";'), 1],
  ['unclosed_test', lines('cout << "اختبار;'), 1],
  ['missing_opening_result', lines('cout << نتيجة";'), 1],
  ['quote_plus_capital_cout', lines('cout << "عم"رو";', 'Cout << "x";'), 2],
  ['two_middle_quotes', lines('cout << "عم"رو";', 'cout << "س"لام";'), 2],
  ['unclosed_plus_cot', lines('cout << "مرحبا;', 'cot << "أهلا";'), 2],
  ['missing_opening_plus_arrows', lines('cout << مرحبا";', 'cout >> "x";'), 2],
];

async function resultFor(code: string): Promise<ExecutionResult> {
  const sandbox = await executeSandbox({ code, language: 'cpp', timeoutMs: 1000, maxFiles: 1 });
  const run = sandbox.runs[0];
  return {
    ok: false,
    stdout: run?.stdout ?? '',
    stderr: run?.stderr ?? sandbox.compileStderr ?? '',
    compileOutput: [sandbox.compileStdout, sandbox.compileStderr, sandbox.compileError].filter(Boolean).join('\n'),
    exitCode: 1,
    timedOut: false,
    durationMs: 1,
  };
}

describe('hidden-fix quote counts after elimination', () => {
  it.each(cases)('%s expects exactly %i', async (_name, code, expected) => {
    const response = await buildHiddenPlan({ code, result: await resultFor(code), studentLevel: 'steady' });
    expect(response.accepted).toBe(true);
    expect(response.plan?.totalCount).toBe(expected);
    expect(response.plan?.totalCount ?? 0).toBeLessThanOrEqual(expected);
  }, 30_000);
});
