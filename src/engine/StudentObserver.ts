export type LearningLevel = 'struggling' | 'steady' | 'flying';

export interface StudentSignals {
  attempts: number;
  compile_errors: string[];
  same_error_streak: number;
  wrong_output_streak: number;
  hints_used: number;
  idle_sec: number;
  time_on_task: number;
  first_try_success: boolean;
  edit_churn: number;
  help_requests: number;
  paste_detected: boolean;
}

export interface StudentCard {
  level: LearningLevel;
  tasksObserved: number;
  consecutiveFirstTry: number;
  strengths: string[];
  recurringErrors: string[];
  misconceptions: string[];
  interests: string[];
  predictionAccuracy: Record<string, { hits: number; total: number }>;
  conceptMastery: Record<string, 0 | 1 | 2>;
  bugHuntLevel: number;
}

export interface ObserverState {
  level: LearningLevel;
  signals: StudentSignals;
  card: StudentCard;
  lastErrorId?: string;
  successfulTasks: number;
}

export interface RunSignal {
  ranWithoutError: boolean;
  expectedOutputPassed: boolean;
  errorId?: string;
}

const initialSignals = (): StudentSignals => ({
  attempts: 0,
  compile_errors: [],
  same_error_streak: 0,
  wrong_output_streak: 0,
  hints_used: 0,
  idle_sec: 0,
  time_on_task: 0,
  first_try_success: false,
  edit_churn: 0,
  help_requests: 0,
  paste_detected: false,
});

export const initialStudentCard = (): StudentCard => ({
  level: 'steady',
  tasksObserved: 0,
  consecutiveFirstTry: 0,
  strengths: [],
  recurringErrors: [],
  misconceptions: [],
  interests: [],
  predictionAccuracy: {},
  conceptMastery: {},
  bugHuntLevel: 1,
});

/** Local-only observation. No event or classification leaves the lesson unless explicitly sent by Director. */
export class StudentObserver {
  private state: ObserverState;
  private startedAt: number;
  private previousLevel: LearningLevel;
  private tasksAwayFromPrevious = 0;

  constructor(card?: Partial<StudentCard>, private readonly now: () => number = () => Date.now()) {
    const initial = { ...initialStudentCard(), ...card };
    this.state = { level: initial.level, signals: initialSignals(), card: initial, successfulTasks: 0 };
    this.previousLevel = initial.level;
    this.startedAt = now();
  }

  beginTask(card?: Partial<StudentCard>): void {
    const currentCard = card ? { ...this.state.card, ...card } : this.state.card;
    this.state = { ...this.state, signals: initialSignals(), lastErrorId: undefined, card: currentCard };
    this.startedAt = this.now();
  }

  recordRun(signal: RunSignal): ObserverState {
    const signals = this.state.signals;
    signals.attempts += 1;
    signals.time_on_task = this.elapsedSeconds();
    if (!signal.ranWithoutError) {
      if (signal.errorId) signals.compile_errors.push(signal.errorId);
      signals.same_error_streak = signal.errorId && signal.errorId === this.state.lastErrorId ? signals.same_error_streak + 1 : 1;
      signals.wrong_output_streak = 0;
      this.state.lastErrorId = signal.errorId;
    } else if (!signal.expectedOutputPassed) {
      signals.wrong_output_streak += 1;
      signals.same_error_streak = 0;
      this.state.lastErrorId = undefined;
    } else {
      signals.first_try_success = signals.attempts === 1;
      signals.same_error_streak = 0;
      signals.wrong_output_streak = 0;
      this.state.lastErrorId = undefined;
      this.state.successfulTasks += 1;
    }
    return this.getState();
  }

  recordHint(): ObserverState {
    this.state.signals.hints_used += 1;
    return this.getState();
  }

  recordHelp(): ObserverState {
    this.state.signals.help_requests += 1;
    this.state.signals.hints_used += 1;
    return this.getState();
  }

  recordEdit(change: { inserted: number; deleted: number }): ObserverState {
    if (change.inserted >= 40) this.state.signals.paste_detected = true;
    if (change.deleted >= 12 || (change.deleted >= 5 && change.inserted >= 5)) this.state.signals.edit_churn += 1;
    this.state.signals.idle_sec = 0;
    this.state.signals.time_on_task = this.elapsedSeconds();
    return this.getState();
  }

