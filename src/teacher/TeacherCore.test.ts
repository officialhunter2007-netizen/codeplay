import { describe, expect, it } from 'vitest';
import { lexicalFindings, lexCpp } from './Lexer';
import { inspectArabicSource } from './ArabicGuard';
import { inspectCodeV2 } from './StaticAnalysis';
import { classifyCompilerMessage, collectCompilerDiagnostics, sanitizeCompilerOutput } from './DiagnosticsCollector';
import { decideTeacher, safeDecideTeacher } from './TeacherDecision';
import { reviewWholeCode } from '../engine/ErrorCoach';
import { classifyRuntime } from './RuntimeClassifier';
import { levelFor } from './LevelPolicy';
import { literalGuard, validateModelExplanation } from './ModelExplainer';
import { formatHiddenPlanMessage, planHighlightRanges } from './HiddenPlanMessage';
import { createTeachingPlan } from './TeachingPlan';
import { applyCodeFix, literalsPreserved, validateFixShape } from './FixValidation';
import { WorkQueue } from '../../server/WorkQueue';
import { redactTelemetryEvent } from '../engine/telemetry';
import type { ExecutionResult } from '../types/scene';

const wrap = (line: string) => `#include <iostream>\nusing namespace std;\n\nint main() {\n    ${line}\n    return 0;\n}`;
const failed = (compileOutput: string, overrides: Partial<ExecutionResult> = {}): ExecutionResult => ({
  ok: false, stdout: '', stderr: '', compileOutput, exitCode: 1, timedOut: false, durationMs: 1, ...overrides,
});

describe('C++ lexer', () => {
  it('accepts valid strings, escaped quotes, comments and raw strings', () => {
    const code = [
      '#include <iostream>', 'using namespace std;', 'int main() {',
      ' cout << "a\\\"b" << ";" << R"(raw "text")";',
      ' // "not code"',
      ' /* multi\n "comment"\n */',
      ' return 0;', '}',
    ].join('\n');
    expect(lexicalFindings(code)).toEqual([]);
    expect(inspectCodeV2(code)).toEqual([]);
  });

  it('accepts backslash-newline continuation without fake unterminated strings', () => {
    expect(lexicalFindings(wrap('cout << "مرحبا\\\nبكم";'))).toEqual([]);
  });

  it('finds the middle stray quote with the full range and a quote-only repair', () => {
    const code = wrap('cout << "عم"رو";;');
    const finding = lexicalFindings(code).find((item) => item.id === 'stray_quote_inside_string');
    expect(finding).toBeDefined();
    expect(finding?.confidence).toBe('high');
    expect(finding?.range).toEqual({ line: 5, from: 13, to: 20 });
    expect(finding?.candidateFix?.replacement).toBe('"عمرو"');
  });

  it('distinguishes missing opening and closing quotes', () => {
    expect(lexicalFindings(wrap('cout << "مرحبا;')).some((item) => item.id === 'unterminated_string')).toBe(true);
    expect(lexicalFindings(wrap('cout << مرحبا";')).some((item) => item.params?.side === 'opening')).toBe(true);
  });

  it('does not mistake a semicolon inside a valid string for a statement terminator', () => {
    expect(lexicalFindings(wrap('cout << ";"')).some((item) => item.id === 'missing_semicolon')).toBe(true);
  });
});

describe('ArabicGuard', () => {
  it('detects Arabic punctuation, digits and invisible characters with exact ranges', () => {
    const findings = inspectArabicSource(wrap('cout << "مرحبا"؛\u200f'));
    expect(findings.some((item) => item.id === 'arabic_semicolon')).toBe(true);
    expect(findings.some((item) => item.id === 'invisible_char')).toBe(true);
    expect(findings.find((item) => item.id === 'arabic_semicolon')?.candidateFix?.replacement).toBe(';');
  });

  it('does not flag valid Arabic text inside a string', () => {
    expect(inspectArabicSource(wrap('cout << "عمرو ٣ ؛ ،";'))).toEqual([]);
  });
});

describe('compiler diagnostics', () => {
  it('removes chmod and template notes and decodes UCN messages', () => {
    const raw = 'main.cpp.cpp:5:19: error: expected \';\' before \'\\U00000631\\U00000648\'\n/usr/include/c++/x:1:1: error: noise\nchmod: cannot access \'a.out\'';
    const clean = sanitizeCompilerOutput(raw);
    expect(clean.text).not.toContain('chmod');
    expect(clean.text).not.toContain('/usr/include');
    expect(clean.text).toContain('رو');
    expect(clean.diagnostics).toHaveLength(1);
  });

  it('classifies cot as a misspelling without confusing age, Endl or Cin', () => {
    expect(classifyCompilerMessage("main.cpp:5:5: error: 'cot' was not declared in this scope", wrap('cot << "مرحبا";'), 5).id).toBe('misspelled_std_name');
    expect(classifyCompilerMessage("main.cpp:5:11: error: 'age' was not declared in this scope", wrap('cout << age;'), 5).id).toBe('undeclared_variable');
    expect(classifyCompilerMessage("main.cpp:5:23: error: 'Endl' was not declared in this scope", wrap('cout << "مرحبا" << Endl;'), 5).id).toBe('endl_not_declared');
    expect(classifyCompilerMessage("main.cpp:5:9: error: 'Cin' was not declared in this scope", wrap('int x; Cin >> x;'), 5).id).toBe('cin_not_declared');
  });

  it('classifies >> as one wrong stream direction diagnostic', () => {
    const code = wrap('cout >> "مرحبا";');
    const raw = 'main.cpp:5:10: error: no match for \'operator>>\' (operand types are \'std::ostream\' and \'const char [11]\')\n/usr/include/x:1:1: error: child noise';
    const diagnostics = collectCompilerDiagnostics(failed(raw), code);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].id).toBe('wrong_stream_direction');
  });
});

