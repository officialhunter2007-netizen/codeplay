import { describe, expect, it } from 'vitest';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TeacherRichText } from '../components/TeacherRichText';
import { parseCompilerErrors } from '../engine/ErrorCoach';
import type { ExecutionResult } from '../types/scene';
import { executeSandbox } from '../../server/interactiveRunner';
import { buildHiddenPlan, revealHiddenFix } from '../../server/hiddenFixer';
import { collectCompilerDiagnostics, MAX_COMPILER_DIAGNOSTICS, sanitizeCompilerOutput } from './DiagnosticsCollector';
import { collectTeacherDiagnostics, decideTeacher } from './TeacherDecision';
import { issuesFromDiagnostics } from './TeachingPlan';
import { describeIssueCorrection, formatDiagnosticsMessage, formatFullDiagnosisMessage } from './HiddenPlanMessage';
import { literalsPreserved } from './FixValidation';
import { codeRangeToOffsets } from '../engine/ranges';
import { firstWordChallenge } from '../packs/cpp/scenes/firstWord';
import { buildChallengeContext } from './ChallengeContext';

const wrap = (body: string) => `#include <iostream>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}\n`;
const failed = (compileOutput: string, overrides: Partial<ExecutionResult> = {}): ExecutionResult => ({
  ok: false, stdout: '', stderr: '', compileOutput, exitCode: 1, timedOut: false, durationMs: 1, ...overrides,
});