  recordIdle(seconds: number): ObserverState {
    this.state.signals.idle_sec = Math.max(0, Math.round(seconds));
    this.state.signals.time_on_task = this.elapsedSeconds();
    return this.getState();
  }

  finishTask(expectedSeconds: number): ObserverState {
    const card = this.state.card;
    card.tasksObserved += 1;
    card.consecutiveFirstTry = this.state.signals.first_try_success ? card.consecutiveFirstTry + 1 : 0;
    if (this.state.signals.paste_detected) this.addUnique(card.strengths, 'can_use_examples');
    if (this.state.signals.first_try_success) this.addUnique(card.strengths, 'first_try_success');
    this.updateRecurringErrors();
    this.state.level = this.nextLevel(expectedSeconds);
    card.level = this.state.level;
    return this.getState();
  }

  recordPrediction(concept: string, hit: boolean): ObserverState {
    const accuracy = this.state.card.predictionAccuracy[concept] ?? { hits: 0, total: 0 };
    accuracy.total += 1;
    if (hit) accuracy.hits += 1;
    this.state.card.predictionAccuracy[concept] = accuracy;
    if (!hit) this.addUnique(this.state.card.misconceptions, `${concept}:prediction`);
    return this.getState();
  }

  recordMastery(concept: string, correct: boolean, misconception?: string): ObserverState {
    const current = this.state.card.conceptMastery[concept] ?? 0;
    this.state.card.conceptMastery[concept] = Math.max(0, Math.min(2, current + (correct ? 1 : -1))) as 0 | 1 | 2;
    if (misconception) this.addUnique(this.state.card.misconceptions, misconception);
    return this.getState();
  }

  getState(): ObserverState {
    return {
      ...this.state,
      signals: { ...this.state.signals, compile_errors: [...this.state.signals.compile_errors] },
      card: {
        ...this.state.card,
        strengths: this.state.card.strengths.slice(-6),
        recurringErrors: this.state.card.recurringErrors.slice(-6),
        misconceptions: this.state.card.misconceptions.slice(-8),
        interests: this.state.card.interests.slice(0, 2),
      },
    };
  }

  private elapsedSeconds(): number {
    return Math.max(0, Math.round((this.now() - this.startedAt) / 1000));
  }

  private addUnique(list: string[], value: string): void {
    if (!list.includes(value)) list.push(value);
  }

  private updateRecurringErrors(): void {
    const counts = new Map<string, number>();
    this.state.signals.compile_errors.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
    counts.forEach((count, id) => { if (count >= 2) this.addUnique(this.state.card.recurringErrors, id); });
  }

  private nextLevel(expectedSeconds: number): LearningLevel {
    const { signals, card, level } = this.state;
    const struggling = signals.same_error_streak >= 3 || signals.wrong_output_streak >= 3
      || (signals.idle_sec > 60 && signals.attempts === 1) || signals.help_requests >= 2
      || signals.time_on_task > expectedSeconds * 2.5;
    const flying = card.consecutiveFirstTry >= 2
      || (signals.first_try_success && signals.hints_used === 0 && signals.time_on_task < expectedSeconds * 0.5);

    // Two observed tasks are required, except for an explicit repeated request for help.
    if (card.tasksObserved < 2 && signals.help_requests < 2) return level;
    if (level === this.previousLevel) this.tasksAwayFromPrevious = 0;
    else this.tasksAwayFromPrevious += 1;

    if (level === 'steady') {
      if (struggling) return 'struggling';
      if (flying) return 'flying';
      return level;
    }
    // Hysteresis: never jump directly between extremes, and never oscillate after one task.
    if (this.tasksAwayFromPrevious < 2) return level;
    if (level === 'struggling' && flying) {
      this.previousLevel = level;
      this.tasksAwayFromPrevious = 0;
      return 'steady';
    }
    if (level === 'flying' && struggling) {
      this.previousLevel = level;
      this.tasksAwayFromPrevious = 0;
      return 'steady';
    }
    return level;
  }
}
