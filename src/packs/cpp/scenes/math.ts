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
  { set_code: { code: program(body), mode: 'typewriter' } },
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
    say('في هذا الدرس ستجعل الكمبيوتر يحسب. نبدأ بشيء تعرفه من درس المتغيرات.\n\nالسطر `int notebookPrice = 20;` يحفظ سعر الدفتر 20 في المتغير `notebookPrice`.\nوالسطر `cout << notebookPrice << endl;` يعرض القيمة المحفوظة، لا اسم المتغير.\n\nاضغط **تشغيل** دون أن تغيّر شيئاً. ستظهر `20`.', 'welcome'),
    task(all(ran, prints('20\n')), ['اضغط تشغيل أولاً دون تغيير شيء.', 'إن غيّرت الكود فأعده إلى قيمة 20 ثم شغّل.', 'السطران هما `int notebookPrice = 20;` ثم `cout << notebookPrice << endl;`.']),
    say('ظهرت `20` لأنها القيمة المحفوظة.\n\nالآن في السطر `int notebookPrice = 20;` امسح `20` واكتب `25`. لا تغيّر سطر `cout`. ثم اضغط **تشغيل**.'),
    task(all(ran, has('\\bnotebookPrice\\s*=\\s*25\\s*;'), has('\\bcout\\s*<<\\s*notebookPrice\\b'), prints('25\n')), [
      'ابحث عن المكان الذي حُفظت فيه القيمة 20.', 'لا تغيّر أمر الطباعة. غيّر القيمة المخزنة فقط.', 'اجعل السطر الأول `int notebookPrice = 25;`.',
    ]),
    ...ask('m-why-25'),
    next,
  ]],
  ['m-input', 'هل يستطيع الكمبيوتر استقبال عدد؟', 'إدخال قيمة عددية باستخدام cin.', [
    ...show(quantityBody, false),
    { highlight_text: { anchor: 'cin >> quantity;', style: 'glow' } },
    say('في هذا البرنامج لا نكتب العدد في الكود. يكتبه من يشغّل البرنامج، مثلما فعلت في درس الإدخال.\n\n1. اضغط **تشغيل**.\n2. انتظر حتى يظهر `Enter quantity:`.\n3. اكتب `3` في **منطقة إدخال البرنامج**، وليس في الكود.\n4. اضغط Enter.', 'happy'),
    task(all(ran, prints('Enter quantity:\nQuantity: 3\n')), ['ابحث عن المكان الذي ينتظر فيه البرنامج إدخالك.', 'محرر الكود لكتابة البرنامج، ومنطقة الإدخال للبيانات أثناء التشغيل.', 'اضغط تشغيل، ثم اكتب `3` في منطقة الإدخال واضغط Enter.']),
    say('اضغط **تشغيل** مرة ثانية دون تغيير الكود. عندما يظهر `Enter quantity:` اكتب `6` ثم اضغط Enter.'),
    task(all(ran, prints('Enter quantity:\nQuantity: 6\n')), ['الكود يبقى كما هو؛ الذي يتغير هو ما تدخله.', 'شغّل البرنامج من جديد وانتظر السؤال.', 'اكتب `6` في منطقة الإدخال ثم اضغط Enter.']),
    say('الكود لم يتغير. الذي تغير هو العدد الذي كتبته أثناء التشغيل.', 'proud'),
    ...ask('m-where-6'),
    next,
  ]],
  // المرحلة 2: العمليات الحسابية
  ['m-add', 'أضف سعرين', 'استخدام + داخل الكود.', [
    ...show('cout << 20 + 5 << endl;'),
    say('تشتري دفتراً بـ 20 وقلماً بـ 5. علامة الجمع في C++ هي `+`.\n\nالسطر `cout << 20 + 5 << endl;` يحسب المجموع ثم يعرضه. لا نضع علامتي تنصيص، لأن ما بينهما يُعرض كما هو ولا يُحسب.\n\nاضغط **تشغيل**.', 'happy'),
    task(all(ran, prints('25\n')), ['اضغط تشغيل وقارن النتيجة بتوقعك.', 'أعد السطر إلى جمع 20 و5 إن كنت غيّرته.', 'السطر هو `cout << 20 + 5 << endl;`.']),
    say('ظهرت `25`، وهي مجموع 20 و5.\n\nالآن تغير سعر القلم من 5 إلى 8. في السطر نفسه امسح `5` واكتب `8`، ثم اضغط **تشغيل**.'),
    task(all(ran, has(pair('20', '\\+', '8')), prints('28\n'), fresh('cout << 20 + 8 << endl;', ['20', '30'])), [
      'أي العددين هو سعر القلم؟ غيّره وحده.', 'اترك الكمبيوتر يجمع: أبقِ العملية ولا تكتب الناتج.', 'اجعل السطر `cout << 20 + 8 << endl;`.',
    ]),
    ...ask('m-add-check'),
    next,
  ]],
  ['m-subtract', 'كم يتبقى من المبلغ؟', 'الطرح وترتيب طرفيه.', [
    ...show('int money = 100;\nint paid = 65;\n\nint remaining = money - paid;\n\ncout << remaining << endl;'),
    say('معك 100 ودفعت 65. كم بقي؟\n\nعلامة الطرح هي `-`. في السطر `money - paid` نبدأ بما كان معك `money`، ثم نطرح ما دفعته `paid`.\n\nاضغط **تشغيل**.'),
    task(all(ran, prints('35\n')), ['شغّل أولاً ولاحظ النتيجة.', 'أعد المدفوع إلى 65 إن كنت غيّرته.', 'السطر هو `int remaining = money - paid;`.']),
    say('بقي `35`.\n\nالآن دفعت 72 بدل 65. في السطر `int paid = 65;` امسح `65` واكتب `72`، ثم اضغط **تشغيل**.'),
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
    say('تشتري 3 دفاتر، وسعر الدفتر 20. يمكنك جمع `20 + 20 + 20`، لكن الضرب أسرع.\n\nعلامة الضرب في C++ هي النجمة `*`، وليست الحرف `x`.\n\nاضغط **تشغيل**.', 'playful'),
    task(all(ran, prints('60\n')), ['شغّل أولاً ولاحظ النتيجة.', 'أعد الكمية إلى 3 إن كنت غيّرتها.', 'السطر هو `int total = price * quantity;`.']),
    say('ظهرت `60`، أي 20 × 3.\n\nالآن تريد 4 دفاتر. في السطر `int quantity = 3;` امسح `3` واكتب `4`، ثم اضغط **تشغيل**.'),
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
    say('سعر التذكرة 20، والشخص يكتب عدد التذاكر أثناء التشغيل.\n\nاحذف السطر `// احسب total هنا`، واكتب مكانه سطراً واحداً:\n- ينشئ متغيراً من نوع `int` اسمه `total`.\n- قيمته: `ticketPrice` **ضرب** `quantity`.\n- ينتهي بفاصلة منقوطة `;`.\n\nثم اضغط **تشغيل**، واكتب `4` واضغط Enter.', 'thinking'),
    task(all(ran, has(`\\bint\\s+total\\s*=\\s*${pair('ticketPrice', '\\*', 'quantity')}\\s*;`), prints('How many tickets?\nTotal: 80\n'),
      withInputs(ticketBody('int total = ticketPrice * quantity;'), '1\n', '6\n')), [
      'ابدأ بمراجعة سطر استقبال الكمية: أين وُضع العدد؟', 'استخدم المتغير `quantity` في الحساب مع سعر التذكرة.', 'اكتب `int total = ticketPrice * quantity;`.',
    ]),
    say('لا تغيّر الكود. اضغط **تشغيل**، واكتب `2` ثم اضغط Enter.'),
    task(all(ran, prints('How many tickets?\nTotal: 40\n')), ['لا تغيّر الكود؛ غيّر ما تدخله فقط.', 'السعر يُحسب من الكمية التي تدخلها.', 'أبقِ `int total = ticketPrice * quantity;` وأدخل `2`.']),
    ...ask('m-ticket-5'),
    next,
  ]],
  // المرحلة 3: ترتيب العمليات
  ['m-priority', 'أي عملية تُنفّذ أولاً؟', 'اكتشاف أن الضرب يسبق الجمع.', [
    ...show('cout << 35 + 20 * 2 << endl;'),
    say('وجبة فيها سندويتش بـ 35، ومعها مشروبان سعر الواحد 20.\n\nالسطر هو `cout << 35 + 20 * 2 << endl;`. اقرأه، ثم اضغط **تشغيل** ولاحظ العدد الذي يظهر.', 'thinking'),
    task(all(ran, prints('75\n')), ['شغّل السطر كما هو.', 'نريد أن نرى ما يفعله الكمبيوتر قبل أي تعديل.', 'السطر هو `cout << 35 + 20 * 2 << endl;`.']),
    say('ظهرت `75`. **الكمبيوتر ينفّذ الضرب قبل الجمع**، حتى لو كان الجمع مكتوباً أولاً:\n\n1. أولاً: `20 * 2` تساوي 40.\n2. ثم: `35 + 40` تساوي 75.'),
    say('هذا سطر جديد: `cout << 10 + 4 * 3 << endl;`\n\nأجب عن السؤالين التاليين **قبل** التشغيل.', 'playful'),
    ...ask('m-first-op', 'm-predict-22'),
    { set_code: { code: program('cout << 10 + 4 * 3 << endl;'), mode: 'typewriter' } },
    say('الآن اضغط **تشغيل**، وقارن الناتج بإجابتك.'),
    task(all(ran, prints('22\n')), ['يوجد جمع وضرب في التعبير نفسه.', 'الضرب يُنفَّذ قبل الجمع.', 'احسب 4 × 3 ثم أضف 10.']),
    next,
  ]],
  ['m-parens', 'اجعل الجمع يحدث أولاً', 'استخدام الأقواس لتغيير الترتيب.', [
    ...show('cout << (35 + 20) * 2 << endl;'),
    { highlight_text: { anchor: '(35 + 20)', style: 'glow' } },
    say('ماذا لو أردنا وجبتين كاملتين؟ يجب أن نجمع أولاً ثم نضرب. لهذا نضع الجمع بين قوسين `()`، لأن ما بين القوسين يُحسب أولاً:\n\n1. `(35 + 20)` تساوي 55.\n2. `55 * 2` تساوي 110.\n\nاضغط **تشغيل**.', 'happy'),
    task(all(ran, prints('110\n')), ['شغّل السطر كما هو.', 'الأقواس تجعل الجمع أولاً.', 'السطر هو `cout << (35 + 20) * 2 << endl;`.']),
    { set_code: { code: program('cout << 12 + 8 * 3 << endl;'), mode: 'typewriter' } },
    say('الآن السطر `cout << 12 + 8 * 3 << endl;`\n\nأضف قوساً `(` قبل `12`، وقوساً `)` بعد `8`، حتى يُجمعا أولاً. ثم اضغط **تشغيل**.'),
    task(all(ran, has(`\\(\\s*${pair('12', '\\+', '8')}\\s*\\)`), prints('60\n'), fresh('cout << (12 + 8) * 3 << endl;', ['12', '5'])), [
      'أي عددين تريد جمعهما أولاً؟', 'ضع حولهما قوساً مفتوحاً وقوساً مغلقاً.', 'اكتب `cout << (12 + 8) * 3 << endl;`.',
    ]),
    ...ask('m-parens-check'),
    next,
  ]],
  // المرحلة 4: القسمة
  ['m-int-division', 'أين ذهب الجزء العشري؟', 'سلوك القسمة بين عددين من نوع int.', [
    ...show(shareBody('int total = 70;', 'int')),
    say('نقسم 70 على 4 أشخاص. علامة القسمة هي `/`.\n\nانتبه: العددان `total` و`people` كلاهما من نوع `int`، أي عدد صحيح بلا فاصلة.\n\nأجب عن السؤال قبل التشغيل.', 'thinking'),
    ...ask('m-predict-17'),
    say('الآن اضغط **تشغيل**.'),
    task(all(ran, prints('17\n')), ['شغّل البرنامج كما هو.', 'لا تغيّر شيئاً بعد.', 'السطر هو `int share = total / people;`.']),
    say('على الآلة الحاسبة الناتج 17.5، لكن ظهرت `17`. عند قسمة `int` على `int` **يُحذف** ما بعد الفاصلة، دون تقريب.\n\nجرّب عدداً آخر: في السطر `int total = 70;` امسح `70` واكتب `25`، ثم اضغط **تشغيل**.'),
    task(all(ran, has('\\btotal\\s*=\\s*25\\b'), has('\\btotal\\s*/\\s*people\\b'), prints('6\n')), [
      'غيّر المبلغ وحده واترك عدد الأشخاص.', 'القسمة الصحيحة تُبقي الجزء الصحيح فقط.', 'اكتب `int total = 25;`.',
    ]),
    ...ask('m-nine-half'),
    next,
  ]],
  ['m-double', 'احتفظ بالجزء العشري', 'جعل القسمة نفسها عشرية.', [
    ...show(shareBody('int total = 70;', 'double')),
    say('تعرف من درس المتغيرات أن `double` يحفظ الأعداد ذات الفاصلة.\n\nغيّرنا نوع `share` فقط إلى `double`، وبقي `total` و`people` من نوع `int`. هل ستظهر 17.5؟ اضغط **تشغيل** وانظر.', 'thinking'),
    task(all(ran, prints('17\n')), ['شغّل البرنامج كما هو أولاً.', 'نريد أن نرى أثر تغيير نوع `share` وحده.', 'السطر هو `double share = total / people;`.']),
    say('بقيت `17`، لأن القسمة تمت أولاً بين عددين صحيحين فضاع ما بعد الفاصلة **قبل** الحفظ في `share`.\n\nالحل أن يكون أحد العددين `double`. غيّر السطر `int total = 70;` إلى:\n\n```cpp\ndouble total = 90.0;\n```\n\nثم اضغط **تشغيل**.'),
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
    say('لديك 17 ملصقاً، وتضع 5 في كل مجموعة.\n\n- `17 / 5` تعطي عدد المجموعات الكاملة: 3.\n- `17 % 5` تعطي **الباقي** بعد تكوينها: 2.\n\nعلامة `%` هنا لا تعني النسبة المئوية. اضغط **تشغيل**.', 'happy'),
    task(all(ran, prints('Groups: 3\nRemaining: 2\n')), ['شغّل البرنامج كما هو.', 'ثلاث مجموعات تستهلك 15 ملصقاً.', 'السطر هو `int remaining = stickers % perGroup;`.']),
    say('ثلاث مجموعات أخذت 15 ملصقاً، وبقي 2.\n\nالآن لديك 23 ملصقاً، و4 في كل مجموعة:\n- في السطر `int stickers = 17;` اكتب `23` بدل `17`.\n- في السطر `int perGroup = 5;` اكتب `4` بدل `5`.\n\nثم اضغط **تشغيل**.'),
    task(all(ran, has('\\bstickers\\s*=\\s*23\\b'), has('\\bperGroup\\s*=\\s*4\\b'), has('\\bstickers\\s*%\\s*perGroup\\b'), prints('Groups: 5\nRemaining: 3\n'),
      fresh(groupsBody(23, 4), ['23', '31'])), [
      'ما القيمتان اللتان تغيرتا في المسألة؟', 'غيّر البيانات وأبقِ العمليتين `/` و`%`.', 'اكتب `int stickers = 23;` و`int perGroup = 4;`.',
    ]),
    ...ask('m-mod-check'),
    next,
  ]],
  ['m-time', 'حوّل الدقائق إلى ساعات ودقائق', 'استخدام / و% في مسألة واحدة.', [
    ...show(timeBody(135)),
    say('نحوّل 135 دقيقة إلى ساعات ودقائق. الساعة فيها 60 دقيقة.\n\n- `135 / 60` تعطي الساعات الكاملة: 2.\n- `135 % 60` تعطي الدقائق الباقية: 15.\n\nاضغط **تشغيل**.'),
    task(all(ran, prints('Hours: 2\nMinutes: 15\n')), ['شغّل البرنامج كما هو.', 'ساعتان كاملتان ثم دقائق باقية.', 'السطران هما `totalMinutes / 60` و`totalMinutes % 60`.']),
    say('الآن المدة 250 دقيقة. في السطر `int totalMinutes = 135;` امسح `135` واكتب `250`. لا تغيّر أي سطر آخر، ثم اضغط **تشغيل**.'),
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
    say('منتج سعره 70 وعليه خصم 10. السعر الصحيح بعد الخصم 60.\n\nفي هذا الكود خطأ. **لا تصلحه الآن**. اضغط **تشغيل** أولاً ولاحظ العدد.', 'thinking'),
    task(all(ran, prints('Final total: 80\n')), ['شغّل دون أي تعديل.', 'نريد رؤية الخطأ قبل إصلاحه.', 'السطر الحالي `int finalTotal = subtotal + discount;`.']),
    say('ظهرت `80` بدل `60`، ولم تظهر رسالة خطأ. الكود مكتوب بشكل صحيح، لكن **طريقة الحساب** خاطئة. هذا يسمى **خطأً منطقياً**.'),
    ...ask('m-which-op'),
    say('في السطر `int finalTotal = subtotal + discount;` امسح `+` واكتب `-`، ثم اضغط **تشغيل**.'),
    task(all(ran, has('\\bfinalTotal\\s*=\\s*subtotal\\s*-\\s*discount\\s*;'), prints('Final total: 60\n'),
      fresh(discountBody('-'), ['70', '120'], ['10', '15'])), [
      'هل الخصم يرفع المبلغ أم يخفضه؟', 'يجب أن يكون النهائي أقل من الأصلي: اطرح الخصم.', 'اكتب `int finalTotal = subtotal - discount;`.',
    ]),
    say('أصبح الناتج 60. نجاح التشغيل لا يكفي، فراجع الناتج دائماً.', 'proud'),
    next,
  ]],
  // المرحلة 6: المشروع
  ['m-cafe', 'المشروع 1: كم من كل صنف؟', 'استقبال مدخلين في برنامج واحد.', [
    ...show(countsBody('// استقبل عدد القهوة', '// استقبل عدد الكيك')),
    say('نبدأ مشروعاً على أربع خطوات: فاتورة مقهى. الخطوة الأولى: نسأل عن عدد القهوة وعدد الكيك.\n\n- احذف `// استقبل عدد القهوة` واكتب مكانه أمر `cin` للمتغير `coffeeCount`.\n- احذف `// استقبل عدد الكيك` واكتب مكانه أمر `cin` للمتغير `cakeCount`.\n\nثم اضغط **تشغيل**. اكتب `2` واضغط Enter، ثم اكتب `1` واضغط Enter.'),
    task(all(ran, has('\\bcin\\s*>>\\s*coffeeCount\\b[\\s\\S]*\\bcakeCount\\b'), has('\\bcin\\s*>>[^;]*\\bcakeCount\\b'),
      prints(`${invoiceHead}Coffee: 2\nCake: 1\n`), withInputs(countsBody('cin >> coffeeCount;', 'cin >> cakeCount;'), '1\n2\n')), [
      'لكل قيمة متغيرها الخاص.', 'استخدم أمر استقبال لكل متغير بالترتيب نفسه.', 'أضف `cin >> coffeeCount;` ثم `cin >> cakeCount;`.',
    ]),
    ...ask('m-first-value'),
    next,
  ]],
  ['m-subtotal', 'المشروع 2: احسب إجمالي المنتجات', 'الضرب والجمع على متغيرات مدخلة.', [
    ...show(subtotalBody('// أكمل الحساب هنا')),
    say('الخطوة الثانية: نحسب السعر. القهوة الواحدة بـ 20، والكيكة الواحدة بـ 35.\n\nاحذف `// أكمل الحساب هنا` واكتب مكانه ثلاثة أسطر، كل متغير من نوع `int`:\n\n1. `coffeeTotal` = `coffeeCount` ضرب 20.\n2. `cakeTotal` = `cakeCount` ضرب 35.\n3. `subtotal` = `coffeeTotal` جمع `cakeTotal`.\n\nثم اضغط **تشغيل**. اكتب `2` واضغط Enter، ثم `1` واضغط Enter. البرنامج هنا لا يعرض أسئلة، بل ينتظر العددين مباشرة.'),
    task(all(ran, has(`\\bcoffeeTotal\\s*=\\s*${pair('coffeeCount', '\\*', '20')}`), has(`\\bcakeTotal\\s*=\\s*${pair('cakeCount', '\\*', '35')}`),
      has(`\\bsubtotal\\s*=\\s*${pair('coffeeTotal', '\\+', 'cakeTotal')}`), prints('Subtotal: 75\n'), withInputs(subtotalBody(subtotalCalc), '1\n2\n')), [
      'احسب تكلفة كل صنف وحده.', 'تكلفة الصنف = عدده × سعر وحدته، ثم اجمع التكلفتين.', 'اكتب `int coffeeTotal = coffeeCount * 20;` ثم `int cakeTotal = cakeCount * 35;` ثم `int subtotal = coffeeTotal + cakeTotal;`.',
    ]),
    say('حسبت كل صنف وحده ثم جمعت الاثنين.', 'proud'),
    next,
  ]],
  ['m-discount', 'المشروع 3: أضف الخصم', 'استقبال قيمة ثالثة وطرحها.', [
    ...show(invoiceBody('// استقبل الخصم في discount، ثم احسب finalTotal واطبعه')),
    say('الخطوة الثالثة: الخصم. المتغير `discount` معرّف في أعلى البرنامج.\n\nاحذف سطر التعليق الأخير، واكتب مكانه بالترتيب:\n\n1. اطبع `Enter discount:` ثم سطراً جديداً.\n2. استقبل العدد في `discount`.\n3. أنشئ `int finalTotal` = `subtotal` ناقص `discount`.\n4. اطبع `Final total: ` ثم قيمة `finalTotal`.\n\nانقل النصين كما هما بالإنجليزية. ثم شغّل، واكتب `2` ثم `1` ثم `5`، واضغط Enter بعد كل عدد.'),
    task(all(ran, readDiscount, has('\\bfinalTotal\\s*=\\s*subtotal\\s*-\\s*discount\\b'),
      prints(`${invoiceHead}Subtotal: 75\nEnter discount:\nFinal total: 70\n`), withInputs(invoiceBody(discountPart), '1\n2\n10\n')), [
      'استقبل الخصم أولاً في متغيره.', 'النهائي = المجموع ناقص الخصم.', 'اكتب `cout << "Enter discount:" << endl;` ثم `cin >> discount;` ثم `int finalTotal = subtotal - discount;` ثم `cout << "Final total: " << finalTotal << endl;`.',
    ]),
    ...ask('m-final-80'),
    next,
  ]],
  ['m-verify', 'المشروع 4: اختبر ببيانات مختلفة', 'إثبات الفهم ببيانات ومسألة جديدة.', [
    ...show(invoiceBody(discountPart), false),
    say('الخطوة الرابعة: نختبر الفاتورة بأعداد جديدة **دون تغيير الكود**: قهوة واحدة، وكيكتان، وخصم 10.\n\nاحسب في ذهنك وأجب عن السؤالين قبل التشغيل.', 'thinking'),
    ...ask('m-predict-sub', 'm-predict-final'),
    say('اضغط **تشغيل**. اكتب `1` ثم `2` ثم `10`، واضغط Enter بعد كل عدد.'),
    task(all(ran, prints(`${invoiceHead}Subtotal: 90\nEnter discount:\nFinal total: 80\n`)), ['الكود لا يتغير.', 'أدخل القيم بالترتيب الذي يسأل عنه البرنامج.', 'أدخل `1` ثم `2` ثم `10`.']),
    say('البرنامج صحيح مع الأعداد الجديدة. الآن أجب: ماذا يفعل كل سطر؟', 'proud'),
    ...ask('m-role-coffee', 'm-role-subtotal', 'm-role-final'),
    ...show('// سعر البطاقة 12، العدد 5، الخصم 8\n// احسب المبلغ النهائي واطبعه'),
    say('اختبار أخير: اشتريت 5 بطاقات، سعر الواحدة 12، وحصلت على خصم 8 من المجموع.\n\nتحت التعليقين، وقبل `return 0;`، اكتب سطر `cout` واحداً يحسب المبلغ النهائي ويعرضه. اكتب العملية بالأعداد 12 و5 و8 ودع الكمبيوتر يحسب. لا تعرض أي كلمات. ثم اضغط **تشغيل**.', 'encouraging'),
    task(all(ran, prints('52\n'), has('\\*'), has('-'), { type: 'not', condition: has('\\b52\\b') }), [
      'ما الذي يحدث أولاً: ثمن البطاقات أم الخصم؟', 'ثمن عدة قطع بالضرب، والخصم بالطرح.', 'اكتب `cout << 12 * 5 - 8 << endl;`.',
    ]),
    say('اخترت العمليات بنفسك وكتبتها، وظهر الناتج الصحيح.', 'proud'),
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
    say('العدد 407 فيه ثلاث خانات. نريد عرض كل خانة وحدها:\n\n- المئات: `407 / 100` تساوي 4.\n- العشرات: `407 / 10` تساوي 40، ثم `40 % 10` تساوي 0.\n- الآحاد: `407 % 10` تساوي 7.\n\nاضغط **تشغيل**.', 'playful'),
    task(all(ran, prints('4\n0\n7\n')), ['شغّل البرنامج كما هو.', 'لاحظ أن صفر العشرات يظهر.', 'أبقِ العدد 407 ثم اضغط تشغيل.']),
    say('في السطر `int number = 407;` امسح `407` واكتب `583`. لا تغيّر الحسابات، ثم اضغط **تشغيل**.'),
    task(all(ran, has('\\bnumber\\s*=\\s*583\\b'), has('\\(\\s*number\\s*/\\s*10\\s*\\)\\s*%\\s*10'), has('\\bnumber\\s*%\\s*10\\b'), prints('5\n8\n3\n'),
      fresh(digitsBody(583), ['583', '405'])), [
      'غيّر العدد وحده.', 'كل خانة لها عمليتها كما هي.', 'اكتب `int number = 583;`.',
    ]),
    say('ظهرت `5` ثم `8` ثم `3`. واختُبرت حساباتك بالعدد 405 أيضاً، فظهر صفر العشرات.', 'proud'),
    next,
  ]],
  ['m-reward', 'أصبح الكمبيوتر يحسب لك', 'ختام التحدي.', [
    { set_editable: false },
    { clear_highlights: true },
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'math-operators' } },
    { mark_concept_learned: { concept_id: 'cafe-invoice' } },
    say('أنهيت الدرس. تعلمت الجمع `+` والطرح `-` والضرب `*` والقسمة `/` والباقي `%` والأقواس `()`، وبنيت فاتورة تحسب من أعداد يدخلها المستخدم.', 'proud'),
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