describe('TeacherDecision', () => {
  it('selects the lexical root and preserves the full reference highlight', () => {
    const decision = decideTeacher({ code: wrap('cout << "عم"رو";;'), result: failed('main.cpp:5:23: error: missing terminating " character') });
    expect(decision.root?.id).toBe('stray_quote_inside_string');
    expect(decision.highlights[0]).toEqual({ line: 5, from: 13, to: 20 });
    expect(decision.telemetry.error_ids).toContain('stray_quote_inside_string');
    expect(decision.othersMayExist).toBe(false);
  });

  it('classifies runtime failures without inventing a source line 1', () => {
    const decision = decideTeacher({ code: wrap('int a=1,b=0; cout << a/b;'), result: failed('', { stderr: 'Floating point exception', exitCode: 136 }) });
    expect(decision.root?.id).toBe('runtime_div_zero');
    expect(decision.root?.line).toBeNull();
    expect(decision.telemetry.unclassified_count).toBe(0);
  });

  it('uses runtime classification only after real execution failure', () => {
    expect(classifyRuntime(failed('', { timedOut: true, signal: 'SIGKILL', exitCode: null }))[0].id).toBe('runtime_infinite_loop');
  });

  it('highlights the misspelled Cout token in the v2 root diagnostic', () => {
    const code = wrap('Cout << "مرحبا";');
    const decision = decideTeacher({ code, result: failed('main.cpp:5:5: error: Cout was not declared in this scope') });
    expect(decision.root?.id).toBe('cout_not_declared');
    expect(decision.highlights[0]).toEqual({ line: 5, from: 5, to: 9 });
  });

  it('falls back to a non-empty legacy diagnostic if the new path throws', () => {
    const code = wrap('cout << "عم"رو";;');
    const result = failed('main.cpp:5:23: error: missing terminating " character');
    expect(safeDecideTeacher({ code, result }, () => { throw new Error('simulated v2 failure'); })).toBeNull();
    expect(reviewWholeCode(code, result).trim().length).toBeGreaterThan(0);
  });

  it('applies level policy and does not skip more than one level with history', () => {
    expect(levelFor({ positionStreak: 1 })).toBe(1);
    expect(levelFor({ positionStreak: 2 })).toBe(2);
    expect(levelFor({ positionStreak: 3 })).toBe(3);
    expect(levelFor({ positionStreak: 1, helpClicks: 2, previousLevel: 1 })).toBe(2);
  });
});

