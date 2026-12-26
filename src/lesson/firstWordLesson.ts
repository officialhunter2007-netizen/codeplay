/**
 * مدير مراحل التحدي الأول (first-word).
 * النظام هو من يقرر الانتقال والإكمال؛ النموذج يشرح ويساعد فقط ولا يغيّر التقدم.
 * وحدة نقية يستعملها الخادم (القرار) والعميل (الأنواع).
 */

export const FIRST_WORD_STAGE_COUNT = 10;

const STAGE_TITLES = [
  'ما البرنامج؟', 'أول تشغيل', 'أين الأمر؟', 'اكتب اسمك', 'لغز العلامتين',
  'المحقق', 'سطر جديد', 'خطآن مختبئان', 'برنامجك أنت', 'التحقق من الفهم',
];

const program = (...body: string[]) => [
  '#include <iostream>', 'using namespace std;', '', 'int main() {', ...body.map((line) => (line ? `    ${line}` : '')), '    return 0;', '}', '',
].join('\n');

export const HELLO_PROGRAM = program('cout << "Hello";');
export const MATH_PROGRAM = program('cout << "2+3";');
export const BROKEN_PROGRAM = program('cout << "Hello"');
export const TWO_LINES_PROGRAM = program('cout << "Hello";', 'cout << "Welcome";');
export const BUGGY_PROGRAM = program('Cout << "I found" << endl;', 'cout << "the bugs << endl;');
export const PROJECT_SKELETON = program('', '// Write your statements here', '');
/** مثال لناتج البرنامج الأخير؛ السطر الأول اسم الطالب ويقبل أي نص. */
export const PROJECT_LINES = ['Sara', '7+2', '9'];
export const PROJECT_TARGET = 'اسمك\n7+2\n9';

export type LessonStepId =
  | 'welcome' | 'tea' | 'first_run' | 'which_line' | 'name_task' | 'math_guess' | 'math_run' | 'math_task'
  | 'semi_break' | 'semi_fix' | 'lines_guess' | 'lines_run' | 'endl_task' | 'add_task' | 'bugs' | 'project' | 'quiz' | 'done';

export interface LessonProgress {
  v: 2;
  step: LessonStepId;
  passed: boolean;
  fails: number;
  mistakes: number;
  nudges: number;
  skills: string[];
  baseCode: string;
  /** توقع الطالب قبل التشغيل، ليُقارن بالنتيجة. */
  guess?: string;
  quiz: { queue: string[]; correct: string[]; missed: string[] };
}

export interface LessonAction { type: string; [key: string]: unknown }

export interface LessonQuestion {
  id: string;
  prompt: string;
  code?: string;
  options: Array<{ id: string; label: string }>;
}

export interface LessonView {
  progress: LessonProgress;
  stage: number;
  stageCount: number;
  stageTitle: string;
  taskLabel: string;
  setCode?: string;
  question?: LessonQuestion;
  /** ناتج مطلوب يبقى ظاهراً طوال المهمة مهما تغيرت رسالة المعلم. */
  target?: string;
  complete?: boolean;
}

export interface LessonEvent {
  trigger: string;
  code: string;
  execution: { ok: boolean; stdout?: string; compileOutput?: string; code?: string } | null;
  answer?: { questionId?: string; optionId?: string };
}

export interface LessonTurn {
  lesson: LessonView;
  message: string;
  emotion: string;
  actions: LessonAction[];
  nextReady: boolean;
  /** يُطلب من النموذج صياغة الرد؛ الرسالة الحالية هي البديل عند تعذره. */
  askModel?: { reason: 'error' | 'question' | 'help'; task: string };
}

interface Step {
  stage: number;
  kind: 'info' | 'run' | 'question' | 'done';
  say: string;
  task?: string;
  taskLabel: string;
  next?: LessonStepId;
  code?: string;
  actions?: LessonAction[];
  success?: string;
  skill?: string;
  /** تلميحات متدرجة: من سؤال يدفع للتفكير إلى خطوة صغيرة محددة. */
  help?: string[];
}

const mark = (anchor: string): LessonAction => ({ type: 'highlight_text', anchor, line: 5 });
const spot = (target: string): LessonAction => ({ type: 'spotlight', target });

