import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

// لا يُستعمل معرّف المشهد «welcome» هنا: شاشة الدرس تقفل المحرر عليه.

const program = (body: string) => `#include <iostream>
using namespace std;

int main() {
${body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n')}
    return 0;
}
`;
const print = (value: string) => `cout << "${value}" << endl;`;
const ifOnly = (test: string, yes: string) => `if (${test}) {
    ${print(yes)}
}`;
const ifElse = (test: string, yes: string, no: string) => `if (${test}) {
    ${print(yes)}
} else {
    ${print(no)}
}`;
const grades = (first: number, firstText: string, second: number, secondText: string) => `if (score >= ${first}) {
    ${print(firstText)}
} else if (score >= ${second}) {
    ${print(secondText)}
} else {
    ${print('Needs improvement')}
}`;

type Say = Extract<SceneStep, { say: string }>;
const say = (text: string, emotion: Say['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (code: string, editable: boolean): SceneStep[] => [
  { set_code: { code, mode: 'typewriter' } },
  { set_editable: editable },
];
const ask = (id: string): SceneStep[] => [{ quick_check: { question_id: id } }, next];
const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });

const ran: CheckCondition = { type: 'ran_without_error' };
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
const task = (check: CheckCondition, hints: [string, string, string]): SceneStep => ({
  wait_for: { event: 'run', check, hints, hint_after_sec: 35 },
});
const inputs = (...cases: Array<[string, string]>): CheckCondition => ({
  type: 'custom_tests',
  tests: cases.map(([input, expected], index) => ({ input, expected, hidden: index > 1 })),
});
/** يبدّل قيم المتغيرات في كود الطالب وفي المرجع ثم يقارن الناتجين. */
const variants = (referenceCode: string, base: string[], cases: string[][]): CheckCondition => ({
  type: 'mutate_and_run',
  referenceCode,
  tests: cases.map((values, index) => ({
    input: '',
    replacements: base.map((from, position) => ({ from, to: values[position]! })),
    hidden: index > 0,
  })),
});
const one = (declaration: string, values: number[]) => values.map((value) => [declaration.replace(/-?\d+;$/, `${value};`)]);

// ---------- الأكواد ----------
const ageShow = program(`int age = 18;

cout << "Age: " << age << endl;`);
const allowIf = (age: number) => program(`int age = ${age};

${ifOnly('age >= 16', 'Registration allowed')}`);
const finishCode = program(`int age = 14;

${ifOnly('age >= 16', 'Registration allowed')}

${print('Registration check finished')}`);
const bag = (weight: number, operator: string) => program(`int weight = ${weight};

${ifOnly(`weight ${operator} 20`, 'Extra baggage fee')}`);
const gate = program(`int age = 16;

${ifElse('age >= 18', 'Access allowed', 'Access denied')}`);
const register = program(`int age;

${print('Enter your age:')}
cin >> age;

${ifElse('age >= 16', 'Registration allowed', 'Registration not allowed')}`);
const paymentMenu = `int paymentChoice;

${print('1: Cash')}
${print('2: Card')}

cin >> paymentChoice;

${ifOnly('paymentChoice == 1', 'Cash payment selected')}`;
const cash = program(paymentMenu);
const cashCard = program(`${paymentMenu}

${ifOnly('paymentChoice == 2', 'Card payment selected')}`);
const assign = program(`int choice = 2;

choice = 1;

cout << choice << endl;`);
const compare = program(`int choice = 2;

${ifOnly('choice == 1', 'Option 1 selected')}

cout << "Choice: " << choice << endl;`);
const wrongAssign = program(`int choice = 2;

${ifOnly('choice = 1', 'Option 1 selected')}`);
const fixedAssign = program(`int choice = 2;

${ifOnly('choice == 1', 'Option 1 selected')}`);
const notCash = program(`int paymentChoice = 2;

${ifOnly('paymentChoice != 1', 'Cash was not selected')}`);
const attempts = (test: string) => program(`int attempts = 2;

${ifOnly(test, 'Not the third attempt')}`);
const scoreCode = program(`int score = 75;

${grades(85, 'Excellent', 60, 'Passed')}`);
const scoreNinety = program(`int score = 75;

${grades(90, 'Excellent', 60, 'Passed')}`);
const wrongOrder = program(`int score = 90;

${grades(60, 'Passed', 85, 'Excellent')}`);
const rightOrder = program(`int score = 90;

${grades(85, 'Excellent', 60, 'Passed')}`);
const certificate = program(`int score = 85;
int attendance = 90;

${ifElse('score >= 70 && attendance >= 80', 'Certificate earned', 'Requirements not completed')}`);
const booking = program(`int bookingMethod;

${print('1: Website')}
${print('2: Phone')}

cin >> bookingMethod;

${ifElse('bookingMethod == 1 || bookingMethod == 2', 'Booking method accepted', 'Invalid choice')}`);
const method = (operator: string) => program(`int method = 2;

${ifOnly(`method == 1 ${operator} method == 2`, 'Accepted')}`);
const library = (operator: string) => program(`int age = 15;

${ifElse(`age ${operator} 15`, 'Borrowing allowed', 'Borrowing not allowed')}`);
const examStarter = program(`int score;

// اكتب البرنامج هنا`);
const hall = (operator: string) => program(`int attendees = 8;
int roomsAvailable = 1;

${ifElse(`attendees <= 10 ${operator} roomsAvailable == 1`, 'Booking confirmed', 'Booking rejected')}`);
const rentalStarter = program(`// المتغيرات

// الأسئلة والإدخال

// القرار`);

