import type { LearningLevel } from './StudentObserver';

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
  missing_leading_spaces: 'شكلك قريب جداً! الفراغات قبل النجمة مفقودة. هل تراها في الهدف؟',
  missing_endl: 'النجوم التصقت في سطر واحد! ما الكلمة التي تنزلنا إلى سطر جديد؟',
  wrong_star_count: 'قارن السطر المختلف بالهدف: كم نجمة في كل سطر؟ لاحظ أنها تزيد نجمتين.',
  used_tabs_or_extra_spaces: 'النجوم صحيحة، لكن المسافات ليست كما في الهدف. ظهرت الآن كنقاط لتقارنها.',
  copied_pattern_loop: 'فكرة ذكية! سنتعلم الحلقات قريباً. طالما طابق الناتج الهدف فالحل مقبول.',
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

export class InteractionScheduler {
  private runs = 0;
  private predictionSkips = 0;
  private lastPrediction = -3;
  private lastQuickCheck = Number.NEGATIVE_INFINITY;
  private lastExtraInteraction = Number.NEGATIVE_INFINITY;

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

  shouldQuickCheck(now = Date.now()): boolean {
    return now - this.lastQuickCheck >= 6 * 60_000 && now - this.lastExtraInteraction >= 3 * 60_000;
  }

  recordQuickCheck(now = Date.now()): void {
    this.lastQuickCheck = now;
    this.lastExtraInteraction = now;
  }
}