const STEPS: Record<LessonStepId, Step> = {
  welcome: {
    stage: 1, kind: 'info', next: 'tea', taskLabel: 'اضغط «التالي».',
    say: 'أهلاً بك! الآلة الحاسبة واللعبة وتطبيق الرسائل، كلها «برامج». والبرنامج قائمة أوامر مكتوبة ينفذها الجهاز. اليوم ستكتب برنامجك الأول. اضغط «التالي»، وأمامك لغز صغير.',
  },
  tea: {
    stage: 1, kind: 'question', next: 'first_run', taskLabel: 'حلّ اللغز.', skill: 'code-is-instructions',
    say: 'اللغز الأول.',
  },
  first_run: {
    stage: 2, kind: 'run', next: 'which_line', code: HELLO_PROGRAM, taskLabel: 'اضغط «تشغيل».', skill: 'run-program',
    actions: [spot('run_button')],
    say: 'في الأعلى برنامج جاهز، ومكان كتابته اسمه «المحرر». لا تحاول فهمه الآن. اضغط زر «تشغيل» لينفذه الكمبيوتر، ثم انظر في «النتيجة».',
    task: 'اضغط زر «تشغيل».',
    success: 'ظهرت `Hello` في «النتيجة». البرنامج أمر، والكمبيوتر نفذه. والآن: أي سطر فعل ذلك برأيك؟',
    help: ['زر «تشغيل» أعلى المحرر. اضغطه مرة واحدة.', 'إن غيّرت شيئاً في المحرر فاضغط زر إعادة الضبط، ثم «تشغيل».'],
  },
  which_line: {
    stage: 3, kind: 'question', next: 'name_task', taskLabel: 'ابحث عن السطر.',
    say: 'فكّر قبل أن تختار.',
  },
  name_task: {
    stage: 4, kind: 'run', next: 'math_guess', taskLabel: 'اجعله يعرض اسمك.', skill: 'cout',
    actions: [mark('Hello')],
    say: 'دورك: اجعل الكمبيوتر يعرض اسمك. انقر في السطر 5 بعد حرف `o`، وامسح `Hello` بزر المسح، واكتب اسمك مكانها ثم اضغط «تشغيل». اترك العلامتين `"` كما هما.',
    task: 'امسح Hello واكتب اسمك بين العلامتين، ثم شغّل.',
    success: 'أنت من قرر ما يظهر. `cout` تعني «اعرض»، و`<<` تسلّمها الشيء الذي تعرضه.',
    help: [
      'أين الكلمة التي ظهرت في النتيجة؟ هي التي تغيّرها.',
      'غيّر ما بين العلامتين `"` فقط.',
      'مثال: لعرض `Ali` يصبح السطر `cout << "Ali";`.',
      'خطوة أصغر: انقر بعد حرف `o`، واضغط زر المسح خمس مرات، ثم اكتب حرفاً واحداً وشغّل.',
    ],
  },
  math_guess: {
    stage: 5, kind: 'question', next: 'math_run', code: MATH_PROGRAM, taskLabel: 'خمّن الناتج.',
    say: 'خمّن قبل أن تشغّل.',
  },
  math_run: {
    stage: 5, kind: 'run', next: 'math_task', taskLabel: 'شغّل واختبر توقعك.',
    say: 'الآن اضغط «تشغيل» لترى: هل صدق توقعك؟',
    task: 'اضغط «تشغيل» دون تغيير الكود.',
    success: 'ظهر `2+3` كما هو، لا `5`. ما بين علامتي `"` ينسخه الكمبيوتر حرفاً حرفاً ولا يفكر فيه.',
    help: ['لا تغيّر شيئاً الآن. اضغط «تشغيل» فقط.'],
  },
  math_task: {
    stage: 5, kind: 'run', next: 'semi_break', taskLabel: 'اجعله يحسب.', skill: 'quotes',
    say: 'لغز: اجعل الكمبيوتر يعرض `5` دون أن تكتب الرقم 5 بيدك. ما الذي ستغيّره في السطر 5؟',
    task: 'اجعل الناتج 5 دون كتابة الرقم 5.',
    success: 'حللت اللغز! مع العلامتين ينسخ، ودونهما يحسب.',
    help: [
      'تذكّر: ماذا تقول العلامتان `"` للكمبيوتر؟',
      'العلامتان تقولان: انسخ ولا تحسب. وأنت تريده أن يحسب.',
      'مثال: `cout << 4+4;` يعرض `8`.',
      'خطوة أصغر: امسح العلامة `"` التي قبل الرقم 2، ثم التي بعد الرقم 3.',
    ],
  },
  semi_break: {
    stage: 6, kind: 'run', next: 'semi_fix', code: BROKEN_PROGRAM, taskLabel: 'شغّل وراقب.',
    say: 'قضية للمحقق: هذا البرنامج يبدو سليماً، لكن فيه شيئاً ناقصاً. اضغط «تشغيل» وانظر ماذا سيحدث.',
    task: 'اضغط «تشغيل» دون تغيير الكود.',
  },
  semi_fix: {
    stage: 6, kind: 'run', next: 'lines_guess', taskLabel: 'جد الناقص.', skill: 'semicolon',
    say: 'لم يعمل. هذه رسالة خطأ، ومعناها أن الكمبيوتر لم يفهم. الدليل في السطر 6: انظر إلى آخره، ثم انظر إلى آخر السطر 5. ما الفرق؟ أصلحه وشغّل.',
    task: 'أضف العلامة الناقصة في آخر السطر 5 ثم شغّل.',
    success: 'أصبت. `;` تعني «انتهى الأمر»، مثل النقطة في آخر الجملة. وقد أصلحت خطأك الأول.',
    help: [
      'قارن آخر السطر 5 بآخر السطر 6.',
      'السطر 6 ينتهي بعلامة غير موجودة في آخر السطر 5.',
      'العلامة هي الفاصلة المنقوطة `;`.',
      'خطوة أصغر: انقر في آخر السطر 5 بعد العلامة `"`، ثم اكتب `;`.',
    ],
  },
  lines_guess: {
    stage: 7, kind: 'question', next: 'lines_run', code: TWO_LINES_PROGRAM, taskLabel: 'خمّن الناتج.',
    say: 'أمران هذه المرة. خمّن.',
  },
  lines_run: {
    stage: 7, kind: 'run', next: 'endl_task', taskLabel: 'شغّل واختبر توقعك.',
    say: 'اضغط «تشغيل» وقارن النتيجة بتوقعك.',
    task: 'اضغط «تشغيل» دون تغيير الكود.',
    success: 'ظهرت `HelloWelcome` ملتصقة. الكمبيوتر ينفذ الأمرين بالترتيب من الأعلى، لكنه لا ينزل سطراً إلا إذا طلبت.',
    help: ['لا تغيّر شيئاً الآن. اضغط «تشغيل» فقط.'],
  },
  endl_task: {
    stage: 7, kind: 'run', next: 'add_task', taskLabel: 'افصل الكلمتين.', skill: 'new-line',
    say: 'كلمة السر للنزول إلى سطر جديد هي `endl`. تُرسل هكذا: `<< endl`. أين تضعها لتنزل `Welcome` تحت `Hello`؟ جرّب وشغّل.',
    task: 'ضع << endl لتظهر Welcome تحت Hello.',
    success: 'ممتاز. وضعت النزول في المكان الصحيح تماماً.',
    help: [
      'النزول يجب أن يحدث بعد `Hello` وقبل `Welcome`. أي سطر هو المسؤول؟',
      'ضعها في السطر 5، قبل `;`.',
      'مثال: `cout << "Cat" << endl;`.',
      'خطوة أصغر: انقر في السطر 5 بعد العلامة `"` الثانية، واكتب `<< endl`.',
    ],
  },
  add_task: {
    stage: 7, kind: 'run', next: 'bugs', taskLabel: 'أضف أمراً من عندك.', skill: 'multiple-statements',
    say: 'الآن اكتب أمراً كاملاً من عندك: سطراً ثالثاً قبل `return 0;` يعرض أي كلمة تحبها، ويظهر وحده في سطر. تذكّر ما ينتهي به كل أمر.',
    task: 'أضف أمراً ثالثاً يعرض كلمة في سطر وحدها.',
    success: 'كتبت أمراً كاملاً من الصفر. هكذا تُبنى البرامج: أمر بعد أمر.',
    help: [
      'انسخ شكل السطر 5، وغيّر الكلمة.',
      'ينقصك سطر `endl` أيضاً إن ظهرت كلمتك ملتصقة: ضع `<< endl` في السطر 6.',
      'مثال: `cout << "Tea" << endl;`.',
      'خطوة أصغر: انقر في آخر السطر 6، واضغط Enter، واكتب `cout` ثم أكمل.',
    ],
  },
  bugs: {
    stage: 8, kind: 'run', next: 'project', code: BUGGY_PROGRAM, taskLabel: 'أصلح الخطأين.', skill: 'debugging',
    say: 'قضية أصعب: في هذا البرنامج خطآن، وكلاهما من أشياء تعرفها. المطلوب أن يظهر `I found` ثم `the bugs` تحتها. ابحث وأصلح ثم شغّل.',
    task: 'أصلح الخطأين حتى يعمل البرنامج.',
    success: 'أصلحت الخطأين بنفسك. بقيت خطوة: برنامج من صنعك.',
    help: [
      'اقرأ السطر 5 حرفاً حرفاً، ثم عُدّ العلامات `"` في السطر 6.',
      'الكمبيوتر يفرق بين الحرف الكبير والصغير. وكل نص يحتاج علامتين.',
      'الأمر اسمه `cout` بحرف صغير. والنص يُغلق بعلامة `"` قبل `<< endl`.',
      'خطوة أصغر: أصلح أول حرف في السطر 5 وشغّل، ثم انظر إلى السطر 6.',
    ],
  },
  project: {
    stage: 9, kind: 'run', next: 'quiz', code: PROJECT_SKELETON, taskLabel: 'اكتب برنامجك.', skill: 'independent-program',
    say: 'برنامجك أنت. اجعله يعرض ثلاثة أسطر: اسمك، ثم `7+2` كما هي، ثم ناتجها يحسبه الكمبيوتر. لا تكتب الرقم 9 بيدك. اكتب مكان التعليق.',
    task: 'اعرض اسمك، ثم 7+2، ثم ناتجها محسوباً.',
    success: 'هذا برنامجك، من أول حرف إلى آخره. بقيت أربعة ألغاز قصيرة.',
    help: [
      'ابدأ بسطر اسمك وحده، وشغّل.',
      'تحتاج ثلاثة أوامر. متى ينسخ الكمبيوتر، ومتى يحسب؟',
      'مثال: `cout << "1+1" << endl;` ينسخ، و`cout << 1+1 << endl;` يحسب.',
      'خطوة أصغر: اكتب `cout << "` ثم اسمك ثم `" << endl;` فقط.',
    ],
  },
  quiz: { stage: 10, kind: 'question', next: 'done', taskLabel: 'حلّ الألغاز.', say: 'أربعة ألغاز. يكفيك حل ثلاثة.' },
  done: {
    stage: 10, kind: 'done', taskLabel: 'أكملت التحدي.',
    say: 'رائع! بدأت دون أن تعرف ما البرنامج، وها أنت تكتب واحداً وتصلح أخطاءه بنفسك.',
  },
};

