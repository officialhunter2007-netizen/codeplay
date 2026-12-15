import type { CompletedWarmup, LearningLevel, ObservationStat, StudentCard, WarmupState } from './StudentObserver';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type Scaffold = 0 | 1 | 2 | 3;

export interface TriangleVariant {
  id: Difficulty | 'bonus';
  output: string;
  prompt: string;
  scaffold: Scaffold;
  starterBody: string;
}

export const triangleVariants: Record<TriangleVariant['id'], TriangleVariant> = {
  easy: {
    id: 'easy', output: ' *\n***', scaffold: 3,
    prompt: 'لنبنِ المثلث سطراً فوق سطر. الأول جاهز، وأنت تكمل الثاني.',
    starterBody: '    cout << " *" << endl;\n    // أضف سطراً يطبع ثلاث نجوم',
  },
  normal: {
    id: 'normal', output: '  *\n ***\n*****', scaffold: 0,
    prompt: 'الآن تحدٍّ حقيقي! اجعل برنامجك يطبع هذا المثلث نفسه، بالمسافات والنجوم.',
    starterBody: '    // اكتب ثلاثة أوامر cout هنا',
  },
  hard: {
    id: 'hard', output: '    *\n   ***\n  *****\n *******\n*********', scaffold: 0,
    prompt: 'جاهز لتحدٍّ أطول؟ خمسة أسطر، وكل سطر يزيد نجمتين.',
    starterBody: '    // خمسة أوامر cout، من نجمة واحدة إلى تسع نجوم',
  },
  bonus: {
    id: 'bonus', output: '  *\n ***\n*****\n ***\n  *', scaffold: 0,
    prompt: 'تحدٍّ اختياري ★★★: هل تستطيع صنع معيّن من النجوم؟ يمكنك تجاوزه دون أن يتأثر تقدمك.',
    starterBody: '    // تحدٍّ اختياري: خمسة أوامر cout ترسم معيّناً',
  },
};

export function variantForLevel(level: LearningLevel): TriangleVariant {
  return level === 'struggling' ? triangleVariants.easy : level === 'flying' ? triangleVariants.hard : triangleVariants.normal;
}

export function moveDifficulty(current: Difficulty, delta: -1 | 1): Difficulty {
  const levels: Difficulty[] = ['easy', 'normal', 'hard'];
  return levels[Math.max(0, Math.min(2, levels.indexOf(current) + delta))];
}

export const triangleMistakeCopy = {
  missing_leading_spaces: 'الفراغات قبل النجوم ناقصة. أضف في بداية كل سطر عدد المسافات نفسه الموجود في الهدف، ثم شغّل.',
  missing_endl: 'النجوم ظهرت في سطر واحد لأن الانتقال إلى سطر جديد مفقود. أضف `<< endl` في نهاية كل أمر `cout`، ثم شغّل.',
  wrong_star_count: 'عدد النجوم لا يطابق الهدف. عدّ النجوم في السطر المختلف واجعله مثل الهدف؛ كل سطر يزيد نجمتين عن الذي قبله، ثم شغّل.',
  used_tabs_or_extra_spaces: 'المسافات تختلف عن الهدف. استبدل علامات Tab بمسافات عادية، وطابق بداية كل سطر مع النقاط الظاهرة، ثم شغّل.',
  copied_pattern_loop: 'الناتج يطابق الهدف، والحل مقبول. يمكنك إبقاء الحلقة كما هي؛ وسنتعلمها بالتفصيل لاحقاً.',
} as const;

export const alternativeExplanations: Record<string, string[]> = {
  default: [
    'تخيّل أن cout رسالة ترسلها إلى الشاشة. غيّر جزءاً واحداً فقط ثم اضغط تشغيل وشاهد أثره.',
    'لنقرأ السطر من اليسار إلى اليمين: اسم الأداة، ثم سهمان، ثم الشيء الذي سيظهر. الجزء المضاء هو خطوتك التالية.',
  ],
  triangle: [
    'تخيّل لوحة مربعات: الفراغات مربعات فارغة والنجوم مربعات مليئة. كل سطر يحتاج عدداً مختلفاً من الفراغات.',
    'لا تنظر إلى المثلث كله. اصنع أول سطر وحده، وشغّل، ثم أضف الذي تحته.',
  ],
  semicolon: [
    'الفاصلة المنقوطة مثل إشارة التوقف في نهاية الجملة؛ من دونها يكمل المترجم قراءته ولا يعرف أن الأمر انتهى.',
    'ضع إصبعك في نهاية أمر cout. آخر علامة يجب أن تكون ;، ثم شغّل.',
  ],
};

