import type { WaitSpec } from '../../types/scene';
import { invoiceChallenge } from './scenes/invoice';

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
  ...(example ? [`**مثال آخر:**\n\n\`\`\`python\n${example}\n\`\`\`\n\nعند تشغيله يظهر: ${shows}`] : []),
  `**خطواتك الآن:**\n${steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}`,
].join('\n\n');

const PRINT = '`print` أمر معناه: اعرض على الشاشة.';
const BRACKETS = 'القوسان `( )` نضع داخلهما الشيء الذي نريد عرضه.';
const QUOTES = 'علامتا التنصيص `" "` تحيطان بكلام يظهر كما كتبته، والعلامتان أنفسهما لا تظهران.';
const NAME = '`=` معناه: احفظ القيمة التي على اليمين، وسمّها بالاسم الذي على اليسار.';
const RUN_STEP = 'اضغط زر **تشغيل** وانظر إلى الناتج.';
const AS_IS = ['لا تكتب شيئاً ولا تمسح شيئاً.', RUN_STEP];
const NEXT_STEP = ['ليس عليك أن تكتب شيئاً الآن.', 'اقرأ كلامي، ثم اضغط زر **التالي**.'];

/** خطوات كل مهمة تشغيل في المشهد، بترتيبها: ماذا يمسح، وماذا يكتب، وأين. */
const STEPS: Record<string, string[][]> = {
  'py-first': [AS_IS, [
    'اضغط داخل المحرر، في السطر `1`.',
    'امسح الكلام الذي بين علامتي التنصيص فقط. لا تمسح العلامتين ولا القوسين.',
    'اكتب مكانه اسمك بالحروف الإنجليزية، مثل `Ahmed`.',
    RUN_STEP,
  ]],
  'py-order': [AS_IS],
  'py-math': [[
    'اضغط داخل المحرر. إن كان فيه شيء كتبته فامسحه كله.',
    'اكتب `print` ثم قوسين `()`.',
    'اكتب بين القوسين: `4 * 2`.',
    RUN_STEP,
  ]],
  'py-variable': [AS_IS, AS_IS, [
    'اضغط داخل المحرر، في السطر `1`.',
    'امسح الرقم `5` واكتب مكانه `6`.',
    'لا تغيّر السطرين الآخرين.',
    RUN_STEP,
  ]],
  'py-cups': [AS_IS, [
    'في السطر `cups = 2` امسح الرقم `2`.',
    'اكتب مكانه `4`. لا تغيّر شيئاً آخر.',
    RUN_STEP,
  ]],
  'py-trap': [AS_IS, [
    'في السطر `cups = 4` غيّر `4` إلى `6`.',
    'اضغط بعد الرقم `6` مباشرة، ثم اضغط زر **Enter**، فينفتح سطر فارغ.',
    'اكتب في السطر الفارغ: `total = price * cups`.',
    'لا تمسح أي سطر.',
    RUN_STEP,
  ]],
  'py-label': [AS_IS, [
    'اضغط داخل المحرر. إن كان فيه شيء كتبته خطأً فامسحه كله.',
    'اكتب في السطر `1`: اسم `price` ثم `=` ثم الرقم `5`.',
    'اضغط زر **Enter** لتنزل إلى السطر `2`.',
    'اكتب `print` ثم قوسين. وبين القوسين كلاماً من اختيارك بين علامتي تنصيص، مثل `Coffee price:`.',
    'بعده فاصلة `,` ثم `price` دون علامتي تنصيص.',
    RUN_STEP,
  ]],
  'py-error': [AS_IS, [
    'في السطر `4`، الذي يبدأ بـ `total =`، ابحث عن `Cups`.',
    'امسح الحرف الكبير `C` واكتب مكانه `c` صغيراً.',
    'لا تغيّر شيئاً آخر.',
    RUN_STEP,
  ]],
  'py-invoice': [[
    'اضغط على المربع المكتوب فيه «اكتب سطرك هنا». وإن لم تجده فاضغط في آخر سطر من الكود.',
    'اكتب: اسم `total` ثم `=` ثم `price` ثم علامة الضرب `*` ثم `count`.',
    'اضغط زر **Enter** لتنزل إلى سطر جديد.',
    'اكتب `print` ثم قوسين. وبين القوسين كلاماً من اختيارك بين علامتي تنصيص، ثم فاصلة `,`، ثم `total`.',
    RUN_STEP,
  ], [
    'لا تمسح شيئاً. اضغط في آخر سطر `print`، بعد القوس، ثم زر **Enter**.',
    'اكتب: اسم `rest` ثم `=` ثم `paid` ثم علامة الطرح `-` ثم `total`.',
    'اضغط زر **Enter** لتنزل إلى سطر جديد.',
    'اكتب `print` ثم قوسين. وبين القوسين كلاماً من اختيارك بين علامتي تنصيص، ثم فاصلة `,`، ثم `rest`.',
    RUN_STEP,
  ], [
    'في السطر `2` امسح الرقم `3` واكتب `4`.',
    'لا تغيّر شيئاً آخر.',
    RUN_STEP,
  ]],
};