interface Question extends LessonQuestion {
  correct: string;
  why: string;
  /** سؤال توقع: لا خطأ فيه، والنتيجة تأتي من التشغيل. */
  guess?: boolean;
}

const QUESTIONS: Record<string, Question> = {
  tea: {
    id: 'tea', correct: 'b',
    prompt: 'آلة تنفذ الأوامر بالترتيب وحرفياً ولا تخمّن شيئاً. أي قائمة تصنع كوب شاي؟',
    options: [
      { id: 'a', label: 'صبّ الماء، ضع الشاي في الكوب، اغلِ الماء' },
      { id: 'b', label: 'اغلِ الماء، ضع الشاي في الكوب، صبّ الماء' },
      { id: 'c', label: 'اصنع لي شاياً لذيذاً' },
    ],
    why: 'الآلة لا تخمّن: «اصنع شاياً» لا تقول لها كيف، والترتيب مهم لأن الماء يُغلى قبل أن يُصبّ.',
  },
  which_line: {
    id: 'which_line', correct: 'c', code: HELLO_PROGRAM,
    prompt: 'ظهرت `Hello`. أي سطر أمر الكمبيوتر بعرضها؟',
    options: [{ id: 'a', label: 'السطر 1' }, { id: 'b', label: 'السطر 4' }, { id: 'c', label: 'السطر 5' }, { id: 'd', label: 'السطر 6' }],
    why: 'ابحث عن السطر الذي فيه الكلمة نفسها التي ظهرت.',
  },
  math_guess: {
    id: 'math_guess', correct: 'b', code: 'cout << "2+3";', guess: true,
    prompt: 'ماذا سيظهر برأيك؟',
    options: [{ id: 'a', label: '5' }, { id: 'b', label: '2+3' }, { id: 'c', label: 'رسالة خطأ' }],
    why: '',
  },
  lines_guess: {
    id: 'lines_guess', correct: 'a', code: 'cout << "Hello";\ncout << "Welcome";', guess: true,
    prompt: 'ماذا سيظهر برأيك؟',
    options: [{ id: 'a', label: 'HelloWelcome في سطر واحد' }, { id: 'b', label: 'Hello ثم Welcome تحتها' }, { id: 'c', label: 'Welcome وحدها' }],
    why: '',
  },
  print: {
    id: 'print', correct: 'a', code: 'cout << "4+4";', prompt: 'ماذا يظهر؟',
    options: [{ id: 'a', label: '4+4' }, { id: 'b', label: '8' }, { id: 'c', label: 'لا شيء' }],
    why: 'ما بين علامتي `"` يُنسخ كما هو.',
  },
  calc: {
    id: 'calc', correct: 'c', code: 'cout << 6+1;', prompt: 'ماذا يظهر؟',
    options: [{ id: 'a', label: '6+1' }, { id: 'b', label: 'رسالة خطأ' }, { id: 'c', label: '7' }],
    why: 'دون علامتي `"` يحسب الكمبيوتر أولاً.',
  },
  lines: {
    id: 'lines', correct: 'b', code: 'cout << "Go" << endl;\ncout << "od";', prompt: 'ماذا يظهر؟',
    options: [{ id: 'a', label: 'Good' }, { id: 'b', label: 'Go وتحتها od' }, { id: 'c', label: 'od وتحتها Go' }],
    why: '`endl` تنزل إلى سطر جديد، والأوامر تُنفذ من الأعلى.',
  },
  broken: {
    id: 'broken', correct: 'a', code: 'cout << "Sun"\ncout << "Moon";', prompt: 'لماذا لا يعمل؟',
    options: [{ id: 'a', label: 'السطر الأول بلا `;`' }, { id: 'b', label: 'الكلمتان مختلفتان' }, { id: 'c', label: 'لا يُسمح بأمرين' }],
    why: 'كل أمر ينتهي بـ `;`.',
  },
};
const FINAL_QUESTIONS = ['print', 'calc', 'lines', 'broken'];
const PASS_MARK = 3;

