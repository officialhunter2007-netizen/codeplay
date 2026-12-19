import { describe, expect, it } from 'vitest';
import { buildHiddenPlan, deriveScopeEdits, revealHiddenFix } from '../../server/hiddenFixer';
import { applyCodeFix } from './FixValidation';
import type { ExecutionResult } from '../types/scene';
import { explainWithModel } from '../../server/modelExplainer';
import { modelProfiles } from '../../server/modelProfiles';
import { summarizeQualityEvents } from '../../server/quality';
import { executeSandbox } from '../../server/interactiveRunner';

const wrap = (line: string) => `#include <iostream>\nusing namespace std;\n\nint main() {\n    ${line}\n    return 0;\n}`;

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

function replayEdits(code: string, edits: Array<{ line: number; from: number; to: number; replacement: string; endLine?: number }>): string {
  let current = code;
  for (const edit of [...edits].sort((left, right) => right.line - left.line || right.from - left.from)) {
    const fixed = applyCodeFix(current, edit, edit.replacement);
    if (fixed === null) throw new Error(`edit failed to apply: ${JSON.stringify(edit)}`);
    current = fixed;
  }
  return current;
}

describe('hidden fix plan', () => {
  it('compiles a deterministic candidate and never exposes edits in the plan response', async () => {
    const code = wrap('cout << "عم"رو";;');
    const sandbox = await executeSandbox({ code, language: 'cpp', timeoutMs: 1000, maxFiles: 1 });
    const run = sandbox.runs[0];
    const response = await buildHiddenPlan({
      code,
      result: {
        ok: false, stdout: '', stderr: run?.stderr ?? sandbox.compileStderr ?? '',
        compileOutput: [sandbox.compileStdout, sandbox.compileStderr, sandbox.compileError].filter(Boolean).join('\n'),
        exitCode: 1, timedOut: false, durationMs: 1,
      },
    });
    expect(response.accepted).toBe(true);
    expect(response.planToken).toBeDefined();
    expect(JSON.stringify(response.plan)).not.toContain('replacement');
    expect(JSON.stringify(response.plan)).not.toContain('"عمرو"');
    expect(revealHiddenFix(response.planToken!, 'stray_quote_inside_string', 2, true)).toBeNull();
    expect(revealHiddenFix(response.planToken!, 'stray_quote_inside_string', 3, true)?.replacement).toBe('"عمرو"');
    expect(response.edits).toEqual([{ line: 5, from: 13, to: 20, replacement: '"عمرو"' }]);
    expect(response.correctedCode).toContain('cout << "عمرو";;');
    expect(replayEdits(code, response.edits ?? [])).toBe(response.correctedCode);
    expect(response.corrections?.[0]).toContain('السطر 5 — علامة تنصيص زائدة في منتصف الكلمة');
    expect(response.corrections?.[0]).toContain('اجعلها من `"عم"رو"` إلى `"عمرو"`.');
    expect(response.corrections?.[0]).toContain('احذف علامة التنصيص الزائدة من منتصف الكلمة حتى يصبح النص كلمة واحدة.');
    expect(response.corrections?.[0]).not.toContain('قبل:');
    expect(response.corrections?.[0]).not.toContain('بعد:');
    expect(response.corrections?.[0]).not.toContain('علامة "');
  }, 20_000);

  it('returns precise scoped edits for the five-error multi-issue code that replay onto the original', async () => {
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
    const response = await buildHiddenPlan({ code, result: await failedResultFor(code), studentLevel: 'steady' });
    expect(response.accepted).toBe(true);
    expect(response.plan?.totalCount).toBe(5);
    expect(response.edits).toHaveLength(5);
    expect(replayEdits(code, response.edits ?? [])).toBe(response.correctedCode);
    expect(response.correctedCode).toContain('cout << "عمرو";');
    expect(response.correctedCode).toContain('cout << "سلام";');
    expect(response.corrections).toHaveLength(5);
    expect(response.corrections?.every((correction) => /^السطر \d+ — /.test(correction))).toBe(true);
    const prose = (response.corrections ?? []).join('\n').replace(/`[^`]*`/g, '');
    expect(prose).not.toContain('"');
    expect(prose).not.toContain(';');
  }, 20_000);

  it('derives edits against the original document when multi-round coordinates shift', () => {
    const original = wrap('cout << "عم"رو";;');
    const finalCode = `#include <iostream>\nusing namespace std;\nint main() {\n\n    cout << "عمرو";;\n    return 0;\n}`;
    const edits = deriveScopeEdits(original, finalCode);
    expect(edits.length).toBeGreaterThanOrEqual(2);
    expect(replayEdits(original, edits)).toBe(finalCode);
    expect(edits.every((edit) => edit.line >= 1 && edit.line <= original.split('\n').length)).toBe(true);
    expect(edits.some((edit) => edit.endLine !== undefined || edit.to > edit.from)).toBe(true);
  });

  it('fails closed when no candidate can be compiled', async () => {
    const response = await buildHiddenPlan({ code: wrap('cout << age;') });
    expect(response.accepted).toBe(false);
    expect(response.source).toBe('fallback');
  });
});