const interestExamples: Record<string, string[]> = {
  football: ['هدف لفريقك', 'تمريرة جميلة'],
  games: ['بدأت المغامرة', 'نقطة جديدة'],
  space: ['انطلقت المركبة', 'نجمة جديدة'],
  cars: ['انطلقت السيارة', 'وصلنا إلى النهاية'],
  animals: ['قطة لطيفة', 'صديق من الغابة'],
  cooking: ['وصفة جديدة', 'وجبة جاهزة'],
  music: ['لحن هادئ', 'أغنية جديدة'],
};

export function personalizedExample(interests: string[], taskIndex: number, enabled = true): string | null {
  if (!enabled || !interests.length || interests.includes('none') || taskIndex % 3 !== 0) return null;
  const options = interestExamples[interests[taskIndex % interests.length]] ?? [];
  return options.length ? options[taskIndex % options.length] : null;
}

export interface WarmupQuestion {
  id: string;
  concept: string;
  misconceptionId?: string;
  errorId?: string;
}

export interface WarmupSelection<T extends WarmupQuestion = WarmupQuestion> {
  card: StudentCard;
  question: T;
}

export type WarmupRecommendation =
  | { action: 'none' | 'continue'; label: null }
  | { action: 'jump_to_challenge'; label: 'اقفز للتحدي' }
  | { action: 'simplify'; label: 'نبسّط الخطوة معاً' };

export interface WarmupResult {
  correct: boolean;
  usedHint?: boolean;
  questionId?: string;
}

function warmupTimestamp(now: number): number {
  return Number.isFinite(now) ? Math.max(0, Math.round(now)) : Date.now();
}

function weaknessFor(question: WarmupQuestion): { id: string; kind: 'misconception' | 'error' } | null {
  if (question.misconceptionId) return { id: question.misconceptionId, kind: 'misconception' };
  if (question.errorId) return { id: question.errorId, kind: 'error' };
  return null;
}

function weaknessStat(
  card: StudentCard,
  question: WarmupQuestion,
  recentChallengeIds: readonly string[] = [],
): ObservationStat | null {
  const weakness = weaknessFor(question);
  if (!weakness) return null;
  const stats = weakness.kind === 'misconception' ? card.misconceptionStats : card.errorStats;
  const legacy = weakness.kind === 'misconception' ? card.misconceptions : card.recurringErrors;
  const stat = stats?.[weakness.id] ?? (legacy?.includes(weakness.id) ? { count: 1, lastSeenAt: 0 } : null);
  if (!stat) return null;
  if (!recentChallengeIds.length) return stat;
  if (!stat.challengeCounts) return null;
  const count = recentChallengeIds.reduce((total, id) => total + (stat.challengeCounts?.[id] ?? 0), 0);
  return count > 0 ? { ...stat, count } : null;
}

function chooseWarmup<T extends WarmupQuestion>(
  card: StudentCard,
  questions: readonly T[],
  recentChallengeIds: readonly string[],
): { question: T; weakness: { id: string; kind: 'misconception' | 'error' }; stat: ObservationStat } | null {
  if (card.activeWarmup) return null;
  const candidates = questions.flatMap((question) => {
    const weakness = weaknessFor(question);
    if (!weakness || card.conceptMastery?.[question.concept] === 2 || card.lastWarmup?.questionId === question.id) return [];
    const stat = weaknessStat(card, question, recentChallengeIds);
    if (!stat || stat.mastered || stat.count < 1) return [];
    return [{ question, weakness, stat }];
  });
  candidates.sort((left, right) => right.stat.count - left.stat.count
    || right.stat.lastSeenAt - left.stat.lastSeenAt
    || left.question.id.localeCompare(right.question.id));
  return candidates[0] ?? null;
}