export function initialLessonProgress(): LessonProgress {
  return { v: 2, step: 'welcome', passed: false, fails: 0, mistakes: 0, nudges: 0, skills: [], baseCode: HELLO_PROGRAM, quiz: { queue: [], correct: [], missed: [] } };
}

export function readLessonProgress(value: unknown): LessonProgress | null {
  const raw = value as Partial<LessonProgress> | null | undefined;
  if (!raw || raw.v !== 2 || typeof raw.step !== 'string' || !Object.prototype.hasOwnProperty.call(STEPS, raw.step)) return null;
  const count = (n: unknown) => (typeof n === 'number' && n > 0 ? Math.min(999, Math.floor(n)) : 0);
  const ids = (list: unknown) => (Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string').slice(0, 20) : []);
  return {
    v: 2, step: raw.step, passed: raw.passed === true,
    fails: count(raw.fails), mistakes: count(raw.mistakes), nudges: count(raw.nudges),
    skills: ids(raw.skills),
    baseCode: typeof raw.baseCode === 'string' ? raw.baseCode.slice(0, 5000) : HELLO_PROGRAM,
    ...(typeof raw.guess === 'string' ? { guess: raw.guess.slice(0, 4) } : {}),
    quiz: { queue: ids(raw.quiz?.queue), correct: ids(raw.quiz?.correct), missed: ids(raw.quiz?.missed) },
  };
}

// ---------- فحص الأدلة ----------

const normalize = (line: string) => line.toLowerCase().replace(/[.!]+$/, '').replace(/\s+/g, ' ').trim();

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length];
}

