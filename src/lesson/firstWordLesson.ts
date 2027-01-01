import { sameOutput } from '../engine/leniency';
/**
 * مدير مشاهد الدرس الأول (first-word): 18 مشهداً في 10 مراحل.
 * النظام هو من يقرر الانتقال والتحقق والإكمال وإتاحة زر التشغيل؛ النموذج يشرح ويجيب بالكلام والإبراز فقط، ولا يتدخل إلا بعد فعل يطلب رداً من الطالب.
 * وحدة نقية يستعملها الخادم (القرار) والعميل (الأنواع). لا تعتمد على أي عنصر واجهة خاص.
 */

export const FIRST_WORD_STAGE_COUNT = 10;

const STAGE_TITLES = [
  'ما الذي يجعل الكمبيوتر يعمل؟', 'أول تشغيل', 'اعرض ما تختاره', 'عرض أم حساب؟', 'لماذا لا يعمل؟',
  'شكل النتيجة', 'اكتشف الأخطاء', 'برنامجك الأول', 'هل فهمت؟', 'إكمال الدرس',
];

const program = (...body: string[]) => [
  '#include <iostream>', 'using namespace std;', '', 'int main() {', ...body.map((line) => (line ? `    ${line}` : '')), '    return 0;', '}', '',
].join('\n');

export const HELLO_PROGRAM = program('cout << "Hello";');
export const MATH_PROGRAM = program('cout << "2+3";');
export const BROKEN_PROGRAM = program('cout << "Hello"');
export const TWO_LINES_PROGRAM = program('cout << "Hello";', 'cout << "Welcome";');
export const ADD_PROGRAM = program('cout << "Hello" << endl;', 'cout << "Welcome" << endl;', '');
export const BUGGY_PROGRAM = program('Cout << "I found" << endl;', 'cout << "the bugs << endl;');
export const PROJECT_SKELETON = program('', '');

export type LessonStepId =
  | 'welcome' | 'tea' | 'first_run' | 'which_line' | 'name_task' | 'math_guess' | 'math_run' | 'math_task'
  | 'semi_break' | 'semi_fix' | 'lines_guess' | 'lines_run' | 'endl_task' | 'add_task' | 'bugs' | 'project' | 'quiz' | 'done';

export interface LessonProgress {
  v: 3;
  step: LessonStepId;
  passed: boolean;
  /** محاولات خاطئة في المشهد الحالي. */
  fails: number;
  /** مجموع الأخطاء في الدرس كله. */
  mistakes: number;
  /** عدد التلميحات التي طلبها الطالب في المشهد الحالي. */
  nudges: number;
  skills: string[];
  /** كود المشهد الأصلي الذي يعيده زر إعادة الضبط. */
  baseCode: string;
  /** الاسم الذي عرضه الطالب بنفسه، ويُطلب منه في برنامجه الأخير. */
  name?: string;
  /** توقّع الطالب الذي ننتظر تشغيله لنقارنه بالناتج الفعلي. */
  guess?: string;
  quiz: { queue: string[]; correct: string[]; missed: string[] };
}

export interface LessonAction { type: string; [key: string]: unknown }

export interface LessonQuestion {
  id: string;
  prompt: string;
  code?: string;
  /** `output` شكل الشاشة الذي يمثله الخيار، ويظهر تحته في البطاقة. */
  options: Array<{ id: string; label: string; output?: string }>;
}

/** عبارة في رسالة المعلم والجزء الذي تقصده في الواجهة. */
export interface LessonPointer {
  phrase: string;
  target: 'editor' | 'run_button' | 'output' | 'code';
  line?: number;
}

export interface LessonView {
  pointers?: LessonPointer[];
  progress: LessonProgress;
  stage: number;
  stageCount: number;
  stageTitle: string;
  taskLabel: string;
  /** زر التشغيل متاح فقط حين تكون المهمة الحالية تشغيلاً لم يُنجز بعد. */
  runAllowed: boolean;
  setCode?: string;
  question?: LessonQuestion;
  complete?: boolean;
}

export type LessonWatchKind = 'edit' | 'idle' | 'run_blocked';

export interface LessonEvent {
  trigger: string;
  code: string;
  execution: { ok: boolean; stdout?: string; compileOutput?: string; code?: string } | null;
  answer?: { questionId?: string; optionId?: string };
  /** نص ما كتبه الطالب في خانة السؤال. */
  text?: string;
  /** سبب المراقبة عند trigger=watch. */
  watch?: LessonWatchKind;
  /** على الهاتف تكون خانة السؤال خلف زر «وسّع». */
  mobile?: boolean;
  /** حكم النموذج بأن محاولة رفضتها القاعدة تحقق المهمة. يضبطه الخادم وحده. */
  accepted?: boolean;
}

export interface LessonTurn {
  lesson: LessonView;
  message: string;
  emotion: string;
  actions: LessonAction[];
  nextReady: boolean;
  /** يُطلب من النموذج صياغة الرد؛ الرسالة الحالية هي البديل عند تعذره. */
  askModel?: { reason: 'error' | 'question' | 'watch'; task: string; judge?: boolean };
}

interface Step {
  stage: number;
  kind: 'info' | 'run' | 'question' | 'done';
  say: string;
  taskLabel: string;
  next?: LessonStepId;
  code?: string;
  actions?: LessonAction[];
  pointers?: LessonPointer[];
  /** يُقال أولاً حين يبدّل الدخول إلى المشهد الكود الذي أمام الطالب. */
  changed?: string;
  success?: string;
  /** سؤال التوقع الذي يتحقق منه هذا التشغيل، وشرح ما ظهر بعده. */
  predicts?: 'math_guess' | 'lines_guess';
  reveal?: string;
  skill?: string;
  /** تلميحات متدرجة، تظهر واحدة في كل مرة عند الطلب. */
  help?: string[];
  /** يظهر بعد المحاولة الخاطئة الثالثة. */
  solution?: string;
}

const block = (text: string) => `\`\`\`\n${text}\n\`\`\``;
const cpp = (text: string) => `\`\`\`cpp\n${text}\n\`\`\``;
const mark = (anchor: string): LessonAction => ({ type: 'highlight_text', anchor, line: 5 });
const hintOffer = (mobile?: boolean) => (mobile
  ? 'إن أردت تلميحاً فاضغط «وسّع»، ثم اكتب «تلميح» في خانة «اسأل عمرو».'
  : 'إن أردت تلميحاً فاكتب «تلميح» في خانة «اسأل عمرو».');

