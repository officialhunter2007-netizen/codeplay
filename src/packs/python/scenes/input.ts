import type { Challenge, Scene } from '../../../types/scene';
import {
  behavior,
  checkedRun,
  closingScene,
  successScene,
  taskScene,
} from './helpers';

const starterCode = 'name = "ضيف"\nprint("أهلاً يا " + name + "!")\n';
const firstInputCode = 'name = input()\nprint("أهلاً يا " + name + "!")\n';
const promptedInputCode = 'name = input("ما اسمك؟ ")\nprint("أهلاً يا " + name + "!")\n';
const cityCode = `name = input("ما اسمك؟ ")
city = input("في أي مدينة تعيش؟ ")
print(f"أهلاً يا {name} من {city}!")
`;
const newsCode = `food = input("ما طعامك المفضل؟ ")
place = input("اختر مكاناً مضحكاً: ")
print(f"عاجل: شوهد {food} يرقص في {place}!")
`;
const hobbyCode = `hobby = input("ما هوايتك؟ ")
print("هوايتك:", hobby)
`;
const clubQuestionsCode = `name = input("الاسم للنادي: ")
age = input("عمرك: ")
hobby = input("هوايتك للنادي: ")
print("تم حفظ البيانات")
`;
const clubCardCode = `${clubQuestionsCode}print("بطاقة نادي المبرمجين")
print("الاسم:", name)
print("العمر:", age)
print("الهواية:", hobby)
print("أهلاً بك!")
`;

