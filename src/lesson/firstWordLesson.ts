/**
 * مدير مراحل التحدي الأول (first-word).
 * النظام هو من يقرر الانتقال والإكمال؛ النموذج يشرح ويساعد فقط ولا يغيّر التقدم.
 * وحدة نقية يستعملها الخادم (القرار) والعميل (الأنواع).
 */

export const FIRST_WORD_STAGE_COUNT = 10;

const STAGE_TITLES = [
  'الترحيب', 'بيئة العمل', 'ما البرمجة؟', 'أول برنامج', 'الأمر cout',
  'النص والرمز <<', 'نهاية التعليمة ;', 'عدة تعليمات', 'برنامجك الأول', 'التحقق من الفهم',
];

const program = (...body: string[]) => [
  '#include <iostream>', 'using namespace std;', '', 'int main() {', ...body.map((line) => (line ? `    ${line}` : '')), '    return 0;', '}', '',
].join('\n');

export const HELLO_PROGRAM = program('cout << "Hello";');
export const BROKEN_PROGRAM = program('cout << "Hello"');
export const TWO_LINES_PROGRAM = program('cout << "Hello";', 'cout << "Welcome";');
export const PROJECT_SKELETON = program('', '// Write your statements here', '');
export const PROJECT_LINES = ['My First C++ Program', 'I can print text', 'I can write multiple statements', 'Challenge One Completed'];

export type LessonStepId =
  | 'welcome' | 'env_editor' | 'env_run' | 'env_output' | 'meaning' | 'meaning_question'
  | 'first_run' | 'cout_intro' | 'cout_task' | 'quotes_intro' | 'arrows_task'
  | 'semi_intro' | 'semi_break' | 'semi_fix' | 'multi_intro' | 'multi_task'
  | 'endl_intro' | 'endl_task' | 'project' | 'quiz' | 'done';

export interface LessonProgress {
  v: 1;
  step: LessonStepId;
  passed: boolean;
  fails: number;
  mistakes: number;
  nudges: number;
  skills: string[];
  baseCode: string;
  quiz: { queue: string[]; correct: string[]; missed: string[] };
}

export interface LessonAction { type: string; [key: string]: unknown }

export interface LessonQuestion {
  id: string;
  prompt: string;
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
  /** تلميحات متدرجة: تلميح، ثم السبب بمثال، ثم مثال مشابه، ثم خطوة أصغر. */
  help?: string[];
}

const mark = (anchor: string): LessonAction => ({ type: 'highlight_text', anchor, line: 5 });
const spot = (target: string): LessonAction => ({ type: 'spotlight', target });