const STEPS: Record<LessonStepId, Step> = {
  // المشهد 1
  welcome: {
    stage: 1, kind: 'info', next: 'tea', code: HELLO_PROGRAM, taskLabel: 'اقرأ ثم اضغط «التالي».',
    actions: [{ type: 'highlight_range', range: { line: 5, from: 5, to: 21 } }],
    pointers: [{ phrase: 'في المحرر أمامك', target: 'editor' }, { phrase: 'ما يهمنا هو المكان', target: 'code', line: 5 }],
    say: [
      'أهلاً بك! أنا المعلم عمرو، وسأكون معك خطوة بخطوة.',
      'لن أفترض أنك تعرف شيئاً عن البرمجة. سنبدأ من الفكرة نفسها.',
      'عندما تفتح تطبيق الآلة الحاسبة وتكتب `2 + 3` ثم تضغط زر المساواة، يعرض التطبيق النتيجة `5`.',
      'كيف عرف التطبيق ماذا يفعل؟',
      'لأن هناك تعليمات مكتوبة مسبقاً تخبره كيف يتصرف. هذه التعليمات تكوّن ما نسميه **برنامجاً**.',
      'هناك ثلاثة مصطلحات ستحتاج إلى معرفتها:',
      '- **البرنامج:** مجموعة تعليمات تجعل الكمبيوتر يؤدي مهمة معينة.\n- **الكود:** التعليمات التي نكتبها لنحدد ما يجب على الكمبيوتر فعله.\n- **لغة البرمجة:** اللغة ذات القواعد التي نستخدمها لكتابة الكود.',
      'سنستخدم في هذا الدرس لغة اسمها `C++`.',
      'في المحرر أمامك برنامج صغير، وقد تبدو رموزه كثيرة. معظمها **هيكل ثابت** يتكرر حول تعليماتنا، فلا تحاول حفظه أو فهمه الآن.',
      'ما يهمنا هو المكان بين `{` و`return 0;`. هناك نكتب ما نريده من الكمبيوتر، وقد أضأت لك السطر الموجود فيه.',
    ].join('\n\n'),
  },
  // المشهد 2
  tea: {
    stage: 1, kind: 'question', next: 'first_run', taskLabel: 'حلّ اللغز.', skill: 'code-is-instructions',
    say: 'قبل أن نكتب أي كود، فكرة واحدة بسيطة: الكمبيوتر ينفّذ أوامرك بالترتيب، أمراً بعد أمر.\n\nلنجرّبها.',
    success: 'صحيح.\n\nقال الروبوت الكلمة الأولى ثم الثانية، بترتيب أوامرك. والكمبيوتر يفعل مثله تماماً.',
    help: ['أي أمر أعطيته للروبوت أولاً؟'],
  },
  // المشهد 3
  first_run: {
    stage: 2, kind: 'run', next: 'which_line', code: HELLO_PROGRAM, taskLabel: 'اضغط «تشغيل».', skill: 'run-program',
    actions: [{ type: 'highlight_range', range: { line: 5, from: 5, to: 21 } }],
    pointers: [{ phrase: 'محرر الكود', target: 'editor' }, { phrase: 'وهذا زر التشغيل', target: 'run_button' }, { phrase: 'مساحة النتيجة', target: 'output' }, { phrase: 'السطر المضاء', target: 'code', line: 5 }, { phrase: 'اضغط زر «تشغيل»', target: 'run_button' }],
    say: [
      'الآن أمامك أول برنامج.',
      'هذه المساحة التي تحتوي على الكتابة تسمى **محرر الكود**. هنا نكتب التعليمات.',
      'وهذا زر التشغيل. عندما تضغطه، يحاول الكمبيوتر تنفيذ البرنامج.',
      'وهذه مساحة النتيجة. هنا سترى ما ينتجه البرنامج.',
      'البرنامج جاهز. السطر المضاء هو الأمر الذي سيعمل. لا تغيّر شيئاً الآن.',
      'اضغط زر «تشغيل» وشاهد النتيجة.',
    ].join('\n\n'),
    success: 'ظهرت كلمة `Hello`.\n\nما حدث ببساطة: كانت هناك تعليمات مكتوبة، ضغطت تشغيل، فنفّذ الكمبيوتر التعليمات وأظهر النتيجة.\n\nلقد شغّلت أول برنامج لك.',
    help: ['ابحث عن زر «تشغيل» في واجهة العمل واضغطه مرة واحدة. لا تحتاج إلى تعديل الكود.'],
  },
  // المشهد 4
  which_line: {
    stage: 2, kind: 'question', next: 'name_task', taskLabel: 'ابحث عن السطر.', skill: 'cout',
    say: 'ظهرت كلمة `Hello` على الشاشة.\n\nلكن أي جزء من الكود طلب من الكمبيوتر عرضها؟\n\nانظر إلى البرنامج واختر السطر المسؤول.',
    success: 'صحيح.\n\nهذا هو الأمر الذي طلب من الكمبيوتر عرض `Hello`.\n\nسنستخدم هذا الأمر كثيراً. اسمه `cout`.\n\nلا تحتاج إلى فهم جميع الرموز الموجودة بجانبه الآن؛ سنفهمها بالتدريج.',
    help: ['ابحث عن السطر الذي يحتوي على نفس الكلمة التي ظهرت في النتيجة.'],
  },
  // المشهد 5
  name_task: {
    stage: 3, kind: 'run', next: 'math_guess', code: HELLO_PROGRAM, taskLabel: 'اجعل الكمبيوتر يعرض اسمك.', skill: 'change-text',
    actions: [mark('Hello')],
    pointers: [{ phrase: 'انظر إلى هذا السطر', target: 'code', line: 5 }, { phrase: 'اضغط «تشغيل»', target: 'run_button' }],
    say: [
      'الآن جاء دورك.',
      'البرنامج يعرض كلمة `Hello`، لكننا نريد أن يعرض اسمك بدلاً منها.',
      'انظر إلى هذا السطر:',
      cpp('cout << "Hello";'),
      'الكلمة `Hello` هي النص الذي يظهر على الشاشة.',
      'اتبع الخطوات:',
      '1. انقر بعد آخر حرف في كلمة `Hello`.\n2. اضغط زر الحذف `Backspace` خمس مرات حتى تختفي الكلمة.\n3. اكتب اسمك مكانها.\n4. اترك علامتي الاقتباس `"` والفاصلة المنقوطة `;` كما هما.\n5. اضغط «تشغيل».',
    ].join('\n\n'),
    success: 'ظهر اسمك!\n\nأنت الآن غيّرت أمراً داخل البرنامج، وأصبحت أنت من يحدد النص الذي يعرضه الكمبيوتر.\n\nلاحظ أن الأمر `cout` بقي كما هو، والذي تغيّر هو النص فقط.',
    help: [
      'ابحث عن كلمة `Hello` في محرر الكود.',
      'غيّر كلمة `Hello` فقط، واترك بقية السطر.',
      'يجب أن يبقى اسمك بين علامتي الاقتباس.',
      'مثال: `cout << "Ali";`',
    ],
    solution: `السطر يكون بهذا الشكل، واسمك مكان \`Ali\`:\n\n${cpp('cout << "Ali";')}\n\nالعلامتان تجعلان الكمبيوتر يعرض الاسم كما كتبته.`,
  },
  // المشهد 6
  math_guess: {
    stage: 4, kind: 'question', next: 'math_run', code: MATH_PROGRAM, taskLabel: 'توقّع النتيجة قبل التشغيل.',
    changed: 'انظر إلى المحرر: غيّرت النص في السطر المضاء.',
    say: 'لدينا الآن برنامج آخر.\n\nقبل تشغيله، اقرأ السطر الموجود في المنتصف وتوقّع ما سيظهر.\n\nلا تشغّل البرنامج بعد. اختر إجابتك أولاً.',
  },
  // المشهد 7
  math_run: {
    stage: 4, kind: 'run', next: 'math_task', code: MATH_PROGRAM, taskLabel: 'شغّل البرنامج.',
    pointers: [{ phrase: 'اضغط «تشغيل»', target: 'run_button' }],
    say: 'الآن اضغط «تشغيل» وقارن النتيجة بتوقعك.',
    predicts: 'math_guess',
    reveal: 'لماذا؟ لأن `2+3` مكتوبة بين علامتي الاقتباس `"`. وما بينهما يعرضه الكمبيوتر كما هو، حرفاً حرفاً، دون أن يحسبه.',
    success: 'ظهرت `2+3` كما هي!\n\nلم يحسب الكمبيوتر العملية؛ بل عرض الرموز الموجودة بين علامتي الاقتباس حرفاً حرفاً.\n\nإذن، عندما نكتب نصاً بين علامتي الاقتباس `"`، فإن الكمبيوتر يعرضه كما كتبناه.',
    help: ['لا تغيّر شيئاً الآن. اضغط «تشغيل» فقط.'],
  },
  // المشهد 8
  math_task: {
    stage: 4, kind: 'run', next: 'semi_break', code: MATH_PROGRAM, taskLabel: 'اجعل الكمبيوتر يحسب 2+3.', skill: 'quotes',
    say: [
      'الآن أريد منك شيئاً مختلفاً.',
      'في المرة السابقة ظهر `2+3` كما هو.',
      'هذه المرة نريد من الكمبيوتر أن يحسب العملية ويعرض النتيجة `5`.',
      'ما الذي يجب تغييره؟',
      'تذكّر: علامات الاقتباس تجعل الكمبيوتر يعرض النص كما هو.',
      'احذف علامتي الاقتباس المحيطتين بالعملية، واترك بقية السطر كما هو، ثم اضغط «تشغيل».',
    ].join('\n\n'),
    success: 'ممتاز.\n\nالآن أصبحت تعرف الفرق:\n\n- `cout << "2+3";` يعرض `2+3`.\n- `cout << 2+3;` يحسب العملية ويعرض `5`.\n\nعلامات الاقتباس هنا تصنع فرقاً كبيراً.',
    help: [
      'تذكّر ماذا حدث عندما كانت العملية بين علامتي الاقتباس.',
      'أنت تريد الحساب، وليس عرض النص كما هو.',
      'احذف علامتي الاقتباس، واحدة قبل الرقم 2 والأخرى بعد الرقم 3.',
      'يجب أن يصبح السطر هكذا: `cout << 2+3;`',
    ],
    solution: `الحل:\n\n${cpp('cout << 2+3;')}\n\nدون علامتي الاقتباس يحسب الكمبيوتر العملية أولاً ثم يعرض الناتج.`,
  },
  // المشهد 9
  semi_break: {
    stage: 5, kind: 'run', next: 'semi_fix', code: BROKEN_PROGRAM, taskLabel: 'شغّل وراقب.',
    pointers: [{ phrase: 'اضغط «تشغيل» أولاً', target: 'run_button' }],
    changed: 'انظر إلى المحرر: غيّرت شيئاً صغيراً في السطر المضاء.',
    say: 'إليك برنامجاً يبدو قريباً جداً من البرنامج السابق.\n\nلكن يوجد فيه خطأ صغير يمنع تشغيله.\n\nلا تحاول إصلاحه الآن.\n\nاضغط «تشغيل» أولاً، وراقب ما يحدث.',
    help: ['لا تغيّر شيئاً الآن. اضغط «تشغيل» فقط.'],
  },
  // المشهد 10
  semi_fix: {
    stage: 5, kind: 'run', next: 'lines_guess', code: BROKEN_PROGRAM, taskLabel: 'أضف العلامة الناقصة.', skill: 'semicolon',
    pointers: [{ phrase: 'انظر إلى هذا السطر', target: 'code', line: 5 }, { phrase: 'وقارنه بالسطر التالي', target: 'code', line: 6 }],
    say: [
      'لم يعمل البرنامج.',
      'لا تقلق، هذا أمر طبيعي أثناء البرمجة.',
      'الرسالة تعني أن هناك شيئاً ناقصاً في كتابة الكود.',
      'انظر إلى هذا السطر:',
      cpp('cout << "Hello"'),
      'وقارنه بالسطر التالي:',
      cpp('return 0;'),
      'لاحظ أن السطر الثاني ينتهي بعلامة `;`، بينما الأول لا ينتهي بها.',
      'في C++ نضع هذه العلامة في آخر كل أمر.',
      'أضف `;` بعد علامة الاقتباس الأخيرة في السطر الأول، ثم شغّل البرنامج مرة أخرى.',
    ].join('\n\n'),
    success: 'تم إصلاح الخطأ.\n\nتعلمت الآن علامة مهمة في C++: `;`\n\nتسمى الفاصلة المنقوطة، ونضعها في آخر الأمر.\n\nستحتاج إليها في معظم أوامر الكتابة التي ستتعلمها.',
    help: [
      'انظر إلى نهاية السطر الذي يحتوي على `cout`.',
      'قارِن نهايته بنهاية `return 0;`.',
      'العلامة الناقصة هي `;`.',
      'أضفها بعد علامة الاقتباس الأخيرة، وليس داخل النص.',
    ],
    solution: `السطر الصحيح:\n\n${cpp('cout << "Hello";')}\n\nالعلامة \`;\` تخبر الكمبيوتر أن الأمر انتهى.`,
  },
  // المشهد 11
  lines_guess: {
    stage: 6, kind: 'question', next: 'lines_run', code: TWO_LINES_PROGRAM, taskLabel: 'توقّع النتيجة قبل التشغيل.',
    changed: 'انظر إلى المحرر: كتبت لك برنامجاً جديداً، وأضأت ما تغيّر.',
    say: 'هذه المرة لدينا أمران لعرض النص.\n\nاقرأهما من الأعلى إلى الأسفل.\n\nقبل التشغيل، توقّع شكل النتيجة.',
  },
  // المشهد 12
  lines_run: {
    stage: 6, kind: 'run', next: 'endl_task', code: TWO_LINES_PROGRAM, taskLabel: 'شغّل وشاهد.',
    pointers: [{ phrase: 'اضغط «تشغيل»', target: 'run_button' }],
    say: 'اضغط «تشغيل» وشاهد بنفسك.',
    predicts: 'lines_guess',
    reveal: 'لماذا في سطر واحد؟ لأن الكمبيوتر عرض `Hello`، ثم أكمل من المكان نفسه فعرض `Welcome`.\n\nكتابة كل أمر في سطر مستقل داخل الكود لا تعني أن النتيجة ستنزل إلى سطر جديد.',
    success: 'لاحظ أن الكلمتين ظهرتا متصلتين.\n\nلماذا؟\n\nلأن الكمبيوتر نفّذ أمر العرض الأول، ثم نفّذ الثاني مباشرة.\n\nانتبه إلى نقطة مهمة: كتابة كل أمر في سطر مستقل داخل الكود لا تعني بالضرورة أن النتيجة ستظهر في سطر مستقل.',
    help: ['لا تغيّر شيئاً الآن. اضغط «تشغيل» فقط.'],
  },
  // المشهد 13
  endl_task: {
    stage: 6, kind: 'run', next: 'add_task', code: TWO_LINES_PROGRAM, taskLabel: 'اجعل Welcome أسفل Hello.', skill: 'new-line',
    actions: [mark('cout << "Hello";')],
    pointers: [{ phrase: 'انظر إلى الأمر الأول', target: 'code', line: 5 }, { phrase: 'ثم شغّل البرنامج', target: 'run_button' }],
    say: [
      'نريد الآن أن تظهر النتيجة هكذا:',
      block('Hello\nWelcome'),
      'في C++ توجد كلمة خاصة تساعدنا على الانتقال إلى السطر التالي، وهي: `endl`',
      'نكتبها بعد النص، باستخدام `<<`.',
      'انظر إلى الأمر الأول.',
      'أضف `<< endl` بعد كلمة `Hello` وقبل الفاصلة المنقوطة `;`.',
      'ثم شغّل البرنامج.',
    ].join('\n\n'),
    success: 'صحيح.\n\n`endl` تنقل الإخراج إلى بداية السطر التالي.\n\nأصبحت تعرف كيف تتحكم في مكان ظهور النص، وليس النص نفسه فقط.',
    help: [
      'نريد الانتقال إلى السطر التالي بعد عرض `Hello`.',
      'يجب أن يحدث ذلك في الأمر الأول، قبل عرض `Welcome`.',
      'ضع `<< endl` بعد علامة الاقتباس الأخيرة في السطر الأول.',
      'الشكل الصحيح: `cout << "Hello" << endl;`',
    ],
    solution: `السطر الأول يكون هكذا:\n\n${cpp('cout << "Hello" << endl;')}\n\n\`endl\` تنقل ما بعدها إلى سطر جديد.`,
  },
  // المشهد 14
  add_task: {
    stage: 6, kind: 'run', next: 'bugs', code: ADD_PROGRAM, taskLabel: 'أضف أمراً يعرض Done.', skill: 'multiple-statements',
    changed: 'انظر إلى المحرر: جهّزت لك البرنامج للخطوة التالية.',
    say: [
      'لقد تعلمت حتى الآن كيف تعرض نصاً، وكيف تنتقل إلى سطر جديد.',
      'حان دورك لكتابة أمر جديد.',
      'أضف أمراً ثالثاً يجعل الكمبيوتر يعرض كلمة `Done` في سطر مستقل.',
      'اكتب الأمر في المساحة الفارغة الموجودة قبل `return 0;`.',
      'تذكّر أن كل أمر عرض يحتاج إلى `cout`، وأنه ينتهي بعلامة `;`.',
    ].join('\n\n'),
    success: 'ممتاز.\n\nأضفت أمراً جديداً إلى برنامج موجود، وحددت بنفسك ما يجب أن يظهر.\n\nأنت الآن لا تكتفي بتشغيل برنامج جاهز؛ بل بدأت في بناء برنامجك.',
    help: [
      'يجب أن تضيف سطراً جديداً قبل `return 0;`.',
      'ابدأ بالأمر `cout`.',
      'اكتب النص `Done` بين علامتي اقتباس.',
      'استخدم هذا الشكل: `cout << "Done";`',
    ],
    solution: `اكتب هذا السطر قبل \`return 0;\`:\n\n${cpp('cout << "Done";')}\n\nيظهر في سطر مستقل لأن الأمر الذي قبله ينتهي بـ \`endl\`.`,
  },
  // المشهد 15
  bugs: {
    stage: 7, kind: 'run', next: 'project', code: BUGGY_PROGRAM, taskLabel: 'أصلح الخطأين.', skill: 'debugging',
    changed: 'انظر إلى المحرر: وضعت لك برنامجاً جديداً.',
    say: [
      'وصلنا إلى تحدٍّ جديد.',
      'هذا البرنامج يحتوي على خطأين.',
      'كلاهما مرتبط بأشياء تعلمتها في المشاهد السابقة.',
      'المطلوب أن تجعل النتيجة تظهر هكذا:',
      block('I found\nthe bugs'),
      'ابحث عن الخطأين، وأصلحهما، ثم شغّل البرنامج.',
    ].join('\n\n'),
    success: 'أصلحت الخطأين بنجاح.\n\nالخطأ الأول كان في كتابة اسم الأمر: كتبت `Cout` بدلاً من `cout`. لاحظ أن C++ تفرّق بين الحروف الكبيرة والصغيرة.\n\nوالخطأ الثاني كان في علامات الاقتباس؛ لم تُغلق العبارة النصية بشكل صحيح.\n\nأصبحت قادراً على اكتشاف بعض أخطاء الكود وإصلاحها بنفسك.',
    help: [
      'راجع اسم أمر العرض في السطر الأول، ثم راجع علامات الاقتباس في السطر الثاني.',
      'هل كتبت `cout` بالطريقة نفسها في السطرين؟ وهل لكل نص علامتا اقتباس؟',
      'الصحيح هو `cout` بحرف `c` صغير، ويجب إغلاق النص بعلامة اقتباس قبل `<< endl`.',
      `السطران بعد الإصلاح:\n\n${cpp('cout << "I found" << endl;\ncout << "the bugs" << endl;')}`,
    ],
    solution: `السطران بعد الإصلاح:\n\n${cpp('cout << "I found" << endl;\ncout << "the bugs" << endl;')}\n\n\`cout\` تُكتب بحروف صغيرة، وكل نص يبدأ بعلامة اقتباس وينتهي بها.`,
  },
  // المشهد 16
  project: {
    stage: 8, kind: 'run', next: 'quiz', code: PROJECT_SKELETON, taskLabel: 'اكتب برنامجك: اسمك، ثم 7+2، ثم ناتجها.', skill: 'independent-program',
    changed: 'انظر إلى المحرر: أفرغت البرنامج لتكتبه أنت.',
    say: [
      'الآن ستكتب برنامجاً بنفسك.',
      'لن أعطيك الأوامر جاهزة هذه المرة، لكنك تعرف كل ما تحتاج إليه.',
      'المطلوب أن تجعل البرنامج يعرض ثلاث نتائج، كل واحدة في سطر مستقل:',
      '1. اسمك.\n2. العملية `7+2` كما هي، دون حساب.\n3. ناتج العملية بعد أن يحسبها الكمبيوتر.',
      'يجب أن تكون النتيجة بهذا الشكل:',
      block('اسمك\n7+2\n9'),
      'هناك شرط مهم: لا تكتب الرقم `9` بيدك. اجعل الكمبيوتر يحسبه.',
      'اكتب الأوامر الثلاثة في المساحة الفارغة داخل البرنامج.',
    ].join('\n\n'),
    success: 'نجحت!\n\nكتبت برنامجاً يحتوي على ثلاثة أوامر، وتحكمت في النصوص، واستخدمت الحساب، ونظمت النتائج في أسطر مستقلة.\n\nهذا هو أول برنامج كتبته بنفسك.',
    help: [
      'ابدأ بالسطر الأول فقط. استخدم `cout` لعرض اسمك بين علامتي الاقتباس.',
      'استخدم `endl` بعد الاسم حتى يظهر السطر التالي تحته.',
      'في السطر الثاني ضع `7+2` بين علامتي الاقتباس، وفي الثالث اكتب العملية دون علامتي اقتباس.',
      `مثال توضيحي:\n\n${cpp('cout << "Ali" << endl;\ncout << "7+2" << endl;\ncout << 7+2 << endl;')}`,
    ],
    solution: `هذا شكل الحل، واسمك مكان \`Ali\`:\n\n${cpp('cout << "Ali" << endl;\ncout << "7+2" << endl;\ncout << 7+2 << endl;')}\n\nما بين العلامتين يُعرض كما هو، وما دونهما يُحسب.`,
  },
  // المشهد 17
  quiz: {
    stage: 9, kind: 'question', next: 'done', taskLabel: 'أجب عن الأسئلة.',
    say: 'قبل أن ننهي الدرس، أريد التأكد من أنك فهمت ما تعلمته.\n\nأمامك أربعة أسئلة قصيرة.\n\nيكفي أن تجيب عن ثلاثة منها إجابة صحيحة لإكمال التقييم.\n\nاقرأ كل سؤال جيداً، وتوقّع النتيجة قبل الإجابة.',
    help: ['اقرأ الكود من الأعلى إلى الأسفل، وانتبه: هل توجد علامتا اقتباس؟ وهل يوجد `endl` أو `;`؟'],
  },
  // المشهد 18
  done: {
    stage: 10, kind: 'done', taskLabel: 'أكملت الدرس الأول.',
    say: [
      'أحسنت.',
      'عندما بدأت هذا الدرس، لم تكن تعرف ما البرنامج أو الكود.',
      'والآن أصبحت قادراً على:',
      '- فهم معنى البرنامج والكود.\n- تشغيل برنامج ورؤية نتيجته.\n- استخدام `cout` لعرض النصوص.\n- التمييز بين عرض النص وتنفيذ عملية حسابية.\n- استخدام `;` لإنهاء التعليمة.\n- استخدام `endl` للانتقال إلى سطر جديد.\n- اكتشاف أخطاء بسيطة وإصلاحها.\n- كتابة برنامج صغير بنفسك.',
      'هذه هي البداية الصحيحة للبرمجة: أن تفهم ما تكتبه، ولماذا تكتبه، وما النتيجة التي تتوقعها.',
    ].join('\n\n'),
  },
};