describe('hidden fix normalization and deterministic extensions', () => {
  it('normalizes inclusive and off-by-one model ranges without touching Arabic literals', async () => {
    const code = `#include <iostream>
using namespace std;

int main() {
int x = "مرحبا";
    cout << x;
    return 0;
}`;
    const response = await buildHiddenPlan({ code, result: await failedResultFor(code) }, [
      { line: 5, from: 1, to: 3, replacement: 'const char*', errorId: 'type_mismatch' },
    ]);
    expect(response.accepted).toBe(true);
    expect(response.correctedCode).toContain('const char* x = "مرحبا";');
  }, 20_000);

  it('repairs multiline strings, invalid subscripts, and assignment conditions deterministically', async () => {
    const multiline = `#include <iostream>
using namespace std;

int main() {
    cout << "مرحبا
بكم";
    return 0;
}`;
    const multilinePlan = await buildHiddenPlan({ code: multiline, result: await failedResultFor(multiline) });
    expect(multilinePlan.accepted).toBe(true);
    expect(multilinePlan.correctedCode).toContain('"مرحبا\\nبكم"');

    const subscript = `#include <iostream>
#include <string>
using namespace std;
int main(){ string s="abc"; cout << s["x"]; return 0; }`;
    const subscriptPlan = await buildHiddenPlan({ code: subscript, result: await failedResultFor(subscript) });
    expect(subscriptPlan.accepted).toBe(true);
    expect(subscriptPlan.correctedCode).toContain('s[\'x\']');
    expect(subscriptPlan.correctedCode).toContain('"abc"');

    const assignment = wrap('int x = 0; if (x = 1) cout << "نعم";');
    const assignmentPlan = await buildHiddenPlan({ code: assignment }, []);
    expect(assignmentPlan.accepted).toBe(true);
    expect(assignmentPlan.correctedCode).toContain('if (x == 1)');
  }, 30_000);

  it('merges deterministic fixes for uncovered diagnostics with model edits', async () => {
    const code = `#include <iostream>
using namespace std;

int main() {
cout << "أ" endl;
int x = "ب";
cot << "ج";
    return 0;
}`;
    const response = await buildHiddenPlan({ code, result: await failedResultFor(code) }, [
      { line: 6, from: 1, to: 3, replacement: 'const char*', errorId: 'type_mismatch' },
    ]);
    expect(response.accepted).toBe(true);
    expect(response.correctedCode).toContain('const char* x = "ب";');
    expect(response.correctedCode).toContain('cout << "أ" << endl;');
    expect(response.correctedCode).toContain('cout << "ج";');
  }, 20_000);

  it('still fails closed when a model edit changes a literal with no deterministic replacement', async () => {
    const code = wrap('cout << "عمرو";');
    const line = code.split('\n')[4];
    const from = line.indexOf('"') + 1;
    const to = line.lastIndexOf('"') + 2;
    const response = await buildHiddenPlan({ code }, [
      { line: 5, from, to, replacement: '"عمر"' },
    ]);
    expect(response.accepted).toBe(false);
    expect(response.reasons).toContain('literal_changed');
  }, 20_000);
});

describe('model explainer and profiles', () => {
  it('does not send disabled thinking to Sonnet profile', () => {
    expect(modelProfiles.sonnet.thinking?.type).not.toBe('disabled');
    expect(modelProfiles.sonnet.maxTokens).toBeGreaterThan(700);
  });

  it('accepts a guarded model response and reports usage', async () => {
    const code = wrap('cout << "مرحبا"');
    const result = await explainWithModel({ code, level: 2 }, async () => ({
      text: JSON.stringify({ schema_version: 1, decision: 'correct_local', root: { id: 'missing_semicolon', line: 5 }, message: 'السطر 5 يحتاج فاصلة منقوطة في نهايته.', evidence: ['compiler:5'], confidence: 0.9 }),
      inputTokens: 100, outputTokens: 20, durationMs: 50,
    }));
    expect(result.source).toBe('model_verified');
    expect(result.usage.input).toBe(100);
  });

  it('falls back when a model changes a literal', async () => {
    const code = wrap('cout << "عمرو";');
    const result = await explainWithModel({ code, level: 1 }, async () => ({
      text: JSON.stringify({ schema_version: 1, decision: 'correct_local', root: { id: 'unterminated_string', line: 5 }, message: 'غيّر «عمر»', evidence: [], confidence: 0.8 }),
      inputTokens: 10, outputTokens: 10, durationMs: 5,
    }));
    expect(result.source).toBe('fallback');
    expect(result.reasons.some((reason) => reason.startsWith('literal_changed'))).toBe(true);
  });
});

describe('anonymous quality aggregation', () => {
  it('counts source and unclassified metrics without message bodies', () => {
    const result = summarizeQualityEvents([
      { type: 'teacher.message', data: { source: 'run_review', original: 'secret', spoken: 'secret' } },
      { type: 'run.result', data: { ok: false, errors: [{ id: 'unclassified_error' }, { id: 'missing_semicolon' }] } },
      { type: 'teacher.fix_declined', data: {} },
    ]);
    expect(result.sources.run_review).toBe(1);
    expect(result.unclassified).toBe(1);
    expect(result.fixDeclined).toBe(1);
  });
});
