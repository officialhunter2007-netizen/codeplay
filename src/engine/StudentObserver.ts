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

export interface ObservationStat {
  count: number;
  lastSeenAt: number;
  mastered?: boolean;
  /** Bounded per-challenge frequencies used by recent-two-challenge review. */
  challengeCounts?: Record<string, number>;
}

export interface ChallengeHistoryEntry {
  id: string;
  completedAt: number;
  firstTrySuccess: boolean;
  hintsUsed: number;
  attempts: number;
}

export interface WarmupState {
  questionId: string;
  misconceptionId: string;
  startedAt: number;
  attempts: number;
  successesWithoutHint: number;
  failures: number;
}

export interface CompletedWarmup extends WarmupState {
  completedAt: number;
  outcome: 'mastered' | 'simplified';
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
  errorStats: Record<string, ObservationStat>;
  misconceptionStats: Record<string, ObservationStat>;
  recentChallenges: ChallengeHistoryEntry[];
  supportMode: 'standard' | 'simplified';
  activeWarmup?: WarmupState;
  lastWarmup?: CompletedWarmup;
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
  misconceptionId?: string;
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
  errorStats: {},
  misconceptionStats: {},
  recentChallenges: [],
  supportMode: 'standard',
});

function identifier(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 120;
}

function identifiers(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter(identifier))] : [];
}

function count(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : fallback;
}

function timestamp(value: unknown): number {
  return count(value, 0);
}

const MAX_OBSERVATION_STATS = 40;
const MAX_CHALLENGES_PER_STAT = 2;
const MAX_COMPILE_ERRORS_PER_TASK = 40;

function normalizeChallengeCounts(value: unknown): Record<string, number> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([id, frequency]) => identifier(id) && typeof frequency === 'number' && Number.isFinite(frequency) && frequency > 0)
    .map(([id, frequency]) => [id, Math.min(1_000_000, Math.round(frequency as number))] as const)
    .slice(0, MAX_CHALLENGES_PER_STAT);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function normalizeStats(value: unknown, legacy: unknown): Record<string, ObservationStat> {
  const output: Record<string, ObservationStat> = {};
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [id, item] of Object.entries(value as Record<string, unknown>)) {
      if (!identifier(id) || !item || typeof item !== 'object' || Array.isArray(item)) continue;
      const stat = item as Record<string, unknown>;
      const challengeCounts = normalizeChallengeCounts(stat.challengeCounts);
      output[id] = {
        count: Math.max(1, count(stat.count, 1)),
        lastSeenAt: timestamp(stat.lastSeenAt),
        ...(stat.mastered === true ? { mastered: true } : {}),
        ...(challengeCounts ? { challengeCounts } : {}),
      };
    }
  }
  for (const id of identifiers(legacy)) {
    output[id] ??= { count: 1, lastSeenAt: 0 };
  }
  return Object.fromEntries(Object.entries(output)
    .sort(([, left], [, right]) => right.lastSeenAt - left.lastSeenAt)
    .slice(0, MAX_OBSERVATION_STATS));
}

function normalizeWarmup(value: unknown): WarmupState | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const warmup = value as Record<string, unknown>;
  if (!identifier(warmup.questionId) || !identifier(warmup.misconceptionId)) return undefined;
  return {
    questionId: warmup.questionId,
    misconceptionId: warmup.misconceptionId,
    startedAt: timestamp(warmup.startedAt),
    attempts: count(warmup.attempts),
    successesWithoutHint: count(warmup.successesWithoutHint),
    failures: count(warmup.failures),
  };
}

