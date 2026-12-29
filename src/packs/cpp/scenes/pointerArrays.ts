import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const program = (body: string) => `#include <iostream>
using namespace std;

int main() {
${body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n')}

    return 0;
}
`;

const pricesCode = program(`int prices[3] = {120, 250, 400};

cout << prices[0] << endl;
cout << &prices[0] << endl;
cout << prices << endl;`);
const predictCode = program(`int prices[3] = {120, 250, 400};

cout << prices[1] << endl;
cout << &prices[1] << endl;
cout << prices << endl;`);
const temperatureAddress = program(`int temperatures[4] = {25, 28, 30, 27};

// اطبع عنوان أول عنصر بطريقتين`);
const secondPrice = program(`int prices[3] = {120, 250, 400};

int* p = &prices[1];

cout << *p << endl;`);
const quantitiesCode = program(`int quantities[4] = {10, 25, 40, 15};

int* p = &quantities[2];

cout << *p << endl;`);
const pickScore = program(`int scores[3] = {70, 85, 95};

int* p = &scores[0];

cout << *p << endl;`);
const moveCode = program(`int scores[3] = {70, 85, 95};

int* p = scores;

cout << *p << endl;

p++;

cout << *p << endl;`);
const expensesMove = program(`int expenses[4] = {50, 80, 120, 200};

int* p = expenses;

p++;
p++;

cout << *p << endl;`);
const stockWrite = program(`int stock[3] = {15, 30, 45};

int* p = stock;

*p = 20;

cout << stock[0] << endl;`);
const temperaturesWrite = program(`int temperatures[3] = {25, 28, 30};

int* p = temperatures;

*p = 27;

cout << temperatures[0] << endl;`);
const balancesCode = program(`int balances[3] = {100, 200, 300};

int* p = &balances[1];

*p = 500;`);
const readingsCode = program(`int readings[4] = {12, 15, 11, 18};

int* p = readings;

for (int i = 0; i < 4; i++) {
    cout << *p << endl;
    p++;
}`);
const salesStarter = program(`int dailySales[5] = {100, 150, 130, 170, 200};

// أنشئ المؤشر واكتب الحلقة هنا`);
const earlyMove = program(`int data[3] = {9, 18, 27};

int* p = data;

for (int i = 0; i < 3; i++) {
    p++;
    cout << *p << endl;
}`);
const allowancesCode = program(`int allowances[4] = {50, 60, 45, 70};

int* p = allowances;

for (int i = 0; i < 4; i++) {
    *p = *p + 10;
    p++;
}

for (int i = 0; i < 4; i++) {
    cout << allowances[i] << endl;
}`);
const doubledCode = program(`int scores[3] = {60, 70, 80};

int* p = scores;

for (int i = 0; i < 3; i++) {
    *p = *p * 2;
    p++;
}`);
const overrunCode = program(`int expenses[4] = {100, 80, 150, 120};

int* p = expenses;

for (int i = 0; i < 5; i++) {
    cout << *p << endl;
    p++;
}`);
const productsBug = program(`int products[3] = {20, 40, 60};

int* p = products;

for (int i = 0; i < 4; i++) {
    cout << *p << endl;
    p++;
}`);
const valuesStarter = program(`int values[6] = {2, 4, 6, 8, 10, 12};

int* p = values;

for (int i = 0; i < ___; i++) {
    cout << *p << endl;
    p++;
}`);
const eightStarter = program(`int values[8] = {2, 4, 6, 8, 10, 12, 14, 16};

int* p = values;

for (int i = 0; i < 6; i++) {
    cout << *p << endl;
    p++;
}`);
const stockStarter = program(`int stock[4] = {15, 20, 8, 12};

// أكمل البرنامج هنا`);
const scoresStarter = program(`int scores[4] = {90, 85, 75, 95};

// خفّض كل درجة ثلاث نقاط ثم اعرض الدرجات`);