interface Question extends LessonQuestion {
  correct: string;
  why: string;
  /** سؤال توقع: يُقبل أي جواب، والتشغيل هو الذي يبيّن النتيجة. */
  guess?: boolean;
}

const choices = (...labels: string[]) => labels.map((label, index) => ({ id: 'abc'[index], label }));

const QUESTIONS: Record<string, Question> = {
  tea: {
    id: 'tea', correct: 'b',
    prompt: 'قلت لروبوت: قل «صباح»، ثم قل «الخير». ماذا ستسمع؟',
    options: choices('الخير صباح', 'صباح الخير', 'صباح فقط'),
    why: 'الروبوت ينفّذ الأمرين كليهما. بأيهما يبدأ؟',
  },
  which_line: {
    id: 'which_line', correct: 'b', code: HELLO_PROGRAM,
    prompt: 'أي سطر يحتوي على أمر عرض كلمة `Hello`؟',
    options: choices('`#include <iostream>`', '`cout << "Hello";`', '`return 0;`'),
    why: 'ابحث عن السطر الذي يحتوي على نفس الكلمة التي ظهرت في النتيجة.',
  },
  math_guess: {
    id: 'math_guess', correct: 'b', code: 'cout << "2+3";', guess: true,
    prompt: 'ماذا سيظهر على الشاشة؟', why: '',
    options: choices('5', '2+3', 'رسالة خطأ'),
  },
  lines_guess: {
    id: 'lines_guess', correct: 'a', code: 'cout << "Hello";\ncout << "Welcome";', guess: true,
    prompt: 'ماذا سيظهر على الشاشة؟', why: '',
    options: [
      { id: 'a', label: 'في سطر واحد', output: 'HelloWelcome' },
      { id: 'b', label: 'كل كلمة في سطر', output: 'Hello\nWelcome' },
      { id: 'c', label: 'كلمة واحدة فقط', output: 'Welcome' },
    ],
  },
  print: {
    id: 'print', correct: 'a', code: 'cout << "4+4";', prompt: 'ماذا سيظهر؟', options: choices('4+4', '8', 'لا شيء'),
    why: 'العلامتان `"` تحيطان بالنص. لذلك يعرض الكمبيوتر `4+4` كما هي، ولا يحسبها.',
  },
  calc: {
    id: 'calc', correct: 'c', code: 'cout << 6+1;', prompt: 'ماذا سيظهر؟', options: choices('6+1', 'رسالة خطأ', '7'),
    why: 'لا توجد علامتا اقتباس حول العملية، لذلك يحسب الكمبيوتر `6+1` ويعرض الناتج `7`.',
  },
  lines: {
    id: 'lines', correct: 'b', code: 'cout << "Go" << endl;\ncout << "od";', prompt: 'ماذا سيظهر؟',
    options: choices('Good في سطر واحد.', 'Go ثم od في السطر التالي.', 'od ثم Go.'),
    why: 'الأمر الأول ينتهي بـ `endl`، لذلك تظهر `od` في السطر التالي.',
  },
  broken: {
    id: 'broken', correct: 'a', code: 'cout << "Sun"\ncout << "Moon";', prompt: 'لماذا لا يعمل البرنامج؟',
    options: choices('لأن السطر الأول لا يحتوي على `;`.', 'لأن الكلمتين مختلفتان.', 'لأنه لا يُسمح بكتابة أمرين.'),
    why: 'كل أمر عرض يجب أن ينتهي بالفاصلة المنقوطة `;`.',
  },
};
const FINAL_QUESTIONS = ['print', 'calc', 'lines', 'broken'];
const PASS_MARK = 3;

