import { describe, expect, it } from 'vitest';
import errorEntries from '../packs/cpp/errors.json';
import {
  InteractionScheduler,
  initialAdaptiveRunProgress,
  recordAdaptiveRun,
  selectAdaptiveQuestion,
} from './AdaptiveLearning';
import { initialStudentCard, StudentObserver } from './StudentObserver';
import { redactTelemetryEvent } from './telemetry';
import {
  createSessionEventRateLimiter,
  executionLogMetrics,
  fingerprintSensitive,
  redactSessionEvent,
  sanitizeSnapshotPayload,
  validateLogPayload,
} from '../../server/sessionLog';

describe('adaptive question selection and run recommendations', () => {
  const questions = [
    { id: 'q-semicolon', concept: 'semicolon', misconceptionId: 'missing_semicolon' },
    { id: 'q-endl', concept: 'new-line', misconceptionId: 'missing_endl' },
  ];

  it('selects the highest weakness in only the recent two challenges', () => {
    const card = initialStudentCard();
    card.misconceptionStats = {
      missing_semicolon: { count: 9, lastSeenAt: 100, challengeCounts: { old: 9 } },
      missing_endl: { count: 2, lastSeenAt: 200, challengeCounts: { 'recent-a': 1, 'recent-b': 1 } },
    };

    expect(selectAdaptiveQuestion(questions, card, ['recent-a', 'recent-b'])?.id).toBe('q-endl');
    expect(selectAdaptiveQuestion(questions, card, ['old'])?.id).toBe('q-semicolon');
    expect(selectAdaptiveQuestion(questions, initialStudentCard(), ['recent-a'])).toBeNull();
  });

  it('suppresses mastered concepts and successful warmups instead of repeating them', () => {
    const card = initialStudentCard();
    card.conceptMastery['new-line'] = 2;
    card.misconceptionStats.missing_endl = {
      count: 3,
      lastSeenAt: 200,
      challengeCounts: { recent: 3 },
    };
    expect(selectAdaptiveQuestion(questions, card, ['recent'])).toBeNull();

    card.conceptMastery['new-line'] = 1;
    card.misconceptionStats.missing_endl.mastered = true;
    expect(selectAdaptiveQuestion(questions, card, ['recent'])).toBeNull();
  });

  it('records bounded per-challenge observations for the warmup selector', () => {
    let now = 100;
    const observer = new StudentObserver(undefined, () => now);
    observer.beginTask(undefined, 'old');
    observer.recordRun({ ranWithoutError: false, expectedOutputPassed: false, errorId: 'missing_semicolon' });
    observer.finishTask(60, 'old');

    observer.beginTask(undefined, 'recent-a');
    observer.recordRun({ ranWithoutError: true, expectedOutputPassed: false, misconceptionId: 'missing_endl' });
    observer.finishTask(60, 'recent-a');

    now = 200;
    observer.beginTask(undefined, 'recent-b');
    observer.recordRun({ ranWithoutError: true, expectedOutputPassed: false, misconceptionId: 'missing_endl' });
    observer.recordRun({ ranWithoutError: true, expectedOutputPassed: false, misconceptionId: 'missing_endl' });
    observer.finishTask(60, 'recent-b');

    const card = observer.getState().card;
    expect(card.recentChallenges.map((challenge) => challenge.id)).toEqual(['recent-b', 'recent-a']);
    expect(card.misconceptionStats.missing_endl.challengeCounts).toEqual({ 'recent-b': 2, 'recent-a': 1 });
    expect(selectAdaptiveQuestion(questions, card)?.id).toBe('q-endl');
  });

  it('enforces one adaptive question per scene and a cooldown without spam', () => {
    const scheduler = new InteractionScheduler();
    const now = 1_000_000;
    expect(scheduler.shouldAdaptiveQuestion('scene-a', now)).toBe(true);
    scheduler.recordAdaptiveQuestion('scene-a', now);
    expect(scheduler.shouldAdaptiveQuestion('scene-a', now + 180_000)).toBe(false);
    expect(scheduler.shouldAdaptiveQuestion('scene-b', now + 1000)).toBe(false);
    expect(scheduler.shouldAdaptiveQuestion('scene-b', now + 180_000, { hasUnresolvedError: true })).toBe(false);
    expect(scheduler.shouldAdaptiveQuestion('scene-b', now + 180_000)).toBe(true);
    scheduler.recordAdaptiveQuestion('scene-b', now + 180_000);
    expect(scheduler.shouldAdaptiveQuestion('scene-b', now + 360_000)).toBe(false);
  });

  it('detects three unchanged runs, two unhinted successes, and two failures without punishment', () => {
    let repeated = initialAdaptiveRunProgress();
    for (let index = 0; index < 2; index += 1) {
      const result = recordAdaptiveRun(repeated, { codeFingerprint: 'same-safe-id', success: true, hintUsed: true });
      repeated = result.state;
      expect(result.recommendation.action).toBe('continue');
    }
    const third = recordAdaptiveRun(repeated, { codeFingerprint: 'same-safe-id', success: true, hintUsed: true });
    expect(third.recommendation.action).toBe('jump_to_challenge');
    const fourth = recordAdaptiveRun(third.state, { codeFingerprint: 'same-safe-id', success: true, hintUsed: true });
    expect(fourth.recommendation.action).toBe('none');

    let flying = initialAdaptiveRunProgress();
    flying = recordAdaptiveRun(flying, { codeFingerprint: 'one', success: true }).state;
    const skip = recordAdaptiveRun(flying, { codeFingerprint: 'two', success: true });
    expect(skip.recommendation.action).toBe('jump_to_challenge');

    let struggling = initialAdaptiveRunProgress();
    struggling = recordAdaptiveRun(struggling, { codeFingerprint: 'one', success: false }).state;
    const simplify = recordAdaptiveRun(struggling, { codeFingerprint: 'two', success: false });
    expect(simplify.recommendation.action).toBe('simplify');
    const thirdFailure = recordAdaptiveRun(simplify.state, { codeFingerprint: 'two', success: false });
    expect(thirdFailure.recommendation.action).toBe('simplify');
    expect(thirdFailure.recommendation.action).not.toBe('jump_to_challenge');
    expect(JSON.stringify(simplify)).not.toContain('struggling');
  });
});