async function failedResultFor(code: string): Promise<ExecutionResult> {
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

describe('multi-error diagnostics collection', () => {
  it('keeps five distinct errors on separate lines with their own positions', () => {
    const code = `#include <iostream>
using namespace std;

int main() {
    Cout << "مرحبا";
    cot << "أهلا";
    cout >> "عمرو";
    cout << "سلام"
    cout << "عم"رو";
    return 0;
}
`;
    const diagnostics = collectTeacherDiagnostics({ code });
    const issues = issuesFromDiagnostics(diagnostics, code);
    expect(diagnostics).toHaveLength(5);
    expect(issues).toHaveLength(5);
    expect(issues.map((issue) => issue.ranges[0]?.line).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([5, 6, 7, 8, 9]);
  }, 20_000);

  it('keeps all 10 errors through the hidden plan without silent loss', async () => {
    const lines = Array.from({ length: 10 }, (_, index) => `    Cout << "س${index}";`);
    const code = wrap(lines.join('\n'));
    const diagnostics = collectTeacherDiagnostics({ code });
    expect(diagnostics).toHaveLength(10);
    const response = await buildHiddenPlan({ code });
    expect(response.accepted).toBe(true);
    expect(response.plan?.totalCount).toBe(10);
    expect(response.plan?.issues).toHaveLength(10);
    expect(response.edits).toHaveLength(10);
    expect(response.corrections).toHaveLength(10);
    expect(response.corrections?.map((item) => Number(item.match(/السطر (\d+)/)?.[1])).sort((a, b) => a - b))
      .toEqual(Array.from({ length: 10 }, (_, index) => index + 5));
    expect(response.corrections?.every((item) => item.includes('السطر'))).toBe(true);
    expect(literalsPreserved(code, response.correctedCode ?? '')).toBe(true);
  }, 120_000);

  it('keeps more than 8 compiler diagnostics from a long compiler output', () => {
    const raw = Array.from({ length: 12 }, (_, index) => `main.cpp:${index + 1}:1: error: failure ${index + 1}`).join('\n');
    const diagnostics = collectCompilerDiagnostics(failed(raw), 'int main() {\n    return 0;\n}\n');
    expect(diagnostics).toHaveLength(12);
    expect(new Set(diagnostics.map((diagnostic) => diagnostic.line)).size).toBe(12);
  });

  it('reports overflow explicitly when the documented safety ceiling is reached', () => {
    const total = MAX_COMPILER_DIAGNOSTICS + 5;
    const raw = Array.from({ length: total }, (_, index) => `main.cpp:${index + 1}:1: error: failure ${index + 1}`).join('\n');
    const sanitized = sanitizeCompilerOutput(raw);
    expect(sanitized.diagnostics).toHaveLength(MAX_COMPILER_DIAGNOSTICS + 1);
    expect(sanitized.diagnostics.at(-1)?.message).toBe('+5 أخطاء أخرى');
    expect(sanitized.text).toContain('+5 أخطاء أخرى');
    expect(sanitized.diagnostics[0].message).toBe('failure 1');
    expect(sanitized.diagnostics[MAX_COMPILER_DIAGNOSTICS - 1].message).toBe(`failure ${MAX_COMPILER_DIAGNOSTICS}`);
  });
});

describe('same-line and lexical combinations', () => {
  it('keeps two invisible characters on the same line as two independent positions', async () => {
    const code = wrap('    cout << "مرحبا";\u200f\u200f');
    const diagnostics = collectTeacherDiagnostics({ code });
    expect(diagnostics.filter((item) => item.id === 'invisible_char')).toHaveLength(2);
    expect(issuesFromDiagnostics(diagnostics, code)).toHaveLength(2);
    const ranges = diagnostics.filter((item) => item.id === 'invisible_char').map((item) => item.range?.from);
    expect(new Set(ranges).size).toBe(2);
    const response = await buildHiddenPlan({ code });
    expect(response.accepted).toBe(true);
    expect(response.plan?.totalCount).toBe(2);
    expect(response.edits).toHaveLength(2);
    const secondIssue = response.plan?.issues.find((issue) => issue.ranges[0]?.from === 22);
    expect(secondIssue).toBeTruthy();
    expect(revealHiddenFix(response.planToken!, secondIssue!.group, 3, true)).toMatchObject({ from: 22, to: 23 });
  }, 45_000);

  it('keeps two Arabic semicolons on the same line as two independent positions', async () => {
    const code = wrap('    cout << "مرحبا"؛؛');
    const diagnostics = collectTeacherDiagnostics({ code });
    const semicolons = diagnostics.filter((item) => item.id === 'arabic_semicolon');
    expect(semicolons).toHaveLength(2);
    expect(new Set(semicolons.map((item) => item.range?.from)).size).toBe(2);
    const issues = issuesFromDiagnostics(diagnostics, code);
    expect(issues).toHaveLength(2);
    expect(issues[0].group).not.toBe(issues[1].group);
    const response = await buildHiddenPlan({ code });
    expect(response.accepted).toBe(true);
    expect(response.plan?.totalCount).toBe(2);
    expect(response.edits).toHaveLength(2);
    expect(response.correctedCode).toContain('cout << "مرحبا";;');
  }, 45_000);

  it('keeps a genuine missing semicolon alongside a stray quote on the same line', async () => {
    const code = wrap('    cout << "عم"رو"');
    const result = await failedResultFor(code);
    const diagnostics = collectTeacherDiagnostics({ code, result });
    expect(diagnostics.some((item) => item.id === 'stray_quote_inside_string' && item.line === 5)).toBe(true);
    expect(diagnostics.some((item) => item.id === 'missing_semicolon' && item.line === 5)).toBe(true);
    expect(issuesFromDiagnostics(diagnostics, code)).toHaveLength(2);
    const response = await buildHiddenPlan({ code, result });
    expect(response.accepted).toBe(true);
    expect(response.plan?.totalCount).toBe(2);
    expect(response.edits).toHaveLength(2);
    expect(response.correctedCode).toContain('cout << "عمرو";');
    expect(response.corrections).toHaveLength(1);
    const correction = response.corrections?.[0] ?? '';
    expect(correction).toContain('السطر 5 — خطآن');
    expect(correction).toContain('علامة تنصيص زائدة في منتصف الكلمة');
    expect(correction).toContain('فاصلة منقوطة ناقصة في نهاية السطر');
    expect(correction).toContain('اجعله من `cout << "عم"رو"` إلى `cout << "عمرو";`.');
    expect(correction).not.toContain('قبل:');
    expect(correction).not.toContain('بعد:');
    const message = formatFullDiagnosisMessage(response.plan!, response.correctedCode ?? '', response.corrections ?? []);
    expect(message).toContain('الكود فيه خطآن صغيران');
    expect(message).toContain('اجعله من `cout << "عم"رو"` إلى `cout << "عمرو";`.');
  }, 45_000);

  it('repairs an unterminated string with an Arabic semicolon without a cascading stream edit', async () => {
    const code = wrap('    cout << "مرحبا;\n    cout << "عمرو"؛');
    const result = await failedResultFor(code);
    const diagnostics = collectTeacherDiagnostics({ code, result });
    expect(diagnostics.some((item) => item.id === 'single_stream_operator')).toBe(false);
    expect(diagnostics.some((item) => item.id === 'unterminated_string')).toBe(true);
    expect(diagnostics.some((item) => item.id === 'arabic_semicolon')).toBe(true);
    const response = await buildHiddenPlan({ code, result });
    expect(response.accepted).toBe(true);
    expect(response.correctedCode).toContain('cout << "مرحبا";');
    expect(response.correctedCode).toContain('cout << "عمرو";');
    expect(response.corrections?.join('\n')).not.toContain('سهم الطباعة يحتاج سهمين');
  }, 45_000);

  it('uses the stored student name for the task-name stray-quote repair in the deterministic path', async () => {
    const code = wrap('    Cout << "عم"مرو"');
    const result = await failedResultFor(code);
    const scene = firstWordChallenge.scenes.find((item) => item.id === 'task-name')!;
    const challengeContext = buildChallengeContext({ challenge: firstWordChallenge, scene, studentName: 'عمرو' });
    const response = await buildHiddenPlan({ code, result, challengeContext });
    expect(response.accepted).toBe(true);
    expect(response.correctedCode).toContain('cout << "عمرو";');
    expect(response.correctedCode).not.toContain('عممرو');
    expect(response.corrections?.join('\n')).toContain('اجعله من `Cout << "عم"مرو"` إلى `cout << "عمرو";`.');
    const edits = response.edits ?? [];
    expect(edits.length).toBeGreaterThan(0);
    const offsets = edits.map((edit) => codeRangeToOffsets(code, { line: edit.line, from: edit.from, to: edit.to, ...(edit.endLine !== undefined ? { endLine: edit.endLine } : {}) }));
    expect(offsets.every(Boolean)).toBe(true);
    const sorted = offsets.map((offset) => offset!).sort((left, right) => left.from - right.from);
    expect(sorted.every((item, index) => index === 0 || item.from >= sorted[index - 1].to)).toBe(true);
  }, 45_000);

  it('detects and removes a zero-width non-joiner that breaks compilation', async () => {
    const code = wrap('    Cout << "س" << endl;\n    cout << "ص"\u200c;');
    const result = await failedResultFor(code);
    const diagnostics = collectTeacherDiagnostics({ code, result });
    expect(diagnostics.some((item) => item.id === 'invisible_char' && item.line === 6)).toBe(true);
    const response = await buildHiddenPlan({ code, result });
    expect(response.accepted).toBe(true);
    expect(response.correctedCode).toContain('cout << "ص";');
    expect(response.correctedCode).not.toContain('\u200c');
    expect(response.corrections?.join('\n')).toContain('احذف الحرف غير المرئي');
  }, 45_000);

  it('repairs a reversed stream together with a stray quote and missing semicolon', async () => {
    const code = wrap('    cout >> "مر"حبا"');
    const result = await failedResultFor(code);
    const diagnostics = collectTeacherDiagnostics({ code, result });
    expect(diagnostics.map((item) => item.id)).toEqual(expect.arrayContaining(['wrong_stream_direction', 'stray_quote_inside_string']));
    const response = await buildHiddenPlan({ code, result });
    expect(response.accepted).toBe(true);
    expect(response.correctedCode).toContain('cout << "مرحبا";');
  }, 45_000);

  it('keeps a stray quote and a stray symbol on the same line', async () => {
    const code = wrap('    @ cout << "عم"رو";');
    const diagnostics = collectTeacherDiagnostics({ code });
    expect(diagnostics.some((item) => item.id === 'stray_character' && item.line === 5)).toBe(true);
    expect(diagnostics.some((item) => item.id === 'stray_quote_inside_string' && item.line === 5)).toBe(true);
    expect(issuesFromDiagnostics(diagnostics, code)).toHaveLength(2);
    const response = await buildHiddenPlan({ code });
    expect(response.accepted).toBe(true);
    expect(response.plan?.totalCount).toBe(2);
    expect(response.edits).toHaveLength(2);
    expect(response.correctedCode).toContain('cout << "عمرو";');
    expect(response.correctedCode).not.toContain('@');
  }, 45_000);

  it('reports Cout on two lines as two diagnostics with separate ranges', () => {
    const code = wrap('    Cout << "مرحبا";\n    Cout << "أهلا";');
    const diagnostics = collectTeacherDiagnostics({ code });
    expect(diagnostics.filter((item) => item.id === 'cout_not_declared')).toHaveLength(2);
    expect(issuesFromDiagnostics(diagnostics, code)).toHaveLength(2);
    expect(diagnostics.filter((item) => item.id === 'cout_not_declared').map((item) => item.range))
      .toEqual([
        { line: 5, from: 5, to: 9 },
        { line: 6, from: 5, to: 9 },
      ]);
  }, 20_000);
});

describe('range accuracy without legacy order assumptions', () => {
  it('maps reversed compiler order to the correct lines and columns', () => {
    const code = wrap('    Cout << "مرحبا";\n    Cout << "أهلا";');
    const result = failed([
      "main.cpp:6:5: error: 'Cout' was not declared in this scope",
      "main.cpp:5:5: error: 'Cout' was not declared in this scope",
    ].join('\n'));
    const diagnostics = collectCompilerDiagnostics(result, code);
    expect(diagnostics).toHaveLength(2);
    expect(diagnostics.map((item) => `${item.line}:${item.range?.from}:${item.range?.to}`).sort())
      .toEqual(['5:5:9', '6:5:9']);
    expect(diagnostics.every((item) => item.range?.line === item.line)).toBe(true);
  });

  it('moves a compiler missing semicolon diagnostic to the actual incomplete statement line', () => {
    const line = '    cout << "سلام"';
    const code = wrap(line);
    const result = failed("main.cpp:6:5: error: expected ';' before 'return'");
    const [diagnostic] = collectCompilerDiagnostics(result, code);
    expect(diagnostic.id).toBe('missing_semicolon');
    expect(diagnostic.line).toBe(5);
    expect(diagnostic.range).toMatchObject({ line: 5, from: line.trimEnd().length + 1, to: line.trimEnd().length + 1 });
  });

  it('does not merge two real occurrences of the same compiler diagnostic on one line', () => {
    const line = '    cot << "أ" << cot;';
    const code = wrap(line);
    const second = line.indexOf('cot', line.indexOf('cot') + 1) + 1;
    const result = failed([
      "main.cpp:5:5: error: 'cot' was not declared in this scope",
      `main.cpp:5:${second}: error: 'cot' was not declared in this scope`,
    ].join('\n'));
    const errors = parseCompilerErrors(result, code);
    expect(errors).toHaveLength(2);
    expect(new Set(errors.map((error) => error.highlight.from)).size).toBe(2);
  });
});

describe('fail-closed hidden plans and runtime/logic display', () => {
  it('rejects runtime plus static diagnostics and keeps runtime without inventing line 1', async () => {
    const code = wrap('    Cout << "مرحبا";\n    int a=1,b=0; cout << a/b;');
    const runtimeResult = failed('', { stderr: 'Floating point exception', exitCode: 136 });
    const diagnostics = collectTeacherDiagnostics({ code, result: runtimeResult });
    expect(diagnostics.some((item) => item.id === 'cout_not_declared')).toBe(true);
    expect(diagnostics.find((item) => item.id === 'runtime_div_zero')?.line).toBeNull();
    const response = await buildHiddenPlan({ code, result: runtimeResult });
    expect(response.accepted).toBe(false);
    expect(response.reasons).toContain('unhandled_diagnostics');
    expect(response.remainingDiagnostics?.some((item) => item.id === 'runtime_div_zero' && item.line === null)).toBe(true);
    expect(JSON.stringify(response)).not.toContain('replacement');
    const message = formatDiagnosticsMessage(diagnostics, code);
    expect(message).toContain('ماذا تفعل:');
    expect(message).not.toContain('قبل:');
    expect(message).not.toContain('بعد:');
    expect(message).not.toContain('تعال نصلحه');
    expect(message).not.toContain('السطر 1');
    const decision = decideTeacher({ code, result: runtimeResult });
    expect(decision.message).not.toContain('السطر 1');
  }, 30_000);

  it('rejects runtime-only plans instead of accepting an empty edit list', async () => {
    const code = wrap('    int a=1,b=0; cout << a/b;');
    const runtimeResult = failed('', { stderr: 'Floating point exception', exitCode: 136 });
    const response = await buildHiddenPlan({ code, result: runtimeResult });
    expect(response.accepted).toBe(false);
    expect(response.edits?.length ?? 0).toBe(0);
    expect(response.reasons.some((reason) => ['no_candidate_fix', 'unhandled_diagnostics'].includes(reason))).toBe(true);
    expect(response.remainingDiagnostics?.[0]).toMatchObject({ id: 'runtime_div_zero', line: null });
  }, 20_000);

  it('rejects logic_wrong_output with static diagnostics when expected output check fails', async () => {
    const code = wrap('    Cout << "مرحبا";\n    cout << 1;');
    const okResult: ExecutionResult = {
      ok: true, stdout: '1\n', stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1,
    };
    const diagnostics = collectTeacherDiagnostics({
      code, result: okResult, expectedOutput: '2', checkPassed: false,
    });
    expect(diagnostics.some((item) => item.id === 'cout_not_declared')).toBe(true);
    expect(diagnostics.some((item) => item.id === 'logic_wrong_output')).toBe(true);
    const response = await buildHiddenPlan({
      code, result: okResult, expectedOutput: '2', checkPassed: false,
    });
    expect(response.accepted).toBe(false);
    expect(response.reasons).toContain('unhandled_diagnostics');
    expect(response.remainingDiagnostics?.some((item) => item.id === 'logic_wrong_output')).toBe(true);
    expect(JSON.stringify(response)).not.toContain('replacement');
    const withoutExpected = collectTeacherDiagnostics({ code, result: okResult, checkPassed: false });
    expect(withoutExpected.find((item) => item.id === 'logic_wrong_output')?.line).toBeNull();
  }, 30_000);

  it('fails closed when no candidate edits exist', async () => {
    const response = await buildHiddenPlan({ code: wrap('    cout << age;') });
    expect(response.accepted).toBe(false);
    expect(response.reasons).toContain('no_candidate_fix');
    expect((response.edits?.length ?? 0) === 0).toBe(true);
  });
});

describe('complete fallback display', () => {
  const code = wrap('    Cout << "مرحبا";\n    cout << "سلام"\n    cout >> "عمرو";');

  it('lists every detected diagnostic and highlights all ranges', () => {
    const diagnostics = collectTeacherDiagnostics({ code });
    expect(diagnostics).toHaveLength(3);
    const message = formatDiagnosticsMessage(diagnostics, code);
    expect(message).toContain('الكود فيه 3 أخطاء صغيرة');
    expect(message).toContain('السطر 5');
    expect(message).toContain('السطر 6');
    expect(message).toContain('السطر 7');
    expect(message).toContain('من `');
    expect(message).toContain('` إلى `');
    expect(message).not.toContain('قبل:');
    expect(message).not.toContain('بعد:');
    expect(message).not.toContain('الكود بعد التصحيح');
    expect(message).not.toContain('```cpp');
    const prose = message.replace(/`[^`]*`/g, '');
    expect(prose).not.toContain('"');
    expect(prose).not.toContain(';');
    const document = new DOMParser().parseFromString(
      renderToStaticMarkup(TeacherRichText({ text: message }) as ReactElement),
      'text/html',
    );
    expect(document.querySelectorAll('ul.coach-text-list li')).toHaveLength(3);

    const decision = decideTeacher({ code });
    expect(decision.othersMayExist).toBe(true);
    expect(decision.highlights).toHaveLength(3);
    expect(decision.message).toContain('قد توجد أخطاء أخرى');
  });

  it('keeps all structured steps in formatFullDiagnosisMessage without a corrected code block', () => {
    const diagnostics = collectTeacherDiagnostics({ code });
    const issues = issuesFromDiagnostics(diagnostics, code);
    const corrections = issues.map((issue) => describeIssueCorrection(issue, undefined, code));
    const plan = { issues, batch: [0, 1], totalCount: issues.length, round: 1 };
    const message = formatFullDiagnosisMessage(plan, code, corrections);
    expect(message).toContain('الكود فيه 3 أخطاء صغيرة');
    for (const line of [5, 6, 7]) expect(message).toContain(`السطر ${line} —`);
    expect(message).not.toContain('قبل:');
    expect(message).not.toContain('بعد:');
    expect(message).not.toContain('الكود بعد التصحيح');
    expect(message).not.toContain('```cpp');
  });
});

describe('misspelled command with a missing semicolon', () => {
  const code = '#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string fullName;\n    gitline(cin,fullName)\n    return 0;\n}';
  const diagnostics = collectCompilerDiagnostics({
    ok: false, stdout: '', stderr: '',
    compileOutput: "main.cpp:7:5: error: 'gitline' was not declared in this scope; did you mean 'getline'?\nmain.cpp:8:5: error: expected ';' before 'return'",
  } as Parameters<typeof collectCompilerDiagnostics>[0], code);

  it('highlights the whole wrong word and the exact insertion point', () => {
    expect(diagnostics.map((item) => [item.id, item.range?.line, item.range?.from, item.range?.to])).toContainEqual(['misspelled_std_name', 7, 5, 12]);
    expect(diagnostics.map((item) => [item.id, item.range?.line, item.range?.from, item.range?.to])).toContainEqual(['missing_semicolon', 7, 26, 26]);
  });

  it('names both mistakes and shows the finished line', () => {
    const message = formatDiagnosticsMessage(diagnostics, code);
    expect(message).toContain('غيّر الحرف `i` إلى `e`');
    expect(message).toContain('اكتب `;` مباشرة بعد `)`');
    expect(message).toContain('السطر بعد الإصلاح: `getline(cin,fullName);`');
  });
});