const examCases: Array<[string, string]> = [95, 49, 90, 80, 75, 60, 50, 91, 89, 76, 74, 51, 48].map((score) => [
  `${score}\n`,
  `Enter exam score:\n${score >= 90 ? 'Excellent' : score >= 75 ? 'Very good' : score >= 50 ? 'Passed' : 'Not passed'}\n`,
]);
const rentalCases: Array<[string, string]> = [[5, 1], [8, 1], [7, 1], [7, 0], [1, 1], [10, 0]].map(([days, id]) => [
  `${days}\n${id}\n`,
  `Enter rental days:\nIs identity verified? (1 = yes, 0 = no)\n${days! <= 7 && id === 1 ? 'Request accepted' : 'Request rejected'}\n`,
]);
const registerRun = (age: number) => all(ran, prints(`Enter your age:\nRegistration ${age >= 16 ? 'allowed' : 'not allowed'}\n`));
const askAge = (age: number, hint: string): SceneStep => task(registerRun(age), [
  hint, `يظهر السؤال أولاً، ثم اكتب العدد ${age} فقط.`, `شغّل البرنامج، واكتب ${age}، ثم اضغط Enter.`,
]);
const menu = '1: Cash\n2: Card\n';

const plan: Array<[id: string, title: string, goal: string, steps: SceneStep[]]> = [
  ['cd-data', 'البرنامج يعرض ولا يقرّر', 'التمييز بين عرض البيانات واتخاذ قرار.', [
    ...show(ageShow, true),
    say('شرط التسجيل في الدورة: العمر `16` سنة أو أكثر.\n\nالمتقدم عمره `18`، فيمكنه التسجيل.\n\nشغّل البرنامج ولاحظ ما يعرضه.', 'welcome'),
    task(all(ran, prints('Age: 18\n')), ['اضغط تشغيل دون أي تعديل.', 'اترك العمر `18` كما هو في هذه المرة.', 'أعد العمر إلى `18` ثم اضغط تشغيل.']),
    say('ظهر العمر فقط.\n\nالآن غيّر `18` إلى `14`، ثم شغّل مرة أخرى.'),
    task(all(ran, prints('Age: 14\n')), ['غيّر رقماً واحداً في سطر `age`.', 'العمر الجديد هو `14`.', 'اكتب `int age = 14;` ثم شغّل.']),
    say('البرنامج عرض العمر في المرتين.\n\nلكنه لم يقل هل التسجيل مسموح.\n\n`cout` يعرض فقط، ولا يقرّر.', 'thinking'),
    next,
    ...ask('cd-missing'),
  ]],
  ['cd-if', 'اجعل البرنامج يفحص شرطاً', 'تنفيذ أمر عندما يتحقق الشرط.', [
    ...show(allowIf(18), true),
    mark('age >= 16'),
    say('كلمة `if` تعني «إذا».\n\nالشرط بين القوسين: `age >= 16`، أي العمر `16` أو أكثر.\n\nإذا تحقق الشرط، يُنفَّذ ما بين قوس الفتح `{` وقوس الإغلاق `}`.\n\nتوقّع الناتج ثم شغّل.', 'thinking'),
    task(all(ran, has('age\\s*=\\s*18\\s*;'), prints('Registration allowed\n')), ['شغّل الكود كما هو.', 'العمر هنا `18`. لا تغيّره الآن.', 'اترك `int age = 18;` واضغط تشغيل.']),
    say('`18` أكبر من `16`، فظهرت الرسالة.\n\nغيّر العمر إلى `20` وشغّل.'),
    task(all(ran, has('age\\s*=\\s*20\\s*;'), prints('Registration allowed\n')), ['غيّر العمر فقط.', 'العمر الجديد `20`.', 'اكتب `int age = 20;` ثم شغّل.']),
    say('الآن اجعل العمر `17`.\n\nقبل التشغيل، توقّع: هل ستظهر الرسالة؟'),
    task(all(ran, has('age\\s*=\\s*17\\s*;'), has('if\\s*\\(\\s*age\\s*>=\\s*16\\s*\\)'), prints('Registration allowed\n')), ['غيّر العمر ولا تغيّر الشرط.', 'العمر المطلوب `17`.', 'اكتب `int age = 17;` واترك `if (age >= 16)` كما هو.']),
    ...ask('cd-why-17'),
  ]],
  ['cd-skip', 'عندما لا يتحقق الشرط', 'يتجاوز البرنامج ما داخل if ويكمل.', [
    ...show(finishCode, true),
    mark('Registration check finished'),
    say('العمر الآن `14`، والشرط يطلب `16` أو أكثر.\n\nيوجد سطر طباعة خارج القوسين `{ }`.\n\nتوقّع ما سيظهر، ثم شغّل.', 'thinking'),
    task(all(ran, has('age\\s*=\\s*14\\s*;'), prints('Registration check finished\n')), ['شغّل دون تعديل.', 'انظر: أي سطر يقع خارج قوسي `if`؟', 'اترك العمر `14` والسطر الأخير خارج القوسين.']),
    say('لم تظهر رسالة السماح، لأن الشرط لم يتحقق.\n\nوالبرنامج لم يتوقف، بل أكمل السطر التالي.\n\nغيّر العمر إلى `18` وشغّل.', 'happy'),
    task(all(ran, has('age\\s*=\\s*18\\s*;'), prints('Registration allowed\nRegistration check finished\n')), ['المطلوب ظهور رسالتين.', 'غيّر العمر فقط ليتحقق الشرط.', 'اكتب `int age = 18;` ثم شغّل.']),
    ...ask('cd-outside'),
  ]],
  ['cd-boundary', 'أكبر من، أم أكبر من أو يساوي؟', 'التمييز بين > و>= عند الحد.', [
    ...show(bag(21, '>'), true),
    mark('weight > 20'),
    say('رسوم الأمتعة تُفرض إذا كان الوزن أكبر من `20`.\n\nالرمز `>` يعني «أكبر من».\n\nشغّل والوزن `21`.'),
    task(all(ran, has('weight\\s*=\\s*21\\s*;'), prints('Extra baggage fee\n')), ['شغّل الكود كما هو.', 'الوزن المطلوب الآن `21`.', 'اترك `int weight = 21;` واضغط تشغيل.']),
    say('الآن جرّب الحد نفسه: اجعل الوزن `20` وشغّل.'),
    task(all(ran, has('weight\\s*=\\s*20\\s*;'), has('weight\\s*>\\s*20'), prints('')), ['غيّر الوزن فقط.', 'الوزن `20`، والرمز يبقى `>`.', 'اكتب `int weight = 20;` ولا تغيّر الشرط.']),
    say('لم تظهر الرسوم، لأن `20` ليست أكبر من `20`.\n\nتغيّرت القاعدة: الرسوم تبدأ من `20` نفسها.\n\nعدّل الرمز فقط، ثم شغّل.', 'thinking'),
    task(all(ran, variants(bag(20, '>='), ['int weight = 20;'], one('int weight = 20;', [20, 19, 21]))), ['هل الوزن `20` تشمله القاعدة الجديدة؟', 'الرمز `>` لا يقبل المساواة. اترك الوزن `20`.', 'استبدل `>` بالرمز `>=`.']),
    say('صحيح. `>=` يقبل الحد نفسه وما فوقه.\n\nجرّبتُ لك الأوزان `19` و`20` و`21`.', 'proud'),
    next,
  ]],
  ['cd-else', 'الطريق البديل else', 'كتابة مسارين بديلين.', [
    ...show(gate, true),
    mark('else'),
    say('الدخول مسموح من عمر `18`.\n\n`else` تعني «وإلا».\n\nإذا لم يتحقق شرط `if`، يُنفَّذ ما داخل `else`.\n\nالعمر `16`. توقّع ثم شغّل.', 'thinking'),
    task(all(ran, has('age\\s*=\\s*16\\s*;'), prints('Access denied\n')), ['شغّل دون تعديل.', 'قارن `16` بالحد `18`.', 'اترك `int age = 16;` واضغط تشغيل.']),
    say('ظهرت رسالة الرفض.\n\nغيّر العمر إلى `20`، وتوقّع أي طريق سيعمل.'),
    task(all(ran, has('age\\s*=\\s*20\\s*;'), has('else'), prints('Access allowed\n')), ['غيّر العمر فقط.', 'العمر الجديد `20`.', 'اكتب `int age = 20;` ثم شغّل.']),
    ...ask('cd-one-branch'),
  ]],
  ['cd-input', 'القرار من إدخال المستخدم', 'فحص قيمة تُدخل أثناء التشغيل.', [
    ...show(register, false),
    mark('cin >> age;'),
    say('الآن لا نكتب العمر داخل الكود.\n\n`cin` تستقبل العمر أولاً، ثم يفحصه `if`.\n\nشغّل وأدخل `15`.'),
    askAge(15, 'انتظر ظهور السؤال ثم أدخل `15`.'),
    say('ظهر الرفض. شغّل مرة أخرى وأدخل `16`.'),
    askAge(16, 'هذه المرة أدخل `16`، وهو الحد نفسه.'),
    say('قُبل `16` دون تعديل الكود.\n\nجرّب الآن `17`.'),
    askAge(17, 'أدخل `17` وتوقّع النتيجة.'),
    say('وأخيراً أدخل `12`. أي طريق سيعمل؟', 'thinking'),
    askAge(12, 'أدخل `12` وقارنه بالحد `16`.'),
    ...ask('cd-cin-first'),
  ]],
  ['cd-equal', 'هل اختار الدفع نقداً؟', 'اختبار المساواة بـ ==.', [
    ...show(cash, false),
    mark('paymentChoice == 1'),
    say('العلامتان `==` تعنيان سؤالاً: هل القيمتان متساويتان؟\n\nشغّل وأدخل `1`.'),
    task(all(ran, prints(`${menu}Cash payment selected\n`)), ['أدخل الرقم `1`.', 'الرقم `1` يعني الدفع نقداً.', 'شغّل، واكتب `1`، ثم اضغط Enter.']),
    say('تحقق الشرط. شغّل مرة أخرى وأدخل `2`.'),
    task(all(ran, prints(menu)), ['أدخل الرقم `2`.', 'لا يوجد بعد شرط للبطاقة.', 'شغّل، واكتب `2`، ثم اضغط Enter.']),
    say('لم تظهر رسالة، لأن `2` لا تساوي `1`.\n\nالآن أضف `if` ثانياً يطبع `Card payment selected` عند `2`.\n\nأبقِ شرط النقد كما هو.'),
    { set_editable: true },
    task(all(ran, has('paymentChoice\\s*==\\s*2|2\\s*==\\s*paymentChoice'), inputs(
      ['2\n', `${menu}Card payment selected\n`], ['1\n', `${menu}Cash payment selected\n`], ['3\n', menu],
    )), ['اكتب شرطاً جديداً بعد قوس `}` الأخير.', 'قارن `paymentChoice` بالرقم `2` بعلامتين.', 'اكتب `if (paymentChoice == 2) {` ثم سطر الطباعة ثم `}`.']),
    say('الآن لكل طريقة دفع رسالتها.', 'proud'),
    next,
  ]],
  ['cd-assign', 'تغيير القيمة أم مقارنتها؟', 'عدم الخلط بين = و==.', [
    ...show(assign, false),
    mark('choice = 1;'),
    say('علامة واحدة `=` **تغيّر** القيمة.\n\nكانت `2`. توقّع ما سيُطبع، ثم شغّل.', 'thinking'),
    task(all(ran, prints('1\n')), ['شغّل الكود.', 'اقرأ السطر الأوسط قبل التشغيل.', 'اضغط تشغيل دون تعديل.']),
    say('أصبحت `1` لأننا غيّرناها.\n\nالآن المثال الثاني.'),
    next,
    ...show(compare, false),
    mark('choice == 1'),
    say('علامتان `==` **تسألان** فقط، ولا تغيّران شيئاً.\n\nشغّل.'),
    task(all(ran, prints('Choice: 2\n')), ['شغّل الكود.', 'هل `2` تساوي `1`؟', 'اضغط تشغيل دون تعديل.']),
    say('بقيت `2`، ولم يتحقق الشرط.'),
    next,
    ...ask('cd-kind-1'),
    ...ask('cd-kind-2'),
    ...ask('cd-kind-3'),
    ...ask('cd-kind-4'),
    ...show(wrongAssign, true),
    say('في هذا الكود خطأ لا يوقف البرنامج.\n\nالمطلوب فحص القيمة، لا تغييرها.\n\nأصلح الشرط ثم شغّل.', 'surprised'),
    task(all(ran, variants(fixedAssign, ['int choice = 2;'], one('int choice = 2;', [2, 1]))), ['هل المطلوب تغيير `choice` أم السؤال عنه؟', 'علامة واحدة تغيّر القيمة. اترك `choice = 2` في السطر الأول.', 'استبدل `=` داخل القوسين بـ `==`.']),
    say('أصلحت المقارنة، ولم تعد القيمة تتغير.', 'proud'),
    next,
  ]],
  ['cd-not-equal', 'هل القيمة مختلفة؟', 'اختبار الاختلاف بـ !=.', [
    ...show(notCash, true),
    mark('paymentChoice != 1'),
    say('الرمز `!=` يعني «لا يساوي».\n\nالقيمة `2`. شغّل.'),
    task(all(ran, has('paymentChoice\\s*=\\s*2\\s*;'), prints('Cash was not selected\n')), ['شغّل دون تعديل.', 'هل `2` تختلف عن `1`؟', 'اترك القيمة `2` واضغط تشغيل.']),
    say('غيّر القيمة إلى `1`، ثم شغّل.'),
    task(all(ran, has('paymentChoice\\s*=\\s*1\\s*;'), prints('')), ['غيّر القيمة في السطر الأول.', 'القيمة الجديدة `1`.', 'اكتب `int paymentChoice = 1;` ثم شغّل.']),
    say('لم تظهر الرسالة، لأن `1` لا تختلف عن `1`.'),
    next,
    ...show(attempts('__________'), true),
    say('أكمل الفراغ: نطبع الرسالة إذا كان `attempts` لا يساوي `3`.'),
    task(all(ran, has('attempts\\s*!=\\s*3|3\\s*!=\\s*attempts'), variants(attempts('attempts != 3'), ['int attempts = 2;'], one('int attempts = 2;', [2, 3, 4]))), ['اكتب مقارنة مكان الخط.', 'الرمز يبدأ بعلامة التعجب.', 'اكتب `attempts != 3` مكان الخط.']),
    say('تظهر الرسالة لكل رقم ما عدا `3`.', 'proud'),
    next,
  ]],
  ['cd-else-if', 'ثلاث نتائج', 'اختيار نتيجة من عدة احتمالات.', [
    ...show(scoreCode, true),
    mark('else if'),
    say('لدينا ثلاث نتائج.\n\n`else if` تعني «وإلا إذا».\n\nيفحص الكمبيوتر من الأعلى، ويتوقف عند أول شرط صحيح.\n\nالدرجة `75`. شغّل.', 'thinking'),
    task(all(ran, has('score\\s*=\\s*75\\s*;'), prints('Passed\n')), ['شغّل دون تعديل.', 'هل `75` تبلغ `85`؟ وهل تبلغ `60`؟', 'اترك الدرجة `75` واضغط تشغيل.']),
    say('غيّر الدرجة إلى `90` وشغّل.'),
    task(all(ran, has('score\\s*=\\s*90\\s*;'), prints('Excellent\n')), ['غيّر الدرجة فقط.', 'الدرجة الجديدة `90`.', 'اكتب `int score = 90;` ثم شغّل.']),
    say('والآن `45`.'),
    task(all(ran, has('score\\s*=\\s*45\\s*;'), prints('Needs improvement\n')), ['غيّر الدرجة فقط.', 'الدرجة الجديدة `45`.', 'اكتب `int score = 45;` ثم شغّل.']),
    say('تغيّرت القاعدة: `Excellent` صارت من `90` فأكثر.\n\nاجعل الدرجة `75`، وعدّل شرط الامتياز.'),
    task(all(ran, variants(scoreNinety, ['int score = 75;'], one('int score = 75;', [75, 90, 89, 85, 60, 59]))), ['أي شرط يمنح `Excellent`؟', 'أعد السطر الأول إلى `int score = 75;` لأختبر كل الدرجات.', 'اكتب `if (score >= 90)` مكان `if (score >= 85)`.']),
    say('جرّبتُ `90` و`89` و`85` و`60` و`59`، وكلها صحيحة.', 'proud'),
    next,
  ]],
  ['cd-order', 'الترتيب يغيّر النتيجة', 'أول فرع صحيح يوقف الفحص.', [
    ...show(wrongOrder, true),
    say('الدرجة `90` تستحق `Excellent`.\n\nشغّل ولاحظ ما يظهر.', 'thinking'),
    task(all(ran, prints('Passed\n')), ['شغّل قبل أي تعديل.', 'نريد رؤية الخطأ أولاً.', 'أعد الترتيب الأصلي ثم اضغط تشغيل.']),
    ...ask('cd-first-true'),
    say('أعد ترتيب الشرطين ليظهر `Excellent`.\n\nلا تغيّر الدرجة.'),
    task(all(ran, variants(rightOrder, ['int score = 90;'], one('int score = 90;', [90, 85, 75, 60, 50]))), ['أي شرط يتحقق أولاً عندما تكون الدرجة `90`؟', 'افحص الحد الأعلى قبل الحد الأدنى. اترك الدرجة `90`.', 'اجعل `score >= 85` مع `Excellent` أولاً، ثم `score >= 60` مع `Passed`.']),
    say('القاعدة: ابدأ بالحد الأعلى، ثم الأقل.', 'proud'),
    next,
    ...ask('cd-why-order'),
  ]],
  ['cd-and', 'الشرطان معاً', 'فهم أن && تتطلب تحقق الشرطين.', [
    ...show(certificate, true),
    mark('&&'),
    say('للشهادة شرطان: الدرجة `70` أو أكثر، والحضور `80` أو أكثر.\n\nالرمز `&&` يعني «و».\n\nشغّل.'),
    task(all(ran, prints('Certificate earned\n')), ['شغّل دون تعديل.', 'القيمتان الآن `85` و`90`.', 'أعد القيمتين `85` و`90` ثم شغّل.']),
    say('الشرطان صحيحان.\n\nاجعل الحضور `60`، وتوقّع النتيجة.', 'thinking'),
    task(all(ran, has('score\\s*=\\s*85\\s*;'), has('attendance\\s*=\\s*60\\s*;'), has('&&'), prints('Requirements not completed\n')), ['غيّر الحضور فقط.', 'الدرجة `85` والحضور `60`.', 'اكتب `int attendance = 60;` ثم شغّل.']),
    say('الآن العكس: الدرجة `60` والحضور `90`.'),
    task(all(ran, has('score\\s*=\\s*60\\s*;'), has('attendance\\s*=\\s*90\\s*;'), has('&&'), prints('Requirements not completed\n')), ['غيّر القيمتين.', 'الدرجة `60` والحضور `90`.', 'اكتب `int score = 60;` و`int attendance = 90;`.']),
    ...ask('cd-and-why'),
  ]],
  ['cd-or', 'يكفي شرط واحد', 'فهم أن || تقبل تحقق أحد الشرطين.', [
    ...show(booking, false),
    mark('||'),
    say('الحجز عبر الموقع `1` أو الهاتف `2`.\n\nالرمز `||` يعني «أو».\n\nشغّل وأدخل `1`.'),
    task(all(ran, prints('1: Website\n2: Phone\nBooking method accepted\n')), ['أدخل `1`.', 'الرقم `1` هو الموقع.', 'شغّل، واكتب `1`، واضغط Enter.']),
    say('قُبل. جرّب `2`.'),
    task(all(ran, prints('1: Website\n2: Phone\nBooking method accepted\n')), ['أدخل `2`.', 'الرقم `2` هو الهاتف.', 'شغّل، واكتب `2`، واضغط Enter.']),
    say('قُبل أيضاً. والآن جرّب `3`.'),
    task(all(ran, prints('1: Website\n2: Phone\nInvalid choice\n')), ['أدخل `3`.', 'الرقم `3` لا يحقق أي شرط.', 'شغّل، واكتب `3`، واضغط Enter.']),
    ...ask('cd-or-why'),
    ...show(method('______'), true),
    say('أكمل الفراغ لتُقبل الطريقة `1` أو `2`.'),
    task(all(ran, has('method\\s*==\\s*1\\s*\\|\\|'), variants(method('||'), ['int method = 2;'], one('int method = 2;', [2, 1, 3]))), ['هل نحتاج الشرطين معاً أم أحدهما؟', 'العامل المطلوب يعني «أو».', 'اكتب `||` مكان الخط.']),
    say('صحيح. تُقبل `1` و`2`، وتُرفض `3`.', 'proud'),
    next,
  ]],
  ['cd-fix-limit', 'أصلح شرط المكتبة', 'تصحيح خطأ منطقي عند الحد.', [
    ...show(library('>'), true),
    say('الاستعارة مسموحة من عمر `15`.\n\nالعمر هنا `15`. شغّل، وقارن الناتج بالقاعدة.', 'thinking'),
    task(all(ran, prints('Borrowing not allowed\n')), ['شغّل قبل أي تعديل.', 'نريد رؤية الخطأ أولاً.', 'أعد الكود الأصلي ثم اضغط تشغيل.']),
    say('النتيجة خاطئة، مع أن البرنامج لم يتوقف.\n\nأصلح رمز المقارنة فقط.'),
    task(all(ran, variants(library('>='), ['int age = 15;'], one('int age = 15;', [15, 14, 18]))), ['هل العمر `15` داخل القاعدة؟', 'الرمز `>` لا يقبل المساواة. اترك العمر `15`.', 'استبدل `>` بالرمز `>=`.']),
    say('الأعمار `14` و`15` و`18` تعطي الآن القرار الصحيح.', 'proud'),
    next,
  ]],
  ['cd-exam', 'ابنِ نظام التقدير', 'سلسلة شروط كاملة من قاعدة مكتوبة.', [
    ...show(examStarter, true),
    say('اكتب البرنامج بنفسك.\n\n- `90` أو أكثر: `Excellent`\n- `75` أو أكثر: `Very good`\n- `50` أو أكثر: `Passed`\n- أقل من `50`: `Not passed`\n\nاطبع أولاً `Enter exam score:`، ثم استقبل الدرجة.\n\nضع `endl` بعد كل رسالة. ثم شغّل.'),
    task(all(ran, has('\\bcin\\s*>>\\s*score\\b'), has('else\\s+if'), inputs(...examCases)), ['ابدأ بالسؤال و`cin`، ثم فكّر في أعلى تقدير.', 'تحتاج سلسلة واحدة: `if` ثم `else if` ثم `else if` ثم `else`.', 'رتّب الحدود: `score >= 90` ثم `score >= 75` ثم `score >= 50`.']),
    say('برنامجك نجح مع كل الدرجات، ومنها الحدود.', 'proud'),
    next,
  ]],
  ['cd-hall', 'أصلح حجز القاعة', 'اختيار العامل المنطقي الصحيح.', [
    ...show(hall('||'), true),
    say('الحجز يحتاج أمرين معاً: الحضور `10` أو أقل، والقاعة متاحة.\n\nشغّل أولاً.'),
    task(all(ran, prints('Booking confirmed\n')), ['شغّل دون تعديل.', 'الحضور `8` والقاعة متاحة.', 'أعد القيمتين `8` و`1` ثم شغّل.']),
    say('الآن اجعل الحضور `12`، واترك القاعة متاحة.', 'thinking'),
    task(all(ran, has('attendees\\s*=\\s*12\\s*;'), prints('Booking confirmed\n')), ['غيّر عدد الحاضرين فقط.', 'العدد الجديد `12`.', 'اكتب `int attendees = 12;` ثم شغّل.']),
    say('قُبل الحجز مع أن العدد أكبر من `10`!\n\nأعد العدد إلى `8`، ثم أصلح طريقة ربط الشرطين.', 'surprised'),
    task(all(ran, variants(hall('&&'), ['int attendees = 8;', 'int roomsAvailable = 1;'], [
      ['int attendees = 8;', 'int roomsAvailable = 1;'], ['int attendees = 12;', 'int roomsAvailable = 1;'],
      ['int attendees = 8;', 'int roomsAvailable = 0;'], ['int attendees = 12;', 'int roomsAvailable = 0;'],
      ['int attendees = 10;', 'int roomsAvailable = 1;'],
    ])), ['هل تكفي القاعة المتاحة إذا زاد العدد؟', 'أعد السطر الأول إلى `int attendees = 8;`. المشكلة في العامل بين الشرطين.', 'استبدل `||` بالرمز `&&`.']),
    ...ask('cd-hall-why'),
  ]],
];

