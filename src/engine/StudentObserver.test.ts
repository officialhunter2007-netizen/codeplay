import { describe, expect, it } from 'vitest';
import { StudentObserver } from './StudentObserver';
import { InteractionScheduler, moveDifficulty, personalizedExample, variantForLevel } from './AdaptiveLearning';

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
});