/** خطأ إملائي بسيط لا يعني عدم الفهم. */
const similar = (actual: string, expected: string) => {
  const [a, b] = [normalize(actual), normalize(expected)];
  return distance(a, b) <= (b.length > 10 ? 2 : 1);
};

const outputLines = (stdout: string) => stdout.replace(/\r/g, '').split('\n').map((line) => line.trim()).filter(Boolean);
const stripComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
const coutCount = (code: string) => (stripComments(code).match(/\bcout\b/g) ?? []).length;

const printsExactly = (lines: string[], expected: string[]) => lines.length === expected.length && expected.every((line, index) => normalize(lines[index]) === normalize(line));
const projectLineOk = (line: string, index: number) => (index === 0 ? line.length > 0 : normalize(line).replace(/ /g, '') === PROJECT_LINES[index]);

function meetsGoal(step: LessonStepId, code: string, stdout: string): boolean {
  const lines = outputLines(stdout);
  const source = stripComments(code);
  if (coutCount(code) === 0) return false;
  switch (step) {
    case 'first_run': return lines.length > 0;
    case 'name_task': return lines.length > 0 && !similar(lines.join(' '), 'Hello');
    case 'math_run': return printsExactly(lines, ['2+3']);
    case 'math_task': return printsExactly(lines, ['5']) && !source.includes('5');
    case 'semi_fix': return lines.length > 0;
    case 'lines_run': return printsExactly(lines, ['HelloWelcome']);
    case 'endl_task': return printsExactly(lines, ['Hello', 'Welcome']);
    case 'add_task': return coutCount(code) >= 3 && lines.length >= 3;
    case 'bugs': return lines.length === 2 && similar(lines[0], 'I found') && similar(lines[1], 'the bugs');
    case 'project': return lines.length === PROJECT_LINES.length && lines.every(projectLineOk) && !source.includes('9');
    default: return false;
  }
}