const ran: CheckCondition = { type: 'ran_without_error' };
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const shows = (pattern: string): CheckCondition => ({ type: 'output_matches_regex', pattern });
const prints = (...values: number[]): CheckCondition => shows(`^\\s*${values.join('\\s+')}\\s*$`);
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });

const say = (text: string, emotion: Extract<SceneStep, { say: string }>['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (code: string, editable: boolean): SceneStep[] => [
  { set_code: { code, mode: 'typewriter' } },
  { set_editable: editable },
];
const task = (check: CheckCondition, hints: string[]): SceneStep => ({
  wait_for: { event: 'run', check, hints, hint_after_sec: 35 },
});
const ask = (questionId: string): SceneStep[] => [{ quick_check: { question_id: questionId } }, next];
const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });

// تحريك المؤشر بأي صيغة صحيحة: p++ أو ++p أو p += 1
const moves = 'int\\s*\\*\\s*(\\w+)\\b[\\s\\S]*?(\\b\\1\\s*\\+\\+|\\+\\+\\s*\\1\\b|\\b\\1\\s*\\+=\\s*1\\b)';
/** حلقة تمر على المصفوفة بمؤشر وتغيّر كل عنصر. */
const updatesEach = (array: string, sign: '+' | '-', amount: number): CheckCondition => all(
  has(`int\\s*\\*\\s*(\\w+)\\s*=\\s*(${array}|&\\s*${array}\\s*\\[\\s*0\\s*\\])\\s*;`),
  has(`\\*\\s*(\\w+)\\s*\\)?\\s*(\\${sign}=\\s*${amount}\\b|=\\s*\\(?\\s*\\*\\s*\\1\\s*\\)?\\s*\\${sign}\\s*${amount}\\b)`),
  has(moves),
);

