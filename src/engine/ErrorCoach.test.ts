import { describe, expect, it } from 'vitest';
import { answerCodeQuestion, answerConceptQuestion, coachError, confirmedFixInstruction, detectTriangleMistake, diffOutput, errorDictionary, inspectCode, parseCompilerErrors, recoverBrokenCoutProgram, reviewWholeCode } from './ErrorCoach';
import { codeRangeToOffsets } from './ranges';
import type { ExecutionResult } from '../types/scene';

const failed = (compileOutput: string): ExecutionResult => ({ ok: false, stdout: '', stderr: '', compileOutput, exitCode: 1, timedOut: false, durationMs: 1 });
const program = (statement: string) => `#include <iostream>\nusing namespace std;\n\nint main() {\n${statement}\n    return 0;\n}\n`;
const sentenceCount = (message: string) => message.split(/[.!؟]+/).filter((part) => part.trim()).length;
const applyFix = (code: string, line: number, from: number, to: number, fix: string) => {
  const lines = code.split('\n');
  const source = lines[line - 1] ?? '';
  lines[line - 1] = `${source.slice(0, from - 1)}${fix}${source.slice(to - 1)}`;
  return lines.join('\n');
};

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

  it('marks the actual statement ending, before trailing spaces or a comment, with a zero-width range', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl   // اطبع الرسالة\n    return 0;\n}\n';
    const [error] = parseCompilerErrors(failed("main.cpp:6:5: error: expected ';' before 'return'"), code);
    const statement = code.split('\n')[4].split('//')[0].trimEnd();

    expect(error.error_id).toBe('missing_semicolon');
    expect(error.highlight).toMatchObject({ line: 5, from: statement.length + 1, to: statement.length + 1 });
  });

  it('does not prescribe a semicolon when the line already has one before a stray operator', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو" <;\n    return 0;\n}\n';
    const [error] = parseCompilerErrors(failed('main.cpp:5:25: error: expected primary-expression before \';\' token\n 5 | cout << "عمرو" <;\n | ^'), code);
    expect(error.error_id).toBe('stray_stream_operator');
    expect(error.suggested_fix).toBe('');
  });

  it('deletes a stray empty literal ending in a colon after a complete cout statement', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو";\n    "":\n    return 0;\n}\n';
    const result = failed("main.cpp:6:8: error: expected ';' before ':' token");
    const [error] = parseCompilerErrors(result, code);

    expect(error.error_id).toBe('stray_string_literal');
    expect(error.highlight).toMatchObject({ line: 6, endLine: 7 });
    expect(error.guidance).toContain('احذف السطر 6 كاملاً');
    expect(error.guidance).toContain('السطر السابق مكتمل');
    expect(error.guidance).not.toContain('ليست إصلاحاً مؤكداً');
    expect(confirmedFixInstruction(code, error)).toContain('حذف السطر 6 كاملاً');

    const offsets = codeRangeToOffsets(code, error.highlight)!;
    const fixed = `${code.slice(0, offsets.from)}${error.suggested_fix}${code.slice(offsets.to)}`;
    expect(fixed).toContain('    cout << "عمرو";\n    return 0;');
    expect(fixed).not.toContain('"":');
    expect(inspectCode(fixed)).toEqual([]);
    expect(reviewWholeCode(code, result)).toContain('احذف السطر 6 كاملاً');
  });

  it('recognizes a missing << before endl instead of adding a semicolon', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو" endl;\n    return 0;\n}\n';
    const [error] = parseCompilerErrors(failed("main.cpp:5:23: error: expected ';' before 'endl'"), code);
    const insertion = code.split('\n')[4].indexOf('endl') + 1;
    expect(error.error_id).toBe('missing_stream_operator');
    expect(error.suggested_fix).toBe('<< ');
    expect(error.highlight).toMatchObject({ line: 5, from: insertion, to: insertion });
  });

  it('certifies replacing only the single stream operator with two brackets', () => {
    const sourceLine = '    cout < "مرحبا" << endl;';
    const code = program(sourceLine);
    const result = failed("main.cpp:5:5: error: no match for 'operator<' (operand types are 'std::basic_ostream<char>' and 'const char*')");
    const [error] = parseCompilerErrors(result, code);
    const column = sourceLine.indexOf('<') + 1;

    expect(error.error_id).toBe('single_stream_operator');
    expect(error.highlight).toMatchObject({ line: 5, from: column, to: column + 1 });
    expect(error.suggested_fix).toBe('<<');
    expect(confirmedFixInstruction(code, error)).toContain('استبدال');
    const fixed = applyFix(code, 5, error.highlight.from, error.highlight.to, error.suggested_fix);
    expect(fixed).toContain('cout << "مرحبا" << endl;');
    expect(inspectCode(fixed)).toEqual([]);
  });

  it('withholds certification from a generic dictionary replacement', () => {
    const code = 'int main() {\n    return 0;\n}\n';
    const [error] = parseCompilerErrors(failed('main.cpp:1:1: error: iostream: No such file or directory'), code);

    expect(error.error_id).toBe('missing_iostream');
    expect(error.fix_instruction).toBeUndefined();
    expect(confirmedFixInstruction(code, error)).toBeNull();
  });

  it('identifies a stream operator with no value before the semicolon', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << ;\n    return 0;\n}\n';
    const [error] = parseCompilerErrors(failed('main.cpp:5:15: error: expected primary-expression before \';\' token'), code);
    expect(error.error_id).toBe('stream_without_value');
  });

  it('does not mistake a doubled trailing stream for a missing semicolon', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو" <<;;\n    return 0;\n}\n';
    const [error] = parseCompilerErrors(failed('main.cpp:5:25: error: expected primary-expression before \';\' token'), code);
    expect(error.error_id).toBe('stream_without_value');
    expect(error.suggested_fix).toBe('');
  });

  it('flags a stream operator without a value even before the student runs', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو" <<;;\n    return 0;\n}\n';
    expect(inspectCode(code).some((finding) => finding.id === 'stream_without_value')).toBe(true);
  });

  it.each(['<;', '<;;'])('points to the actual stray < in %s and never adds another semicolon', (ending) => {
    const sourceLine = `    cout<<"مرحبا"${ending}`;
    const code = program(sourceLine);
    const strayIndex = sourceLine.lastIndexOf('<');
    const result = failed("main.cpp.cpp:5:25: error: expected primary-expression before ';' token");

    const [error] = parseCompilerErrors(result, code);
    expect(error.error_id).toBe('stray_stream_operator');
    expect(error.highlight).toMatchObject({ line: 5, from: strayIndex + 1, to: strayIndex + 2 });
    expect(error.suggested_fix).toBe('');
    expect(inspectCode(code).find((finding) => finding.id === 'stray_stream_operator')?.column).toBe(strayIndex + 1);

    const message = answerCodeQuestion('ما الخطأ؟', code, result)?.message ?? '';
    expect(message).toContain('السطر 5');
    expect(message).toContain('<');
    expect(message).not.toContain('فاصلة منقوطة');
    expect(sentenceCount(message)).toBeLessThanOrEqual(2);
  });

  it('uses the compiler source excerpt when the caller has no separate code snapshot', () => {
    const result = failed([
      "main.cpp.cpp:5:25: error: expected primary-expression before ';' token",
      '    5 |     cout << "مرحبا" <;;',
      '      |                         ^',
    ].join('\n'));
    const [error] = parseCompilerErrors(result);
    const excerpt = '    cout << "مرحبا" <;;';

    expect(error.error_id).toBe('stray_stream_operator');
    expect(error.highlight).toMatchObject({ line: 5, from: excerpt.lastIndexOf('<') + 1, to: excerpt.lastIndexOf('<') + 2 });
  });

  it('distinguishes a doubled stream without a value and highlights the two brackets', () => {
    const sourceLine = '    cout<<"مرحبا"<<;';
    const code = program(sourceLine);
    const streamIndex = sourceLine.lastIndexOf('<<');
    const result = failed("main.cpp.cpp:5:24: error: expected primary-expression before ';' token");

    const [error] = parseCompilerErrors(result, code);
    expect(error.error_id).toBe('stream_without_value');
    expect(error.highlight).toMatchObject({ line: 5, from: streamIndex + 1, to: streamIndex + 3 });
    expect(error.suggested_fix).toBe('');
    expect(inspectCode(code).find((finding) => finding.id === 'stream_without_value')?.column).toBe(streamIndex + 1);
    expect(answerCodeQuestion('لماذا لا يعمل؟', code, result)?.message).toContain('<<');
  });

  it('coaches a missing stream before endl instead of a semicolon', () => {
    const sourceLine = '    cout<<"مرحبا" endl;';
    const code = program(sourceLine);
    const endlIndex = sourceLine.indexOf('endl');
    const result = failed("main.cpp.cpp:5:22: error: expected ';' before 'endl'");

    const [error] = parseCompilerErrors(result, code);
    expect(error.error_id).toBe('missing_stream_operator');
    expect(error.highlight).toMatchObject({ line: 5, from: endlIndex + 1, to: endlIndex + 1 });
    expect(applyFix(code, 5, error.highlight.from, error.highlight.to, error.suggested_fix)).toContain('cout<<"مرحبا" << endl;');
    expect(inspectCode(code).find((finding) => finding.id === 'missing_stream_operator')?.column).toBe(endlIndex + 1);

    const message = answerCodeQuestion('الفاصلة موجودة، ما الخطأ؟', code, result)?.message ?? '';
    expect(message).toContain('<< endl');
    expect(message).not.toContain('أضف ;');
    expect(sentenceCount(message)).toBeLessThanOrEqual(2);
  });

  it('replaces the statement-ending semicolon when endl was written as a separate statement', () => {
    const sourceLine = '    cout<<"مرحبا"; endl;';
    const code = program(sourceLine);
    const semicolonIndex = sourceLine.indexOf(';');
    const result = failed('main.cpp.cpp:5:28: error: statement cannot resolve address of overloaded function');

    const [error] = parseCompilerErrors(result, code);
    expect(error.error_id).toBe('missing_stream_operator');
    expect(error.highlight).toMatchObject({ line: 5, from: semicolonIndex + 1, to: semicolonIndex + 2 });
    expect(error.suggested_fix).toBe('<<');
    expect(applyFix(code, 5, error.highlight.from, error.highlight.to, error.suggested_fix)).toContain('cout<<"مرحبا"<< endl;');
    expect(inspectCode(code).find((finding) => finding.id === 'missing_stream_operator')?.column).toBe(semicolonIndex + 1);

    const message = answerCodeQuestion('لماذا لا يعمل endl؟', code, result)?.message ?? '';
    expect(message).toContain('السطر 5');
    expect(message).toMatch(/ليست|ليس/);
    expect(message).toContain('مستقلاً');
    expect(message).toContain('استبدل ; قبل endl بـ <<');
    expect(sentenceCount(message)).toBeLessThanOrEqual(2);
  });

  it('keeps quote insertion deterministic and on UTF-16 columns before << or ;', () => {
    for (const suffix of [' << endl;', ';']) {
      const sourceLine = `    cout << "👋 مرحبا${suffix}`;
      const code = program(sourceLine);
      const contentStart = sourceLine.indexOf('"') + 1;
      const contentEnd = sourceLine.indexOf(suffix);
      const rawContent = sourceLine.slice(contentStart, contentEnd);
      const insertionIndex = contentStart + rawContent.trimEnd().length;
      const result = failed('main.cpp.cpp:5:13: error: missing terminating " character');

      const [first] = parseCompilerErrors(result, code);
      const [second] = parseCompilerErrors(result, code);
      expect(first).toEqual(second);
      expect(first.error_id).toBe('unterminated_string');
      expect(first.highlight).toMatchObject({ line: 5, from: insertionIndex + 1, to: insertionIndex + 1 });
      const fixed = applyFix(code, 5, first.highlight.from, first.highlight.to, first.suggested_fix);
      expect(fixed).toContain(`"👋 مرحبا"${suffix}`);
      expect(fixed).not.toContain('�');
    }
  });

  it('does not let an unterminated string hide a more specific compiler identifier error', () => {
    const code = program('    Cout << "مرحبا << endl;');
    const result = failed("main.cpp.cpp:5:5: error: 'Cout' was not declared in this scope");
    const [error] = parseCompilerErrors(result, code);

    expect(error.error_id).toBe('cout_not_declared');
    expect(answerCodeQuestion('ما الخطأ؟', code, result)?.message).toContain('Cout');
  });

  it('locates capitalized Cout, Endl and Cin in static findings and answers', () => {
    const code = program('    Cout << "مرحبا" << Endl;\n    Cin >> name;');
    const findings = inspectCode(code);
    expect(findings.find((finding) => finding.id === 'cout_not_declared')).toMatchObject({ line: 5, column: 5 });
    expect(findings.find((finding) => finding.id === 'endl_not_declared')).toMatchObject({ line: 5, column: code.split('\n')[4].indexOf('Endl') + 1 });
    expect(findings.find((finding) => finding.id === 'cin_not_declared')).toMatchObject({ line: 6, column: 5 });

    const answer = answerCodeQuestion('ما الخطأ؟', code, failed("main.cpp.cpp:5:24: error: 'Endl' was not declared in this scope"));
    expect(answer?.message).toContain('السطر 5');
    expect(answer?.message).toContain('Endl');
    expect(answer?.message).toContain('endl');
  });

  it('reports unmatched braces and parentheses with their actual symbols', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main( {\n    cout << "مرحبا" << endl;\n    return 0;\n';
    const ids = inspectCode(code).map((finding) => finding.id);
    expect(ids).toEqual(expect.arrayContaining(['missing_closing_brace', 'missing_closing_paren']));

    const parenAnswer = answerCodeQuestion('أين القوس الناقص؟', code, failed("main.cpp.cpp:5:1: error: expected ')' before 'cout'"));
    expect(parenAnswer?.message).toContain('(');
    expect(parenAnswer?.message).toContain(')');
    expect(sentenceCount(parenAnswer?.message ?? '')).toBeLessThanOrEqual(2);
  });

  it('coaches the highlighted source line rather than the compiler follow-up line', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl\n    return 0;\n}\n';
    const [error] = parseCompilerErrors(failed("main.cpp:6:5: error: expected ';' before 'return'"), code);
    const feedback = coachError(error, 1);

    expect(error.line).toBe(6);
    expect(error.highlight.line).toBe(5);
    expect(feedback.message).toContain('السطر 5');
    expect(feedback.message).not.toContain('السطر 6');
  });

  it('finds syntax mistakes statically without executing code', () => {
    const ids = inspectCode('int main() {\n Cout < "مرحبا"\n}').map((finding) => finding.id);
    expect(ids).toEqual(expect.arrayContaining(['missing_iostream', 'missing_namespace_std', 'cout_not_declared', 'single_stream_operator', 'missing_semicolon']));
  });

  it('rebuilds the complete corrupted cout statement and deletes its stray line', () => {
    const code = program('    cout << ;"::""علي\n     ""<< endl;:');
    const expected = program('    cout <<"علي" << endl;');
    const repair = recoverBrokenCoutProgram(code);

    expect(repair).not.toBeNull();
    expect(repair?.fixedCode).toBe(expected);
    expect(repair?.fixRange).toMatchObject({ line: 5, from: 1, endLine: 6 });
    expect(repair?.required).toContain('احذف السطر 6 كاملاً');
    expect(repair?.required).toContain('cout <<"علي" << endl;');
    expect(reviewWholeCode(code)).toContain('احذف السطر 6 كاملاً');
    expect(inspectCode(repair!.fixedCode)).toEqual([]);

    const offsets = codeRangeToOffsets(code, repair!.fixRange)!;
    const applied = `${code.slice(0, offsets.from)}${repair!.fix}${code.slice(offsets.to)}`;
    expect(applied).toBe(expected);
    expect(recoverBrokenCoutProgram(expected)).toBeNull();
  });

  it('keeps every compiler diagnostic and lists all affected lines without a review announcement', () => {
    const result = failed(Array.from({ length: 5 }, (_, index) =>
      `main.cpp:${index + 1}:1: error: independent failure ${index + 1}`).join('\n'));
    const code = 'int main() {\n    return 0;\n}\n';
    const errors = parseCompilerErrors(result, code);
    const review = reviewWholeCode(code, result);

    expect(errors).toHaveLength(5);
    for (let line = 1; line <= 5; line += 1) expect(review).toContain(`السطر ${line}`);
    expect(review).toContain('**المواضع التي تحتاج إصلاحاً:**');
    expect(review).not.toContain('قرأت الكود');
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

describe('answerCodeQuestion', () => {
  it('locates the missing quote before << endl instead of suggesting a semicolon', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا << endl;\n    return 0;\n}\n';
    const result = failed([
      "main.cpp:5:20: error: expected ';' before '<<'",
      'main.cpp:5:13: error: missing terminating " character',
    ].join('\n'));
    const answer = answerCodeQuestion('ما الخطأ؟ لا ألاحظ شيئًا', code, result);
    const message = answer?.message ?? '';
    const sourceLine = code.split('\n')[4];
    const insertionColumn = sourceLine.indexOf('<< endl');

    expect(message).toMatch(/علامة (?:التنصيص|تنصيص)/);
    expect(message).toContain('مرحبا');
    expect(message).toContain('السطر 5');
    expect(message).toContain('<< endl');
    expect(message).not.toMatch(/فاصلة منقوطة|أضف\s*;/);
    expect(answer?.highlight).toMatchObject({ line: 5, from: insertionColumn, to: insertionColumn });
  });

  it('identifies the first cout and line when two printed lines are glued together', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "أهلا";\n    cout << "بك" << endl;\n    return 0;\n}\n';
    const result: ExecutionResult = { ok: true, stdout: 'أهلابك\n', stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1 };
    const answer = answerCodeQuestion('لماذا يظهر السطران ملتصقين؟', code, result);
    const message = answer?.message ?? '';

    expect(message).toContain('<< endl');
    expect(message).toMatch(/أول\s+(?:أمر\s+)?cout/);
    expect(message).toContain('السطر 5');
    expect(answer?.highlight?.line).toBe(5);
  });

  it('answers a simple code question directly rather than with a generic preface', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl\n    return 0;\n}\n';
    const answer = answerCodeQuestion('ما الخطأ؟', code, failed("main.cpp:6:5: error: expected ';' before 'return'"));
    const message = answer?.message ?? '';

    expect(message).toContain('فاصلة منقوطة');
    expect(message).toContain('السطر 5');
    expect(message).not.toContain('سؤالك يستحق الفضول');
  });

  it('leaves questions outside the current code unanswered instead of inventing a generic answer', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';
    expect(answerCodeQuestion('ما أفضل وصفة للغداء؟', code)).toBeNull();
  });

  it('explains which screen cout refers to instead of refusing a follow-up question', () => {
    const answer = answerConceptQuestion('أي شاشة تقصد؟');
    expect(answer?.message).toContain('شاشة النتيجة');
    expect(answer?.message).toContain('cout');
    expect(answer?.message).not.toContain('دعنا نبقى داخل برنامجك');
  });
});