/** ما توقّعه الطالب في المشهد الحالي؛ `output` الفارغ يعني أنه توقّع رسالة خطأ. */
function guessed(progress: LessonProgress): { output: string | null; expected: string } | null {
  const predicts = STEPS[progress.step].predicts;
  if (!predicts || !progress.guess) return null;
  const question = QUESTIONS[predicts];
  const chosen = question.options.find((option) => option.id === progress.guess);
  const correct = question.options.find((option) => option.id === question.correct)!;
  if (!chosen) return null;
  return { output: chosen.label === 'رسالة خطأ' ? null : chosen.output ?? chosen.label, expected: correct.output ?? correct.label };
}

/** سطر قصير لكلٍّ منهما، حتى يُريا معاً على الهاتف دون تمرير. */
const onScreen = (output: string) => output.split('\n').map((line) => `\`${line}\``).join(' وتحتها ');
const guessedLine = (output: string | null) => `**توقّعت:** ${output === null ? 'رسالة خطأ' : onScreen(output)}`;

/** يقال بعد التشغيل: ماذا توقّع الطالب وماذا ظهر، دون غموض. */
function verdict(progress: LessonProgress): string | null {
  const guess = guessed(progress);
  if (!guess) return null;
  const compare = [
    guessedLine(guess.output),
    `**وظهر فعلاً:** ${onScreen(guess.expected)}`,
    guess.output === guess.expected ? '**متطابقان: توقّعك صحيح.**' : '**مختلفان.**',
  ].join('\n');
  return `${compare}\n\n${STEPS[progress.step].reveal}`;
}