const STEPS: Record<LessonStepId, Step> = {
  welcome: {
    stage: 1, kind: 'info', next: 'env_editor', code: HELLO_PROGRAM, taskLabel: 'اضغط «التالي» لنبدأ.',
    say: 'أهلاً بك! اليوم ستكتب أول برنامج لك بلغة C++. لا تقلق إن لم تكن تعرف شيئاً عن البرمجة، سنمشي خطوة بخطوة. اضغط «التالي» لنبدأ.',
  },
  env_editor: {
    stage: 2, kind: 'info', next: 'env_run', taskLabel: 'تعرّف على المحرر.', actions: [spot('editor')],
    say: 'هذا هو المحرر، المكان الذي نكتب فيه للكمبيوتر ما نريده. ما تراه فيه الآن لا يلزمك فهمه كله بعد.',
  },
  env_run: {
    stage: 2, kind: 'info', next: 'env_output', taskLabel: 'تعرّف على زر التشغيل.', actions: [spot('run_button')],
    say: 'وهذا زر «تشغيل». نضغط عليه لنطلب من الكمبيوتر أن ينفذ ما كتبناه.',
  },
  env_output: {
    stage: 2, kind: 'info', next: 'meaning', taskLabel: 'تعرّف على منطقة النتائج.', actions: [spot('output'), { type: 'highlight_output' }],
    say: 'وهذه منطقة النتائج. هنا سترى ما يظهره البرنامج بعد تشغيله.',
  },
  meaning: {
    stage: 3, kind: 'info', next: 'meaning_question', taskLabel: 'اقرأ ثم اضغط «التالي».',
    say: 'تخيل أنك قلت لشخص: «اكتب HELLO على ورقة»، فهذه تعليمة. الكمبيوتر أيضاً ينفذ تعليمات، لكننا نكتبها له بلغة يفهمها، واسم لغتنا C++. كتابة هذه التعليمات اسمها البرمجة، والمكتوب منها اسمه الكود.',
  },
  meaning_question: {
    stage: 3, kind: 'question', next: 'first_run', taskLabel: 'أجب عن السؤال.', skill: 'code-is-instructions',
    say: 'سؤال واحد صغير قبل أن نكمل.',
  },
  first_run: {
    stage: 4, kind: 'run', next: 'cout_intro', code: HELLO_PROGRAM, taskLabel: 'اضغط «تشغيل» وشاهد النتيجة.', skill: 'run-program',
    actions: [spot('run_button')],
    say: 'في المحرر برنامج جاهز، ولا يلزمك فهم أسطره الآن. اضغط «تشغيل» وانظر ماذا يظهر في منطقة النتائج.',
    task: 'اضغط زر «تشغيل» دون تغيير أي شيء.',
    success: 'ممتاز، شغّلت أول برنامج C++. ظهرت `Hello` لأن في البرنامج تعليمة طلبت ذلك. بقية الأسطر هيكل ثابت نتركه كما هو، ويكفي أن تعرف أن التنفيذ يبدأ من `main`.',
    help: [
      'زر «تشغيل» أعلى المحرر. اضغط عليه مرة واحدة.',
      'إن كنت غيّرت شيئاً في الكود، استعمل زر إعادة الضبط ثم اضغط «تشغيل».',
    ],
  },
  cout_intro: {
    stage: 5, kind: 'info', next: 'cout_task', taskLabel: 'تعرّف على cout.', actions: [mark('cout')],
    say: 'هذه الكلمة `cout`. تخيلها مكبر صوت للبرنامج: ما نرسله إليها يظهر على الشاشة. مثلاً السطر `cout << "Hello";` هو الذي أظهر `Hello`.',
  },
  cout_task: {
    stage: 5, kind: 'run', next: 'quotes_intro', taskLabel: 'اعرض كلمة Welcome.', skill: 'cout',
    actions: [mark('Hello')],
    say: 'دورك الآن. في السطر 5 امسح كلمة `Hello` واكتب مكانها `Welcome`، ثم اضغط «تشغيل». غيّر الكلمة فقط، واترك ما حولها كما هو.',
    task: 'غيّر Hello إلى Welcome في السطر 5 ثم شغّل.',
    success: 'أحسنت، ظهرت `Welcome`. الكمبيوتر يعرض النص الذي تحدده أنت.',
    help: [
      'المطلوب تغيير الكلمة المكتوبة في السطر 5 بين العلامتين `"` فقط.',
      '`cout` تعرض ما بعدها. لذلك إذا غيّرت الكلمة تغيّر ما يظهر.',
      'مثال مشابه: لعرض `Cat` نكتب `cout << "Cat";`. افعل الشيء نفسه بكلمة `Welcome`.',
      'خطوة أصغر: ضع المؤشر بعد آخر حرف من الكلمة القديمة، وامسحها حرفاً حرفاً، ثم اكتب `Welcome` ولا تمسح علامتي `"`.',
    ],
  },
  quotes_intro: {
    stage: 6, kind: 'info', next: 'arrows_task', taskLabel: 'تعرّف على علامتي الاقتباس.', actions: [mark('"')],
    say: 'انظر إلى العلامتين `"` حول الكلمة. اسمهما علامتا الاقتباس، وتقولان للكمبيوتر إن ما بينهما نص نريد عرضه كما هو.',
  },
  arrows_task: {
    stage: 6, kind: 'run', next: 'semi_intro', taskLabel: 'اعرض My First Program.', skill: 'string-and-arrows',
    actions: [mark('<<')],
    say: 'والرمز `<<` يرسل النص إلى `cout` ليعرضه. الآن اجعل السطر 5 يعرض `My First Program` بين علامتي الاقتباس، ثم شغّل.',
    task: 'اعرض النص My First Program ثم شغّل.',
    success: 'أحسنت. صرت تعرف أين يوضع النص، وأن `<<` يرسله إلى `cout`.',
    help: [
      'اكتب النص الجديد كله بين العلامتين `"`.',
      'ترتيب التعليمة: `cout` ثم `<<` ثم النص بين `"` ثم `;`.',
      'مثال مشابه: `cout << "I like tea";` يعرض `I like tea`.',
      'خطوة أصغر: امسح الكلمة التي بين العلامتين فقط، ثم اكتب `My` وشغّل، ثم أكمل بقية الجملة.',
    ],
  },
  semi_intro: {
    stage: 7, kind: 'info', next: 'semi_break', taskLabel: 'تعرّف على الفاصلة المنقوطة.', actions: [mark(';')],
    say: 'في نهاية السطر علامة `;` واسمها الفاصلة المنقوطة. بها نخبر C++ أن هذه التعليمة انتهت.',
  },
  semi_break: {
    stage: 7, kind: 'run', next: 'semi_fix', code: BROKEN_PROGRAM, taskLabel: 'شغّل الكود الناقص ولاحظ.',
    say: 'وضعت لك برنامجاً حذفت منه `;` عمداً. لا تصلحه الآن، بل اضغط «تشغيل» لنرى ماذا يحدث عند نسيانها.',
    task: 'شغّل الكود كما هو لترى الخطأ.',
  },
  semi_fix: {
    stage: 7, kind: 'run', next: 'multi_intro', taskLabel: 'أصلح الخطأ ثم شغّل.', skill: 'semicolon',
    say: 'هذه رسالة خطأ، وهي ليست عقاباً بل معلومة: الكمبيوتر لم يعرف أين انتهت التعليمة. أضف `;` في نهاية السطر 5 ثم شغّل من جديد.',
    task: 'أضف ; في نهاية السطر 5 ثم شغّل.',
    success: 'ممتاز، أصلحت الخطأ بنفسك. هكذا يعمل المبرمج: يشغّل، يقرأ الخطأ، يفهم سببه، يصلحه، ثم يشغّل مرة أخرى.',
    help: [
      'راجع نهاية السطر 5.',
      'كل تعليمة `cout` تنتهي بـ `;` بعد علامة الاقتباس الأخيرة.',
      'مثال مشابه: `cout << "Cat";` لاحظ أن `;` آخر ما في السطر.',
      'خطوة أصغر: انقر بعد آخر علامة `"` في السطر 5، ثم اضغط مفتاح `;` مرة واحدة.',
    ],
  },
  multi_intro: {
    stage: 8, kind: 'info', next: 'multi_task', code: TWO_LINES_PROGRAM, taskLabel: 'لاحظ وجود تعليمتين.',
    say: 'البرنامج يستطيع تنفيذ أكثر من تعليمة، واحدة بعد الأخرى من الأعلى إلى الأسفل. هنا تعليمتان: الأولى تعرض `Hello` والثانية تعرض `Welcome`.',
  },
  multi_task: {
    stage: 8, kind: 'run', next: 'endl_intro', taskLabel: 'أضف تعليمة ثالثة.', skill: 'multiple-statements',
    say: 'أضف بنفسك تعليمة ثالثة في سطر جديد قبل `return 0;` تعرض `I am learning C++`. اكتبها بالطريقة نفسها، ثم شغّل.',
    task: 'أضف تعليمة ثالثة تعرض I am learning C++ ثم شغّل.',
    success: 'أحسنت، كتبت تعليمة كاملة بنفسك، ونفذها الكمبيوتر بعد التعليمتين السابقتين.',
    help: [
      'ابدأ سطراً جديداً بعد السطر 6 واكتب فيه تعليمة `cout` كاملة.',
      'التعليمة الكاملة أربعة أجزاء: `cout` ثم `<<` ثم النص بين `"` ثم `;`.',
      'مثال مشابه: `cout << "I like tea";`. غيّر النص إلى المطلوب.',
      'خطوة أصغر: انقر في آخر السطر 6، اضغط Enter، ثم اكتب `cout` فقط. بعدها أكمل الأجزاء واحداً واحداً.',
    ],
  },
  endl_intro: {
    stage: 8, kind: 'info', next: 'endl_task', taskLabel: 'تعرّف على endl.', actions: [{ type: 'highlight_output' }],
    say: 'هل لاحظت أن الكلمات ظهرت ملتصقة في سطر واحد؟ لننتقل إلى سطر جديد نضيف `<< endl` بعد النص وقبل `;`. مثل: `cout << "Hi" << endl;`.',
  },
  endl_task: {
    stage: 8, kind: 'run', next: 'project', taskLabel: 'اجعل كل جملة في سطر.', skill: 'new-line',
    say: 'أضف `<< endl` في السطر 5 وفي السطر 6، ثم شغّل. ستظهر كل جملة في سطر مستقل.',
    task: 'أضف << endl إلى السطرين 5 و6 ثم شغّل.',
    success: 'ممتاز، ظهرت كل جملة في سطرها. أنت الآن تملك كل ما يلزم لكتابة برنامجك.',
    help: [
      'ضع `<< endl` قبل `;` وليس بعدها.',
      '`endl` ليست نصاً، فاكتبها خارج علامتي الاقتباس.',
      'مثال مشابه: `cout << "Cat" << endl;`.',
      'خطوة أصغر: عدّل السطر 5 وحده وشغّل ولاحظ الفرق، ثم عدّل السطر 6.',
    ],
  },
  project: {
    stage: 9, kind: 'run', next: 'quiz', code: PROJECT_SKELETON, taskLabel: 'اكتب برنامجك: أربعة أسطر.', skill: 'independent-program',
    say: 'حان وقت برنامجك الأول. اكتب مكان التعليق تعليمات تعرض الأسطر الأربعة الظاهرة في بطاقة «المطلوب»، كل جملة في سطر، ثم شغّل. هذه المرة تكتبها كلها بنفسك.',
    task: 'اكتب أربع تعليمات تعرض الأسطر المطلوبة ثم شغّل.',
    success: 'رائع، كتبت برنامجاً كاملاً بنفسك. بقيت أسئلة قصيرة لنتأكد أن الأفكار ثبتت.',
    help: [
      'ابدأ بالسطر الأول وحده، ثم شغّل لتتأكد منه.',
      'كل سطر في الناتج يحتاج تعليمة `cout` تنتهي بـ `<< endl;`.',
      'مثال مشابه: `cout << "I like tea" << endl;` غيّر النص في كل سطر.',
      'خطوة أصغر: اكتب تعليمة واحدة فقط تعرض `My First C++ Program` وشغّلها.',
    ],
  },
  quiz: { stage: 10, kind: 'question', next: 'done', taskLabel: 'أجب عن الأسئلة.', say: 'أربعة أسئلة قصيرة. يكفيك ثلاث إجابات صحيحة.' },
  done: {
    stage: 10, kind: 'done', taskLabel: 'أكملت التحدي.',
    say: 'رائع! لقد كتبت برنامجك الأول بنفسك. صرت تعرف كيف تعرض النصوص وتكتب عدة تعليمات وتصلح خطأ في C++. هذه أول خطوة حقيقية في رحلتك البرمجية.',
  },
};

