/**
 * جواب عمرو الفوري عن «لم أفهم» في الدرس الأول: يشرح المشهد الحالي ويذكر الخطوة المطلوبة،
 * ويؤجل بلطف ما سيأتي شرحه لاحقاً. ما عدا ذلك يذهب إلى المعلم الذكي كالمعتاد.
 */
const ORDER = ['py-first', 'py-order', 'py-math', 'py-variable', 'py-cups', 'py-trap', 'py-label', 'py-error', 'py-invoice'];
const CONFUSED = /(لم\s*[أا]فهم|ما\s*فهمت|مش\s*فاهم|مو\s*فاهم|لا\s*[أا]فهم|ما\s*[أا]عرف|مش\s*عارف|تا?ئه|وضّ?ح|اشرح)/;
const LATER: Array<[RegExp, string]> = [
  [/متغير|price/i, 'py-variable'],
  [/ضرب|النجمة|حساب|\*/, 'py-math'],
  [/فاصلة/, 'py-label'],
];

/** شرح كامل لمن لا يعرف شيئاً: الهدف، ثم معنى كل جزء، ثم مثال مختلف، ثم الخطوات. */
const full = (goal: string, parts: string[], example: string, shows: string, steps: string[]) => [
  `**ماذا نريد؟** ${goal}`,
  `**معنى الأجزاء:**\n${parts.map((part) => `- ${part}`).join('\n')}`,
  `**مثال آخر:**\n\n\`\`\`python\n${example}\n\`\`\`\n\nعند تشغيله يظهر: ${shows}`,
  `**خطواتك الآن:**\n${steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}`,
].join('\n\n');

const PRINT = '`print` أمر معناه: اعرض على الشاشة.';
const BRACKETS = 'القوسان `( )` نضع داخلهما الشيء الذي نريد عرضه.';
const QUOTES = 'علامتا التنصيص `" "` تحيطان بكلام يظهر كما كتبته، والعلامتان أنفسهما لا تظهران.';
const NAME = '`=` معناه: احفظ القيمة التي على اليمين، وسمّها بالاسم الذي على اليسار.';
const RUN_STEP = 'اضغط زر **تشغيل** وانظر إلى الناتج. وإذا كان زر «التالي» مضيئاً فاضغطه.';