/** أخطاء المبتدئ الشائعة: رد ثابت ودقيق دون انتظار النموذج. */
function knownMistake(code: string): { message: string; line: number } | null {
  const lines = stripComments(code).split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const text = lines[index].trim();
    const line = index + 1;
    const at = `في السطر ${line}`;
    if (/\b(Cout|COUT|CouT)\b/.test(text)) return { line, message: `${at} خطأ صغير في اسم الأمر. C++ تفرق بين الحروف الكبيرة والصغيرة؛ انظر إلى أول حرف ثم أصلحه.` };
    if (!/\bcout\b/.test(text)) continue;
    if ((text.match(/(?<!\\)"/g) ?? []).length % 2 === 1) return { line, message: `${at} علامة اقتباس واحدة فقط. النص يحتاج علامة \`"\` قبله وأخرى بعده.` };
    if (/<<\s*(?!endl\b|std::)[A-Za-z_]/.test(text.replace(/"(?:\\.|[^"\\])*"/g, '""'))) return { line, message: `اقتربت! ${at} لا يعرف الكمبيوتر أن هذه الكلمة نص عادي. ضعها بين علامتي اقتباس.` };
    if (/\bcout\s*(?:<(?!<)|")/.test(text)) return { line, message: `${at} ينقص الرمز \`<<\` بين \`cout\` والنص. هو مكوّن من علامتين متلاصقتين.` };
    if (!/;\s*$/.test(text)) return { line, message: `${at} التعليمة بلا نهاية. ما العلامة التي تخبر C++ أن التعليمة انتهت؟` };
  }
  return null;
}

// ---------- الانتقال ----------

function view(progress: LessonProgress, extra: Partial<LessonView> = {}): LessonView {
  const step = STEPS[progress.step];
  return {
    progress, stage: step.stage, stageCount: FIRST_WORD_STAGE_COUNT, stageTitle: STAGE_TITLES[step.stage - 1],
    taskLabel: progress.passed ? 'اضغط «التالي».' : step.taskLabel,
    ...(progress.step === 'project' && !progress.passed ? { target: PROJECT_TARGET } : {}),
    ...extra,
  };
}

const publicQuestion = ({ id, prompt, code, options }: Question): LessonQuestion => ({ id, prompt, options, ...(code ? { code } : {}) });
const currentQuestion = (progress: LessonProgress) => (progress.step === 'quiz' ? QUESTIONS[progress.quiz.queue[0]] : QUESTIONS[progress.step]);

function reply(progress: LessonProgress, message: string, options: Partial<LessonTurn> & { extra?: Partial<LessonView> } = {}): LessonTurn {
  const { extra, ...rest } = options;
  return { lesson: view(progress, extra), message, emotion: 'encouraging', actions: [], nextReady: false, ...rest };
}

function enter(progress: LessonProgress, id: LessonStepId, lead = ''): LessonTurn {
  const step = STEPS[id];
  const next: LessonProgress = { ...progress, step: id, passed: false, fails: 0, nudges: 0, baseCode: step.code ?? progress.baseCode };
  if (id === 'quiz') next.quiz = { queue: [...FINAL_QUESTIONS], correct: [], missed: [] };
  const asks = step.kind === 'question';
  return reply(next, lead ? `${lead} ${step.say}` : step.say, {
    actions: step.actions ?? [],
    nextReady: step.kind === 'info' || asks,
    emotion: id === 'welcome' ? 'welcome' : id === 'done' ? 'proud' : 'calm',
    extra: {
      ...(step.code ? { setCode: step.code } : {}),
      ...(asks ? { question: publicQuestion(currentQuestion(next)) } : {}),
      ...(id === 'done' ? { complete: true } : {}),
    },
  });
}

function answer(progress: LessonProgress, event: LessonEvent): LessonTurn {
  const question = currentQuestion(progress);
  if (!question || event.answer?.questionId !== question.id) return repeat(progress);
  const right = event.answer.optionId === question.correct;
  if (progress.step !== 'quiz') {
    const step = STEPS[progress.step];
    if (question.guess) return enter({ ...progress, guess: event.answer.optionId }, step.next!, 'سجلت توقعك.');
    const skills = right && step.skill ? [...progress.skills, step.skill] : progress.skills;
    const praise: Record<string, string> = {
      tea: 'صحيح. وهذه هي البرمجة: أوامر واضحة بترتيب صحيح.',
      which_line: 'صحيح، السطر 5. فيه `cout` ومعها الكلمة التي ظهرت. بقية الأسطر إطار ثابت، مثل ظرف الرسالة.',
    };
    if (right) return enter({ ...progress, skills }, step.next!, praise[question.id]);
    if (progress.fails === 0) {
      return reply({ ...progress, fails: 1, mistakes: progress.mistakes + 1 }, `ليست هذه. ${question.why} فكّر وحاول مرة أخرى.`, {
        nextReady: true, emotion: 'empathetic', extra: { question: publicQuestion(question) },
      });
    }
    return enter(progress, step.next!, `الجواب: ${question.options.find((option) => option.id === question.correct)!.label}.`);
  }

  const quiz = {
    queue: progress.quiz.queue.slice(1),
    correct: right ? [...progress.quiz.correct, question.id] : progress.quiz.correct,
    missed: right ? progress.quiz.missed : [...progress.quiz.missed, question.id],
  };
  const mistakes = progress.mistakes + (right ? 0 : 1);
  const feedback = right ? 'حل صحيح.' : `ليست هذه. ${question.why}`;
  let retrain = '';
  if (quiz.queue.length === 0) {
    if (quiz.correct.length >= PASS_MARK) {
      return enter({ ...progress, mistakes, quiz, skills: [...progress.skills, 'first-word-complete'] }, 'done', feedback);
    }
    retrain = ` لنراجع ما لم يثبت بعد: ${quiz.missed.map((id) => QUESTIONS[id].why).join(' ')}`;
    quiz.queue = quiz.missed;
    quiz.missed = [];
  }
  return reply({ ...progress, mistakes, quiz }, `${feedback}${retrain}`, {
    nextReady: true, emotion: right ? 'proud' : 'empathetic', extra: { question: publicQuestion(QUESTIONS[quiz.queue[0]]) },
  });
}

/** «التالي» في خطوة لم تكتمل: تذكير بالمهمة دون تقدم. */
function repeat(progress: LessonProgress): LessonTurn {
  const step = STEPS[progress.step];
  if (step.kind === 'question') {
    return reply(progress, 'اختر إجابة من البطاقة لنكمل.', { nextReady: true, extra: { question: publicQuestion(currentQuestion(progress)) } });
  }
  return reply(progress, `مهمتك الآن: ${step.task ?? step.taskLabel}`, { actions: step.actions ?? [], nextReady: step.kind === 'info' || progress.passed });
}

function helpFor(progress: LessonProgress, level: number): string {
  const step = STEPS[progress.step];
  const help = step.help ?? [];
  return help[Math.min(level, help.length - 1)] ?? step.task ?? step.say;
}

function ran(progress: LessonProgress, event: LessonEvent): LessonTurn {
  const step = STEPS[progress.step];
  const execution = event.execution;
  if (!execution || (execution.code !== undefined && execution.code !== event.code)) {
    return reply(progress, 'تغيّر الكود بعد هذا التشغيل. اضغط «تشغيل» مرة أخرى.', { nextReady: step.kind === 'info' || progress.passed });
  }
  const stdout = execution.stdout ?? '';

  if (progress.step === 'semi_break') {
    if (!execution.ok) return { ...enter(progress, 'semi_fix'), actions: [{ type: 'highlight_output' }, { type: 'highlight_range', range: { line: 5, from: 5, to: 20 } }] };
    return reply({ ...progress, baseCode: BROKEN_PROGRAM }, 'أضفت `;` قبل أن ترى الخطأ. أعدت لك النسخة الناقصة؛ شغّلها كما هي لتتعرف على رسالة الخطأ.', { extra: { setCode: BROKEN_PROGRAM } });
  }

  if (!execution.ok) {
    const failed = { ...progress, fails: progress.fails + 1, mistakes: progress.mistakes + 1 };
    const known = knownMistake(event.code);
    const ladder = helpFor(failed, failed.fails - 1);
    const task = step.task ?? step.taskLabel;
    if (known && failed.fails === 1) {
      return reply(failed, known.message, { emotion: 'empathetic', actions: [{ type: 'highlight_range', range: { line: known.line, from: 1, to: (event.code.split('\n')[known.line - 1]?.length ?? 0) + 1 } }] });
    }
    return reply(failed, `لم يعمل البرنامج بعد، ولا بأس. ${known ? `${known.message} ` : ''}${ladder}`, { emotion: 'empathetic', askModel: { reason: 'error', task } });
  }

  if (step.kind !== 'run' || progress.passed) {
    return reply(progress, 'عمل البرنامج. اضغط «التالي» عندما تكون جاهزاً.', { nextReady: true });
  }

  if (meetsGoal(progress.step, event.code, stdout)) {
    const skills = step.skill && !progress.skills.includes(step.skill) ? [...progress.skills, step.skill] : progress.skills;
    // مقارنة التوقع بالنتيجة هي لحظة التعلم.
    const guessed = progress.step === 'math_run' ? QUESTIONS.math_guess : progress.step === 'lines_run' ? QUESTIONS.lines_guess : null;
    const verdict = !guessed || !progress.guess ? '' : progress.guess === guessed.correct ? 'توقعك صحيح! ' : 'توقعت غير ذلك، وهكذا نتعلم. ';
    const named = progress.step === 'name_task' ? `ظهر «${outputLines(stdout).join(' ').slice(0, 40)}». ` : '';
    return reply({ ...progress, passed: true, skills }, `${verdict}${named}${step.success ?? 'أحسنت.'}`, { nextReady: true, emotion: 'proud', actions: [{ type: 'highlight_output' }] });
  }

  const failed = { ...progress, fails: progress.fails + 1, mistakes: progress.mistakes + 1 };
  const hint = helpFor(failed, failed.fails - 1);
  if (progress.step === 'project') {
    const lines = outputLines(stdout);
    const wrong = lines.findIndex((line, index) => index < PROJECT_LINES.length && !projectLineOk(line, index));
    const matched = lines.slice(0, PROJECT_LINES.length).filter(projectLineOk).length;
    const feedback = wrong >= 0 ? `قارن السطر ${wrong + 1} في النتيجة بالمطلوب. ${hint}`
      : lines.length < PROJECT_LINES.length ? `الأسطر الصحيحة: ${matched} من 3. أضف ما بقي، وكل أمر ينتهي بـ \`<< endl;\`.`
        : lines.length > PROJECT_LINES.length ? 'ظهر سطر زائد. احذف أمره ثم شغّل.'
          : 'النتيجة صحيحة، لكنك كتبت 9 بيدك. اجعل الكمبيوتر يحسبها.';
    return reply(failed, feedback);
  }
  if (progress.step === 'math_task' && outputLines(stdout).join('') === '5') {
    return reply(failed, 'ظهرت 5، لكنك كتبتها بيدك. أعد `2+3` واجعل الكمبيوتر هو من يحسب.');
  }
  const literalEndl = stdout.includes('endl') ? 'ظهرت كلمة `endl` لأنها بين علامتي `"`، وما بينهما يُنسخ. ' : '';
  return reply(failed, `البرنامج يعمل، لكن النتيجة ليست المطلوبة بعد. ${literalEndl}${hint}`);
}

export function advanceFirstWord(saved: unknown, event: LessonEvent): LessonTurn {
  const progress = readLessonProgress(saved);
  if (!progress) return enter(initialLessonProgress(), 'welcome');
  const step = STEPS[progress.step];
  if (step.kind === 'done') return reply(progress, step.say, { emotion: 'proud', extra: { complete: true } });

  switch (event.trigger) {
    case 'answer': return answer(progress, event);
    case 'run': return ran(progress, event);
    case 'next':
      if (step.next && (step.kind === 'info' || (step.kind === 'run' && progress.passed))) return enter(progress, step.next);
      return repeat(progress);
    case 'question':
      return reply(progress, `سؤال جيد. لا أستطيع الإجابة عنه الآن، لكن مهمتك الحالية: ${step.task ?? step.taskLabel}`, {
        nextReady: step.kind !== 'run' || progress.passed, askModel: { reason: 'question', task: step.task ?? step.say },
      });
    case 'hint':
    case 'help': {
      const helped = { ...progress, nudges: progress.nudges + 1 };
      return reply(helped, step.help ? helpFor(helped, helped.nudges - 1) : step.say, {
        nextReady: step.kind !== 'run' || progress.passed, actions: step.actions ?? [],
        ...(step.help ? {} : { askModel: { reason: 'help' as const, task: step.say } }),
      });
    }
    default: return repeat(progress);
  }
}