interface Question extends LessonQuestion { correct: string; why: string }

const QUESTIONS: Record<string, Question> = {
  meaning: {
    id: 'meaning', prompt: 'عندما نكتب كوداً، ماذا نعطي للكمبيوتر؟', correct: 'b',
    options: [{ id: 'a', label: 'صورة' }, { id: 'b', label: 'تعليمات' }, { id: 'c', label: 'كهرباء' }],
    why: 'الكود تعليمات، كأنك تقول لشخص: «اكتب HELLO».',
  },
  cout: {
    id: 'cout', prompt: 'ما وظيفة `cout`؟', correct: 'b',
    options: [{ id: 'a', label: 'حذف البرنامج' }, { id: 'b', label: 'عرض النص على الشاشة' }, { id: 'c', label: 'تشغيل الكمبيوتر' }],
    why: '`cout` هي التي تعرض ما نرسله إليها على الشاشة.',
  },
  quotes: {
    id: 'quotes', prompt: 'لماذا نضع النص بين `" "`؟', correct: 'a',
    options: [{ id: 'a', label: 'لأنه نص نريد عرضه' }, { id: 'b', label: 'لأنه اسم البرنامج' }, { id: 'c', label: 'لأنه ينهي التعليمة' }],
    why: 'علامتا الاقتباس تحددان النص الذي سيظهر كما هو.',
  },
  semicolon: {
    id: 'semicolon', prompt: 'ما وظيفة `;`؟', correct: 'c',
    options: [{ id: 'a', label: 'عرض النص' }, { id: 'b', label: 'بدء البرنامج' }, { id: 'c', label: 'إنهاء التعليمة' }],
    why: '`;` تقول للكمبيوتر إن التعليمة انتهت.',
  },
  lines: {
    id: 'lines', prompt: 'تريد عرض كلمتين في سطرين مختلفين. ماذا تفعل؟', correct: 'b',
    options: [{ id: 'a', label: 'أضع مسافة بينهما داخل الاقتباس' }, { id: 'b', label: 'أضيف `<< endl` بعد الكلمة الأولى' }, { id: 'c', label: 'أحذف `;`' }],
    why: '`endl` تنقل العرض إلى سطر جديد.',
  },
};
const FINAL_QUESTIONS = ['cout', 'quotes', 'semicolon', 'lines'];
const PASS_MARK = 3;

