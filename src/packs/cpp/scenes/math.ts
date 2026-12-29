import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const program = (body: string) => `#include <iostream>
using namespace std;

int main() {
${body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n')}
    return 0;
}
`;

const ran: CheckCondition = { type: 'ran_without_error' };
/** بنية الكود بعد حذف التعليقات، حتى لا يُحسب الحل المعلَّق. */
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern, stripComments: true });
const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
/** يعيد تشغيل حل الطالب ببيانات لم يرها، ويقارنه بالحل المرجعي. */
const fresh = (body: string, ...replacements: Array<[from: string, to: string]>): CheckCondition => ({
  type: 'mutate_and_run',
  referenceCode: program(body),
  tests: [{ input: '', hidden: true, replacements: replacements.map(([from, to]) => ({ from, to })) }],
});
const withInputs = (body: string, ...inputs: string[]): CheckCondition => ({
  type: 'behaves_like',
  referenceCode: program(body),
  tests: inputs.map((input) => ({ input, hidden: true })),
});
/** طرفا عملية تبديلية بأي ترتيب. */
const pair = (a: string, op: string, b: string) => `(?:\\b${a}\\s*${op}\\s*${b}\\b|\\b${b}\\s*${op}\\s*${a}\\b)`;

type Emotion = Extract<SceneStep, { say: string }>['emotion'];
const say = (text: string, emotion: Emotion = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (body: string, editable = true): SceneStep[] => [
  { clear_highlights: true },
  { set_code: { code: program(body), mode: 'instant' } },
  { set_editable: editable },
];
/** التلميحات الثلاثة: توجيه الانتباه، ثم العلاقة، ثم صيغة التعليمة. */
const task = (check: CheckCondition, hints: [string, string, string]): SceneStep => ({
  wait_for: { event: 'run', check, hints, hint_after_sec: 35 },
});
const ask = (...ids: string[]): SceneStep[] => ids.map((question_id) => ({ quick_check: { question_id } }));

const priceBody = (price: number) => `int notebookPrice = ${price};\n\ncout << notebookPrice << endl;`;
const quantityBody = `int quantity;

cout << "Enter quantity:" << endl;

cin >> quantity;

cout << "Quantity: " << quantity << endl;`;
const ticketBody = (line: string) => `int ticketPrice = 20;
int quantity;

cout << "How many tickets?" << endl;
cin >> quantity;

${line}

cout << "Total: " << total << endl;`;
const shareBody = (total: string, kind: string) => `${total}
int people = 4;

${kind} share = total / people;

cout << share << endl;`;
const groupsBody = (stickers: number, per: number, remaining = 'stickers % perGroup') => `int stickers = ${stickers};
int perGroup = ${per};

int groups = stickers / perGroup;
int remaining = ${remaining};

cout << "Groups: " << groups << endl;
cout << "Remaining: " << remaining << endl;`;
const timeBody = (minutes: number) => `int totalMinutes = ${minutes};

int hours = totalMinutes / 60;
int minutes = totalMinutes % 60;

cout << "Hours: " << hours << endl;
cout << "Minutes: " << minutes << endl;`;
const discountBody = (op: string) => `int subtotal = 70;
int discount = 10;

int finalTotal = subtotal ${op} discount;

cout << "Final total: " << finalTotal << endl;`;
const countsBody = (first: string, second: string) => `int coffeeCount;
int cakeCount;

cout << "How many coffees?" << endl;
${first}

cout << "How many cakes?" << endl;
${second}

cout << "Coffee: " << coffeeCount << endl;
cout << "Cake: " << cakeCount << endl;`;
const subtotalBody = (calc: string) => `int coffeeCount;
int cakeCount;

cin >> coffeeCount;
cin >> cakeCount;

${calc}

cout << "Subtotal: " << subtotal << endl;`;
const subtotalCalc = `int coffeeTotal = coffeeCount * 20;
int cakeTotal = cakeCount * 35;

int subtotal = coffeeTotal + cakeTotal;`;
const invoiceBody = (discountPart: string) => `int coffeeCount;
int cakeCount;
int discount;

cout << "How many coffees?" << endl;
cin >> coffeeCount;

cout << "How many cakes?" << endl;
cin >> cakeCount;

${subtotalCalc}

cout << "Subtotal: " << subtotal << endl;

${discountPart}`;
const discountPart = `cout << "Enter discount:" << endl;
cin >> discount;

int finalTotal = subtotal - discount;

cout << "Final total: " << finalTotal << endl;`;
const digitsBody = (value: number) => `int number = ${value};

int hundreds = number / 100;
int tens = (number / 10) % 10;
int ones = number % 10;

cout << hundreds << endl;
cout << tens << endl;
cout << ones << endl;`;

const invoiceHead = 'How many coffees?\nHow many cakes?\n';
const readDiscount = has('\\bcin\\s*>>\\s*discount\\b');

const plan: Array<[id: string, title: string, goal: string, steps: SceneStep[]]> = [
  // المرحلة 1: تهيئة الطالب للحساب
  ['welcome', 'من أين جاءت القيمة؟', 'قراءة قيمة مخزنة في متغير وتغييرها.', [
    ...show(priceBody(20)),
    { highlight_text: { anchor: 'cout << notebookPrice', style: 'glow' } },
    say('لدينا متغير اسمه `notebookPrice` وقيمته 20، وهو سعر الدفتر.\n\nلاحظ أن أمر الطباعة لا يحتوي على الرقم 20، بل على **اسم المتغير**، فيعرض القيمة الموجودة داخله.\n\nشغّل البرنامج وشاهد النتيجة.', 'welcome'),
    task(all(ran, prints('20\n')), ['اضغط تشغيل أولاً دون تغيير شيء.', 'إن غيّرت الكود فأعده إلى قيمة 20 ثم شغّل.', 'السطران هما `int notebookPrice = 20;` ثم `cout << notebookPrice << endl;`.']),
    say('ظهرت 20 لأنها القيمة المخزنة.\n\nالآن غيّر **القيمة المخزنة** من 20 إلى 25، واترك أمر الطباعة كما هو، ثم شغّل.'),
    task(all(ran, has('\\bnotebookPrice\\s*=\\s*25\\s*;'), has('\\bcout\\s*<<\\s*notebookPrice\\b'), prints('25\n')), [
      'ابحث عن المكان الذي حُفظت فيه القيمة 20.', 'لا تغيّر أمر الطباعة. غيّر القيمة المخزنة فقط.', 'اجعل السطر الأول `int notebookPrice = 25;`.',
    ]),
    ...ask('m-why-25'),
    next,
  ]],
  ['m-input', 'هل يستطيع الكمبيوتر استقبال عدد؟', 'إدخال قيمة عددية باستخدام cin.', [
    ...show(quantityBody, false),
    { highlight_text: { anchor: 'cin >> quantity;', style: 'glow' } },
    say('هذا البرنامج لا يعرف العدد مسبقاً. عندما يصل إلى `cin >> quantity;` ينتظرك، ثم يحفظ ما تكتبه في `quantity`.\n\nشغّل، واكتب 3 في **منطقة إدخال البرنامج** (وليس في المحرر)، ثم اضغط Enter.', 'happy'),
    task(all(ran, prints('Enter quantity:\nQuantity: 3\n')), ['ابحث عن المكان الذي ينتظر فيه البرنامج إدخالك.', 'محرر الكود لكتابة البرنامج، ومنطقة الإدخال للبيانات أثناء التشغيل.', 'اضغط تشغيل، ثم اكتب `3` في منطقة الإدخال واضغط Enter.']),
    say('شغّل مرة ثانية دون تغيير الكود، وأدخل 6.'),
    task(all(ran, prints('Enter quantity:\nQuantity: 6\n')), ['الكود يبقى كما هو؛ الذي يتغير هو ما تدخله.', 'شغّل البرنامج من جديد وانتظر السؤال.', 'اكتب `6` في منطقة الإدخال ثم اضغط Enter.']),
    say('الكود لم يتغير، والذي تغير هو العدد الذي أدخلته. لهذا يعمل البرنامج مع أي كمية.', 'proud'),
    ...ask('m-where-6'),
    next,
  ]],
  // المرحلة 2: العمليات الحسابية
  ['m-add', 'أضف سعرين', 'استخدام + داخل الكود.', [
    ...show('cout << 20 + 5 << endl;'),
    say('تشتري دفتراً بـ20 وقلماً بـ5. في C++ نستخدم `+` للجمع، ولا نضع الأعداد بين علامتي اقتباس لأننا نريد **حسابها** لا عرضها كنص.\n\nتوقّع الناتج، ثم شغّل.', 'happy'),
    task(all(ran, prints('25\n')), ['اضغط تشغيل وقارن النتيجة بتوقعك.', 'أعد السطر إلى جمع 20 و5 إن كنت غيّرته.', 'السطر هو `cout << 20 + 5 << endl;`.']),
    say('صحيح، جمع الكمبيوتر العددين.\n\nالآن غيّر سعر القلم إلى 8 دون تغيير سعر الدفتر.'),
    task(all(ran, has(pair('20', '\\+', '8')), prints('28\n'), fresh('cout << 20 + 8 << endl;', ['20', '30'])), [
      'أي العددين هو سعر القلم؟ غيّره وحده.', 'اترك الكمبيوتر يجمع: أبقِ العملية ولا تكتب الناتج.', 'اجعل السطر `cout << 20 + 8 << endl;`.',
    ]),
    ...ask('m-add-check'),
    next,
  ]],
  ['m-subtract', 'كم يتبقى من المبلغ؟', 'الطرح وترتيب طرفيه.', [
    ...show('int money = 100;\nint paid = 65;\n\nint remaining = money - paid;\n\ncout << remaining << endl;'),
    say('معك 100 ودفعت منها 65. نستخدم `-` للطرح، ونبدأ **بالمبلغ الذي كان معنا** ثم نطرح المدفوع.\n\nشغّل البرنامج.'),
    task(all(ran, prints('35\n')), ['شغّل أولاً ولاحظ النتيجة.', 'أعد المدفوع إلى 65 إن كنت غيّرته.', 'السطر هو `int remaining = money - paid;`.']),
    say('بقي 35. الآن أصبح المدفوع 72: غيّر قيمة `paid` فقط ثم شغّل.'),
    task(all(ran, has('\\bpaid\\s*=\\s*72\\b'), has('\\bmoney\\s*-\\s*paid\\b'), prints('28\n'),
      fresh('int money = 100;\nint paid = 72;\nint remaining = money - paid;\ncout << remaining << endl;', ['100', '150'], ['72', '40'])), [
      'حدّد المبلغ الأصلي والمبلغ المدفوع.', 'اطرح المدفوع من الأصلي، ودع الكمبيوتر يحسب.', 'اكتب `int paid = 72;` وأبقِ `money - paid`.',
    ]),
    ...ask('m-sub-order'),
    next,
  ]],
  ['m-multiply', 'ثمن عدة قطع', 'الضرب بوصفه ثمن قطع متساوية.', [
    ...show('int price = 20;\nint quantity = 3;\n\nint total = price * quantity;\n\ncout << total << endl;'),
    { highlight_text: { anchor: 'price * quantity', style: 'glow' } },
    say('سعر الدفتر 20 وتريد 3 دفاتر. بدلاً من جمع 20 ثلاث مرات نضرب، ورمز الضرب في C++ هو `*` وليس الحرف `x`.\n\nشغّل البرنامج.', 'playful'),
    task(all(ran, prints('60\n')), ['شغّل أولاً ولاحظ النتيجة.', 'أعد الكمية إلى 3 إن كنت غيّرتها.', 'السطر هو `int total = price * quantity;`.']),
    say('20 × 3 = 60. الآن غيّر **عدد الدفاتر فقط** إلى 4.'),
    task(all(ran, has('\\bquantity\\s*=\\s*4\\b'), has(pair('price', '\\*', 'quantity')), prints('80\n'),
      fresh('int price = 20;\nint quantity = 4;\nint total = price * quantity;\ncout << total << endl;', ['4', '7'])), [
      'كم مرة يتكرر سعر القطعة الآن؟', 'غيّر الكمية وحدها، وأبقِ عملية الضرب.', 'اكتب `int quantity = 4;` وأبقِ `int total = price * quantity;`.',
    ]),
    ...ask('m-mul-check'),
    next,
  ]],
  ['m-tickets', 'لا تجعل عدد القطع ثابتاً', 'ربط الضرب بالكمية التي يدخلها المستخدم.', [
    ...show(ticketBody('// احسب total هنا')),
    { highlight_text: { anchor: 'احسب total هنا', style: 'glow' } },
    say('سعر التذكرة 20، وقد يشتري الشخص أي عدد. تعرف أن `cin` يستقبل العدد وأن `*` يحسب ثمن عدة قطع.\n\nاكتب **أنت** السطر الناقص الذي يحسب `total`، ثم شغّل وأدخل 4.', 'thinking'),
    task(all(ran, has(`\\bint\\s+total\\s*=\\s*${pair('ticketPrice', '\\*', 'quantity')}\\s*;`), prints('How many tickets?\nTotal: 80\n'),
      withInputs(ticketBody('int total = ticketPrice * quantity;'), '1\n', '6\n')), [
      'ابدأ بمراجعة سطر استقبال الكمية: أين وُضع العدد؟', 'استخدم المتغير `quantity` في الحساب مع سعر التذكرة.', 'اكتب `int total = ticketPrice * quantity;`.',
    ]),
    say('أعد التشغيل دون تغيير الكود، وأدخل 2.'),
    task(all(ran, prints('How many tickets?\nTotal: 40\n')), ['لا تغيّر الكود؛ غيّر ما تدخله فقط.', 'السعر يُحسب من الكمية التي تدخلها.', 'أبقِ `int total = ticketPrice * quantity;` وأدخل `2`.']),
    ...ask('m-ticket-5'),
    next,
  ]],
  // المرحلة 3: ترتيب العمليات
  ['m-priority', 'لماذا ظهرت 75 بدلاً من 110؟', 'اكتشاف أن الضرب يسبق الجمع.', [
    ...show('cout << 35 + 20 * 2 << endl;'),
    say('وجبة فيها سندويتش بـ35 ومشروب بـ20، ونريد وجبتين. نريد جمع سعر الوجبة ثم ضربه في 2.\n\nشغّل السطر الحالي ولاحظ النتيجة.', 'thinking'),
    task(all(ran, prints('75\n')), ['شغّل السطر كما هو.', 'نريد أن نرى ما يفعله الكمبيوتر قبل أي تعديل.', 'السطر هو `cout << 35 + 20 * 2 << endl;`.']),
    say('لم يخطئ الكمبيوتر. **الضرب له أولوية على الجمع**: حسب 20 × 2 = 40 أولاً، ثم 35 + 40 = 75.'),
    ...ask('m-first-op'),
    say('الآن توقّع ناتج `10 + 4 * 3` قبل أن تشغّل.', 'playful'),
    ...ask('m-predict-22'),
    { set_code: { code: program('cout << 10 + 4 * 3 << endl;'), mode: 'instant' } },
    say('شغّل وقارن النتيجة بتوقعك.'),
    task(all(ran, prints('22\n')), ['يوجد جمع وضرب في التعبير نفسه.', 'الضرب يُنفَّذ قبل الجمع.', 'احسب 4 × 3 ثم أضف 10.']),
    next,
  ]],
  ['m-parens', 'اجعل الجمع يحدث أولاً', 'استخدام الأقواس لتغيير الترتيب.', [
    ...show('cout << (35 + 20) * 2 << endl;'),
    { highlight_text: { anchor: '(35 + 20)', style: 'glow' } },
    say('ما داخل الأقواس `()` يُحسب أولاً: 35 + 20 = 55، ثم 55 × 2 = 110.\n\nشغّل لتتأكد.', 'happy'),
    task(all(ran, prints('110\n')), ['شغّل السطر كما هو.', 'الأقواس تجعل الجمع أولاً.', 'السطر هو `cout << (35 + 20) * 2 << endl;`.']),
    { set_code: { code: program('cout << 12 + 8 * 3 << endl;'), mode: 'instant' } },
    say('دورك: اجعل **الجمع يحدث أولاً** ثم اضرب الناتج في 3.'),
    task(all(ran, has(`\\(\\s*${pair('12', '\\+', '8')}\\s*\\)`), prints('60\n'), fresh('cout << (12 + 8) * 3 << endl;', ['12', '5'])), [
      'أي عددين تريد جمعهما أولاً؟', 'ضع حولهما قوساً مفتوحاً وقوساً مغلقاً.', 'اكتب `cout << (12 + 8) * 3 << endl;`.',
    ]),
    ...ask('m-parens-check'),
    next,
  ]],
  // المرحلة 4: القسمة
  ['m-int-division', 'أين ذهب الجزء العشري؟', 'سلوك القسمة بين عددين من نوع int.', [
    ...show(shareBody('int total = 70;', 'int')),
    say('نقسم 70 على 4 أشخاص باستخدام `/`.\n\nتوقّع أولاً ما سيظهر.', 'thinking'),
    ...ask('m-predict-17'),
    say('شغّل البرنامج.'),
    task(all(ran, prints('17\n')), ['شغّل البرنامج كما هو.', 'لا تغيّر شيئاً بعد.', 'السطر هو `int share = total / people;`.']),
    say('رياضياً الناتج 17.5، لكن العددين من نوع `int`، وقسمة الأعداد الصحيحة **تحذف** الجزء العشري ولا تقرّبه.\n\nغيّر `total` إلى 25 ثم شغّل.'),
    task(all(ran, has('\\btotal\\s*=\\s*25\\b'), has('\\btotal\\s*/\\s*people\\b'), prints('6\n')), [
      'غيّر المبلغ وحده واترك عدد الأشخاص.', 'القسمة الصحيحة تُبقي الجزء الصحيح فقط.', 'اكتب `int total = 25;`.',
    ]),
    ...ask('m-nine-half'),
    next,
  ]],
  ['m-double', 'احتفظ بالجزء العشري', 'جعل القسمة نفسها عشرية.', [
    ...show(shareBody('int total = 70;', 'double')),
    say('`double` يخزن الأعداد العشرية. غيّرنا نوع `share` إليه، فهل يعود الكسر؟ شغّل وانظر.', 'thinking'),
    task(all(ran, prints('17\n')), ['شغّل البرنامج كما هو أولاً.', 'نريد أن نرى أثر تغيير نوع `share` وحده.', 'السطر هو `double share = total / people;`.']),
    say('بقي 17، لأن `70 / 4` حُسبت بين عددين صحيحين **قبل** التخزين. يجب أن تكون القسمة نفسها عشرية، مثلاً: `double total = 70.0;`.\n\nالآن اجعل البرنامج يقسم 90 على 4 ويعرض الجزء العشري.'),
    task(all(ran, prints('22.5\n'), has('\\bdouble\\s+share\\b'),
      has('(?:\\bdouble\\s+total\\s*=\\s*90(?:\\.0*)?\\s*;[\\s\\S]*\\btotal\\s*/\\s*people\\b)|(?:\\btotal\\s*=\\s*90\\s*;[\\s\\S]*(?:\\btotal\\s*/\\s*4\\.0*|\\(\\s*double\\s*\\)\\s*total\\s*/|\\btotal\\s*\\*\\s*1\\.0\\s*/))|(?:\\bdouble\\s+people\\s*=[\\s\\S]*\\btotal\\s*/\\s*people\\b)|(?:\\btotal\\s*=\\s*90\\.0*\\s*;)')), [
      'المشكلة في عملية القسمة نفسها، لا في مكان التخزين.', 'يكفي أن يكون أحد طرفي القسمة عشرياً.', 'اكتب `double total = 90.0;`.',
    ]),
    ...ask('m-double-enough'),
    next,
  ]],
  ['m-remainder', 'كم بقي بعد تكوين المجموعات؟', 'باقي القسمة %.', [
    ...show(groupsBody(17, 5)),
    { highlight_text: { anchor: 'stickers % perGroup', style: 'glow' } },
    say('لدينا 17 ملصقاً، وفي كل مجموعة 5. `/` تعطي عدد المجموعات الكاملة، و`%` تعطي **ما تبقى** بعدها.\n\nشغّل البرنامج.', 'happy'),
    task(all(ran, prints('Groups: 3\nRemaining: 2\n')), ['شغّل البرنامج كما هو.', 'ثلاث مجموعات تستهلك 15 ملصقاً.', 'السطر هو `int remaining = stickers % perGroup;`.']),
    say('استخدمنا 15 ملصقاً وبقي 2، لذلك `17 % 5` تساوي 2.\n\nالآن: 23 ملصقاً، وفي كل مجموعة 4.'),
    task(all(ran, has('\\bstickers\\s*=\\s*23\\b'), has('\\bperGroup\\s*=\\s*4\\b'), has('\\bstickers\\s*%\\s*perGroup\\b'), prints('Groups: 5\nRemaining: 3\n'),
      fresh(groupsBody(23, 4), ['23', '31'])), [
      'ما القيمتان اللتان تغيرتا في المسألة؟', 'غيّر البيانات وأبقِ العمليتين `/` و`%`.', 'اكتب `int stickers = 23;` و`int perGroup = 4;`.',
    ]),
    ...ask('m-mod-check'),
    next,
  ]],
  ['m-time', 'حوّل الدقائق إلى ساعات ودقائق', 'استخدام / و% في مسألة واحدة.', [
    ...show(timeBody(135)),
    say('الساعة 60 دقيقة. القسمة الصحيحة تستخرج الساعات الكاملة، و`%` تستخرج الدقائق الباقية: 135 / 60 = 2، و135 % 60 = 15.\n\nشغّل البرنامج.'),
    task(all(ran, prints('Hours: 2\nMinutes: 15\n')), ['شغّل البرنامج كما هو.', 'ساعتان كاملتان ثم دقائق باقية.', 'السطران هما `totalMinutes / 60` و`totalMinutes % 60`.']),
    say('الآن غيّر المدة إلى 250 دقيقة دون تعديل العمليات.'),
    task(all(ran, has('\\btotalMinutes\\s*=\\s*250\\b'), has('\\btotalMinutes\\s*/\\s*60\\b'), has('\\btotalMinutes\\s*%\\s*60\\b'), prints('Hours: 4\nMinutes: 10\n'),
      fresh(timeBody(250), ['250', '135'])), [
      'غيّر المدة فقط.', 'الساعات بالقسمة الصحيحة، والدقائق بالباقي.', 'اكتب `int totalMinutes = 250;`.',
    ]),
    ...ask('m-time-125', 'm-time-role'),
    next,
  ]],
  // المرحلة 5: الأخطاء المنطقية
  ['m-logic', 'البرنامج يعمل، لكن النتيجة خاطئة', 'التمييز بين خطأ التشغيل والخطأ المنطقي.', [
    ...show(discountBody('+')),
    say('منتج سعره 70 عليه خصم 10، فالمفترض 60.\n\n**لا تصلح شيئاً الآن.** شغّل وانظر ما يعطيه الكمبيوتر.', 'thinking'),
    task(all(ran, prints('Final total: 80\n')), ['شغّل دون أي تعديل.', 'نريد رؤية الخطأ قبل إصلاحه.', 'السطر الحالي `int finalTotal = subtotal + discount;`.']),
    say('اشتغل البرنامج دون رسالة خطأ، لكن النتيجة غير منطقية: المشكلة في **طريقة الحساب** لا في كتابة الكود.'),
    ...ask('m-which-op'),
    say('غيّر رمز العملية فقط حتى يصبح السعر 60.'),
    task(all(ran, has('\\bfinalTotal\\s*=\\s*subtotal\\s*-\\s*discount\\s*;'), prints('Final total: 60\n'),
      fresh(discountBody('-'), ['70', '120'], ['10', '15'])), [
      'هل الخصم يرفع المبلغ أم يخفضه؟', 'يجب أن يكون النهائي أقل من الأصلي: اطرح الخصم.', 'اكتب `int finalTotal = subtotal - discount;`.',
    ]),
    say('أحسنت. الكمبيوتر ينفّذ ما نكتبه بالضبط، لذلك نراجع صحة الحساب لا مجرد نجاح التشغيل.', 'proud'),
    next,
  ]],
  // المرحلة 6: المشروع
  ['m-cafe', 'المشروع 1: كم من كل صنف؟', 'استقبال مدخلين في برنامج واحد.', [
    ...show(countsBody('// استقبل عدد القهوة', '// استقبل عدد الكيك')),
    say('نبني فاتورة: القهوة بـ20 والكيكة بـ35. أولاً نحتاج إلى الكميات.\n\nأضف أمرَي الاستقبال مكان التعليقين، **القهوة أولاً ثم الكيك**، ثم شغّل وأدخل 2 ثم 1.'),
    task(all(ran, has('\\bcin\\s*>>\\s*coffeeCount\\b[\\s\\S]*\\bcakeCount\\b'), has('\\bcin\\s*>>[^;]*\\bcakeCount\\b'),
      prints(`${invoiceHead}Coffee: 2\nCake: 1\n`), withInputs(countsBody('cin >> coffeeCount;', 'cin >> cakeCount;'), '1\n2\n')), [
      'لكل قيمة متغيرها الخاص.', 'استخدم أمر استقبال لكل متغير بالترتيب نفسه.', 'أضف `cin >> coffeeCount;` ثم `cin >> cakeCount;`.',
    ]),
    ...ask('m-first-value'),
    next,
  ]],
  ['m-subtotal', 'المشروع 2: احسب إجمالي المنتجات', 'الضرب والجمع على متغيرات مدخلة.', [
    ...show(subtotalBody('// أكمل الحساب هنا')),
    say('أنشئ ثلاثة متغيرات:\n\n- `coffeeTotal`: تكلفة القهوة كلها (الوحدة بـ20).\n- `cakeTotal`: تكلفة الكيك كله (الوحدة بـ35).\n- `subtotal`: مجموعهما.\n\nثم شغّل وأدخل 2 ثم 1.'),
    task(all(ran, has(`\\bcoffeeTotal\\s*=\\s*${pair('coffeeCount', '\\*', '20')}`), has(`\\bcakeTotal\\s*=\\s*${pair('cakeCount', '\\*', '35')}`),
      has(`\\bsubtotal\\s*=\\s*${pair('coffeeTotal', '\\+', 'cakeTotal')}`), prints('Subtotal: 75\n'), withInputs(subtotalBody(subtotalCalc), '1\n2\n')), [
      'احسب تكلفة كل صنف وحده.', 'تكلفة الصنف = عدده × سعر وحدته، ثم اجمع التكلفتين.', 'اكتب `int coffeeTotal = coffeeCount * 20;` ثم `int cakeTotal = cakeCount * 35;` ثم `int subtotal = coffeeTotal + cakeTotal;`.',
    ]),
    say('حسبت كل صنف وحده ثم جمعت، فإن ظهرت نتيجة خاطئة عرفت أين تراجع.', 'proud'),
    next,
  ]],
  ['m-discount', 'المشروع 3: أضف الخصم', 'استقبال قيمة ثالثة وطرحها.', [
    ...show(invoiceBody('// استقبل الخصم في discount، ثم احسب finalTotal واطبعه')),
    say('استقبل الخصم في `discount` بعد السؤال `Enter discount:`، ثم احسب `finalTotal` واطبعه هكذا: `Final total: ` ثم القيمة.\n\nشغّل وأدخل: 2 قهوة، 1 كيك، خصم 5.'),
    task(all(ran, readDiscount, has('\\bfinalTotal\\s*=\\s*subtotal\\s*-\\s*discount\\b'),
      prints(`${invoiceHead}Subtotal: 75\nEnter discount:\nFinal total: 70\n`), withInputs(invoiceBody(discountPart), '1\n2\n10\n')), [
      'استقبل الخصم أولاً في متغيره.', 'النهائي = المجموع ناقص الخصم.', 'اكتب `cout << "Enter discount:" << endl;` ثم `cin >> discount;` ثم `int finalTotal = subtotal - discount;` ثم `cout << "Final total: " << finalTotal << endl;`.',
    ]),
    ...ask('m-final-80'),
    next,
  ]],
  ['m-verify', 'المشروع 4: اختبر ببيانات مختلفة', 'إثبات الفهم ببيانات ومسألة جديدة.', [
    ...show(invoiceBody(discountPart), false),
    say('نتيجة واحدة لا تكفي للثقة بالبرنامج. ستختبره ببيانات جديدة **دون تغيير الكود**: قهوة 1، كيك 2، خصم 10.\n\nتوقّع قبل التشغيل.', 'thinking'),
    ...ask('m-predict-sub', 'm-predict-final'),
    say('الآن شغّل وأدخل 1 ثم 2 ثم 10.'),
    task(all(ran, prints(`${invoiceHead}Subtotal: 90\nEnter discount:\nFinal total: 80\n`)), ['الكود لا يتغير.', 'أدخل القيم بالترتيب الذي يسأل عنه البرنامج.', 'أدخل `1` ثم `2` ثم `10`.']),
    say('لم تعدّل أي سطر، والنتيجة صحيحة. الآن فسّر وظيفة كل سطر.', 'proud'),
    ...ask('m-role-coffee', 'm-role-subtotal', 'm-role-final'),
    ...show('// سعر البطاقة 12، العدد 5، الخصم 8\n// احسب المبلغ النهائي واطبعه'),
    say('الاختبار الأخير **دون كود جاهز**: سعر البطاقة 12، اشترى المستخدم 5 بطاقات، وحصل على خصم 8.\n\nاكتب ما يحسب المبلغ النهائي واطبعه، العدد وحده.', 'encouraging'),
    task(all(ran, prints('52\n'), has('\\*'), has('-'), { type: 'not', condition: has('\\b52\\b') }), [
      'ما الذي يحدث أولاً: ثمن البطاقات أم الخصم؟', 'ثمن عدة قطع بالضرب، والخصم بالطرح.', 'اكتب `cout << 12 * 5 - 8 << endl;`.',
    ]),
    say('اخترت العمليات بنفسك وكتبتها. هذا هو الفهم الحقيقي.', 'proud'),
    next,
  ]],
  ['m-bonus', 'تحدٍّ إضافي: أين تقع كل خانة؟', 'استخراج خانات عدد بالقسمة والباقي.', [
    { ask_choice: {
      question: 'أنهيت التحدي الأساسي. بقي **تحدٍّ إضافي** اختياري: تفكيك عدد إلى خاناته.',
      options: [
        { id: 'bonus', label: 'أجرّب التحدي الإضافي' },
        { id: 'skip', label: 'أنهي التحدي', next: 'm-reward' },
      ],
    } },
    ...show(digitsBody(407)),
    say('القسمة الصحيحة تحذف ما بعد الفاصلة، و`%` تعطي الباقي:\n\n- المئات: `number / 100`.\n- العشرات: احذف الآحاد ثم خذ الباقي: `(number / 10) % 10`.\n- الآحاد: `number % 10`.\n\nشغّل البرنامج.', 'playful'),
    task(all(ran, prints('4\n0\n7\n')), ['شغّل البرنامج كما هو.', 'لاحظ أن صفر العشرات يظهر.', 'أبقِ العدد 407 ثم اضغط تشغيل.']),
    say('الآن غيّر العدد إلى 583 واترك الحسابات كما هي.'),
    task(all(ran, has('\\bnumber\\s*=\\s*583\\b'), has('\\(\\s*number\\s*/\\s*10\\s*\\)\\s*%\\s*10'), has('\\bnumber\\s*%\\s*10\\b'), prints('5\n8\n3\n'),
      fresh(digitsBody(583), ['583', '405'])), [
      'غيّر العدد وحده.', 'كل خانة لها عمليتها كما هي.', 'اكتب `int number = 583;`.',
    ]),
    say('واختُبر حلك بالعدد 405 أيضاً، فلم يختفِ صفر العشرات.', 'proud'),
    next,
  ]],
  ['m-reward', 'أصبح الكمبيوتر يحسب لك', 'ختام التحدي.', [
    { set_editable: false },
    { clear_highlights: true },
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'math-operators' } },
    { mark_concept_learned: { concept_id: 'cafe-invoice' } },
    say('تعلمت الجمع والطرح والضرب والقسمة والباقي والأقواس، وبنيت فاتورة تعمل ببيانات يدخلها المستخدم.', 'proud'),
    next,
    { complete_challenge: true },
  ]],
];

const scenes: Scene[] = plan.map(([id, title, goal, steps], index): Scene => ({ id, title, goal, steps, next: plan[index + 1]?.[0] }));

export const mathChallenge: Challenge = {
  id: 'math',
  number: 4,
  title: 'كيف تجعل الكمبيوتر يحسب؟',
  shortTitle: 'العمليات',
  description: 'من جمع سعرين إلى فاتورة تُحسب بمدخلات يختارها المستخدم.',
  learn: 'ستستعمل + و- و* و/ و% والأقواس، وتكتشف الأخطاء المنطقية، وتبني برنامج فاتورة.',
  duration: '٣٠–٤٥ دقيقة',
  icon: 'calculator',
  starterCode: program(priceBody(20)),
  scenes,
};