function explain(sceneId: string, code: string): string | undefined {
  switch (sceneId) {
    case 'py-first': return full('أن يظهر على الشاشة كلام نختاره نحن.', [PRINT, BRACKETS, QUOTES], 'print("Good morning")', '`Good morning`', [
      'انظر إلى ما كتبته في آخر رسالة لي: هل طلبتُ تغيير الكلام؟',
      'إن طلبتُ ذلك فغيّر الكلام الذي بين علامتي التنصيص فقط، ولا تمسح العلامتين ولا القوسين.',
      RUN_STEP,
    ]);
    case 'py-order': return full('أن تظهر الأسطر بالترتيب المطلوب. الكمبيوتر ينفذ السطر الأول، ثم الثاني، ثم الثالث.', [PRINT, 'كل `print` يعرض سطراً واحداً.', QUOTES], 'print("one")\nprint("two")', '`one` في السطر الأول، و`two` تحته', [
      'ابحث عن السطر الذي فيه `MENU`.',
      'انقله ليكون أول سطر في المحرر: احذفه من مكانه واكتبه في الأعلى.',
      RUN_STEP,
    ]);
    case 'py-math': return full('أن نعرف الفرق بين عرض الكلام وحساب الأرقام.', [PRINT, QUOTES, 'بدون علامتي التنصيص يحسب الكمبيوتر، ثم يعرض النتيجة.', 'الرمز `*` معناه الضرب.'], 'print("2 * 6")\nprint(2 * 6)', '`2 * 6` ثم `12`', [
      'اقرأ آخر مهمة في رسالتي: ما العددان المطلوب ضربهما؟',
      'اكتب سطراً جديداً فيه `print` وقوسان، وبينهما العددان والرمز `*`، دون علامتي تنصيص.',
      RUN_STEP,
    ]);
    case 'py-variable': return /price\s*\*/.test(code)
      ? full('أن نستعمل رقماً محفوظاً باسم.', ['`price` اسم لرقم محفوظ في السطر الأول.', NAME, 'في `print(price * 2)` **نضرب الرقم المحفوظ** بالعدد `2` ثم نعرض الناتج.'], 'age = 10\nprint(age * 3)', '`30`', [
        'لتغيير الرقم المحفوظ غيّره في السطر الأول فقط.',
        'لا تغيّر كلمة `price` في باقي الأسطر.',
        RUN_STEP,
      ])
      : full('أن نعرض رقماً محفوظاً باسم. `price = 5` معناه: احفظ الرقم `5` وسمّه `price`.', [NAME, PRINT, '`price` دون علامتي تنصيص معناه: الرقم المحفوظ بهذا الاسم.'], 'age = 10\nprint(age)', '`10`', [
        'اقرأ السطرين في المحرر: الأول يحفظ، والثاني يعرض.',
        RUN_STEP,
      ]);
    case 'py-cups': return full('أن يحسب الكمبيوتر ثمن عدة أكواب.', ['`price` سعر الكوب الواحد.', '`cups` عدد الأكواب.', '`total = price * cups` يضربهما ويحفظ الناتج باسم `total`.'], 'box = 3\nboxes = 4\nall_boxes = box * boxes\nprint(all_boxes)', '`12`', [
      'إن طلبتُ عدداً جديداً فابحث عن السطر الذي يبدأ بـ `cups =`.',
      'امسح الرقم الذي بعد `=` واكتب العدد المطلوب.',
      RUN_STEP,
    ]);
    case 'py-trap': return full('أن نفهم أن الكمبيوتر حسب `total` **قبل** أن يتغير العدد، ولا يعيد الحساب وحده.', ['السطر يُنفَّذ مرة واحدة حين يصل إليه الكمبيوتر.', 'تغيير `cups` بعد الحساب لا يغيّر `total`.'], 'a = 1\nb = a + 1\na = 5\nprint(b)', '`2` وليس `6`', [
      'أضف سطراً جديداً بعد العدد الجديد وقبل `print`.',
      'اكتب فيه الحساب نفسه مرة أخرى: `total = price * cups`.',
      RUN_STEP,
    ]);
    case 'py-label': return full('أن يظهر كلام ثم رقم في سطر واحد.', [PRINT, 'ما بين `" "` كلام يظهر كما هو، وبدونها تظهر قيمة المتغير.', 'الفاصلة `,` تضع الشيئين في سطر واحد وبينهما مسافة.'], 'age = 10\nprint("Age:", age)', '`Age: 10`', [
      'اكتب داخل القوسين الكلام المطلوب بين علامتي تنصيص.',
      'بعده ضع فاصلة `,` ثم اسم المتغير دون علامتي تنصيص.',
      RUN_STEP,
    ]);
    case 'py-error': return full('أن نصلح خطأ: الكمبيوتر يقول إنه لا يعرف `Cups`.', ['`cups` اسم محفوظ بحرف `c` صغير.', 'في أسماء المتغيرات `C` الكبيرة غير `c` الصغيرة، فالكمبيوتر يظنهما اسمين.'], 'dog = 1\nprint(Dog)', 'رسالة خطأ، لأن `Dog` غير `dog`', [
      'ابحث في المحرر عن `Cups` بحرف كبير.',
      'امسح `C` واكتب `c`.',
      RUN_STEP,
    ]);
    case 'py-invoice': return full('فاتورة: كم ثمن كل ما اشتريناه، وكم يرجع لنا من المال.', ['`coffee` سعر القهوة الواحدة، و`coffees` عددها.', '`cake` سعر قطعة الكيك، و`cakes` عددها.', '`paid` المال المدفوع.', '`total` المجموع، و`change` الباقي.'], 'pen = 2\npens = 3\nmoney = 10\nback = money - pen * pens\nprint("Back:", back)', '`Back: 4`', [
      'احسب ثمن القهوة: سعرها ضرب عددها.',
      'احسب ثمن الكيك بالطريقة نفسها، واجمع الثمنين في `total`.',
      'الباقي `change` هو المدفوع ناقص المجموع.',
      'اعرض `total` ثم `change`، كل واحد بأمر `print`.',
      RUN_STEP,
    ]);
    default: return undefined;
  }
}

export function lessonHelp(sceneId: string, code: string, question: string): string | undefined {
  const later = LATER.find(([topic, scene]) => topic.test(question) && ORDER.indexOf(scene) > ORDER.indexOf(sceneId));
  if (later) return 'سؤال جيد، وسنصل إلى هذا بعد قليل في مشهد خاص به.\n\nالآن ركّز على هذه الخطوة:\n\n' + (explain(sceneId, code) ?? '');
  return CONFUSED.test(question) ? explain(sceneId, code) : undefined;
}