export function initialLessonProgress(): LessonProgress {
  return { v: 3, step: 'welcome', passed: false, fails: 0, mistakes: 0, nudges: 0, skills: [], baseCode: HELLO_PROGRAM, quiz: { queue: [], correct: [], missed: [] } };
}

export function readLessonProgress(value: unknown): LessonProgress | null {
  const raw = value as Partial<LessonProgress> | null | undefined;
  if (!raw || raw.v !== 3 || typeof raw.step !== 'string' || !Object.prototype.hasOwnProperty.call(STEPS, raw.step)) return null;
  const count = (n: unknown) => (typeof n === 'number' && n > 0 ? Math.min(999, Math.floor(n)) : 0);
  const ids = (list: unknown) => (Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string').slice(0, 20) : []);
  return {
    v: 3, step: raw.step, passed: raw.passed === true,
    fails: count(raw.fails), mistakes: count(raw.mistakes), nudges: count(raw.nudges),
    skills: ids(raw.skills),
    baseCode: typeof raw.baseCode === 'string' ? raw.baseCode.slice(0, 5000) : HELLO_PROGRAM,
    ...(typeof raw.name === 'string' ? { name: raw.name.slice(0, 80) } : {}),
    ...(typeof raw.guess === 'string' && /^[abc]$/.test(raw.guess) ? { guess: raw.guess } : {}),
    quiz: { queue: ids(raw.quiz?.queue), correct: ids(raw.quiz?.correct), missed: ids(raw.quiz?.missed) },
  };
}

// ---------- فحص الكود والنتيجة ----------

const normalize = (line: string) => line.toLowerCase().replace(/[.!]+$/, '').replace(/\s+/g, ' ').trim();
const squash = (line: string) => normalize(line).replace(/ /g, '');
const outputLines = (stdout: string) => stdout.replace(/\r/g, '').split('\n').map((line) => line.trim()).filter(Boolean);
const stripComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
const stripStrings = (code: string) => code.replace(/"(?:\\.|[^"\\\n])*"/g, '""');
const literals = (code: string) => [...stripComments(code).matchAll(/"((?:\\.|[^"\\\n])*)"/g)].map((match) => match[1]);
const coutCount = (code: string) => (stripStrings(stripComments(code)).match(/\bcout\b/g) ?? []).length;

