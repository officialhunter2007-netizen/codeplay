import { describe, expect, it } from 'vitest';
import { buildHiddenPlan, revealHiddenFix } from '../../server/hiddenFixer';
import { explainWithModel } from '../../server/modelExplainer';
import { modelProfiles } from '../../server/modelProfiles';
import { summarizeQualityEvents } from '../../server/quality';
import { executeSandbox } from '../../server/interactiveRunner';

const wrap = (line: string) => `#include <iostream>\nusing namespace std;\n\nint main() {\n    ${line}\n    return 0;\n}`;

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
  }, 20_000);

  it('fails closed when no candidate can be compiled', async () => {
    const response = await buildHiddenPlan({ code: wrap('cout << age;') });
    expect(response.accepted).toBe(false);
    expect(response.source).toBe('fallback');
  });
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
