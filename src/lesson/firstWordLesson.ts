/**
 * مدير مراحل التحدي الأول (first-word).
 * النظام هو من يقرر الانتقال والإكمال؛ النموذج يشرح ويساعد فقط ولا يغيّر التقدم.
 * وحدة نقية يستعملها الخادم (القرار) والعميل (الأنواع).
 */

export const FIRST_WORD_STAGE_COUNT = 10;

const STAGE_TITLES = [
  'الترحيب', 'بيئة العمل', 'ما البرمجة؟', 'أول برنامج', 'الأمر cout',
  'النص والرمز <<', 'نهاية الأمر ;', 'عدة أوامر', 'برنامجك الأول', 'التحقق من الفهم',
];

const program = (...body: string[]) => [
  '#include <iostream>', 'using namespace std;', '', 'int main() {', ...body.map((line) => (line ? `    ${line}` : '')), '    return 0;', '}', '',
].join('\n');

export const HELLO_PROGRAM = program('cout << "Hello";');
export const BROKEN_PROGRAM = program('cout << "Hello"');
export const TWO_LINES_PROGRAM = program('cout << "Hello";', 'cout << "Welcome";');
export const PROJECT_SKELETON = program('', '// اكتب أوامرك تحت هذا السطر', '');
export const PROJECT_LINES = ['My First C++ Program', 'I can print text', 'I can write multiple statements', 'Challenge One Completed'];

export type LessonStepId =
  | 'welcome' | 'env_editor' | 'env_run' | 'env_output' | 'meaning' | 'meaning_question'
  | 'first_run' | 'fixed_lines' | 'cout_intro' | 'cout_task' | 'quotes_intro' | 'arrows_task'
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
  successActions?: LessonAction[];
  skill?: string;
  /** تلميحات متدرجة: تلميح، ثم السبب بمثال، ثم مثال مشابه، ثم خطوة أصغر. */
  help?: string[];
}

const mark = (anchor: string): LessonAction => ({ type: 'highlight_text', anchor, line: 5 });
const spot = (target: string): LessonAction => ({ type: 'spotlight', target });

