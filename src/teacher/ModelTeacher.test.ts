import { describe, expect, it } from 'vitest';
import { driveModelTeacher } from '../../server/modelTeacher';
import { buildModelChallengeBrief } from '../engine/modelTeacher';
import { firstWordChallenge } from '../packs/cpp/scenes/firstWord';
import type { ModelRequester } from '../../server/modelProfiles';

const requester = (text: string): ModelRequester => async () => ({ text, inputTokens: 100, outputTokens: 50, durationMs: 12 });

describe('model-only teacher driver', () => {
  it('parses free teacher message, clamps actions and converts complete to complete_lesson', async () => {
    const call = requester(JSON.stringify({
      message: 'أهلاً! اقرأ السطر الخامس ثم عدّله.',
      emotion: 'proud',
      complete: true,
      actions: [
        { type: 'highlight_range', range: { line: 5, from: 5, to: 9 } },
        { type: 'spotlight', target: 'run_button' },
        { type: 'unknown_tool', x: 1 },
        { type: 'set_stage', value: 2, label: 'الخطوة الثانية' },
      ],
    }));
    const turn = await driveModelTeacher({ trigger: 'question', challengeBrief: {}, state: { code: 'x\nx\nx\nx\n1234567890', execution: { ok: true } }, history: [] }, call);
    expect(turn.message).toContain('السطر الخامس');
    expect(turn.emotion).toBe('proud');
    expect(turn.actions).toEqual([
      { type: 'highlight_range', range: { line: 5, from: 5, to: 9 } },
      { type: 'spotlight', target: 'run_button' },
      { type: 'set_stage', value: 2, label: 'الخطوة الثانية' },
      { type: 'complete_lesson' },
    ]);
  });

  it('retries once on invalid JSON then returns a safe fallback', async () => {
    let calls = 0;
    const call: ModelRequester = async () => {
      calls += 1;
      return { text: calls === 1 ? 'NOT JSON' : JSON.stringify({ message: 'جاهز', emotion: 'welcome', actions: [] }), inputTokens: 1, outputTokens: 1, durationMs: 1 };
    };
    const turn = await driveModelTeacher({ trigger: 'start', challengeBrief: {}, state: { execution: { ok: true } }, history: [] }, call);
    expect(calls).toBe(2);
    expect(turn.message).toBe('جاهز');

    const failed = await driveModelTeacher({ trigger: 'start', challengeBrief: {}, state: {}, history: [] }, requester('not json'));
    expect(failed.fallback).toBe(true);
    expect(failed.actions).toEqual([]);
  });

  it('validates highlight ranges against the student code and only annotates/completes on the right execution state', async () => {
    const state = {
      code: 'int main() {\n    cout << "hi";\n}\n',
      execution: { ok: false, stdout: '', stderr: 'err', compileOutput: 'err', exitCode: 1, timedOut: false },
    };
    const call = requester(JSON.stringify({
      message: 'راجع السطر 2.',
      emotion: 'thinking',
      complete: true,
      actions: [
        { type: 'highlight_range', range: { line: 2, from: 5, to: 9 } },
        { type: 'highlight_range', range: { line: 99, from: 1, to: 2 } },
        { type: 'highlight_text', anchor: 'cout', line: 2 },
        { type: 'highlight_text', anchor: 'missing', line: 2 },
        { type: 'annotate_output', message: 'cout تحتاج إلى تصحيح.', line: 2 },
        { type: 'complete_lesson' },
      ],
    }));
    const turn = await driveModelTeacher({ trigger: 'run', challengeBrief: {}, state, history: [] }, call);
    expect(turn.actions).toEqual([
      { type: 'highlight_range', range: { line: 2, from: 5, to: 9 } },
      { type: 'highlight_text', anchor: 'cout', line: 2 },
      { type: 'annotate_output', message: 'cout تحتاج إلى تصحيح.', line: 2 },
    ]);
    const invalidComplete = await driveModelTeacher({ trigger: 'run', challengeBrief: {}, state, history: [] }, requester(JSON.stringify({ message: 'تم', actions: [], complete: true })));
    expect(invalidComplete.actions).toEqual([]);
  });

  it('accepts question cards and offers intervention only after repeated attempts', async () => {
    const question = {
      prompt: 'ما وظيفة cout؟',
      options: [
        { id: 'a', label: 'تطبع النص على الشاشة', correct: true, explanation: 'صحيح.' },
        { id: 'b', label: 'تقرأ من المستخدم' },
      ],
    };
    const call = requester(JSON.stringify({
      message: 'سؤال سريع:',
      emotion: 'playful',
      actions: [
        { type: 'ask_question', question },
        { type: 'offer_intervention' },
      ],
    }));
    const early = await driveModelTeacher({ trigger: 'run', state: { attempts: 1, execution: { ok: false } } }, call);
    expect(early.actions.some((action) => action.type === 'ask_question')).toBe(true);
    expect(early.actions.some((action) => action.type === 'offer_intervention')).toBe(false);

    const repeated = await driveModelTeacher({ trigger: 'run', state: { attempts: 2, execution: { ok: false } } }, call);
    expect(repeated.actions).toContainEqual({ type: 'offer_intervention' });

    const invalid = await driveModelTeacher({ trigger: 'question' }, requester(JSON.stringify({ message: 'سؤال', actions: [{ type: 'ask_question', question: { prompt: '؟', options: [{ id: 'a', label: 'واحد' }] } }] })));
    expect(invalid.actions).toEqual([]);
  });

  it('keeps first-start turn clean: no visual actions and nextReady forced false', async () => {
    const call = requester(JSON.stringify({
      message: 'أهلاً! المحرر هنا، وزر تشغيل هناك.',
      emotion: 'welcome',
      nextReady: true,
      actions: [{ type: 'spotlight', target: 'run_button' }, { type: 'highlight_text', anchor: 'x' }],
    }));
    const turn = await driveModelTeacher({ trigger: 'start', challengeBrief: {}, state: { code: 'x', tourStep: 0 }, history: [] }, call);
    expect(turn.actions).toEqual([]);
    expect(turn.nextReady).toBe(true);

    const editorTour = await driveModelTeacher({ trigger: 'next', challengeBrief: {}, state: { code: 'x', tourStep: 1 }, history: [] }, requester(JSON.stringify({ message: 'المحرر هنا.', actions: [{ type: 'spotlight', target: 'run_button' }], nextReady: false })));
    expect(editorTour.actions).toEqual([{ type: 'spotlight', target: 'editor' }]);
    expect(editorTour.nextReady).toBe(true);

    const resultTour = await driveModelTeacher({ trigger: 'next', challengeBrief: {}, state: { code: 'x', tourStep: 3 }, history: [] }, requester(JSON.stringify({ message: 'لوحة النتيجة هنا.', actions: [], nextReady: false })));
    expect(resultTour.actions).toEqual([{ type: 'spotlight', target: 'output' }, { type: 'highlight_output' }]);
    expect(resultTour.nextReady).toBe(true);

    const inputTour = await driveModelTeacher({ trigger: 'next', challengeBrief: {}, state: { code: 'x', tourStep: 4 }, history: [] }, requester(JSON.stringify({ message: 'اسألني هنا.', actions: [], nextReady: true })));
    expect(inputTour.actions).toEqual([{ type: 'spotlight', target: 'input_field' }]);
    expect(inputTour.nextReady).toBe(false);

    const next = await driveModelTeacher({ trigger: 'run', challengeBrief: {}, state: { code: 'x', tourStep: 5, execution: { ok: true } } }, requester(JSON.stringify({ message: 'ممتاز، يمكنك المتابعة.', actions: [], nextReady: true })));
    expect(next.nextReady).toBe(true);
  });

  it('refuses to complete a challenge when the code is still identical to the starter code', async () => {
    const call = requester(JSON.stringify({ message: 'أحسنت', complete: true, actions: [{ type: 'complete_lesson' }], nextReady: false }));
    const turn = await driveModelTeacher({
      trigger: 'run', challengeBrief: { id: 'first-word', starterCode: 'int main() { return 0; }' },
      state: { code: 'int main() { return 0; }', execution: { ok: true } }, history: [],
    }, call);
    expect(turn.actions.some((action) => action.type === 'complete_lesson')).toBe(false);
    expect(turn.nextReady).toBe(false);
  });

  it('loads the complete concise first-word reference into the legacy context without truncation', async () => {
    let captured = '';
    const call: ModelRequester = async (_system, user) => {
      captured = user;
      return { text: JSON.stringify({ message: 'ready', actions: [] }), inputTokens: 1, outputTokens: 1, durationMs: 1 };
    };
    await driveModelTeacher({ trigger: 'start', challengeBrief: { id: 'first-word' }, state: { code: 'x' }, history: [] }, call);
    expect(captured).toContain('<challenge_plan>');
    expect(captured).toContain('افعل، ثم افهم، ثم وسّع');
    expect(captured).toContain('اللحظة');
    expect(captured).toContain('الخطوات المتبقية');
    expect(captured).toContain('complete_lesson');
    expect(captured).toContain('guided-opening-2026-12-22');
    expect(captured.length).toBeGreaterThan(7_000);
  });

  it('allows scoped edit_code and blocks whole-code write_code during consent', async () => {
    const code = 'int main() {\n    Cout << "hi";\n    return 0;\n}\n';
    const call = requester(JSON.stringify({
      message: 'سأعدل الكلمة فقط.',
      actions: [
        { type: 'highlight_range', range: { line: 2, from: 5, to: 10 } },
        { type: 'edit_code', edits: [{ line: 2, from: 5, to: 9, replacement: 'cout' }, { line: 99, from: 1, to: 2, replacement: 'x' }] },
        { type: 'write_code', text: code },
      ],
      nextReady: false,
    }));
    const turn = await driveModelTeacher({ trigger: 'consent', challengeBrief: {}, state: { code, attempts: 2 }, history: [] }, call);
    expect(turn.actions.some((action) => action.type === 'write_code')).toBe(false);
    expect(turn.actions).toContainEqual({ type: 'highlight_range', range: { line: 2, from: 5, to: 10 } });
    expect(turn.actions).toContainEqual({ type: 'edit_code', edits: [{ line: 2, from: 5, to: 9, replacement: 'cout' }] });
  });

  it('builds a scenario brief without exposing reference solution code', () => {
    const brief = buildModelChallengeBrief(firstWordChallenge, firstWordChallenge.starterCode, 'cpp');
    const serialized = JSON.stringify(brief);
    expect(brief.title).toBe(firstWordChallenge.title);
    expect(serialized).toContain('أول برنامج');
    expect(serialized).toContain('notes');
    expect(serialized).not.toContain('referenceCode');
    expect(serialized.length).toBeLessThan(30_000);
  });

  it('accepts harmless letter-case differences silently instead of adding a confusing caveat', async () => {
    let capturedSystem = '';
    const call: ModelRequester = async (system) => {
      capturedSystem = system;
      return { text: JSON.stringify({ message: 'ظهر hello في شاشة النتيجة. انتقل إلى المهمة التالية.', actions: [], nextReady: true }), inputTokens: 1, outputTokens: 1, durationMs: 1 };
    };
    await driveModelTeacher({ trigger: 'run', challengeBrief: { id: 'first-word' }, state: { code: 'cout << "hello";', execution: { ok: true, stdout: 'hello' } }, history: [] }, call);
    expect(capturedSystem).toContain('اجعل هذا القبول صامتًا');
    expect(capturedSystem).toContain('لا تقل «الفرق البسيط»');
    expect(capturedSystem).toContain('الوضوح قبل الحشو');
    expect(capturedSystem).not.toContain('اذكره بجملة عابرة لطيفة');
  });
});