/** الأسطر المطلوبة في المشاهد التي لها ناتج محدد. */
function targetLines(progress: LessonProgress): string[] | null {
  switch (progress.step) {
    case 'first_run': case 'semi_fix': return ['Hello'];
    case 'math_run': return ['2+3'];
    case 'math_task': return ['5'];
    case 'lines_run': return ['HelloWelcome'];
    case 'endl_task': return ['Hello', 'Welcome'];
    case 'add_task': return ['Hello', 'Welcome', 'Done'];
    case 'bugs': return ['I found', 'the bugs'];
    case 'project': return [progress.name ?? 'اسمك', '7+2', '9'];
    default: return null;
  }
}

/*
 * المقصود من كل مهمة هو الفكرة لا النص الحرفي: أي اسم وأي أرقام وأي كلمة مضافة تُقبل،
 * وحالة الأحرف والمسافات لا تهم.
 */
const ARITHMETIC = /\d\s*[+\-*/]\s*\d/;
const isNumber = (line: string) => /^-?\d+(\.\d+)?$/.test(line);
/** في الكود عملية حسابية خارج علامتي الاقتباس، فالكمبيوتر هو من حسبها. */
const calculates = (code: string) => ARITHMETIC.test(stripStrings(stripComments(code)));
/** السطر الظاهر كتبه الطالب نصاً بين علامتي اقتباس. */
const quoted = (code: string, line: string) => literals(code).some((text) => squash(text) === squash(line));

function meetsGoal(progress: LessonProgress, code: string, lines: string[]): boolean {
  if (coutCount(code) === 0) return false;
  switch (progress.step) {
    case 'name_task':
      return lines.length === 1 && quoted(code, lines[0]) && normalize(lines[0]) !== 'hello';
    case 'semi_fix':
      return lines.length === 1 && quoted(code, lines[0]) && !lines[0].includes(';');
    case 'math_task':
      return lines.length === 1 && isNumber(lines[0]) && calculates(code);
    case 'project':
      return lines.length === 3 && quoted(code, lines[0]) && ARITHMETIC.test(lines[1]) && quoted(code, lines[1])
        && isNumber(lines[2]) && calculates(code);
    default: {
      const target = targetLines(progress);
      if (!target || lines.length !== target.length) return false;
      // السطر المضاف في add_task يختار الطالب كلمته.
      return target.every((line, index) => (progress.step === 'add_task' && index === 2)
        || squash(lines[index]) === squash(line) || sameOutput(lines[index], line, code));
    }
  }
}