/**
 * Pure review selection for the coordinator. Supplying challenge IDs scopes
 * weakness counts to those challenges; no weakness returns null.
 */
export function selectAdaptiveQuestion<T extends WarmupQuestion>(
  questions: readonly T[],
  studentCard: StudentCard,
  recentChallengeIds: readonly string[] = studentCard.recentChallenges.map((challenge) => challenge.id),
): T | null {
  return chooseWarmup(studentCard, questions, recentChallengeIds)?.question ?? null;
}

/**
 * Chooses at most one unresolved question. The returned card must be persisted
 * before presenting the question; an active warmup prevents duplicate display.
 */
export function selectWarmup<T extends WarmupQuestion>(
  card: StudentCard,
  questions: readonly T[],
  now = Date.now(),
  recentChallengeIds: readonly string[] = [],
): WarmupSelection<T> | null {
  const selected = chooseWarmup(card, questions, recentChallengeIds);
  if (!selected) return null;
  const activeWarmup: WarmupState = {
    questionId: selected.question.id,
    misconceptionId: selected.weakness.id,
    startedAt: warmupTimestamp(now),
    attempts: 0,
    successesWithoutHint: 0,
    failures: 0,
  };
  return { card: { ...card, activeWarmup }, question: selected.question };
}

/** Pure result reducer: no level loss, punishment, or student-facing struggling label. */
export function markWarmupResult(
  card: StudentCard,
  result: WarmupResult,
  now = Date.now(),
): { card: StudentCard; recommendation: WarmupRecommendation } {
  const active = card.activeWarmup;
  if (!active || result.questionId && result.questionId !== active.questionId) {
    return { card, recommendation: { action: 'none', label: null } };
  }
  const at = warmupTimestamp(now);
  const attempts = active.attempts + 1;
  const successesWithoutHint = result.correct
    ? result.usedHint ? 0 : active.successesWithoutHint + 1
    : 0;
  const failures = result.correct ? 0 : active.failures + 1;
  const nextActive: WarmupState = { ...active, attempts, successesWithoutHint, failures };
  const previousStat = card.misconceptionStats?.[active.misconceptionId]
    ?? card.errorStats?.[active.misconceptionId]
    ?? { count: 1, lastSeenAt: active.startedAt };
  const stat: ObservationStat = {
    ...previousStat,
    count: result.correct ? Math.max(1, previousStat.count) : previousStat.count + 1,
    lastSeenAt: at,
  };
  const misconceptionStats = { ...(card.misconceptionStats ?? {}) };
  const errorStats = { ...(card.errorStats ?? {}) };
  if (card.misconceptionStats?.[active.misconceptionId] || card.misconceptions?.includes(active.misconceptionId)) {
    misconceptionStats[active.misconceptionId] = stat;
  } else {
    errorStats[active.misconceptionId] = stat;
  }

  if (successesWithoutHint >= 2) {
    const completed: CompletedWarmup = { ...nextActive, completedAt: at, outcome: 'mastered' };
    const masteredStat = { ...stat, mastered: true };
    if (misconceptionStats[active.misconceptionId]) misconceptionStats[active.misconceptionId] = masteredStat;
    else errorStats[active.misconceptionId] = masteredStat;
    return {
      card: {
        ...card,
        misconceptionStats,
        errorStats,
        supportMode: 'standard',
        activeWarmup: undefined,
        lastWarmup: completed,
      },
      recommendation: { action: 'jump_to_challenge', label: 'اقفز للتحدي' },
    };
  }
  if (failures >= 2) {
    const completed: CompletedWarmup = { ...nextActive, completedAt: at, outcome: 'simplified' };
    return {
      card: {
        ...card,
        misconceptionStats,
        errorStats,
        supportMode: 'simplified',
        activeWarmup: undefined,
        lastWarmup: completed,
      },
      recommendation: { action: 'simplify', label: 'نبسّط الخطوة معاً' },
    };
  }
  return {
    card: { ...card, misconceptionStats, errorStats, activeWarmup: nextActive },
    recommendation: { action: 'continue', label: null },
  };
}