/** خطوات الطالب حيث يقف الآن بالضبط، لا خطوات مهمة سبقت أو لم تأت بعد. */
function currentSteps(sceneId: string, wait?: WaitSpec | null): string[] {
  if (wait?.event === 'next') return NEXT_STEP;
  const steps = invoiceChallenge.scenes.find((scene) => scene.id === sceneId)?.steps ?? [];
  const position = steps.findIndex((step) => 'wait_for' in step && step.wait_for === wait);
  const passed = steps.slice(0, Math.max(position, 0)).filter((step) => 'wait_for' in step && step.wait_for.event === 'run').length;
  return STEPS[sceneId]?.[passed] ?? NEXT_STEP;
}

function explain(sceneId: string, code: string, wait?: WaitSpec | null): string | undefined {
  const steps = currentSteps(sceneId, wait);
  switch (sceneId) {
    case 'py-first': return full('أن يظهر على الشاشة كلام نختاره نحن.', [PRINT, BRACKETS, QUOTES], 'print("Good morning")', '`Good morning`', steps);
    case 'py-order': return full('أن نرى أن الأسطر تظهر بترتيب كتابتها. الكمبيوتر ينفذ السطر الأول، ثم الثاني، ثم الثالث.', [PRINT, 'كل `print` يعرض سطراً واحداً.', QUOTES], 'print("one")\nprint("two")', '`one` في السطر الأول، و`two` تحته', steps);
    case 'py-math': return full('أن يضرب الكمبيوتر عددين ويعرض الناتج.', [PRINT, BRACKETS, 'الرمز `*` معناه الضرب.', 'لا نضع علامتي تنصيص، حتى يحسب الكمبيوتر.'], '', '', steps);
    case 'py-variable': return /price\s*\*/.test(code)
      ? full('أن نستعمل رقماً محفوظاً باسم.', ['`price` اسم لرقم محفوظ في السطر الأول.', NAME, 'في `print(price * 2)` **نضرب الرقم المحفوظ** بالعدد `2` ثم نعرض الناتج.'], 'age = 10\nprint(age * 3)', '`30`', steps)
      : full('أن نعرض رقماً محفوظاً باسم. `price = 5` معناه: احفظ الرقم `5` وسمّه `price`.', [NAME, PRINT, '`price` دون علامتي تنصيص معناه: الرقم المحفوظ بهذا الاسم.'], 'age = 10\nprint(age)', '`10`', steps);
    case 'py-cups': return full('أن يحسب الكمبيوتر ثمن عدة أكواب.', ['`price` سعر الكوب الواحد.', '`cups` عدد الأكواب.', '`total = price * cups` يضربهما ويحفظ الناتج باسم `total`.'], 'box = 3\nboxes = 4\nall_boxes = box * boxes\nprint(all_boxes)', '`12`', steps);
    case 'py-trap': return full('أن نفهم أن الكمبيوتر حسب `total` **قبل** أن يتغير العدد، ولا يعيد الحساب وحده.', ['السطر يُنفَّذ مرة واحدة حين يصل إليه الكمبيوتر.', 'تغيير `cups` بعد الحساب لا يغيّر `total`.'], 'a = 1\nb = a + 1\na = 5\nprint(b)', '`2` وليس `6`', steps);
    case 'py-label': return full('أن يظهر كلام ثم رقم في سطر واحد.', [PRINT, 'ما بين `" "` كلام يظهر كما هو، وبدونها تظهر قيمة المتغير.', 'الفاصلة `,` تضع الشيئين في سطر واحد وبينهما مسافة.'], 'age = 10\nprint("Age:", age)', '`Age: 10`', steps);
    case 'py-error': return full('أن نصلح خطأ: الكمبيوتر يقول إنه لا يعرف `Cups`.', ['`cups` اسم محفوظ بحرف `c` صغير.', 'في أسماء المتغيرات `C` الكبيرة غير `c` الصغيرة، فالكمبيوتر يظنهما اسمين.'], 'dog = 1\nprint(Dog)', 'رسالة خطأ، لأن `Dog` غير `dog`', steps);
    case 'py-invoice': return full('أن يحسب الكمبيوتر مجموع المال المطلوب، ثم الباقي، ويعرضهما على الشاشة.', ['`price` سعر الشيء الواحد.', '`count` عدد الأشياء.', '`paid` المال المدفوع.', '`total` المجموع: السعر ضرب العدد.', '`rest` الباقي: المدفوع ناقص المجموع.'], 'a = 4\nb = 2\nc = a * b\nprint("Result:", c)', '`Result: 8`', steps);
    default: return undefined;
  }
}

export function lessonHelp(sceneId: string, code: string, question: string, wait?: WaitSpec | null): string | undefined {
  const later = LATER.find(([topic, scene]) => topic.test(question) && ORDER.indexOf(scene) > ORDER.indexOf(sceneId));
  if (later) return 'سؤال جيد، وسنصل إلى هذا بعد قليل في مشهد خاص به.\n\nالآن ركّز على هذه الخطوة:\n\n' + (explain(sceneId, code, wait) ?? '');
  return CONFUSED.test(question) ? explain(sceneId, code, wait) : undefined;
}