const scenes: Scene[] = [
  {
    id: 'welcome',
    title: 'برنامج يسمع إجابتك',
    next: 'try-input',
    steps: [
      { set_editable: false },
      {
        reference_output: {
          code: clubCardCode,
          stdin: 'سارة\n12\nالرسم\n',
          label: 'هدفنا: بطاقة نادٍ تتغيّر بحسب إجابات كل شخص',
        },
      },
      { say: 'أهلاً بك! أنا المعلم عمرو. حتى الآن كانت القيم مكتوبة داخل البرنامج. اليوم سيسأل البرنامج ويستمع، ثم يستخدم إجابتك.', emotion: 'welcome' },
      { wait_for: { event: 'next' } },
    ],
  },
  taskScene({
    id: 'try-input',
    title: 'جرّب input مع print',
    code: starterCode,
    intro: 'الدالة `input()` تتوقف لتقرأ سطراً من المستخدم وتعيده نصاً. سنحفظ هذا السطر في name ثم نطبعه.',
    instruction: 'استبدل الإسناد الثابت بـ`name = input()`، وأبقِ الترحيب. شغّل واكتب أي اسم في خانة الإدخال ثم اضغط Enter.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*name\s*=\s*input\s*\(\s*\)\s*$`, flags: 'm' },
      { type: 'code_matches_regex', pattern: String.raw`print\s*\([^\n]*\bname\b` },
      {
        type: 'output_matches_regex',
        pattern: String.raw`أهلاً\s+يا\s+\S[^\n]*!`,
      },
      behavior(firstInputCode, [
        { input: 'سارة\n' },
        { input: 'Adam\n' },
        { input: 'ليان محمد\n', hidden: true },
      ]),
    ),
    reference: { code: firstInputCode, stdin: 'سارة\n', label: 'مثال: الإجابة سارة؛ جرّب أنت أي اسم آخر' },
    hints: [
      'التعديل الأول في السطر الذي يبدأ بـ`name =`؛ احذف النص الثابت وعلامتي التنصيص.',
      'اكتب `name = input()` ثم ضع اسماً مثل `نور` في الإدخال قبل تشغيل البرنامج.',
      'اترك `print("أهلاً يا " + name + "!")` كما هو؛ الاختبارات ستجرّب أسماء مختلفة، فلا تثبّت اسماً داخل print.',
    ],
    onSuccess: 'try-input-success',
    goal: 'يحفظ الطالب نص الإدخال في متغير ويستخدمه مع أي اسم.',
  }),
  successScene({
    id: 'try-input-success',
    title: 'الصندوق سمعك',
    next: 'input-waits',
    message: 'استقبل برنامجك الاسم من الإدخال وطبعه. ونجح أيضاً مع أسماء أخرى لأن القيمة لم تعد ثابتة.',
    concepts: ['python-input-basic'],
  }),
  {
    id: 'input-waits',
    title: 'لماذا يتوقف البرنامج؟',
    next: 'add-prompt',
    steps: [
      { set_code: { code: firstInputCode, mode: 'instant' } },
      { set_editable: false },
      { spotlight: 'input_field' },
      { say: 'عندما يصل التنفيذ إلى input لا يكمل print فوراً؛ إنه ينتظر سطراً منك.', emotion: 'waiting' },
      {
        ask_choice: {
          question: 'ماذا يفعل البرنامج عند `name = input()` قبل أن تكتب إجابة؟',
          options: [
            { id: 'waits', label: 'ينتظر حتى أكتب وأضغط Enter' },
            { id: 'empty', label: 'يختار اسماً فارغاً ويكمل فوراً' },
            { id: 'skips', label: 'يتجاوز print وينتهي' },
          ],
        },
      },
      { say: 'صحيح: الانتظار جزء من عمل input. البرنامج لا يعرف قيمة name حتى تصل إجابتك.', emotion: 'happy' },
      { wait_for: { event: 'next' } },
      { clear_spotlight: true },
    ],
  },
  taskScene({
    id: 'add-prompt',
    title: 'اجعل السؤال ظاهراً',
    code: firstInputCode,
    intro: 'الانتظار بلا سؤال قد يحيّر المستخدم. نضع نص السؤال داخل input لتظهر رسالة واضحة قبل أن يكتب.',
    instruction: 'غيّر `input()` إلى `input("ما اسمك؟ ")` مع مسافة بعد علامة السؤال، ثم شغّل وأدخل أي اسم.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*name\s*=\s*input\s*\(\s*['"]ما اسمك؟\s*['"]\s*\)\s*$`, flags: 'm' },
      behavior(promptedInputCode, [
        { input: 'مريم\n' },
        { input: 'Omar\n' },
        { input: 'آدم علي\n', hidden: true },
      ]),
    ),
    reference: { code: promptedInputCode, stdin: 'مريم\n', label: 'سؤال واضح ثم ترحيب بالإجابة' },
    hints: [
      'ضع النص بين قوسي input، ولا تضف print جديداً للسؤال.',
      'اكتب `input("ما اسمك؟ ")`؛ المسافة قبل علامة التنصيص الأخيرة تفصل السؤال عن كتابة المستخدم.',
      'السطر الكامل `name = input("ما اسمك؟ ")`، ثم أدخل أي اسم عند التشغيل.',
    ],
    onSuccess: 'prompt-success',
  }),
  successScene({
    id: 'prompt-success',
    title: 'السؤال والاستماع في أمر واحد',
    next: 'rerun-another',
    message: 'صار المستخدم يعرف ما الذي يجب أن يكتبه. نص input هو السؤال، والقيمة التي تعود منه هي الإجابة.',
    concepts: ['python-input-prompt'],
  }),
  taskScene({
    id: 'rerun-another',
    title: 'شغّله لشخص آخر',
    code: promptedInputCode,
    intro: 'لن نغيّر الكود هذه المرة. قوة البرنامج أن نعيد تشغيله فيسأل شخصاً جديداً ويحفظ إجابة جديدة.',
    instruction: 'شغّل البرنامج وأدخل اسماً يختلف عن الاسم الذي جربته سابقاً. لا تكتب أي اسم داخل الكود.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`name\s*=\s*input\s*\(` },
      { type: 'output_matches_regex', pattern: String.raw`أهلاً\s+يا\s+\S[^\n]*!` },
      behavior(promptedInputCode, [
        { input: 'هند\n' },
        { input: 'يوسف\n' },
        { input: 'Salma Ahmad\n', hidden: true },
      ]),
    ),
    reference: { code: promptedInputCode, stdin: 'هند\n', label: 'إعادة التشغيل بإجابة جديدة من دون تعديل الكود' },
    hints: [
      'اترك الكود كما هو، وامسح الإجابة السابقة من خانة الإدخال.',
      'اكتب اسماً جديداً ثم اضغط تشغيل؛ يبدأ البرنامج من جديد وينتظر إجابة جديدة.',
      'إذا ظهر الاسم نفسه مهما كتبت، فتأكد أن print يستخدم name وأن name يأتي من input.',
    ],
    onSuccess: 'rerun-success',
  }),
  successScene({
    id: 'rerun-success',
    title: 'برنامج واحد لأشخاص كثيرين',
    next: 'second-city',
    message: 'أعدت استخدام البرنامج بإجابة جديدة. هذا هو الفرق بين نص ثابت وبرنامج تفاعلي.',
    concepts: ['python-rerun-input'],
  }),
  taskScene({
    id: 'second-city',
    title: 'سؤال ثانٍ وصندوق ثانٍ',
    code: promptedInputCode,
    intro: 'لكل إجابة نريد حفظها متغير واضح. سأضيف city حتى لا تختلط المدينة بالاسم.',
    instruction: 'أضف `city = input("في أي مدينة تعيش؟ ")` بعد قراءة الاسم، ثم اطبع «أهلاً يا [الاسم] من [المدينة]!». جرّب بإدخالين في سطرين.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`name\s*=\s*input\s*\([\s\S]*?city\s*=\s*input\s*\(` },
      { type: 'code_matches_regex', pattern: String.raw`print\s*\([^\n]*\bname\b[^\n]*\bcity\b|print\s*\([^\n]*\bcity\b[^\n]*\bname\b` },
      behavior(cityCode, [
        { input: 'سارة\nعمّان\n' },
        { input: 'Adam\nDubai\n' },
        { input: 'ليان محمد\nالدار البيضاء\n', hidden: true },
      ]),
    ),
    reference: { code: cityCode, stdin: 'سارة\nعمّان\n', label: 'سؤالان وإجابتان في جملة واحدة' },
    hints: [
      'بعد سطر name أضف سطر input جديداً واجعل ناتجه في المتغير city.',
      'يمكنك استخدام `print(f"أهلاً يا {name} من {city}!")` لتركيب القيمتين.',
      'في خانة الإدخال اكتب الاسم في سطر والمدينة في السطر التالي؛ ترتيب الإجابات يطابق ترتيب input.',
    ],
    onSuccess: 'city-success',
  }),
  successScene({
    id: 'city-success',
    title: 'إجابتان في مكانيهما',
    next: 'breaking-news',
    message: 'حفظ name الاسم وcity المدينة، ثم استخدمتهما معاً. اختبار المدخلات المختلفة يؤكد أنهما لا يتبادلان الأماكن.',
    concepts: ['python-two-inputs'],
  }),
  taskScene({
    id: 'breaking-news',
    title: 'خبر عاجل من صنعك',
    code: 'food = input("ما طعامك المفضل؟ ")\nplace = input("اختر مكاناً مضحكاً: ")\n# اطبع الخبر هنا\n',
    intro: 'سنستخدم إجابتين لصناعة خبر مختلف في كل مرة. اختر أي طعام وأي مكان؛ لا توجد إجابة شخصية محددة مطلوبة.',
    instruction: 'اطبع `عاجل: شوهد [الطعام] يرقص في [المكان]!` باستخدام food وplace، ثم جرّب إجابتين من اختيارك.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`food\s*=\s*input\s*\([\s\S]*?place\s*=\s*input\s*\(` },
      { type: 'code_matches_regex', pattern: String.raw`print\s*\([^\n]*\bfood\b[^\n]*\bplace\b|print\s*\([^\n]*\bplace\b[^\n]*\bfood\b` },
      behavior(newsCode, [
        { input: 'بيتزا\nالقمر\n' },
        { input: 'برجر\nالمكتبة\n' },
        { input: 'أرز بالخضار\nمحطة الفضاء\n', hidden: true },
      ]),
    ),
    reference: { code: newsCode, stdin: 'بيتزا\nالقمر\n', label: 'مثال للخبر؛ طعامك ومكانك قد يكونان مختلفين تماماً' },
    hints: [
      'أنشئ سطر print واحداً مكان التعليق، واستخدم المتغيرين لا كلمتي food وplace كنصوص.',
      'صيغة f-string سهلة هنا: `print(f"عاجل: شوهد {food} يرقص في {place}!")`.',
      'أدخل الطعام أولاً ثم المكان في سطر مستقل؛ سيقبل الاختبار أي طعام ومكان معقولين.',
    ],
    onSuccess: 'news-success',
  }),
  successScene({
    id: 'news-success',
    title: 'نشرة أخبارك تعمل',
    next: 'hobby-assignment',
    message: 'تحولت إجابتاك إلى خبر جديد. لم يقارن الاختبار طعامك أو مكانك بقيمة طفل آخر؛ قارن سلوك البرنامج مع مدخلات متنوعة.',
    concepts: ['python-input-composition'],
  }),
  taskScene({
    id: 'hobby-assignment',
    title: 'الإجابة التي لم تُحفظ',
    code: 'input("ما هوايتك؟ ")\nprint("هوايتك:", hobby)\n',
    intro: 'هنا يستمع input إلى الهواية لكن الناتج لا يوضع في أي متغير. ثم يحاول print استخدام hobby غير الموجود.',
    instruction: 'أسند ناتج input إلى hobby بكتابة `hobby =` قبل input، ثم شغّل وأدخل أي هواية.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*hobby\s*=\s*input\s*\(\s*['"]ما هوايتك؟\s*['"]\s*\)\s*$`, flags: 'm' },
      { type: 'code_matches_regex', pattern: String.raw`print\s*\([^\n]*\bhobby\b` },
      behavior(hobbyCode, [
        { input: 'الرسم\n' },
        { input: 'كرة القدم\n' },
        { input: 'قراءة قصص الفضاء\n', hidden: true },
      ]),
    ),
    reference: { code: hobbyCode, stdin: 'الرسم\n', label: 'بعد حفظ الهواية في متغير' },
    hints: [
      'المشكلة في أول سطر: input موجود لكن علامة الإسناد واسم المتغير غائبان.',
      'اكتب hobby ثم مسافة ثم `=` قبل input، ولا تغيّر السؤال.',
      'السطر الصحيح `hobby = input("ما هوايتك؟ ")`؛ بعدها يجد print المتغير.',
    ],
    onSuccess: 'hobby-success',
    emotion: 'empathetic',
  }),
  successScene({
    id: 'hobby-success',
    title: 'لم تضع الإجابة',
    next: 'club-questions',
    message: 'أحسنت! قراءة الإجابة وحدها لا تكفي عندما نريد استخدامها لاحقاً؛ نسندها إلى متغير اسمه واضح.',
    concepts: ['python-assign-input'],
  }),
  taskScene({
    id: 'club-questions',
    title: 'بطاقة النادي ١: التسجيل',
    code: '# اقرأ اسم العضو هنا\n# اقرأ عمره هنا\n# اقرأ هوايته هنا\nprint("تم حفظ البيانات")\n',
    intro: 'مشروعنا الأخير على خطوتين. أولاً نجمع الاسم والعمر والهواية بالترتيب، ثم نبني البطاقة في الخطوة التالية.',
    instruction: 'اقرأ `name` ثم `age` ثم `hobby` بأسئلة واضحة، وأبقِ رسالة حفظ البيانات. جرّب اسمك وعمرك وهوايتك.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`name\s*=\s*input\s*\([\s\S]*age\s*=\s*input\s*\([\s\S]*hobby\s*=\s*input\s*\(` },
      behavior(clubQuestionsCode, [
        { input: 'نور\n12\nالرسم\n' },
        { input: 'Ziad\n13\nChess\n' },
        { input: 'سلمى خالد\n14\nقراءة القصص\n', hidden: true },
      ]),
    ),
    reference: { code: clubQuestionsCode, stdin: 'نور\n12\nالرسم\n', label: 'الخطوة الأولى: ثلاثة أسئلة وحفظ الإجابات' },
    hints: [
      'استبدل تعليق الاسم بـ`name = input("الاسم للنادي: ")`.',
      'أضف `age = input("عمرك: ")` ثم `hobby = input("هوايتك للنادي: ")`؛ لكل إجابة متغير مختلف.',
      'اكتب ثلاث إجابات في ثلاثة أسطر، واترك رسالة حفظ البيانات بعد الأسئلة.',
    ],
    onSuccess: 'club-questions-success',
    checkpoint: true,
  }),
  successScene({
    id: 'club-questions-success',
    title: 'تم التسجيل',
    next: 'club-card',
    message: 'اكتملت الخطوة الأولى: الاسم والعمر والهواية محفوظة في متغيرات مستقلة. البيانات جاهزة الآن للبطاقة.',
    concepts: ['python-club-registration'],
  }),
  taskScene({
    id: 'club-card',
    title: 'بطاقة النادي ٢: العرض',
    code: `${clubQuestionsCode}# اطبع بطاقة العضو هنا\n`,
    intro: 'بقيت الخطوة الثانية: عرض البيانات المحفوظة في بطاقة واضحة. لا نسأل مرة أخرى؛ نستخدم المتغيرات الثلاثة الموجودة.',
    instruction: 'بعد رسالة الحفظ اطبع عنوان البطاقة، ثم الاسم والعمر والهواية من المتغيرات، وأخيراً «أهلاً بك!».',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`print\s*\([^\n]*\bname\b[\s\S]*print\s*\([^\n]*\bage\b[\s\S]*print\s*\([^\n]*\bhobby\b` },
      behavior(clubCardCode, [
        { input: 'نور\n12\nالرسم\n' },
        { input: 'Ziad\n13\nChess\n' },
        { input: 'سلمى خالد\n14\nقراءة القصص\n', hidden: true },
      ]),
    ),
    reference: { code: clubCardCode, stdin: 'نور\n12\nالرسم\n', label: 'بطاقة نادٍ مكتملة من ثلاث إجابات حقيقية' },
    hints: [
      'أضف خمسة أوامر print مكان التعليق: عنوان، اسم، عمر، هواية، ترحيب.',
      'أسطر البيانات هي `print("الاسم:", name)` و`print("العمر:", age)` و`print("الهواية:", hobby)`.',
      'لا تضف input جديداً؛ أعد استخدام المتغيرات الثلاثة، وسيختبر عمرو أكثر من عضو.',
    ],
    onSuccess: 'club-card-success',
    checkpoint: true,
  }),
  successScene({
    id: 'club-card-success',
    title: 'بطاقة لكل عضو',
    next: 'closing',
    message: 'اكتملت البطاقة على خطوتين: جمعت ثلاث إجابات ثم عرضتها، وعملت مع بيانات مختلفة.',
    concepts: ['python-club-card'],
    level: 'medium',
  }),
  closingScene({
    concepts: ['python-input', 'python-input-complete'],
    messages: [
      'مبروك! تعلمت input والسؤال الواضح وحفظ كل إجابة واستخدامها، وصنعت أخباراً مضحكة وبطاقة نادٍ تعمل لأي شخص.',
      'في كاشير المقهى سنحوّل إجابات الأرقام باستخدام int، ثم نجمع ونضرب ونخصم ونقسم الفواتير.',
    ],
  }),
];

export const inputChallenge: Challenge = {
  id: 'python-input',
  number: 3,
  title: 'الصندوق الذي يسمع',
  shortTitle: 'الإدخال',
  description: 'من أول input إلى أخبار مضحكة وبطاقة نادٍ تعمل مع إجابات مختلفة.',
  learn: 'ستستخدم input والأسئلة وحفظ الإجابات في متغيرات، وتبني برامج تفاعلية تُختبر بمدخلات عامة وخفية.',
  duration: '١٧ دقيقة تقريباً',
  icon: 'messages',
  starterCode,
  scenes,
};
