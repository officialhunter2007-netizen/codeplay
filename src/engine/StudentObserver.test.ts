import { describe, expect, it } from 'vitest';
import { initialStudentCard, normalizeStudentCard, StudentObserver } from './StudentObserver';
import { InteractionScheduler, markWarmupResult, moveDifficulty, personalizedExample, selectWarmup, variantForLevel } from './AdaptiveLearning';

describe('StudentObserver', () => {
  it('keeps the level stable until two tasks unless help is requested twice', () => {
    const observer = new StudentObserver();
    observer.recordRun({ ranWithoutError: false, expectedOutputPassed: false, errorId: 'missing_semicolon' });
    expect(observer.getState().level).toBe('steady');
    observer.recordHelp();
    observer.recordHelp();
    observer.finishTask(60);
    expect(observer.getState().level).toBe('struggling');
  });

  it('raises the level one step after two first-try successes', () => {
    const observer = new StudentObserver();
    observer.recordRun({ ranWithoutError: true, expectedOutputPassed: true });
    observer.finishTask(60);
    expect(observer.getState().level).toBe('steady');
    observer.beginTask();
    observer.recordRun({ ranWithoutError: true, expectedOutputPassed: true });
    observer.finishTask(60);
    expect(observer.getState().level).toBe('flying');
    expect(variantForLevel(observer.getState().level).id).toBe('hard');
  });

  it('records paste without punishment and tracks concept learning', () => {
    const observer = new StudentObserver();
    observer.recordEdit({ inserted: 100, deleted: 0 });
    observer.recordPrediction('new-line', false);
    observer.recordMastery('new-line', false, 'endl_prints_word');
    const state = observer.getState();
    expect(state.signals.paste_detected).toBe(true);
    expect(state.card.predictionAccuracy['new-line']).toEqual({ hits: 0, total: 1 });
    expect(state.card.misconceptions).toContain('endl_prints_word');
  });

  it('migrates legacy IDs and counts new errors and misconceptions with timestamps', () => {
    let now = 1_000;
    const observer = new StudentObserver({
      recurringErrors: ['missing_semicolon'],
      misconceptions: ['endl_prints_word'],
    }, () => now);

    expect(observer.getState().card.errorStats.missing_semicolon).toEqual({ count: 1, lastSeenAt: 0 });
    expect(observer.getState().card.misconceptionStats.endl_prints_word).toEqual({ count: 1, lastSeenAt: 0 });

    now = 2_000;
    observer.recordRun({ ranWithoutError: false, expectedOutputPassed: false, errorId: 'missing_semicolon' });
    observer.recordMastery('new-line', false, 'endl_prints_word');
    const card = observer.getState().card;
    expect(card.errorStats.missing_semicolon).toMatchObject({ count: 2, lastSeenAt: 2_000 });
    expect(card.misconceptionStats.endl_prints_word).toMatchObject({ count: 2, lastSeenAt: 2_000 });
  });

  it('keeps only the latest two challenge records and accepts the legacy finishTask call', () => {
    let now = 10_000;
    const observer = new StudentObserver(undefined, () => now);
    const complete = (id: string) => {
      observer.beginTask();
      observer.recordRun({ ranWithoutError: true, expectedOutputPassed: true });
      observer.finishTask(60, id);
      now += 1_000;
    };

    complete('first-word');
    complete('input');
    complete('conditions');
    expect(observer.getState().card.recentChallenges.map((item) => item.id)).toEqual(['conditions', 'input']);
    expect(observer.getState().card.recentChallenges[0].completedAt).toBe(12_000);
    expect(() => observer.finishTask(60)).not.toThrow();
  });

  it('normalizes partial persisted cards without dropping legacy learning data', () => {
    const card = normalizeStudentCard({ misconceptions: ['cout_reads_input'], conceptMastery: { input: 2 } });
    expect(card.misconceptions).toEqual(['cout_reads_input']);
    expect(card.misconceptionStats.cout_reads_input.count).toBe(1);
    expect(card.conceptMastery.input).toBe(2);
    expect(card.recentChallenges).toEqual([]);
    expect(card.supportMode).toBe('standard');
  });
});