const plan: Array<[id: string, title: string, steps: SceneStep[]]> = [
  // المشهد 1: اسم المصفوفة وعنوان أول عنصر
  ['pa-address', 'هل اسم المصفوفة هو عنوانها؟', [
    ...show(pricesCode, false),
    say("يعمل موظف في متجر على برنامج يسجل أسعار المنتجات.\n\nيريد إرسال **موقع** بيانات الأسعار إلى جزء آخر من البرنامج، لا السعر الأول نفسه.\n\nلدينا مصفوفة، وهي عدة قيم من النوع نفسه تحت اسم واحد:\n\n- `prices[0]` قيمة أول عنصر.\n- `prices[1]` قيمة ثاني عنصر.\n- `prices[2]` قيمة ثالث عنصر.\n\nوالمؤشر يخزن عنوان متغير، والرمز `&` يعطينا العنوان.", 'welcome'),
    next,
    say("شغّل البرنامج، وقارن السطور الثلاثة.", 'thinking'),
    task(all(ran, shows('^120\\s+(0x[0-9a-fA-F]+)\\s+\\1\\s*$')), ['اضغط تشغيل دون تغيير الكود، ثم قارن السطرين الثاني والثالث.']),
    say("ماذا اكتشفنا؟\n\nالسطر الأول طبع **قيمة** أول عنصر.\n\nالسطر الثاني طبع **عنوان** أول عنصر.\n\nوالسطر الثالث طبع اسم المصفوفة، فظهر العنوان نفسه.\n\nإذن في هذا الاستخدام يعطي `prices` عنوان أول عنصر، مثل `&prices[0]`.\n\nالعنوان موقع في الذاكرة، ويتغير من جهاز إلى آخر ومن تشغيل إلى آخر، فلا تفترض قيمته.\n\nواسم المصفوفة ليس مؤشراً عادياً تستطيع توجيهه إلى مكان آخر، لكنه يتحول إلى عنوان أول عنصر في تعبير كهذا.", 'happy'),
    next,
  ]],
  ['pa-predict', 'توقّع: قيمة أم عنوان؟', [
    ...show(predictCode, false),
    say("قبل التشغيل، توقّع: أي السطور يطبع قيمة، وأيها يطبع عنواناً؟"),
    ...ask('pa-kinds'),
    say("شغّل الآن وتحقق من توقعك."),
    task(all(ran, shows('^250\\s+0x[0-9a-fA-F]+\\s+0x[0-9a-fA-F]+\\s*$')), ['شغّل البرنامج كما هو.']),
    say("لاحظ أن السطرين الثاني والثالث مختلفان هذه المرة: `&prices[1]` عنوان العنصر الثاني، و`prices` عنوان العنصر الأول.", 'thinking'),
    next,
    ...ask('pa-value-change'),
  ]],
  ['pa-address-proof', 'اطبع العنوان بطريقتين', [
    ...show(temperatureAddress, true),
    say("إثبات الفهم على مصفوفة جديدة.\n\nاطبع عنوان أول عنصر في `temperatures` بطريقتين، كل واحدة في سطر:\n\n1. دون استخدام اسم المصفوفة وحده.\n2. باستخدام اسم المصفوفة."),
    task(all(ran, has('cout\\s*<<\\s*&\\s*temperatures\\s*\\[\\s*0\\s*\\]'), has('cout\\s*<<\\s*temperatures\\s*(<<|;)'), shows('^(0x[0-9a-fA-F]+)\\s+\\1\\s*$')), [
      'هل تطبع قيمة العنصر أم تطلب عنوانه؟ وضع `endl` بعد كل سطر.',
      'تذكر وظيفة `&`.',
      'قارن `temperatures` مع `&temperatures[0]`.',
    ]),
    say("ظهر العنوان نفسه مرتين، لأن الطريقتين تشيران إلى أول عنصر.", 'proud'),
    next,
  ]],
  // المشهد 2: مؤشر إلى عنصر محدد
  ['pa-element', 'سعر منتج واحد بمؤشر', [
    ...show(secondPrice, false),
    mark('int* p = &prices[1];'),
    say("يريد الموظف مراجعة سعر المنتج الثاني فقط.\n\nعنوان العنصر الثاني هو `&prices[1]`، فنحفظه في مؤشر:\n\n```cpp\nint* p = &prices[1];\n```\n\nوللوصول إلى القيمة الموجودة في ذلك العنوان نكتب `*p`.\n\nشغّل البرنامج."),
    task(all(ran, prints(250)), ['شغّل البرنامج كما هو.']),
    say("`p` لا يحمل نسخة من السعر، بل يحمل **عنوانه**، ومن خلاله نصل إلى `250`.", 'happy'),
    next,
  ]],
  ['pa-quantities', 'غيّر العنصر الذي يشير إليه', [
    ...show(quantitiesCode, true),
    say("توقّع الناتج قبل التشغيل."),
    ...ask('pa-quantity-output'),
    say("شغّل وتحقق."),
    task(all(ran, prints(40)), ['اترك الفهرس `2` كما هو في هذه المرة.']),
    say("الآن غيّر الفهرس داخل `&quantities[2]` من `2` إلى `0` ثم شغّل."),
    task(all(ran, has('&\\s*quantities\\s*\\[\\s*0\\s*\\]'), prints(10)), ['اقرأ الفهرس داخل الأقواس.', 'اكتب `int* p = &quantities[0];`.']),
    say("وأخيراً اجعل الفهرس `3` ثم شغّل."),
    task(all(ran, has('&\\s*quantities\\s*\\[\\s*3\\s*\\]'), prints(15)), ['آخر عنصر فهرسه `3`.', 'اكتب `int* p = &quantities[3];`.']),
    say("تغيّر الفهرس فتغيّر العنصر الذي يشير إليه المؤشر. المؤشر يشير إلى **عنصر واحد** لا إلى المصفوفة كلها.\n\nوانتبه: `int* p = quantities[2];` خطأ، لأنه يضع قيمة في مؤشر يحتاج إلى عنوان.", 'proud'),
    next,
    ...ask('pa-pointer-target'),
  ]],
  ['pa-pick-score', 'اجعله يشير إلى 95', [
    ...show(pickScore, true),
    say("المؤشر يشير الآن إلى الدرجة `70`.\n\nبتغيير واحد فقط، اجعله يشير إلى الدرجة `95` ثم شغّل."),
    task(all(ran, has('int\\s*\\*\\s*p\\s*=\\s*&\\s*scores\\s*\\[\\s*2\\s*\\]'), prints(95)), ['اقرأ الفهرس داخل الأقواس.', 'أي فهرس يحمل `95`؟', 'المؤشر يأخذ عنوان العنصر: `&scores[2]`.']),
    say("صحيح. فرّقت بين قيمة العنصر وعنوانه.", 'proud'),
    next,
  ]],
  // المشهد 3: الانتقال بين العناصر
  ['pa-move', 'انتقل إلى العنصر التالي', [
    ...show(moveCode, true),
    mark('p++;'),
    say("نريد قراءة الدرجات واحدة بعد الأخرى دون اختيار كل منها بفهرسه.\n\nالسطر `int* p = scores;` يجعل المؤشر عند أول عنصر.\n\nوالسطر `p++;` ينقله إلى العنصر التالي. إنه لا يزيد الدرجة، بل يحرّك المؤشر.\n\nشغّل البرنامج."),
    task(all(ran, prints(70, 85)), ['شغّل البرنامج كما هو.']),
    say("الآن أضف في آخر البرنامج `p++;` ثم سطر طباعة `*p`. توقّع الناتج، ثم شغّل."),
    task(all(ran, prints(70, 85, 95)), ['أضف السطرين قبل `return 0;`.', '`p++;` ثم `cout << *p << endl;`.']),
    say("ممتاز. والآن احذف `p++;` **الأول** فقط، ثم شغّل."),
    task(all(ran, prints(70, 70, 85)), ['احذف أول `p++;` واترك الثاني.']),
    say("طُبعت `70` مرتين، لأن المؤشر لم يتحرك بينهما. قراءة `*p` لا تحرّك المؤشر وحدها.\n\nوفي هذا الدرس نكتب التحريك في سطر مستقل، ولا نكتب `*p++` لأنها تربك في البداية.", 'thinking'),
    next,
    ...ask('pa-increment'),
  ]],
  ['pa-move-proof', 'تتبّع المؤشر', [
    ...show(expensesMove, false),
    say("لا تشغّل بعد. تتبّع المؤشر سطراً سطراً."),
    ...ask('pa-expense-output'),
    say("شغّل وتأكد."),
    task(all(ran, prints(120)), ['شغّل البرنامج كما هو.']),
    say("تحرك المؤشر مرتين: من `50` إلى `80` ثم إلى `120`.", 'happy'),
    next,
  ]],
  // المشهد 4: التعديل عبر المؤشر
  ['pa-write', 'صحّح المخزون بالمؤشر', [
    ...show(stockWrite, false),
    mark('*p = 20;'),
    say("سُجل عدد القطع `15`، والعدد الصحيح `20`.\n\nكما نقرأ بـ `*p`، نستطيع أن نكتب في المكان الذي يشير إليه المؤشر:\n\n```cpp\n*p = 20;\n```\n\nهذا لا يغيّر المؤشر، بل يغيّر العنصر الذي يشير إليه. شغّل وانظر إلى `stock[0]`."),
    task(all(ran, prints(20)), ['شغّل البرنامج كما هو.']),
    say("تغيّر `stock[0]` نفسه. المؤشر وصل إلى عنصر المصفوفة، لا إلى نسخة منه.", 'proud'),
    next,
  ]],
  ['pa-write-second', 'عدّل عنصرين', [
    ...show(temperaturesWrite, true),
    say("توقّع الناتج، ثم شغّل."),
    task(all(ran, prints(27)), ['شغّل البرنامج كما هو أولاً.']),
    say("الآن:\n\n1. أضف `p++;`.\n2. ضع `32` في العنصر الذي يشير إليه المؤشر.\n3. اطبع العناصر الثلاثة بأوامر `cout`."),
    task(all(ran, has(moves), has('\\*\\s*p\\s*=\\s*32\\s*;'), shows('^\\s*(27\\s+)?27\\s+32\\s+30\\s*$')), [
      'حدد العنصر الذي يشير إليه المؤشر قبل التعديل.',
      'بعد `p++` صار المؤشر عند العنصر التالي.',
      '`*p = 32;` ثم اطبع `temperatures[0]` و`temperatures[1]` و`temperatures[2]`.',
    ]),
    say("تغيّر العنصر الأول إلى `27` والثاني إلى `32`، وبقي الثالث لأن المؤشر لم يصل إليه.\n\nولو كتبت `p = 32;` دون النجمة لحاولت وضع عدد داخل المؤشر، وهذا خطأ.", 'happy'),
    next,
  ]],
  ['pa-write-proof', 'ما القيم الآن؟', [
    ...show(balancesCode, false),
    say("إثبات الفهم: اقرأ الكود وحدد القيم الثلاث بعد تنفيذه.", 'thinking'),
    next,
    ...ask('pa-balances'),
  ]],
  // المشهد 5: قراءة عدة عناصر
  ['pa-loop', 'اقرأ أربعة أيام بمؤشر واحد', [
    ...show(readingsCode, false),
    say("لدينا قراءات الكهرباء لأربعة أيام، ولا نريد أمر طباعة منفصلاً لكل يوم.\n\nنستخدم حلقة `for`، وهي تكرر ما بين القوسين `{ }`. هنا تبدأ `i` من `0`، وتزيد واحداً كل دورة، وتستمر ما دامت أصغر من `4`، أي أربع دورات.\n\nفي كل دورة نقرأ القيمة الحالية، ثم ننتقل إلى التالية. شغّل."),
    task(all(ran, prints(12, 15, 11, 18)), ['شغّل البرنامج كما هو.']),
    say("`i` تعدّ الدورات فقط، والمؤشر هو الذي يصل إلى العناصر. وإذا تغيّر عدد العناصر وجب تغيير شرط الحلقة.", 'happy'),
    next,
  ]],
  ['pa-build-loop', 'ابنِ الحلقة بنفسك', [
    ...show(salesStarter, true),
    say("دورك الآن. اكتب برنامجاً:\n\n- ينشئ مؤشراً يبدأ من أول عنصر في `dailySales`.\n- يمر بحلقة على العناصر الخمسة.\n- يطبع القيمة الحالية بالمؤشر، كل قيمة في سطر.\n- ينتقل إلى العنصر التالي."),
    task(all(ran, has('int\\s*\\*\\s*\\w+\\s*=\\s*(dailySales|&\\s*dailySales\\s*\\[\\s*0\\s*\\])\\s*;'), has('for\\s*\\('), has('cout\\s*<<\\s*\\*\\s*\\w+'), has(moves), prints(100, 150, 130, 170, 200)), [
      'ابدأ بالمؤشر: `int* p = dailySales;`.',
      'هناك متغير في الحلقة يحدد عدد الدورات، وعدد العناصر خمسة.',
      'داخل الحلقة: اطبع `*p` ثم اكتب `p++;`.',
    ]),
    say("أحسنت. الآن احذف `p++;` فقط، ثم شغّل."),
    task(all(ran, prints(100, 100, 100, 100, 100)), ['احذف سطر `p++;` وحده.']),
    say("تكررت أول قيمة خمس مرات. المشكلة ليست في `cout` ولا في الحلقة، بل لأن المؤشر لم يتحرك.", 'thinking'),
    next,
  ]],
  ['pa-loop-proof', 'اكتشف الخطأ دون تشغيل', [
    ...show(earlyMove, false),
    say("اقرأ الحلقة جيداً، ولا تشغّلها."),
    ...ask('pa-early-move'),
    say("لذلك نقرأ العنصر الحالي **أولاً**، ثم نتحرك."),
    next,
  ]],
  // المشهد 6: تعديل كل العناصر
  ['pa-update-all', 'زد بدل النقل للجميع', [
    ...show(allowancesCode, true),
    mark('*p = *p + 10;'),
    say("تريد الشركة زيادة كل بدل نقل بمقدار `10` في المصفوفة نفسها.\n\nالسطر `*p = *p + 10;` يقرأ القيمة الحالية، ويضيف `10`، ثم يضع النتيجة في العنصر نفسه.\n\nوالحلقة الثانية تعرض المصفوفة لنتأكد. شغّل."),
    task(all(ran, prints(60, 70, 55, 80)), ['شغّل البرنامج كما هو.']),
    say("الآن اجعل الزيادة `5` بدلاً من `10`. توقّع النتيجة قبل التشغيل."),
    task(all(ran, updatesEach('allowances', '+', 5), prints(55, 65, 50, 75)), ['غيّر العدد في سطر التعديل فقط.', '`*p = *p + 5;`.']),
    say("والآن احذف سطر التعديل كله، ثم شغّل."),
    task(all(ran, has(moves), prints(50, 60, 45, 70)), ['احذف السطر الذي يبدأ بـ `*p =` فقط.']),
    say("بقيت القيم كما هي: `p++` يحرّك المؤشر فقط، أما التعديل فيحتاج إلى إسناد إلى `*p`.\n\nوكتابة `*p + 10;` وحدها تحسب ولا تخزّن.", 'happy'),
    next,
  ]],
  ['pa-update-proof', 'ضاعف الدرجات', [
    ...show(doubledCode, false),
    say("اقرأ الحلقة، وحدد القيم النهائية للمصفوفة.", 'thinking'),
    next,
    ...ask('pa-doubled'),
  ]],
  // المشهد 7: حدود المصفوفة
  ['pa-bounds', 'توقّف عند آخر عنصر', [
    ...show(overrunCode, false),
    mark('i < 5'),
    say("هذا تقرير فيه أربع قيم فقط، لكن أحدهم جعل الحلقة تعمل خمس مرات.\n\nلا يوجد عنصر خامس. القراءة بعد آخر عنصر وصول خارج الحدود، ونتيجته **سلوك غير معرّف**: قد يظهر رقم غريب، وقد يتصرف البرنامج بطريقة أخرى. لا توجد قيمة مضمونة.\n\nالمؤشر لا يعرف أين تنتهي المصفوفة. أنت من يحدد ذلك بشرط الحلقة.", 'thinking'),
    next,
  ]],
  ['pa-bounds-fix', 'أصلح الحلقة', [
    ...show(productsBug, true),
    say("في هذا البرنامج الخطأ نفسه.\n\nحدد عدد العناصر وعدد الدورات، ثم أصلح السطر المسؤول وشغّل."),
    task(all(ran, has('i\\s*(<\\s*3|<=\\s*2)\\b'), has(moves), prints(20, 40, 60)), [
      'كم عنصراً تحتوي المصفوفة فعلاً؟',
      'قارن هذا العدد بالرقم في شرط الحلقة.',
      'أصلح شرط الحلقة، ولا تحذف `p++`.',
    ]),
    say("صحيح. `p++` ليس خطأ، والخطأ كان في عدد الدورات.", 'proud'),
    next,
    ...ask('pa-increment-safe'),
  ]],
  ['pa-bounds-proof', 'أكمل الشرط', [
    ...show(valuesStarter, true),
    say("ضع العدد الصحيح مكان `___` ثم شغّل."),
    task(all(ran, has('i\\s*(<\\s*6|<=\\s*5)\\b'), prints(2, 4, 6, 8, 10, 12)), ['عدّ عناصر المصفوفة.', 'عدد الدورات يساوي عدد العناصر.']),
    say("الآن صار للمصفوفة ثمانية عناصر. عدّل ما يلزم ثم شغّل."),
    ...show(eightStarter, true),
    { wait_for: { event: 'run', check: all(ran, has('i\\s*(<\\s*8|<=\\s*7)\\b'), prints(2, 4, 6, 8, 10, 12, 14, 16)) } },
    say("عدّلت الشرط دون أي تلميح. ممتاز.", 'proud'),
    next,
  ]],
  // المشهد 8: التحدي العملي
  ['pa-stock', 'صحّح بيانات المخزون', [
    ...show(stockStarter, true),
    say("وصلت شحنة جديدة، ويجب إضافة **خمس قطع** إلى كل منتج.\n\n| المنتج | الكمية |\n| --- | --- |\n| لوحة مفاتيح | `15` |\n| فأرة | `20` |\n| شاشة | `8` |\n| سماعة | `12` |\n\nاكتب برنامجاً ينشئ مؤشراً إلى أول عنصر، ويمر على العناصر الأربعة، ويضيف خمسة بالمؤشر، ثم يعرض القيم الجديدة."),
    task(all(ran, updatesEach('stock', '+', 5), prints(20, 25, 13, 17)), [
      'ما السطر الذي يجعل المؤشر يبدأ عند أول عنصر؟',
      'كيف تضيف خمساً إلى القيمة التي يشير إليها المؤشر؟',
      'حلقة من أربع دورات: عدّل ثم حرّك المؤشر، واعرض القيم بعد انتهاء التعديل.',
    ]),
    say("داخل الحلقة: تعديل العنصر الحالي، ثم الانتقال إلى التالي، أربع مرات فقط.", 'proud'),
    next,
  ]],
  ['pa-scores', 'مشكلة جديدة: خفّض الدرجات', [
    ...show(scoresStarter, true),
    say("تغيّر نظام التقييم، ونريد تخفيض كل درجة **ثلاث نقاط**.\n\nاستخدم المؤشر، ثم اعرض الدرجات الجديدة."),
    task(all(ran, updatesEach('scores', '-', 3), prints(87, 82, 72, 92)), [
      'الطريقة نفسها، والعملية مختلفة.',
      'ابدأ المؤشر عند أول درجة، ومرّ على الأربع.',
      'داخل الحلقة: `*p = *p - 3;` ثم `p++;`.',
    ]),
    say("غيّرت العملية وحافظت على طريقة الوصول والتنقل. هذا هو الفهم الحقيقي.", 'proud'),
    next,
  ]],
];