describe('hidden plan messaging', () => {
  const baseIssues = [
    { id: 'stray_quote_inside_string', group: 'stray_quote_inside_string', cls: 'lexical' as const, ranges: [{ line: 9, from: 13, to: 20 }], token: 'رو', hasFix: true },
    { id: 'cout_not_declared', group: 'cout_not_declared', cls: 'names' as const, ranges: [{ line: 5, from: 5, to: 9 }], token: 'Cout', hasFix: true },
    { id: 'misspelled_std_name', group: 'misspelled_std_name', cls: 'names' as const, ranges: [{ line: 6, from: 5, to: 8 }], token: 'cot', hasFix: true },
    { id: 'wrong_stream_direction', group: 'wrong_stream_direction', cls: 'stream' as const, ranges: [{ line: 7, from: 10, to: 12 }], token: '>>', hasFix: true },
    { id: 'missing_semicolon', group: 'missing_semicolon', cls: 'stream' as const, ranges: [{ line: 8, from: 19, to: 19 }], token: '', hasFix: true },
  ];

  it('reports the real count, one/two-batch explanation, all highlights, and progress after a fix', () => {
    const plan = { issues: baseIssues, batch: [0, 1], totalCount: 5, round: 1 };
    const message = formatHiddenPlanMessage(plan);
    expect(message).toContain('وجدت 5 مواضع');
    expect(message).toContain('لنبدأ بموضعين');
    expect(message.indexOf('السطر 5')).toBeLessThan(message.indexOf('السطر 9'));
    expect(message).not.toContain('السطر 6');
    expect(message.endsWith('أصلحهما ثم شغّل.')).toBe(true);
    const ranges = planHighlightRanges(plan);
    expect(ranges).toHaveLength(5);
    expect(ranges.filter((range) => range.style === 'glow')).toHaveLength(2);
    expect(ranges.filter((range) => range.style === 'soft')).toHaveLength(3);
    const next = { issues: baseIssues.filter((issue) => issue.id !== 'cout_not_declared'), batch: [0, 1], totalCount: 4, round: 2 };
    const progress = formatHiddenPlanMessage(next, baseIssues);
    expect(progress).toContain('أصلحت كلمة Cout في السطر 5');
    expect(progress).toContain('بقي 4 مواضع');
    expect(progress).toContain('السطر 6');
    expect(progress.endsWith('أصلحهما ثم شغّل.')).toBe(true);
  });

  it.each(Array.from({ length: 20 }, (_, index) => index + 1))('formats counts and action verb consistently for %i issues', (count) => {
    const issues = Array.from({ length: count }, (_, index) => ({
      id: `issue_${index}`,
      group: `issue_${index}`,
      cls: 'types' as const,
      ranges: [{ line: count - index, from: 1, to: 2 }],
      token: '',
      hasFix: true,
    }));
    const expectedCount = count === 1 ? 'موضعاً واحداً يحتاج'
      : count === 2 ? 'موضعين يحتاجان'
        : count <= 10 ? `${count} مواضع تحتاج`
          : `${count} موضعاً تحتاج`;
    for (const level of ['struggling', 'steady', 'flying'] as const) {
      const batchSize = count > 8 ? 1 : level === 'struggling' ? 1 : level === 'steady' ? Math.min(2, count) : Math.min(4, count);
      const verb = batchSize === 1 ? 'أصلحه' : batchSize === 2 ? 'أصلحهما' : 'أصلحها';
      const plan = createTeachingPlan(issues, level);
      const message = formatHiddenPlanMessage(plan);
      expect(plan.totalCount).toBe(count);
      expect(message).toContain(`وجدت ${expectedCount} مراجعة`);
      expect(message.endsWith(`${verb} ثم شغّل.`)).toBe(true);
      if (count > 1) {
        const match = /في السطر (\d+)/g.exec(message);
        expect(match?.[1]).toBe(String(count - batchSize + 1));
      }
    }
  });
});

describe('model and fix guards', () => {
  it('rejects changed literals in every quote form', () => {
    const code = wrap('cout << "عمرو";');
    for (const message of ['"عمر"', '«عمر»', "'عمر'", '`عمر`', '“عمر”']) {
      expect(literalGuard(message, code)).toContain('عمر');
    }
    expect(literalGuard('«عمرو»', code)).toEqual([]);
  });

  it('accepts a correction at a different but valid repair location', () => {
    const code = 'cout << "مرحبا";\n';
    const result = validateModelExplanation({
      schema_version: 1, decision: 'correct_local',
      root: { id: 'missing_iostream', line: 1 },
      message: 'أضف المكتبة في السطر الأول.', evidence: ['compiler'], confidence: 0.9,
    }, { code, level: 2, localCandidate: { id: 'missing_namespace_std', line: 1 } });
    expect(result.ok).toBe(true);
  });

  it('rejects a fabricated line and solution text before level three', () => {
    const result = validateModelExplanation({
      schema_version: 1, decision: 'accept_local', root: { id: 'missing_semicolon', line: 99 },
      message: 'اكتب cout << "مرحبا";', evidence: [], confidence: 1,
    }, { code: wrap('cout << "مرحبا"'), level: 1 });
    expect(result.ok).toBe(false);
  });

  it('applies a fix without changing protected literal contents', () => {
    const code = wrap('cout << "عم"رو";;');
    const range = { line: 5, from: 13, to: 20 };
    const fixed = applyCodeFix(code, range, '"عمرو"');
    expect(fixed).toContain('"عمرو"');
    expect(literalsPreserved(code, fixed!)).toBe(true);
    expect(literalsPreserved(code, applyCodeFix(code, range, '"عمر"')!)).toBe(false);
  });

  it('rejects out-of-range fixes', () => {
    expect(validateFixShape({ code: 'int main(){}', range: { line: 99, from: 1, to: 1 }, replacement: ';' }).ok).toBe(false);
  });
});

describe('bounded verification queue and telemetry', () => {
  it('limits active work and rejects a full queue', async () => {
    const queue = new WorkQueue(1, 1);
    let resolve!: () => void;
    const waiting = new Promise<void>((done) => { resolve = done; });
    const first = queue.run(() => waiting);
    const second = queue.run(async () => 'second');
    await expect(queue.run(async () => 'third')).rejects.toThrow('queue_full');
    resolve();
    await first;
    await second;
    expect(queue.stats.completed).toBe(2);
  });

  it('keeps quality metadata while redacting code and message text', () => {
    const event = redactTelemetryEvent('teacher.message', {
      source: 'run_review', error_ids: ['missing_semicolon'], attempt_number: 2,
      code: 'cout << "secret";', original: 'نص سري', spoken: 'نص سري',
    });
    expect(event.source).toBe('run_review');
    expect(event.error_ids).toEqual(['missing_semicolon']);
    expect(event.code).toBeUndefined();
    expect(event.original).toBeUndefined();
    expect(event.spoken).toBeUndefined();
  });
});
