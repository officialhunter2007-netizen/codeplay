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

function explain(sceneId: string, code: string): string | undefined {
  switch (sceneId) {
    case 'py-first': return 'لا بأس. **الكود** أمر تكتبه للكمبيوتر.\n\n`print("Welcome")` معناه: اعرض كلمة Welcome.\n\nالمطلوب الآن: اتبع آخر خطوة قلتها، ثم اضغط **تشغيل**. وإذا كان زر «التالي» مضيئاً فاضغطه.';
    case 'py-order': return 'الكمبيوتر يقرأ السطر الأول، ثم الثاني، ثم الثالث.\n\nلذلك ما تريد أن يظهر أولاً ضعه في الأعلى: انقل سطر `MENU` ليصير السطر الأول.';
    case 'py-math': return 'ما بين `" "` **كلام** يظهر كما هو. وبدون العلامتين **يحسب** الكمبيوتر، و`*` تعني الضرب.\n\nلأربعة أكواب سعر الواحد 5: `print(4 * 5)`.';
    case 'py-variable':
      if (!/price\s*\*/.test(code)) return '`price = 5` معناه: احفظ الرقم `5`، واسمه `price`.\n\n`print(price)` معناه: اعرض الرقم الذي اسمه `price`.\n\nالمطلوب: اضغط **تشغيل**.';
      return 'الرقم مخزن باسم `price` في السطر الأول.\n\nفي السطر `print(price * 2)` **نضرب الرقم المخزن بالعدد `2`** ثم نعرض الناتج.\n\nلتغيير الرقم المخزن، غيّره في السطر الأول فقط.';
    case 'py-cups': return '`price` سعر الكوب، و`cups` عدد الأكواب.\n\n`total = price * cups` يضربهما ويحفظ الناتج باسم `total`.\n\nإذا طلبتُ عدداً جديداً فغيّر الرقم في سطر `cups` فقط.';
    case 'py-trap': return 'الكمبيوتر حسب `total` **قبل** أن يتغير العدد، ولا يعيد الحساب وحده.\n\nلتحسب من جديد، اكتب `total = price * cups` **بعد** العدد الجديد وقبل `print`.';
    case 'py-label': return 'داخل `" "` كلام يظهر كما هو، وبدونها تظهر قيمة المتغير. والفاصلة `,` تضعهما في سطر واحد:\n\n`print("Total:", total)`';
    case 'py-error': return 'الكمبيوتر يقول إنه لا يعرف `Cups`. السبب أننا كتبنا `cups` بحرف صغير.\n\nعنده `C` غير `c`. غيّر الحرف الكبير إلى صغير.';
    case 'py-invoice': return 'خطوة خطوة:\n\n1. ثمن القهوة: `coffee * coffees`.\n2. ثمن الكيك: `cake * cakes`.\n3. اجمعهما في `total`.\n4. الباقي `change`: المدفوع ناقص المجموع.';
    default: return undefined;
  }
}

export function lessonHelp(sceneId: string, code: string, question: string): string | undefined {
  const later = LATER.find(([topic, scene]) => topic.test(question) && ORDER.indexOf(scene) > ORDER.indexOf(sceneId));
  if (later) return 'سؤال جيد، وسنصل إلى هذا بعد قليل في مشهد خاص به.\n\nالآن ركّز على هذه الخطوة:\n\n' + (explain(sceneId, code) ?? '');
  return CONFUSED.test(question) ? explain(sceneId, code) : undefined;
}