const STEPS: Record<LessonStepId, Step> = {
  welcome: {
    stage: 1, kind: 'info', next: 'env_editor', code: HELLO_PROGRAM, taskLabel: 'اضغط «التالي» لنبدأ.',
    say: 'أهلاً بك. قد تتساءل الآن: «هل البرمجة لي أنا؟». الجواب ستراه بعينك بعد دقائق، حين يطيعك الكمبيوتر ويعرض ما كتبته أنت. هنا لن تتفرج على البرمجة، بل ستصنعها بيدك. اضغط «التالي».',
  },
  env_editor: {
    stage: 2, kind: 'info', next: 'env_run', taskLabel: 'تعرّف على المحرر.', actions: [spot('editor')],
    say: 'قد تتساءل: «أين سأكتب؟». هنا، في المربع ذي الأسطر المرقمة، واسمه «المحرر». هذه ورشتك: ما تكتبه فيه يصبح طلباً للكمبيوتر، والرقم على يسار كل سطر هو رقمه. اضغط «التالي».',
  },
  env_run: {
    stage: 2, kind: 'info', next: 'env_output', taskLabel: 'تعرّف على زر التشغيل.', actions: [spot('run_button')],
    say: 'وهذا زر «تشغيل»: لحظة تقول فيها للكمبيوتر «نفّذ». قد تخشى أن تفسد شيئاً، فاطمئن، لن يحدث. لا تضغطه بعد. اضغط «التالي».',
  },
  env_output: {
    stage: 2, kind: 'info', next: 'meaning', taskLabel: 'تعرّف على مربع النتيجة.', actions: [spot('output'), { type: 'highlight_output' }],
    say: 'وقد تتساءل: «كيف أعرف أنه فهمني؟». من هذا المربع، واسمه «النتيجة»، ففيه يرد الكمبيوتر عليك. اضغط «التالي».',
  },
  meaning: {
    stage: 3, kind: 'info', next: 'meaning_question', taskLabel: 'اقرأ ثم اضغط «التالي».',
    say: 'قد تتساءل الآن: «ما البرمجة أصلاً؟». هي أن تطلب من الكمبيوتر شيئاً فينفذه، وكل طلب اسمه «أمر». نكتب الأوامر بلغة C++، وما نكتبه في المحرر اسمه «الكود». اضغط «التالي».',
  },
  meaning_question: {
    stage: 3, kind: 'question', next: 'first_run', taskLabel: 'أجب عن السؤال.', skill: 'code-is-instructions',
    say: 'لنثبّت أهم فكرة الآن. اختر إجابة من البطاقة.',
  },
  first_run: {
    stage: 4, kind: 'run', next: 'fixed_lines', code: HELLO_PROGRAM, taskLabel: 'اضغط «تشغيل» وشاهد النتيجة.', skill: 'run-program',
    successActions: [mark('cout')],
    actions: [spot('run_button')],
    say: 'حانت اللحظة التي يتذكرها كل مبرمج: تشغيل أول برنامج. الكود جاهز ولا تحتاج إلى فهمه بعد. اضغط «تشغيل»، ثم انظر إلى مربع «النتيجة».',
    task: 'اضغط زر «تشغيل» دون تغيير أي شيء.',
    success: 'فعلتها! ظهرت كلمة `Hello` لأن السطر رقم 5 طلب ذلك. قبل قليل كنت تنظر إلى الكود، والآن شغّلته. اضغط «التالي».',
    help: [
      'اضغط الزر المكتوب عليه «تشغيل»، مرة واحدة.',
      'إن كنت غيّرت شيئاً في المحرر، فاضغط «إعادة الضبط» ثم «تشغيل».',
    ],
  },
  fixed_lines: {
    stage: 4, kind: 'info', next: 'cout_intro', taskLabel: 'مكانك بين int main() و return 0.',
    say: 'قد تتساءل الآن: «هل عليّ أن أفهم كل هذه الأسطر؟». لا. الأسطر الباهتة أساس ثابت، مثل أساس البيت: يحمل البرنامج ولا تلمسه. ساحتك أنت بين السطر `int main() {` والسطر `return 0;`، فضع تركيزك كله هنا. اضغط «التالي».',
  },
  cout_intro: {
    stage: 5, kind: 'info', next: 'cout_task', taskLabel: 'تعرّف على cout.', actions: [mark('cout')],
    say: 'قد تتساءل: «ما الذي جعل `Hello` تظهر؟». إنها الكلمة `cout` في أول السطر رقم 5، ومعناها: «اعرض على الشاشة». كلمة واحدة، وبها تجعل الكمبيوتر يتكلم. اضغط «التالي».',
  },
  cout_task: {
    stage: 5, kind: 'run', next: 'quotes_intro', taskLabel: 'اعرض كلمة Welcome.', skill: 'cout',
    actions: [mark('Hello')],
    say: 'الآن تنتقل من المشاهدة إلى القيادة. في السطر رقم 5 امسح كلمة `Hello` واكتب مكانها `Welcome`، ولا تمسح غيرها، ثم اضغط «تشغيل». وإن أخطأت فزر «إعادة الضبط» يعيد كل شيء.',
    task: 'في السطر 5 بدّل كلمة Hello إلى Welcome، ثم اضغط «تشغيل».',
    success: 'رأيت؟ غيّرت كلمة، فتغيّر ما يعرضه الكمبيوتر. أنت من يقرر الآن. اضغط «التالي».',
    help: [
      'غيّر الكلمة فقط في السطر رقم 5.',
      'اترك العلامتين `"` في مكانهما، وغيّر ما بينهما.',
      'لو أردنا كلمة `Cat` لكتبنا `cout << "Cat";`. أنت تكتب `Welcome`.',
      'انقر بعد آخر حرف من الكلمة، وامسح حروفها واحداً واحداً، ثم اكتب `Welcome`.',
    ],
  },
  quotes_intro: {
    stage: 6, kind: 'info', next: 'arrows_task', taskLabel: 'تعرّف على علامتي الاقتباس.', actions: [mark('"')],
    say: 'قد تتساءل: «كيف عرف الكمبيوتر ما يعرضه بالضبط؟». من العلامتين `"` قبل الكلمة وبعدها، واسمهما «علامتا الاقتباس». كل ما تضعه بينهما يظهر كما كتبته. اضغط «التالي».',
  },
  arrows_task: {
    stage: 6, kind: 'run', next: 'semi_intro', taskLabel: 'اعرض My First Program.', skill: 'string-and-arrows',
    actions: [mark('<<')],
    say: 'وقد تتساءل: «وما هذه `<<`؟». هي الساعي: تأخذ ما بعدها وتوصله إلى الشاشة. أثبت ذلك بنفسك: في السطر رقم 5 امسح ما بين علامتي الاقتباس، واكتب `My First Program`، ثم اضغط «تشغيل».',
    task: 'في السطر 5 اكتب My First Program بين علامتي الاقتباس، ثم اضغط «تشغيل».',
    success: 'ممتاز! جملة كاملة من اختيار يدك ظهرت على الشاشة. اضغط «التالي».',
    help: [
      'اكتب الجملة كلها بين العلامتين `"` في السطر رقم 5.',
      'السطر يبقى بهذا الترتيب: `cout` ثم `<<` ثم الجملة بين علامتي الاقتباس ثم `;`.',
      'لو أردنا `I like tea` لكتبنا `cout << "I like tea";`.',
      'امسح ما بين العلامتين فقط، ثم اكتب الجملة حرفاً حرفاً.',
    ],
  },
  semi_intro: {
    stage: 7, kind: 'info', next: 'semi_break', taskLabel: 'تعرّف على الفاصلة المنقوطة.', actions: [mark(';')],
    say: 'بقيت علامة صغيرة في آخر السطر رقم 5: `;` واسمها «الفاصلة المنقوطة». قد تتساءل: «ما أهميتها؟». هي تقول للكمبيوتر: انتهى أمري، مثل النقطة في آخر الجملة. اضغط «التالي».',
  },
  semi_break: {
    stage: 7, kind: 'run', next: 'semi_fix', code: BROKEN_PROGRAM, taskLabel: 'شغّل الكود الناقص ولاحظ.',
    say: 'قد تتساءل: «وماذا لو نسيتها؟». المبرمج القوي لا يخاف هذا السؤال بل يجرّبه. حذفتُ `;` من آخر السطر رقم 5 عمداً، فلا تصلح شيئاً الآن، فقط اضغط «تشغيل».',
    task: 'لا تغيّر شيئاً، واضغط «تشغيل».',
  },
  semi_fix: {
    stage: 7, kind: 'run', next: 'multi_intro', taskLabel: 'أصلح الخطأ ثم شغّل.', skill: 'semicolon',
    say: 'هذه رسالة خطأ، وقد تظن أنك أفسدت شيئاً. لا: الكمبيوتر يخبرك فقط أن شيئاً ينقصه، وهو `;`. اكتبها في آخر السطر رقم 5، ثم اضغط «تشغيل».',
    task: 'اكتب ; في آخر السطر 5، ثم اضغط «تشغيل».',
    success: 'رائع! رأيت الخطأ وأصلحته، وهذه أقوى مهارة عند المبرمج. اضغط «التالي».',
    help: [
      'انظر إلى آخر السطر رقم 5.',
      'مكان `;` بعد علامة الاقتباس الثانية مباشرة.',
      'السطر الصحيح يشبه هذا: `cout << "Cat";`.',
      'انقر بعد آخر علامة `"` في السطر رقم 5، ثم اكتب `;` مرة واحدة.',
    ],
  },
  multi_intro: {
    stage: 8, kind: 'info', next: 'multi_task', code: TWO_LINES_PROGRAM, taskLabel: 'لاحظ وجود أمرين.',
    say: 'قد تتساءل: «هل أستطيع أن أطلب أكثر من شيء؟». نعم. أمامك أمران: السطر رقم 5 يعرض `Hello`، والسطر رقم 6 يعرض `Welcome`، والكمبيوتر ينفذهما من الأعلى إلى الأسفل. اضغط «التالي».',
  },
  multi_task: {
    stage: 8, kind: 'run', next: 'endl_intro', taskLabel: 'أضف أمراً ثالثاً.', skill: 'multiple-statements',
    say: 'الآن تصنع أمراً من الصفر. انقر في آخر السطر رقم 6 ثم اضغط مفتاح Enter. في السطر الجديد اكتب أمراً مثل السطر رقم 6، واجعل ما بين علامتي الاقتباس `I am learning C++`، ثم اضغط «تشغيل».',
    task: 'أضف في السطر 7 أمراً يعرض I am learning C++، ثم اضغط «تشغيل».',
    success: 'هذا إنجاز حقيقي: أمر كامل كتبته من الصفر، ونفذه الكمبيوتر. اضغط «التالي».',
    help: [
      'الأمر الجديد مكانه السطر رقم 7، قبل `return 0;`.',
      'الأمر الكامل: `cout` ثم `<<` ثم الجملة بين علامتي الاقتباس ثم `;`.',
      'لو أردنا `I like tea` لكتبنا `cout << "I like tea";`.',
      'اكتب `cout` أولاً، ثم أضف الأجزاء الباقية واحداً واحداً.',
    ],
  },
  endl_intro: {
    stage: 8, kind: 'info', next: 'endl_task', taskLabel: 'تعرّف على endl.', actions: [{ type: 'highlight_output' }],
    say: 'قد تتساءل: «لماذا التصقت الجمل في مربع النتيجة؟». لأن الكمبيوتر لا ينتقل إلى سطر جديد إلا إذا طلبت منه، والطلب هو `<< endl` قبل `;`. مثال: `cout << "Hi" << endl;`. اضغط «التالي».',
  },
  endl_task: {
    stage: 8, kind: 'run', next: 'project', taskLabel: 'اجعل كل جملة في سطر.', skill: 'new-line',
    say: 'رتّب ما يعرضه برنامجك. اكتب `<< endl` في السطر رقم 5 وفي السطر رقم 6، بعد علامة الاقتباس الثانية وقبل `;`. لا تغيّر السطر رقم 7، ثم اضغط «تشغيل».',
    task: 'أضف << endl قبل ; في السطرين 5 و6، ثم اضغط «تشغيل».',
    success: 'انظر إلى النتيجة: كل جملة في سطرها، مرتبة كما أردت. اضغط «التالي».',
    help: [
      'مكان `<< endl` قبل `;` وليس بعدها.',
      'اكتب `endl` خارج علامتي الاقتباس.',
      'السطر الصحيح يشبه هذا: `cout << "Cat" << endl;`.',
      'ابدأ بالسطر رقم 5 وحده واضغط «تشغيل»، ثم عدّل السطر رقم 6.',
    ],
  },
  project: {
    stage: 9, kind: 'run', next: 'quiz', code: PROJECT_SKELETON, taskLabel: 'اكتب برنامجك: أربعة أسطر.', skill: 'independent-program',
    say: 'قد تتساءل: «هل أستطيع وحدي؟». نعم، فكل ما تحتاجه جرّبته بيدك. انقر في السطر الفارغ رقم 7، واكتب أربعة أوامر، كل أمر في سطر، لتظهر جمل بطاقة «المطلوب أن يظهر». أنهِ كل أمر بـ `<< endl;` ثم اضغط «تشغيل».',
    task: 'اكتب أربعة أوامر تعرض جمل بطاقة «المطلوب أن يظهر»، ثم اضغط «تشغيل».',
    success: 'توقف لحظة وانظر: أربعة أسطر على الشاشة، كل أمر فيها من كتابتك. اضغط «التالي».',
    help: [
      'ابدأ بأمر واحد للجملة الأولى، ثم اضغط «تشغيل».',
      'كل جملة تحتاج أمر `cout` خاصاً بها وينتهي بـ `<< endl;`.',
      'مثال بجملة أخرى: `cout << "I like tea" << endl;`.',
      'اكتب الآن أمراً واحداً فقط يعرض `My First C++ Program`.',
    ],
  },
  quiz: { stage: 10, kind: 'question', next: 'done', taskLabel: 'أجب عن الأسئلة.', say: 'كتبتَ البرنامج، وبقي أن تتأكد أنك فهمته لا حفظته. أربعة أسئلة عما جربته بيدك، وتنجح بثلاث إجابات صحيحة.' },
  done: {
    stage: 10, kind: 'done', taskLabel: 'أكملت التحدي.',
    say: 'قبل دقائق ربما سألت: «هل البرمجة لي؟». الآن لديك الجواب: كتبت برنامجاً يعرض كلماتك، وأصلحت خطأ بنفسك. هكذا نتعلم هنا، بالتجربة لا بالحفظ.',
  },
};