describe('telemetry and server privacy boundaries', () => {
  const source = 'int main() { cout << "Layla-private-source"; }';
  const clipboard = 'private clipboard Layla';

  it('redacts source, stdin, clipboard, selection, free-form values, and names before queueing', () => {
    const editor = redactTelemetryEvent('editor.change', {
      code: source,
      changes: [{ from: 0, to: 4, inserted: clipboard }],
      studentName: 'Layla',
    });
    expect(editor.codeLength).toBe(source.length);
    expect(editor.changes).toEqual([{ from: 0, to: 4, insertedLength: clipboard.length }]);
    expect(JSON.stringify(editor)).not.toContain('Layla');
    expect(JSON.stringify(editor)).not.toContain(clipboard);

    const pasted = redactTelemetryEvent('ui.paste', { text: clipboard, value: source });
    expect(pasted).toMatchObject({ textLength: clipboard.length, valueLength: source.length });
    expect(JSON.stringify(pasted)).not.toContain('private');

    const session = redactTelemetryEvent('session.start', {
      studentName: 'Layla',
      completions: { secret: source },
      persisted: { studentName: 'Layla', conceptCount: 4 },
    });
    expect(session.persisted).toEqual({ conceptCount: 4 });
    expect(JSON.stringify(session)).not.toContain('Layla');
    expect(JSON.stringify(session)).not.toContain(source);

    const key = redactTelemetryEvent('ui.key', { key: 'L', code: 'KeyL' });
    expect(key).toEqual({ key: 'character' });
  });

  it('uses a stable one-way fingerprint without retaining raw code or stdin', () => {
    const first = executionLogMetrics(source, clipboard);
    const second = executionLogMetrics(source, clipboard);
    expect(first.codeFingerprint).toBe(second.codeFingerprint);
    expect(first.codeFingerprint).toHaveLength(22);
    expect(executionLogMetrics(`${source}// change`, clipboard).codeFingerprint).not.toBe(first.codeFingerprint);
    expect(JSON.stringify(first)).not.toContain('Layla');
    expect(JSON.stringify(first)).not.toContain('private clipboard');
    expect(fingerprintSensitive('same', 'test-only-key')).toBe(fingerprintSensitive('same', 'test-only-key'));

    const logged = redactSessionEvent('run.request', first);
    expect(logged).toEqual(first);
  });

  it('rejects oversized batches and rate-limits each session without deleting evidence', () => {
    const events = Array.from({ length: 41 }, () => ({ type: 'scene.enter', data: { scene: 'welcome' } }));
    expect(validateLogPayload({ events })).toEqual({ ok: false, error: 'invalid_events' });

    const allow = createSessionEventRateLimiter(2, 100);
    expect(allow('session-a', 0)).toBe(true);
    expect(allow('session-a', 1)).toBe(true);
    expect(allow('session-a', 2)).toBe(false);
    expect(allow('session-b', 2)).toBe(true);
    expect(allow('session-a', 101)).toBe(true);
  });

  it('keeps layout diagnostics while stripping snapshot text, values, and executable content', () => {
    const sanitized = sanitizeSnapshotPayload({
      html: `<!doctype html><html><head><style>.scene { color: red; }</style></head><body><main class="scene" data-student="Layla">${source}<input value="${clipboard}"><script>alert('secret')</script></main></body></html>`,
      meta: { width: 800, height: 600, context: { code: source } },
    });
    expect(sanitized).not.toBeNull();
    expect(sanitized?.html).toContain('class="scene"');
    expect(sanitized?.html).toContain('.scene { color: red; }');
    expect(sanitized?.html).not.toContain('Layla');
    expect(sanitized?.html).not.toContain('private');
    expect(sanitized?.html).not.toContain('<script');
    expect(sanitized?.html).not.toContain('<input');
    expect(JSON.stringify(sanitized?.meta)).not.toContain(source);
  });
});