const project: Scene = {
  id: 'cd-rental-project',
  title: 'المشروع الختامي: طلب استئجار جهاز',
  goal: 'تحويل قاعدة جديدة مكتوبة بالعربية إلى برنامج.',
  checkpoint: true,
  steps: [
    ...show(rentalStarter, true),
    { clear_highlights: true },
    say('هذه قاعدة لم ترها من قبل:\n\n**يُقبل الطلب إذا كانت المدة `7` أيام أو أقل، وكانت الهوية مؤكدة.**\n\n1. متغيران من نوع `int`: `days` و`verified`.\n2. اطبع `Enter rental days:` واستقبل `days`.\n3. اطبع `Is identity verified? (1 = yes, 0 = no)` واستقبل `verified`.\n4. اطبع `Request accepted` أو `Request rejected`.\n\nضع `endl` بعد كل رسالة. ثم شغّل.'),
    task(all(ran, has('\\bcin\\s*>>\\s*days\\b'), has('\\bcin\\s*>>[^;]*\\bverified\\b'), inputs(...rentalCases)), ['حدّد المتغيرين أولاً، ثم اسأل واستقبل، ثم قرّر.', 'القاعدة فيها شرطان معاً. «أو أقل» تعني أن `7` مقبولة.', 'اكتب `if (days <= 7 && verified == 1)` ثم `else`.']),
    say('حوّلت قاعدة جديدة إلى برنامج يقرّر، دون مثال جاهز.\n\nهذا هو إتقان الشروط.', 'proud'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'if-conditions' } },
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, goal, steps], index): Scene => ({ id, title, goal, steps, next: plan[index + 1]?.[0] ?? project.id })),
  project,
];

export const conditionsChallenge: Challenge = {
  id: 'conditions',
  number: 5,
  title: 'الشروط واتخاذ القرار',
  shortTitle: 'الشروط',
  description: 'كيف يغيّر البرنامج سلوكه عندما تتغير البيانات؟',
  learn: 'تكتب برنامجاً يفحص القيم ويقرّر باستخدام if وelse والمقارنات و&& و||.',
  duration: '٣٠–٤٠ دقيقة',
  icon: 'split',
  starterCode: ageShow,
  scenes,
};