function normalizeCompletedWarmup(value: unknown): CompletedWarmup | undefined {
  const warmup = normalizeWarmup(value);
  if (!warmup || !value || typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  if (record.outcome !== 'mastered' && record.outcome !== 'simplified') return undefined;
  return { ...warmup, completedAt: timestamp(record.completedAt), outcome: record.outcome };
}

/** Migrates legacy persisted cards lazily; old arrays remain readable and are never discarded. */
export function normalizeStudentCard(card: Partial<StudentCard> = {}): StudentCard {
  const initial = initialStudentCard();
  const predictionAccuracy: StudentCard['predictionAccuracy'] = {};
  if (card.predictionAccuracy && typeof card.predictionAccuracy === 'object' && !Array.isArray(card.predictionAccuracy)) {
    for (const [id, value] of Object.entries(card.predictionAccuracy)) {
      if (!identifier(id) || !value || typeof value !== 'object') continue;
      const total = count(value.total);
      predictionAccuracy[id] = { hits: Math.min(total, count(value.hits)), total };
    }
  }
  const conceptMastery: StudentCard['conceptMastery'] = {};
  if (card.conceptMastery && typeof card.conceptMastery === 'object' && !Array.isArray(card.conceptMastery)) {
    for (const [id, value] of Object.entries(card.conceptMastery)) {
      if (identifier(id) && (value === 0 || value === 1 || value === 2)) conceptMastery[id] = value;
    }
  }
  const recentChallenges = Array.isArray(card.recentChallenges)
    ? card.recentChallenges.flatMap((item) => {
      if (!item || typeof item !== 'object' || !identifier(item.id)) return [];
      return [{
        id: item.id,
        completedAt: timestamp(item.completedAt),
        firstTrySuccess: item.firstTrySuccess === true,
        hintsUsed: count(item.hintsUsed),
        attempts: count(item.attempts),
      }];
    }).slice(0, 2)
    : [];
  return {
    ...initial,
    ...card,
    level: card.level === 'struggling' || card.level === 'flying' || card.level === 'steady' ? card.level : initial.level,
    tasksObserved: count(card.tasksObserved),
    consecutiveFirstTry: count(card.consecutiveFirstTry),
    strengths: identifiers(card.strengths).slice(-6),
    recurringErrors: identifiers(card.recurringErrors).slice(-6),
    misconceptions: identifiers(card.misconceptions).slice(-8),
    interests: identifiers(card.interests).slice(0, 2),
    predictionAccuracy,
    conceptMastery,
    bugHuntLevel: Math.max(1, count(card.bugHuntLevel, 1)),
    errorStats: normalizeStats(card.errorStats, card.recurringErrors),
    misconceptionStats: normalizeStats(card.misconceptionStats, card.misconceptions),
    recentChallenges,
    supportMode: card.supportMode === 'simplified' ? 'simplified' : 'standard',
    activeWarmup: normalizeWarmup(card.activeWarmup),
    lastWarmup: normalizeCompletedWarmup(card.lastWarmup),
  };
}

/** Local-only observation. No event or classification leaves the lesson unless explicitly sent by Director. */
export class StudentObserver {
  private state: ObserverState;
  private startedAt: number;
  private previousLevel: LearningLevel;
  private tasksAwayFromPrevious = 0;
  private currentChallengeId?: string;
  private taskMisconceptions: string[] = [];

  constructor(card?: Partial<StudentCard>, private readonly now: () => number = () => Date.now()) {
    const initial = normalizeStudentCard(card);
    this.state = { level: initial.level, signals: initialSignals(), card: initial, successfulTasks: 0 };
    this.previousLevel = initial.level;
    this.startedAt = now();
  }

  beginTask(card?: Partial<StudentCard>, challengeId?: string): void {
    const currentCard = card ? normalizeStudentCard({ ...this.state.card, ...card }) : this.state.card;
    this.currentChallengeId = challengeId && identifier(challengeId) ? challengeId : undefined;
    this.taskMisconceptions = [];
    this.state = { ...this.state, signals: initialSignals(), lastErrorId: undefined, card: currentCard };
    this.startedAt = this.now();
  }

  recordRun(signal: RunSignal): ObserverState {
    const signals = this.state.signals;
    signals.attempts += 1;
    signals.time_on_task = this.elapsedSeconds();
    if (!signal.ranWithoutError) {
      if (signal.errorId) {
        signals.compile_errors.push(signal.errorId);
        if (signals.compile_errors.length > MAX_COMPILE_ERRORS_PER_TASK) signals.compile_errors.shift();
        this.recordError(signal.errorId);
      }
      signals.same_error_streak = signal.errorId && signal.errorId === this.state.lastErrorId ? signals.same_error_streak + 1 : 1;
      signals.wrong_output_streak = 0;
      this.state.lastErrorId = signal.errorId;
    } else if (!signal.expectedOutputPassed) {
      if (signal.errorId) this.recordError(signal.errorId);
      if (signal.misconceptionId) this.recordMisconception(signal.misconceptionId);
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

  finishTask(expectedSeconds: number, challengeId?: string): ObserverState {
    const card = this.state.card;
    card.tasksObserved += 1;
    card.consecutiveFirstTry = this.state.signals.first_try_success ? card.consecutiveFirstTry + 1 : 0;
    if (this.state.signals.paste_detected) this.addUnique(card.strengths, 'can_use_examples');
    if (this.state.signals.first_try_success) this.addUnique(card.strengths, 'first_try_success');
    this.updateRecurringErrors();
    if (challengeId && identifier(challengeId)) {
      // Legacy callers identify the challenge at completion; attribute this task once.
      if (!this.currentChallengeId) this.attributeCurrentTask(challengeId);
      this.currentChallengeId = challengeId;
      const completed: ChallengeHistoryEntry = {
        id: challengeId,
        completedAt: this.now(),
        firstTrySuccess: this.state.signals.first_try_success,
        hintsUsed: this.state.signals.hints_used,
        attempts: this.state.signals.attempts,
      };
      card.recentChallenges = [completed, ...card.recentChallenges.filter((item) => item.id !== challengeId)].slice(0, 2);
    }
    this.state.level = this.nextLevel(expectedSeconds);
    card.level = this.state.level;
    return this.getState();
  }

  recordPrediction(concept: string, hit: boolean): ObserverState {
    const accuracy = this.state.card.predictionAccuracy[concept] ?? { hits: 0, total: 0 };
    accuracy.total += 1;
    if (hit) accuracy.hits += 1;
    this.state.card.predictionAccuracy[concept] = accuracy;
    if (!hit) this.recordMisconception(`${concept}:prediction`);
    return this.getState();
  }

  recordMastery(concept: string, correct: boolean, misconception?: string): ObserverState {
    const current = this.state.card.conceptMastery[concept] ?? 0;
    this.state.card.conceptMastery[concept] = Math.max(0, Math.min(2, current + (correct ? 1 : -1))) as 0 | 1 | 2;
    if (misconception) {
      if (correct) {
        const stat = this.state.card.misconceptionStats[misconception] ?? { count: 1, lastSeenAt: this.now() };
        this.state.card.misconceptionStats[misconception] = { ...stat, mastered: true };
      } else {
        this.recordMisconception(misconception);
      }
    }
    return this.getState();
  }

  getState(): ObserverState {
    const card = normalizeStudentCard(this.state.card);
    return {
      ...this.state,
      signals: { ...this.state.signals, compile_errors: [...this.state.signals.compile_errors] },
      card: {
        ...card,
        strengths: card.strengths.slice(-6),
        recurringErrors: card.recurringErrors.slice(-6),
        misconceptions: card.misconceptions.slice(-8),
        interests: card.interests.slice(0, 2),
      },
    };
  }

  private elapsedSeconds(): number {
    return Math.max(0, Math.round((this.now() - this.startedAt) / 1000));
  }

  private addUnique(list: string[], value: string): void {
    if (!list.includes(value)) list.push(value);
  }

  private recordError(id: string): void {
    if (!identifier(id)) return;
    const previous = this.state.card.errorStats[id] ?? { count: 0, lastSeenAt: 0 };
    this.state.card.errorStats[id] = this.withCurrentChallenge(
      { ...previous, count: previous.count + 1, lastSeenAt: this.now(), mastered: false },
    );
    this.state.card.errorStats = normalizeStats(this.state.card.errorStats, []);
  }

  private recordMisconception(id: string): void {
    if (!identifier(id)) return;
    this.addUnique(this.state.card.misconceptions, id);
    this.taskMisconceptions.push(id);
    if (this.taskMisconceptions.length > MAX_COMPILE_ERRORS_PER_TASK) this.taskMisconceptions.shift();
    const previous = this.state.card.misconceptionStats[id] ?? { count: 0, lastSeenAt: 0 };
    this.state.card.misconceptionStats[id] = this.withCurrentChallenge(
      { ...previous, count: previous.count + 1, lastSeenAt: this.now(), mastered: false },
    );
    this.state.card.misconceptionStats = normalizeStats(this.state.card.misconceptionStats, []);
  }

  private withCurrentChallenge(stat: ObservationStat, challengeId = this.currentChallengeId): ObservationStat {
    if (!challengeId) return stat;
    const previous = stat.challengeCounts ?? {};
    const challengeCounts = Object.fromEntries([
      [challengeId, (previous[challengeId] ?? 0) + 1],
      ...Object.entries(previous).filter(([id]) => id !== challengeId),
    ].slice(0, MAX_CHALLENGES_PER_STAT));
    return { ...stat, challengeCounts };
  }

  private attributeCurrentTask(challengeId: string): void {
    for (const id of this.state.signals.compile_errors) {
      const stat = this.state.card.errorStats[id];
      if (stat) this.state.card.errorStats[id] = this.withCurrentChallenge(stat, challengeId);
    }
    for (const id of this.taskMisconceptions) {
      const stat = this.state.card.misconceptionStats[id];
      if (stat) this.state.card.misconceptionStats[id] = this.withCurrentChallenge(stat, challengeId);
    }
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