/** أخطاء الكتابة الشائعة: رد ثابت ودقيق يحدد السطر. */
function knownMistake(code: string, step: LessonStepId): { message: string; line: number } | null {
  const lines = stripComments(code).split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const text = lines[index].trim();
    const line = index + 1;
    const bare = stripStrings(text);
    if (/^(?!cout\b)[Cc][Oo][Uu][Tt]\b/.test(text)) return { line, message: 'انتبه إلى اسم الأمر. يجب أن تكتب `cout` بحرف صغير؛ لغة C++ تفرّق بين الحروف الكبيرة والصغيرة.' };
    if (!/\bcout\b/.test(text)) continue;
    if ((text.match(/(?<!\\)"/g) ?? []).length % 2 === 1) {
      return {
        line,
        message: step === 'math_task'
          ? 'بقيت علامة اقتباس واحدة. عند كتابة النص، نحتاج علامتي اقتباس. لكن هذه المرة نريد إجراء عملية حسابية، لذا احذف العلامتين معاً.'
          : 'النص يحتاج إلى علامتي اقتباس: واحدة في بدايته وأخرى في نهايته.',
      };
    }
    if (/<<\s*(?!endl\b)[^\s"\d;<>()+\-*/]/.test(bare)) {
      return {
        line,
        message: step === 'name_task'
          ? 'انتبه: علامات الاقتباس جزء من كتابة النص في C++. أعد العلامتين حول اسمك.'
          : step === 'semi_fix' || step === 'project' ? 'أنت تريد عرض النص، لذلك يجب أن تحيطه بعلامتي اقتباس.' : 'إذا أردت عرض كلمة كنص، ضعها بين علامتي اقتباس.',
      };
    }
    if (/\bcout\s*(?:<(?!<)|"|\d)/.test(text)) return { line, message: 'ينقصك الرمز `<<` بين `cout` والنص الذي تريد عرضه.' };
    if (/""\s*<?\s*\bendl\b/.test(bare.replace(/<<\s*endl/g, ''))) return { line, message: 'ينقصك الرمز `<<` قبل `endl`.' };
    if (!/;\s*$/.test(text)) {
      if (/;\s*"\s*$/.test(text)) {
        return {
          line,
          message: step === 'semi_fix'
            ? 'ظهرت العلامة ضمن النص، لأنك وضعتها داخل علامتي الاقتباس. انقلها إلى خارج علامتي الاقتباس، لتصبح نهاية الأمر.'
            : 'ظهرت العلامة ضمن النص. ضعها بعد علامة الاقتباس الأخيرة.',
        };
      }
      return { line, message: 'الأمر لم ينته بعد. أضف `;` في نهاية السطر.' };
    }
  }
  return null;
}

/** البرنامج يعمل لكن النتيجة ليست المطلوبة. */
function outputFeedback(progress: LessonProgress, code: string, lines: string[]): string {
  const target = targetLines(progress);
  const same = squash;
  const shown = lines.join('\n');
  const wanted = target && target.length > 1 ? `\n\nالمطلوب:\n${block(target.join('\n'))}` : '';
  if (shown.includes('endl')) return 'ظهرت كلمة `endl` في النتيجة لأنها بين علامتي الاقتباس. نريد استخدامها كأمر للانتقال إلى سطر جديد، لا كنص معروض.';
  if (progress.step === 'semi_fix' && shown.includes(';')) return 'ظهرت العلامة ضمن النص، لأنك وضعتها داخل علامتي الاقتباس. انقلها إلى خارج علامتي الاقتباس، لتصبح نهاية الأمر.';
  if (progress.step === 'math_task' && isNumber(shown)) return 'ظهر رقم، لكنك كتبته بنفسك. المطلوب أن تكتب العملية دون علامتي اقتباس، ليحسبها الكمبيوتر.';
  if (progress.step === 'name_task') return `الكود يعمل، لكن النتيجة لا تطابق المطلوب بعد. المطلوب أن يظهر اسمك وحده مكان \`Hello\`.`;
  if (progress.step === 'project') {
    if (lines.length !== 3) return `البرنامج يعمل، ونحتاج ثلاثة أسطر بالضبط: اسمك، ثم عملية كما هي، ثم عملية يحسبها الكمبيوتر.${wanted}`;
    if (!ARITHMETIC.test(lines[1])) return 'السطر الثاني يجب أن يعرض العملية كما هي، مثل `7+2`. ضعها بين علامتي الاقتباس.';
    if (isNumber(lines[2])) return `ظهرت نتيجة، لكنك كتبت \`${lines[2]}\` بنفسك. اكتب في السطر الثالث العملية دون علامتي اقتباس، ليحسبها الكمبيوتر.`;
    return 'السطر الثالث يجب أن يحسبه الكمبيوتر. اكتب فيه العملية دون علامتي اقتباس.';
  }
  if (target && lines.length > target.length) return `ظهرت نتيجة إضافية. راجع الأوامر المكتوبة واحذف الأمر الذي لم تطلبه المهمة.${wanted}`;
  if (target && target.some((line, index) => lines[index] !== undefined && same(lines[index]) === same(line))) {
    return `أحسنت، بعض الأوامر صحيحة بالفعل. لا تغيّرها. أصلح الأمر الذي لا ينتج النتيجة المطلوبة فقط.${wanted}`;
  }
  return `الكود يعمل، لكن النتيجة لا تطابق المطلوب بعد. قارن ما ظهر على الشاشة بالنتيجة المطلوبة، وحدد أول اختلاف.${wanted}`;
}

// ---------- الانتقال ----------

export const lessonPointers = (progress: LessonProgress) => (progress.passed ? [] : STEPS[progress.step].pointers ?? []);

export const lessonRunAllowed = (progress: LessonProgress) => STEPS[progress.step].kind === 'run' && !progress.passed;

function view(progress: LessonProgress, extra: Partial<LessonView> = {}): LessonView {
  const step = STEPS[progress.step];
  return {
    progress, stage: step.stage, stageCount: FIRST_WORD_STAGE_COUNT, stageTitle: STAGE_TITLES[step.stage - 1],
    taskLabel: progress.passed ? 'اضغط «التالي».' : step.taskLabel,
    runAllowed: lessonRunAllowed(progress),
    pointers: lessonPointers(progress),
    ...extra,
  };
}

const publicQuestion = ({ id, prompt, code, options }: Question): LessonQuestion => ({ id, prompt, options, ...(code ? { code } : {}) });
const currentQuestion = (progress: LessonProgress) => (progress.step === 'quiz' ? QUESTIONS[progress.quiz.queue[0]] : QUESTIONS[progress.step]);

function reply(progress: LessonProgress, message: string, options: Partial<LessonTurn> & { extra?: Partial<LessonView> } = {}): LessonTurn {
  const { extra, ...rest } = options;
  return { lesson: view(progress, extra), message, emotion: 'encouraging', actions: [], nextReady: false, ...rest };
}

/** هل «التالي» متاح؟ المشاهد التي فيها مهمة لا تُتجاوز قبل إنجازها. */
const canContinue = (progress: LessonProgress) => progress.passed || STEPS[progress.step].kind !== 'run';

function enter(progress: LessonProgress, id: LessonStepId, code: string): LessonTurn {
  const step = STEPS[id];
  const next: LessonProgress = { ...progress, step: id, passed: false, fails: 0, nudges: 0, baseCode: step.code ?? progress.baseCode };
  if (!step.predicts) delete next.guess;
  if (id === 'quiz') next.quiz = { queue: [...FINAL_QUESTIONS], correct: [], missed: [] };
  const replaced = Boolean(step.code && code && step.code !== code);
  return reply(next, replaced && step.changed ? `${step.changed}\n\n${step.say}` : step.say, {
    actions: step.actions ?? [],
    nextReady: canContinue(next),
    emotion: id === 'welcome' ? 'welcome' : id === 'done' ? 'proud' : 'calm',
    // لا نعيد كتابة المحرر إن كان فيه كود المشهد نفسه، فتبقى النتيجة ظاهرة.
    extra: step.code && step.code !== code ? { setCode: step.code } : {},
  });
}

/** سؤال البطاقة لا يغطي الشرح: يظهر عندما يضغط الطالب «التالي» بعد القراءة. */
function ask(progress: LessonProgress): LessonTurn {
  const question = currentQuestion(progress);
  return reply(progress, 'اقرأ السؤال جيداً، ثم اختر.', { extra: { question: publicQuestion(question) } });
}

function answer(progress: LessonProgress, event: LessonEvent): LessonTurn {
  const question = currentQuestion(progress);
  if (STEPS[progress.step].kind !== 'question' || progress.passed || !question || event.answer?.questionId !== question.id) return repeat(progress);
  const right = event.answer.optionId === question.correct;
  if (progress.step === 'quiz') return answerQuiz(progress, question, right);

  const step = STEPS[progress.step];
  const skills = step.skill && !progress.skills.includes(step.skill) ? [...progress.skills, step.skill] : progress.skills;
  if (question.guess) {
    // يُحفظ التوقع ويُفتح التشغيل مباشرة: يبقى ما اختاره الطالب أمامه حتى يرى الناتج.
    const chosen = question.options.find((option) => option.id === event.answer!.optionId);
    if (!chosen) return repeat(progress);
    const run = enter({ ...progress, guess: chosen.id }, step.next!, event.code);
    return { ...run, message: `${guessedLine(guessed(run.lesson.progress)!.output)}\n\nالآن اضغط «تشغيل»، لنرى ماذا سيظهر فعلاً.` };
  }
  if (right) return reply({ ...progress, passed: true, skills }, step.success!, { nextReady: true, emotion: 'proud' });

  const failed = { ...progress, fails: progress.fails + 1, mistakes: progress.mistakes + 1 };
  const solution = question.options.find((option) => option.id === question.correct)!.label;
  const reason = progress.step === 'tea'
    ? 'لأن الروبوت ينفّذ الأمر الأول ثم الثاني.'
    : 'لأنه السطر الذي كُتبت فيه الكلمة التي ظهرت، ومعها أمر العرض `cout`.';
  const message = failed.fails === 1 ? question.why
    : failed.fails === 2 ? (progress.step === 'tea' ? step.help![0] : 'ابحث عن السطر الذي يبدأ بأمر العرض `cout`، وفيه كلمة `Hello`.')
      : `الإجابة الصحيحة: «${solution}» ${reason}\n\nاختر هذه الإجابة لنكمل.`;
  return reply(failed, message, { nextReady: true, emotion: 'empathetic' });
}

function answerQuiz(progress: LessonProgress, question: Question, right: boolean): LessonTurn {
  const quiz = {
    queue: progress.quiz.queue.slice(1),
    correct: right ? [...progress.quiz.correct, question.id] : progress.quiz.correct,
    missed: right ? progress.quiz.missed : [...progress.quiz.missed, question.id],
  };
  const mistakes = progress.mistakes + (right ? 0 : 1);
  const feedback = right ? 'إجابة صحيحة.' : `ليست هذه. ${question.why}`;
  if (quiz.queue.length === 0 && quiz.correct.length >= PASS_MARK) {
    const done = enter({ ...progress, mistakes, quiz, skills: [...progress.skills, 'first-word-complete'] }, 'done', '');
    return { ...done, message: `${feedback}\n\n${done.message}` };
  }
  let review = '';
  if (quiz.queue.length === 0) {
    review = `\n\nلنُعد الأسئلة التي أخطأت فيها فقط:\n\n${quiz.missed.map((id) => `- ${QUESTIONS[id].why}`).join('\n')}`;
    quiz.queue = quiz.missed;
    quiz.missed = [];
  }
  return reply({ ...progress, mistakes, quiz }, `${feedback}${review}\n\nاضغط «التالي» للسؤال التالي.`, {
    nextReady: true, emotion: right ? 'proud' : 'empathetic',
  });
}

/** رسالة المشهد من جديد دون أي تقدم. */
function repeat(progress: LessonProgress): LessonTurn {
  const step = STEPS[progress.step];
  const success = verdict(progress) ?? step.success;
  return reply(progress, progress.passed ? success ?? step.say : step.say, {
    actions: progress.passed ? [] : step.actions ?? [],
    nextReady: canContinue(progress),
  });
}

function hint(progress: LessonProgress): LessonTurn {
  const help = STEPS[progress.step].help;
  if (!help || progress.passed) {
    return reply(progress, progress.passed ? 'أنجزت هذه الخطوة. اضغط «التالي».' : 'لا تحتاج إلى تلميح هنا. اقرأ ثم اضغط «التالي».', { nextReady: canContinue(progress) });
  }
  const level = Math.min(progress.nudges, help.length - 1);
  return reply({ ...progress, nudges: progress.nudges + 1 }, help[level], {
    actions: STEPS[progress.step].actions ?? [], nextReady: canContinue(progress),
  });
}

/** يعرض موضع الخطأ: تظليل السطر في المحرر، ورسالة بسيطة في مكان الخطأ. */
function pointAt(code: string, line: number, note: string): LessonAction[] {
  const length = code.split('\n')[line - 1]?.length ?? 0;
  return [
    { type: 'highlight_range', range: { line, from: 1, to: length + 1 } },
    { type: 'annotate_output', message: note, line },
  ];
}

function ran(progress: LessonProgress, event: LessonEvent): LessonTurn {
  const step = STEPS[progress.step];
  const execution = event.execution;
  if (!execution || (execution.code !== undefined && execution.code !== event.code)) {
    return reply(progress, 'تغيّر الكود بعد هذا التشغيل. اضغط «تشغيل» مرة أخرى.', { nextReady: canContinue(progress) });
  }
  if (step.kind !== 'run' || progress.passed) {
    return reply(progress, progress.passed ? 'اضغط «التالي» عندما تكون جاهزاً.' : step.say, { nextReady: canContinue(progress) });
  }
  const lines = outputLines(execution.stdout ?? '');

  if (progress.step === 'semi_break') {
    if (!execution.ok) {
      const fix = enter(progress, 'semi_fix', event.code);
      return { ...fix, actions: pointAt(event.code, 5, 'البرنامج لم يعمل: هناك شيء ناقص في السطر 5.') };
    }
    return reply(progress, 'لا تحاول إصلاحه الآن. أعدت لك البرنامج كما كان؛ اضغط «تشغيل» وراقب ما يحدث.', { extra: { setCode: BROKEN_PROGRAM } });
  }

  // لم يغيّر الطالب شيئاً في مهمة تحتاج إلى تعديل.
  const needsEdit = !['first_run', 'math_run', 'lines_run'].includes(progress.step);
  if (needsEdit && event.code.trim() === progress.baseCode.trim()) {
    const message = 'لم يتغير الكود بعد. راجع المطلوب، ثم جرّب التعديل.';
    const target = targetLines(progress);
    const wanted = target && target.length > 1 ? `\n\nالمطلوب:\n${block(target.join('\n'))}` : '';
    return reply(progress, `${message}${wanted}`, {
      actions: execution.ok ? [] : [{ type: 'annotate_output', message }],
      askModel: { reason: 'error', task: step.taskLabel },
    });
  }

  if (execution.ok && meetsGoal(progress, event.code, lines)) {
    const skills = step.skill && !progress.skills.includes(step.skill) ? [...progress.skills, step.skill] : progress.skills;
    const name = progress.step === 'name_task' ? { name: literals(event.code)[0].trim() } : {};
    const done = { ...progress, ...name, passed: true, skills };
    const message = verdict(done) ?? step.success!;
    return reply(done, message, { nextReady: true, emotion: 'proud', actions: [{ type: 'highlight_output' }] });
  }

  // مشاهد المشاهدة فقط: أي تغيير يُعاد إلى أصله، ولا يُحسب خطأً.
  if (!needsEdit) {
    return reply(progress, 'لا تغيّر شيئاً في هذه الخطوة. أعدت لك البرنامج كما كان؛ اضغط «تشغيل».', {
      extra: { setCode: progress.baseCode }, askModel: { reason: 'error', task: step.taskLabel },
    });
  }

  const failed = { ...progress, fails: progress.fails + 1, mistakes: progress.mistakes + 1 };
  const known = execution.ok ? null : knownMistake(event.code, progress.step);
  const explanation = execution.ok ? outputFeedback(progress, event.code, lines)
    : known?.message ?? 'البرنامج لم يعمل بعد. انظر إلى السطر المظلَّل وقارنه بما كتبته في المشاهد السابقة.';
  // المحاولة الأولى: موضع الخطأ. الثانية: تلميح أوضح. الثالثة: الحل مع سببه.
  const more = failed.fails === 1 ? hintOffer(event.mobile)
    : failed.fails === 2 ? step.help?.[2] ?? ''
      : step.solution ?? '';
  const message = [explanation, more].filter(Boolean).join('\n\n');
  let actions: LessonAction[] = [];
  if (!execution.ok) {
    const reported = Number(execution.compileOutput?.match(/\.cpp:(\d+):/)?.[1]);
    const line = known?.line ?? (reported > 0 ? reported : 5);
    actions = pointAt(event.code, line, known?.message ?? `هناك خطأ في السطر ${line} أو الذي قبله.`);
  }
  return reply(failed, message, {
    emotion: 'empathetic', actions,
    // النموذج يصوغ الرد حسب ما كتبه الطالب فعلاً. بعد المحاولة الثالثة يبقى الحل الثابت كاملاً.
    ...(failed.fails < 3 ? { askModel: { reason: 'error' as const, task: step.taskLabel } } : {}),
  });
}

const HINT_REQUEST = /تلميح|ساعدني|مساعدة|لم أفهم|لا أفهم|ما فهمت|مش فاهم/;

/** مراقبة صامتة: لا تغيّر التقدم أبداً، والنموذج وحده يقرر إن كان الموقف يستحق الكلام. */
function watch(progress: LessonProgress, event: LessonEvent): LessonTurn {
  const unchangedEdit = event.watch === 'edit' && event.code.trim() === progress.baseCode.trim();
  return reply(progress, '', {
    nextReady: canContinue(progress),
    ...(unchangedEdit || STEPS[progress.step].kind === 'done' ? {} : { askModel: { reason: 'watch' as const, task: STEPS[progress.step].say } }),
  });
}

export function advanceFirstWord(saved: unknown, event: LessonEvent): LessonTurn {
  const progress = readLessonProgress(saved);
  // المراقبة بلا تقدم محفوظ لا تبدأ الدرس من جديد.
  if (event.trigger === 'watch') return watch(progress ?? initialLessonProgress(), progress ? event : { ...event, watch: 'edit', code: HELLO_PROGRAM });
  if (!progress) return enter(initialLessonProgress(), 'welcome', event.code);
  const step = STEPS[progress.step];
  if (step.kind === 'done') {
    const finished = event.trigger === 'next';
    return reply(progress, step.say, { emotion: 'proud', nextReady: !finished, extra: finished ? { complete: true } : {} });
  }

  switch (event.trigger) {
    case 'answer': return answer(progress, event);
    case 'run': return ran(progress, event);
    case 'next':
      if (step.kind === 'question' && !progress.passed) return ask(progress);
      if (step.next && canContinue(progress)) return enter(progress, step.next, event.code);
      return progress.step === 'first_run' ? reply(progress, step.help![0], { actions: step.actions }) : repeat(progress);
    case 'hint':
    case 'help': return hint(progress);
    case 'question':
      if (HINT_REQUEST.test(event.text ?? '')) return hint(progress);
      return reply(progress, `سؤال جيد. لا أستطيع الإجابة عنه الآن، لكن مهمتك الحالية: ${step.taskLabel}\n\n${hintOffer(event.mobile)}`, {
        nextReady: canContinue(progress), askModel: { reason: 'question', task: step.say },
      });
    default: return repeat(progress);
  }
}

/** مشاهد الدرس كلها لقائمة تخطي المدققين: تقدّم جاهز يبدأ من المشهد المختار. */
export function firstWordJumpTargets() {
  let code = HELLO_PROGRAM;
  return (Object.keys(STEPS) as LessonStepId[]).map((id, index, ids) => {
    const step = STEPS[id];
    code = step.code ?? code;
    const progress: LessonProgress = {
      ...initialLessonProgress(), step: id, baseCode: code,
      ...(index > ids.indexOf('name_task') ? { name: 'Omar' } : {}),
      ...(id === 'quiz' ? { quiz: { queue: [...FINAL_QUESTIONS], correct: [], missed: [] } } : {}),
    };
    return { label: `${index + 1}. ${STAGE_TITLES[step.stage - 1]}`, progress, stage: step.stage, message: step.say, code, nextReady: step.kind !== 'run' };
  });
}