export interface AdaptiveRunSignal {
  /** Safe fingerprint, never source code. */
  codeFingerprint: string;
  success: boolean;
  hintUsed?: boolean;
}

export interface AdaptiveRunProgress {
  previousFingerprint: string | null;
  unchangedRuns: number;
  successesWithoutHint: number;
  failures: number;
}

export const initialAdaptiveRunProgress = (): AdaptiveRunProgress => ({
  previousFingerprint: null,
  unchangedRuns: 0,
  successesWithoutHint: 0,
  failures: 0,
});

/** Pure, non-punitive reducer: repeated success may skip; repeated difficulty simplifies. */
export function recordAdaptiveRun(
  state: AdaptiveRunProgress,
  signal: AdaptiveRunSignal,
): { state: AdaptiveRunProgress; recommendation: WarmupRecommendation } {
  const unchangedRuns = state.previousFingerprint === signal.codeFingerprint ? state.unchangedRuns + 1 : 1;
  const successesWithoutHint = signal.success && !signal.hintUsed ? state.successesWithoutHint + 1 : 0;
  const failures = signal.success ? 0 : state.failures + 1;
  const next = { previousFingerprint: signal.codeFingerprint, unchangedRuns, successesWithoutHint, failures };
  if (failures >= 2) return { state: next, recommendation: { action: 'simplify', label: 'نبسّط الخطوة معاً' } };
  if (unchangedRuns === 3 || successesWithoutHint === 2) {
    return { state: next, recommendation: { action: 'jump_to_challenge', label: 'اقفز للتحدي' } };
  }
  return { state: next, recommendation: { action: unchangedRuns > 3 || successesWithoutHint > 2 ? 'none' : 'continue', label: null } };
}

export class InteractionScheduler {
  private runs = 0;
  private predictionSkips = 0;
  private lastPrediction = -3;
  private lastQuickCheck = Number.NEGATIVE_INFINITY;
  private lastExtraInteraction = Number.NEGATIVE_INFINITY;
  private lastAdaptiveQuestion = Number.NEGATIVE_INFINITY;
  private readonly adaptiveScenes = new Set<string>();

  shouldAdaptiveQuestion(
    sceneId: string,
    now = Date.now(),
    context: { hasUnresolvedError?: boolean; helpActive?: boolean } = {},
  ): boolean {
    if (!sceneId || this.adaptiveScenes.has(sceneId) || this.adaptiveScenes.size >= 128) return false;
    if (context.hasUnresolvedError || context.helpActive) return false;
    return now - this.lastAdaptiveQuestion >= 3 * 60_000 && now - this.lastExtraInteraction >= 3 * 60_000;
  }

  recordAdaptiveQuestion(sceneId: string, now = Date.now()): void {
    if (!sceneId || this.adaptiveScenes.has(sceneId) || this.adaptiveScenes.size >= 128) return;
    this.adaptiveScenes.add(sceneId);
    this.lastAdaptiveQuestion = now;
    this.lastExtraInteraction = now;
  }

  shouldPredict(concept: string, firstExposure: boolean, hasKnownCompileError: boolean): boolean {
    if (hasKnownCompileError || this.predictionSkips >= 2) return false;
    return firstExposure || (this.runs - this.lastPrediction >= 3);
  }

  recordPrediction(skipped = false): void {
    this.lastPrediction = this.runs;
    this.lastExtraInteraction = Date.now();
    this.predictionSkips = skipped ? this.predictionSkips + 1 : 0;
  }

  recordRun(): void { this.runs += 1; }

  shouldQuickCheck(
    now = Date.now(),
    context: { hasUnresolvedError?: boolean; helpActive?: boolean } = {},
  ): boolean {
    if (context.hasUnresolvedError || context.helpActive) return false;
    return now - this.lastQuickCheck >= 6 * 60_000 && now - this.lastExtraInteraction >= 3 * 60_000;
  }

  recordQuickCheck(now = Date.now()): void {
    this.lastQuickCheck = now;
    this.lastExtraInteraction = now;
  }
}