interface Question extends LessonQuestion { correct: string; why: string }

const QUESTIONS: Record<string, Question> = {
  meaning: {
    id: 'meaning', prompt: 'ماذا نكتب للكمبيوتر في المحرر؟', correct: 'b',
    options: [{ id: 'a', label: 'صورة' }, { id: 'b', label: 'أوامر' }, { id: 'c', label: 'كهرباء' }],
    why: 'نكتب في المحرر أوامر، أي طلبات من الكمبيوتر.',
  },
  cout: {
    id: 'cout', prompt: 'ما وظيفة `cout`؟', correct: 'b',
    options: [{ id: 'a', label: 'حذف البرنامج' }, { id: 'b', label: 'عرض النص على الشاشة' }, { id: 'c', label: 'تشغيل الكمبيوتر' }],
    why: '`cout` هي التي تعرض ما نرسله إليها على الشاشة.',
  },
  quotes: {
    id: 'quotes', prompt: 'لماذا نضع النص بين `" "`؟', correct: 'a',
    options: [{ id: 'a', label: 'لأنه نص نريد عرضه' }, { id: 'b', label: 'لأنه اسم البرنامج' }, { id: 'c', label: 'لأنه ينهي الأمر' }],
    why: 'علامتا الاقتباس تحددان النص الذي سيظهر كما هو.',
  },
  semicolon: {
    id: 'semicolon', prompt: 'ما وظيفة `;`؟', correct: 'c',
    options: [{ id: 'a', label: 'عرض النص' }, { id: 'b', label: 'بدء البرنامج' }, { id: 'c', label: 'إنهاء الأمر' }],
    why: '`;` تقول للكمبيوتر إن الأمر انتهى.',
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

/** الإطار الثابت: من أول الملف إلى `int main() {`، ومن `return 0;` إلى آخره. */
export function fixedRanges(code: string): Array<{ line: number; from: number; to: number; endLine: number }> {
  const lines = code.split('\n');
  const open = lines.findIndex((text) => /\bint\s+main\s*\(/.test(text));
  let close = -1;
  let last = lines.length - 1;
  lines.forEach((text, index) => { if (/^\s*return\s+0\s*;/.test(text)) close = index; });
  while (last > 0 && !lines[last].trim()) last -= 1;
  if (open < 0 || close <= open) return [];
  const range = (first: number, end: number) => ({ line: first + 1, from: 1, endLine: end + 1, to: lines[end].length + 1 });
  return [range(0, open), range(close, last)];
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
    if (/\b(Cout|COUT|CouT)\b/.test(text)) return { line, message: `${at} خطأ صغير في اسم الأمر. اكتب \`cout\` بحروف صغيرة كلها.` };
    if (!/\bcout\b/.test(text)) continue;
    if ((text.match(/(?<!\\)"/g) ?? []).length % 2 === 1) return { line, message: `${at} علامة اقتباس واحدة فقط. الكلام الذي تريد عرضه يحتاج علامة \`"\` قبله وأخرى بعده.` };
    if (/<<\s*(?!endl\b|std::)[A-Za-z_]/.test(text.replace(/"(?:\\.|[^"\\])*"/g, '""'))) return { line, message: `اقتربت! ${at} الكلمة التي تريد عرضها يجب أن تكون بين علامتي اقتباس.` };
    if (/\bcout\s*(?:<(?!<)|")/.test(text)) return { line, message: `${at} ينقص الرمز \`<<\` بين \`cout\` والنص. هو مكوّن من علامتين متلاصقتين.` };
    if (!/;\s*$/.test(text)) return { line, message: `${at} ينقص آخرَ الأمر شيء. ما العلامة التي تخبر الكمبيوتر أن الأمر انتهى؟` };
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
    if (right) return enter(learned, 'first_run', 'صحيح، نكتب له أوامر.');
    if (progress.fails === 0) {
      return reply({ ...progress, fails: 1, mistakes: progress.mistakes + 1 }, 'لنجرّب بمثال: عندما تقول لصديقك «افتح الباب» فأنت تعطيه أمراً. ونحن نعطي الكمبيوتر أوامر أيضاً. اختر الإجابة مرة أخرى.', {
        nextReady: true, emotion: 'empathetic', extra: { question: publicQuestion(question) },
      });
    }
    return enter(learned, 'first_run', 'الإجابة الصحيحة: أوامر.');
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
    return reply({ ...progress, baseCode: BROKEN_PROGRAM }, 'أضفت `;` قبل أن ترى الخطأ. أعدت الكود بدونها. لا تغيّر شيئاً، واضغط «تشغيل».', { extra: { setCode: BROKEN_PROGRAM } });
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
    return reply({ ...progress, passed: true, skills }, step.success ?? 'أحسنت.', { nextReady: true, emotion: 'proud', actions: step.successActions ?? [{ type: 'highlight_output' }] });
  }

  const failed = { ...progress, fails: progress.fails + 1, mistakes: progress.mistakes + 1 };
  if (progress.step === 'project') {
    const lines = outputLines(stdout);
    const matched = PROJECT_LINES.filter((expected, index) => lines[index] !== undefined && similar(lines[index], expected)).length;
    const glued = lines.length < PROJECT_LINES.length && PROJECT_LINES.filter((expected) => normalize(stdout).includes(normalize(expected))).length > matched;
    const wrong = lines.findIndex((line, index) => index < PROJECT_LINES.length && !similar(line, PROJECT_LINES[index]));
    // التقدم الجزئي يُذكر أولاً، والتلميح يكمل ما بقي دون إعادة الطالب إلى البداية.
    const feedback = glued ? 'بعض الجمل ظهرت ملتصقة في سطر واحد. تذكّر `<< endl` قبل \`;\` في كل أمر.'
      : matched === 0 ? `البرنامج يعمل، لكن الناتج يختلف عن المطلوب. ${helpFor(failed, failed.fails - 1)}`
        : wrong >= 0 ? `أحسنت، الأسطر الصحيحة: ${matched} من 4. قارن السطر ${wrong + 1} في الناتج بالمطلوب.`
          : lines.length < PROJECT_LINES.length ? `أحسنت، الأسطر الصحيحة: ${matched} من 4. أضف ما بقي بالطريقة نفسها.`
            : 'الأسطر الأربعة صحيحة، لكن ظهر بعدها سطر زائد. احذف الأمر الزائد ثم اضغط «تشغيل».';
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
      return reply(progress, `سؤال في مكانه. لا تحتاج إلى جوابه لتكمل هذه الخطوة، فاطمئن. ${step.task ? `مهمتك الآن: ${step.task}` : 'اضغط «التالي» لنكمل.'}`, {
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