export function initialLessonProgress(): LessonProgress {
  return { v: 1, step: 'welcome', passed: false, fails: 0, mistakes: 0, nudges: 0, skills: [], baseCode: HELLO_PROGRAM, quiz: { queue: [], correct: [], missed: [] } };
}

export function readLessonProgress(value: unknown): LessonProgress | null {
  const raw = value as Partial<LessonProgress> | null | undefined;
  if (!raw || raw.v !== 1 || typeof raw.step !== 'string' || !Object.prototype.hasOwnProperty.call(STEPS, raw.step)) return null;
  const count = (n: unknown) => (typeof n === 'number' && n > 0 ? Math.min(999, Math.floor(n)) : 0);
  const ids = (list: unknown) => (Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string').slice(0, 20) : []);
  return {
    v: 1, step: raw.step, passed: raw.passed === true,
    fails: count(raw.fails), mistakes: count(raw.mistakes), nudges: count(raw.nudges),
    skills: ids(raw.skills),
    baseCode: typeof raw.baseCode === 'string' ? raw.baseCode.slice(0, 5000) : HELLO_PROGRAM,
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

function meetsGoal(step: LessonStepId, code: string, stdout: string): boolean {
  const lines = outputLines(stdout);
  const all = lines.join('\n');
  if (coutCount(code) === 0) return false;
  switch (step) {
    case 'first_run': return lines.length > 0;
    case 'cout_task': return similar(all, 'Welcome');
    case 'arrows_task': return similar(all, 'My First Program');
    case 'semi_fix': return lines.length > 0;
    case 'multi_task': return coutCount(code) >= 3 && normalize(all.replace(/\n/g, '')).includes('learning');
    case 'endl_task': return lines.length >= 3;
    case 'project': return lines.length === PROJECT_LINES.length && PROJECT_LINES.every((expected, index) => similar(lines[index], expected));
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
    ...(progress.step === 'project' && !progress.passed ? { target: PROJECT_LINES.join('\n') } : {}),
    ...extra,
  };
}

const publicQuestion = ({ id, prompt, options }: Question): LessonQuestion => ({ id, prompt, options });
const currentQuestion = (progress: LessonProgress) => (progress.step === 'meaning_question' ? QUESTIONS.meaning : QUESTIONS[progress.quiz.queue[0]]);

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
  if (progress.step === 'meaning_question') {
    const learned = { ...progress, skills: right ? [...progress.skills, 'code-is-instructions'] : progress.skills };
    if (right) return enter(learned, 'first_run', 'صحيح، نعطيه تعليمات.');
    if (progress.fails === 0) {
      return reply({ ...progress, fails: 1, mistakes: progress.mistakes + 1 }, 'لنأخذها أبسط: عندما تقول لصديقك «افتح الباب» فأنت تعطيه تعليمة. والكود هو ما نقوله للكمبيوتر. حاول مرة أخرى.', {
        nextReady: true, emotion: 'empathetic', extra: { question: publicQuestion(question) },
      });
    }
    return enter(learned, 'first_run', 'الجواب: تعليمات. سترى ذلك بعينك الآن.');
  }

  const quiz = {
    queue: progress.quiz.queue.slice(1),
    correct: right ? [...progress.quiz.correct, question.id] : progress.quiz.correct,
    missed: right ? progress.quiz.missed : [...progress.quiz.missed, question.id],
  };
  const mistakes = progress.mistakes + (right ? 0 : 1);
  const feedback = right ? 'إجابة صحيحة.' : `ليست هذه. ${question.why}`;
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
    return reply({ ...progress, passed: true, skills }, step.success ?? 'أحسنت.', { nextReady: true, emotion: 'proud', actions: [{ type: 'highlight_output' }] });
  }

  const failed = { ...progress, fails: progress.fails + 1, mistakes: progress.mistakes + 1 };
  if (progress.step === 'project') {
    const lines = outputLines(stdout);
    const matched = PROJECT_LINES.filter((expected, index) => lines[index] !== undefined && similar(lines[index], expected)).length;
    const glued = lines.length < PROJECT_LINES.length && PROJECT_LINES.filter((expected) => normalize(stdout).includes(normalize(expected))).length > matched;
    const wrong = lines.findIndex((line, index) => index < PROJECT_LINES.length && !similar(line, PROJECT_LINES[index]));
    // التقدم الجزئي يُذكر أولاً، والتلميح يكمل ما بقي دون إعادة الطالب إلى البداية.
    const feedback = glued ? 'بعض الجمل ظهرت ملتصقة في سطر واحد. تذكّر `<< endl` في نهاية كل تعليمة.'
      : matched === 0 ? `البرنامج يعمل، لكن الناتج يختلف عن المطلوب. ${helpFor(failed, failed.fails - 1)}`
        : wrong >= 0 ? `أحسنت، الأسطر الصحيحة: ${matched} من 4. قارن السطر ${wrong + 1} في الناتج بالمطلوب.`
          : lines.length < PROJECT_LINES.length ? `أحسنت، الأسطر الصحيحة: ${matched} من 4. أضف ما بقي بالطريقة نفسها.`
            : 'الأسطر الأربعة صحيحة، لكن ظهر بعدها سطر زائد. احذف تعليمته ثم شغّل.';
    return reply(failed, feedback);
  }
  const literalEndl = stdout.includes('endl') ? 'ظهرت كلمة `endl` نصاً لأنها داخل علامتي الاقتباس، وما بينهما يُعرض كما هو. ' : '';
  return reply(failed, `البرنامج يعمل، لكن الناتج ليس المطلوب بعد. ${literalEndl}${helpFor(failed, failed.fails - 1)}`);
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