describe('C++ error dictionary schema', () => {
  it('preserves existing entries and adds evidenced and common challenge diagnostics', () => {
    expect(errorEntries.length).toBeGreaterThanOrEqual(36);
    const ids = errorEntries.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining([
      'missing_semicolon', 'unterminated_string', 'stray_stream_operator', 'stream_without_value',
      'missing_stream_operator', 'loop_empty_body', 'function_argument_mismatch',
      'array_size_not_constant', 'invalid_array_subscript', 'string_not_declared', 'multicharacter_literal',
    ]));
    for (const entry of errorEntries) {
      expect(entry.patterns.length).toBeGreaterThan(0);
      expect(entry.hints).toHaveLength(3);
      expect(entry.variants.length).toBeGreaterThanOrEqual(3);
      expect(typeof entry.fix).toBe('string');
      expect(entry.anchor.length).toBeGreaterThan(0);
      for (const pattern of entry.patterns) expect(() => new RegExp(pattern, 'ims')).not.toThrow();
    }
  });

  it('gives the three evidenced stream errors two-sentence explanations and precise fixes', () => {
    for (const id of ['stray_stream_operator', 'stream_without_value', 'missing_stream_operator']) {
      const entry = errorEntries.find((candidate) => candidate.id === id)!;
      expect(entry.explanation.split(/(?<=\.)\s+/).length).toBe(2);
      expect(entry.hints).toHaveLength(3);
      expect(entry.fix).toBe(id === 'missing_stream_operator' ? '<< ' : '');
    }
  });
});