describe('adaptive warmup', () => {
  const questions = [
    { id: 'q-semicolon', concept: 'semicolon', misconceptionId: 'missing_semicolon' },
    { id: 'q-endl', concept: 'new-line', misconceptionId: 'missing_endl' },
    { id: 'q-stream', concept: 'stream', misconceptionId: 'missing_stream_operator' },
  ];

  it('selects the most frequent then most recent weakness, never a mastered concept', () => {
    const card = initialStudentCard();
    card.misconceptionStats = {
      missing_semicolon: { count: 4, lastSeenAt: 100 },
      missing_endl: { count: 2, lastSeenAt: 900 },
      missing_stream_operator: { count: 4, lastSeenAt: 500 },
    };
    const selected = selectWarmup(card, questions, 1_000);
    expect(selected?.question.id).toBe('q-stream');
    expect(selected?.card.activeWarmup?.attempts).toBe(0);
    expect(selectWarmup(selected!.card, questions)).toBeNull();

    selected!.card.conceptMastery.stream = 2;
    selected!.card.activeWarmup = undefined;
    expect(selectWarmup(selected!.card, questions)?.question.id).toBe('q-semicolon');
  });

  it('does not repeat an active or just completed warmup and jumps after two unhinted successes', () => {
    const card = initialStudentCard();
    card.misconceptionStats.missing_semicolon = { count: 3, lastSeenAt: 100 };
    const selected = selectWarmup(card, [questions[0]], 1_000)!;
    const original = selected.card;

    const first = markWarmupResult(original, { correct: true }, 2_000);
    expect(first.recommendation.action).toBe('continue');
    expect(original.activeWarmup?.attempts).toBe(0);
    expect(selectWarmup(first.card, [questions[0]])).toBeNull();

    const second = markWarmupResult(first.card, { correct: true }, 3_000);
    expect(second.recommendation).toEqual({ action: 'jump_to_challenge', label: 'اقفز للتحدي' });
    expect(second.card.activeWarmup).toBeUndefined();
    expect(second.card.misconceptionStats.missing_semicolon.mastered).toBe(true);
    expect(selectWarmup(second.card, [questions[0]])).toBeNull();
    expect(JSON.stringify(second.recommendation)).not.toContain('struggling');
  });

  it('requires both successes to be unhinted and ignores stale question results', () => {
    const card = initialStudentCard();
    card.misconceptionStats.missing_semicolon = { count: 3, lastSeenAt: 100 };
    const selected = selectWarmup(card, [questions[0]])!;
    const hinted = markWarmupResult(selected.card, { correct: true, usedHint: true });
    expect(hinted.card.activeWarmup?.successesWithoutHint).toBe(0);
    const first = markWarmupResult(hinted.card, { correct: true });
    expect(first.recommendation.action).toBe('continue');
    const second = markWarmupResult(first.card, { correct: true });
    expect(second.recommendation.action).toBe('jump_to_challenge');

    const stale = markWarmupResult(selected.card, { correct: true, questionId: 'other-question' });
    expect(stale.card).toBe(selected.card);
    expect(stale.recommendation.action).toBe('none');
  });

  it('enters simplified support after two failures without reducing mastery or level', () => {
    const card = initialStudentCard();
    card.level = 'flying';
    card.conceptMastery.semicolon = 1;
    card.misconceptionStats.missing_semicolon = { count: 3, lastSeenAt: 100 };
    const selected = selectWarmup(card, [questions[0]])!;
    const first = markWarmupResult(selected.card, { correct: false });
    const second = markWarmupResult(first.card, { correct: false });

    expect(second.recommendation.action).toBe('simplify');
    expect(second.card.supportMode).toBe('simplified');
    expect(second.card.conceptMastery.semicolon).toBe(1);
    expect(second.card.level).toBe('flying');
    expect(second.card.lastWarmup?.outcome).toBe('simplified');
    expect(selectWarmup(second.card, [questions[0]])).toBeNull();
  });
});

describe('adaptive scheduling', () => {
  it('moves difficulty only one step', () => {
    expect(moveDifficulty('normal', -1)).toBe('easy');
    expect(moveDifficulty('hard', 1)).toBe('hard');
  });

  it('personalizes at most one neutral-safe task in three', () => {
    expect(personalizedExample(['space'], 0)).toBeTruthy();
    expect(personalizedExample(['space'], 1)).toBeNull();
    expect(personalizedExample(['space'], 2)).toBeNull();
    expect(personalizedExample(['none'], 3)).toBeNull();
    expect(personalizedExample(['space'], 3, false)).toBeNull();
  });

  it('reduces predictions after two skips and enforces six minutes between checks', () => {
    const scheduler = new InteractionScheduler();
    expect(scheduler.shouldPredict('cout', true, false)).toBe(true);
    scheduler.recordPrediction(true);
    scheduler.recordPrediction(true);
    expect(scheduler.shouldPredict('cout', true, false)).toBe(false);
    const now = Date.now();
    expect(scheduler.shouldQuickCheck(now)).toBe(false);
    scheduler.recordQuickCheck(now + 200_000);
    expect(scheduler.shouldQuickCheck(now + 300_000)).toBe(false);
  });

  it('suppresses quick checks during errors and help while preserving the default cadence', () => {
    const scheduler = new InteractionScheduler();
    const now = Date.now();

    expect(scheduler.shouldQuickCheck(now)).toBe(true);
    expect(scheduler.shouldQuickCheck(now, { hasUnresolvedError: true })).toBe(false);
    expect(scheduler.shouldQuickCheck(now, { helpActive: true })).toBe(false);
    expect(scheduler.shouldQuickCheck(now, { hasUnresolvedError: false, helpActive: false })).toBe(true);

    scheduler.recordQuickCheck(now);
    expect(scheduler.shouldQuickCheck(now + 60_000)).toBe(false);
    expect(scheduler.shouldQuickCheck(now + 6 * 60_000)).toBe(true);
  });
});