const assessment: Scene = {
  id: 'pa-assessment',
  title: 'التقييم النهائي',
  checkpoint: true,
  goal: 'تأكيد فهم الوصول إلى عناصر المصفوفة والتنقل بينها وتعديلها ضمن حدودها.',
  steps: [
    say("وصلنا إلى التقييم النهائي: خمسة أسئلة تختبر الفهم."),
    next,
    ...ask('pa-final-address'),
    ...ask('pa-final-element'),
    ...ask('pa-final-move'),
    ...ask('pa-final-write'),
    ...ask('pa-final-bounds'),
    say("أنهيت الدرس. صرت تصل إلى عناصر المصفوفة بالمؤشر، وتتنقل بينها، وتعدّلها، وتعرف أين تتوقف.", 'proud'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'pointer-array-access' } },
    { mark_concept_learned: { concept_id: 'pointer-array-bounds' } },
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, steps], index): Scene => ({ id, title, steps, next: plan[index + 1]?.[0] ?? assessment.id })),
  assessment,
];

export const pointerArraysChallenge: Challenge = {
  id: 'pointer-arrays',
  number: 15,
  title: 'المؤشرات والمصفوفات',
  shortTitle: 'المؤشرات',
  description: 'كيف نصل إلى بيانات المصفوفة ونعدّلها؟',
  learn: 'تستخدم مؤشراً لقراءة عناصر المصفوفة وتعديلها، دون تجاوز حدودها.',
  duration: '٣٠–٤٥ دقيقة',
  icon: 'box',
  starterCode: pricesCode,
  scenes,
};
