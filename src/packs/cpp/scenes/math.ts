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
// لا يقفز السؤال فوق الرسالة والناتج: يقرأ الطالب أولاً ثم يضغط «التالي».
const ask = (...ids: string[]): SceneStep[] => [next, ...ids.map((question_id): SceneStep => ({ quick_check: { question_id } }))];

const countsBody = (first: string, second: string) => `int coffeeCount;\nint cakeCount;\n\ncout << "How many coffees?" << endl;\n${first}\n\ncout << "How many cakes?" << endl;\n${second}\n\ncout << "Coffee: " << coffeeCount << endl;\ncout << "Cake: " << cakeCount << endl;`;
const subtotalBody = (calc: string) => `int coffeeCount;\nint cakeCount;\n\ncin >> coffeeCount;\ncin >> cakeCount;\n\n${calc}\n\ncout << "Subtotal: " << subtotal << endl;`;
const subtotalCalc = `int coffeeTotal = coffeeCount * 20;\nint cakeTotal = cakeCount * 35;\n\nint subtotal = coffeeTotal + cakeTotal;`;
const invoiceBody = (discountPart: string) => `int coffeeCount;\nint cakeCount;\nint discount;\n\ncout << "How many coffees?" << endl;\ncin >> coffeeCount;\n\ncout << "How many cakes?" << endl;\ncin >> cakeCount;\n\n${subtotalCalc}\n\ncout << "Subtotal: " << subtotal << endl;\n\n${discountPart}`;
const discountPart = `cout << "Enter discount:" << endl;\ncin >> discount;\n\nint finalTotal = subtotal - discount;\n\ncout << "Final total: " << finalTotal << endl;`;
const shareBody = (type: string) => `int bill = 110;\nint people = 4;\n\n${type} share = bill / people;\nint left = 110 % 4;\n\ncout << share << endl;\ncout << left << endl;`;
const readDiscount = has('\\bcin\\s*>>\\s*discount\\b');
const invoiceHead = 'How many coffees?\nHow many cakes?\n';
const introCode = '';

const showcaseCode = program(`int coffee;
int cake;
int discount;

cout << "===== Code Cafe =====" << endl;
cout << "Coffee price: 20" << endl;
cout << "Cake price: 35" << endl;

cout << "How many coffees?" << endl;
cin >> coffee;
cout << "How many cakes?" << endl;
cin >> cake;
cout << "Enter discount:" << endl;
cin >> discount;

int subtotal = coffee * 20 + cake * 35;

cout << "---------------------" << endl;
cout << "Subtotal: " << subtotal << endl;
cout << "Final total: " << subtotal - discount << endl;`);

const plan: Array<[id: string, title: string, goal: string, steps: SceneStep[]]> = [
  ['welcome', 'جرّب البرنامج الذي ستبنيه', 'تجربة برنامج فاتورة حقيقي.', [
    ...show('', false),
    { reference_output: { label: 'برنامج مقهى Code Cafe', code: showcaseCode, stdin: '2\n1\n5\n', terminal: true } },
    say("أنت الآن **بائع في مقهى**:\n- القهوة الواحدة سعرها **20**.\n- الكيكة الواحدة سعرها **35**.\n\nالزبون طلب **قهوتين وكيكة واحدة**، وله **خصم 5** (أي ننقص 5 من المبلغ).\n\nفي **اللوحة الذهبية** برنامج جاهز. لا تلمس الكود، واكتب فيها:\n1. `2` ثم Enter (عدد القهوة).\n2. `1` ثم Enter (عدد الكيك).\n3. `5` ثم Enter (الخصم).", 'welcome'),
    next,
    say("البرنامج حسب هكذا:\n- القهوة: 2 × 20 = 40\n- الكيكة: 1 × 35 = 35\n- المجموع `Subtotal`: 40 + 35 = **75**\n- بعد الخصم `Final total`: 75 − 5 = **70**\n\n**دورك:** زبون طلب **3 قهوات** (الواحدة 20) و**كيكتين** (الواحدة 35)، وخصمه **10**. كم يدفع؟\n\nاحسب أولاً، ثم اضغط زر **إعادة التشغيل** أعلى اللوحة الذهبية، واكتب `3` ثم `2` ثم `10` وقارن.", 'thinking'),
    next,
    say("الجواب **120**: (3 × 20) + (2 × 35) − 10.\n\n**في نهاية هذا الدرس ستكتب بنفسك برنامجاً يقوم بهذه الحسابات.** نتعلم الجمع والضرب والأقواس والطرح والقسمة، ثم نبني الفاتورة.", 'happy'),
    next,
  ]],
  ['m-add', 'الخطوة 1 من 9: الجمع', 'جمع سعرين باستخدام +.', [
    ...show('cout << 20 + 5 << endl;'),
    say("**لماذا؟** الفاتورة تجمع أسعار ما اشتراه الزبون.\n\nعلامة الجمع هي `+`. السطر `cout << 20 + 5 << endl;` يجمع 20 و5 ثم يعرض المجموع.\n\n**افعل:** اضغط **تشغيل** دون تغيير شيء.\n**سيظهر:** `25`."),
    task(all(ran, prints('25\n')), ['اضغط زر تشغيل فقط.', 'لا تغيّر الكود.', 'السطر هو `cout << 20 + 5 << endl;`.']),
    say("ظهرت `25`: الكمبيوتر حسبها بنفسه.\n\n**افعل:** في السطر نفسه امسح `5` واكتب `8`، \n\n**توقّع أولاً:** ما العدد الذي سيظهر؟ ثم اضغط **تشغيل** وقارن."),
    task(all(ran, has(pair('20', '\\+', '8')), prints('28\n'), fresh('cout << 20 + 8 << endl;', ['20', '30'])), ['غيّر العدد 5 فقط.', 'أبقِ علامة `+` ولا تكتب الناتج بنفسك.', 'اجعل السطر `cout << 20 + 8 << endl;`.']),
    say("أنت الآن تعرف كيف **تجمع**. التالي: ماذا لو اشترى الزبون عدة قطع من الصنف نفسه؟", 'proud'),
    ...ask('m-add-check'),
    next,
  ]],
  ['m-multiply', 'الخطوة 2 من 9: الضرب', 'حساب ثمن عدة قطع.', [
    ...show('int price = 20;\nint quantity = 3;\n\nint total = price * quantity;\n\ncout << total << endl;'),
    say("**لماذا؟** إذا طلب الزبون 3 قهوات، نحسب ثمنها بالضرب.\n\nاقرأ الكود:\n- `price` سعر القطعة: 20.\n- `quantity` عدد القطع: 3.\n- `total` الثمن: السعر ضرب العدد. علامة الضرب هي `*`.\n\n**افعل:** اضغط **تشغيل**.\n**سيظهر:** `60`."),
    task(all(ran, prints('60\n')), ['اضغط زر تشغيل فقط.', 'لا تغيّر الكود.', 'السطر هو `int total = price * quantity;`.']),
    say("الآن صار العدد 4 قهوات.\n\n**افعل:** في السطر `int quantity = 3;` امسح `3` واكتب `4`، \n\n**توقّع أولاً:** ما العدد الذي سيظهر؟ ثم اضغط **تشغيل** وقارن."),
    task(all(ran, has('\\bquantity\\s*=\\s*4\\b'), has(pair('price', '\\*', 'quantity')), prints('80\n'), fresh('int price = 20;\nint quantity = 4;\nint total = price * quantity;\ncout << total << endl;', ['4', '7'])), ['غيّر العدد الذي في `quantity` فقط.', 'أبقِ سطر الضرب كما هو.', 'اكتب `int quantity = 4;`.']),
    say("غيّرت العدد فقط، والكمبيوتر حسب الثمن الجديد.", 'proud'),
    ...ask('m-mul-check'),
    next,
  ]],
  ['m-parens', 'الخطوة 3 من 9: ما الذي يُحسب أولاً؟', 'ترتيب العمليات والأقواس.', [
    ...show('cout << 20 + 35 * 2 << endl;'),
    say("**لماذا؟** في الفاتورة جمع وضرب معاً، والترتيب يغير النتيجة.\n\nنريد ثمن **وجبتين**، والوجبة قهوة بـ 20 وكيكة بـ 35. الصحيح 110.\n\n**افعل:** اضغط **تشغيل**.\n**سيظهر:** `90`، وهو خطأ. سأشرح السبب بعدها."),
    task(all(ran, prints('90\n')), ['اضغط تشغيل دون تعديل.', 'نريد رؤية المشكلة أولاً.', 'السطر هو `cout << 20 + 35 * 2 << endl;`.']),
    say("الكمبيوتر **يضرب قبل أن يجمع**: حسب `35 * 2` = 70، ثم `20 + 70` = 90.\n\nلنجمع أولاً نضع الجمع بين قوسين، فما بين القوسين يُحسب أولاً.\n\n**افعل:** أضف قوسين في السطر 5:\n- `(` على **يسار** العدد `20`.\n- `)` على **يمين** العدد `35`.\n\nليصير السطر هكذا تماماً:\n\n```cpp\ncout << (20 + 35) * 2 << endl;\n```\n\nثم اضغط **تشغيل**. **سيظهر:** `110`."),
    task(all(ran, has(`\\(\\s*${pair('20', '\\+', '35')}\\s*\\)`), prints('110\n')), ['القوسان حول عملية الجمع.', 'أبقِ `* 2` خارج القوسين.', 'اكتب `cout << (20 + 35) * 2 << endl;`.']),
    say("صار الجمع أولاً: 55، ثم الضرب: 110.", 'proud'),
    ...ask('m-parens-check'),
    next,
  ]],
  ['m-subtract', 'الخطوة 4 من 9: الطرح', 'طرح المدفوع من المبلغ.', [
    ...show('int money = 100;\nint paid = 65;\n\nint remaining = money - paid;\n\ncout << remaining << endl;'),
    say("**لماذا؟** الخصم في الفاتورة عملية طرح. نتدرب عليه بمثال.\n\nمعك 100 (`money`) ودفعت 65 (`paid`). الباقي `remaining` هو `money - paid`: ما كان معك ناقص ما دفعته.\n\n**افعل:** اضغط **تشغيل**.\n**سيظهر:** `35`."),
    task(all(ran, prints('35\n')), ['اضغط تشغيل فقط.', 'لا تغيّر الكود.', 'السطر هو `int remaining = money - paid;`.']),
    say("**افعل:** دفعت الآن 72. في السطر `int paid = 65;` امسح `65` واكتب `72`.\n\n**توقّع أولاً:** ما العدد الذي سيظهر؟ ثم اضغط **تشغيل** وقارن."),
    task(all(ran, has('\\bpaid\\s*=\\s*72\\b'), has('\\bmoney\\s*-\\s*paid\\b'), prints('28\n'), fresh('int money = 100;\nint paid = 72;\nint remaining = money - paid;\ncout << remaining << endl;', ['100', '150'], ['72', '40'])), ['غيّر قيمة `paid` فقط.', 'أبقِ `money - paid`.', 'اكتب `int paid = 72;`.']),
    say("أحسنت! انظر إلى الناتج: ظهر `28`، وهو ما بقي من 100 بعد دفع 72.", 'proud'),
    ...ask('m-sub-order'),
    next,
  ]],
  ['m-int-division', 'الخطوة 5 من 9: القسمة والباقي', 'تقسيم الفاتورة على الأصدقاء.', [
    ...show(shareBody('int')),
    say("**لماذا؟** أحياناً يقسم الأصدقاء الفاتورة بينهم.\n\nالفاتورة 110 وعددهم 4:\n- `/` علامة القسمة: نصيب كل شخص.\n- `%` تعطي **الباقي** الذي لم يتوزع (ليست نسبة مئوية).\n\n**افعل:** اضغط **تشغيل**.\n**سيظهر:** `27` ثم `2`."),
    task(all(ran, prints('27\n2\n')), ['اضغط تشغيل فقط.', 'لا تغيّر الكود.', 'السطر الأول من الناتج هو النصيب، والثاني هو الباقي.']),
    say("كل شخص يدفع 27، ويبقى 2، لأن `27 * 4` = 108.\n\nالنصيب الدقيق 27.5، لكن قسمة `int` على `int` **تحذف** ما بعد الفاصلة.\n\n**افعل:** غيّر سطرين فقط:\n- `int bill = 110;` يصبح `double bill = 110;`\n- `int share` يصبح `double share`\n\nثم اضغط **تشغيل**. **سيظهر:** `27.5` ثم `2`."),
    task(all(ran, prints('27.5\n2\n'), has('\\bdouble\\s+bill\\b'), has('\\bdouble\\s+share\\b')), ['`double` يحفظ العدد ذا الفاصلة.', 'غيّر كلمة `int` قبل `bill` وقبل `share` فقط.', 'اكتب `double bill = 110;` و`double share = bill / people;`.']),
    say("انتهى التدريب على الحساب. الآن **نبني الفاتورة** بما تعلمته.", 'proud'),
    ...ask('m-nine-half', 'm-mod-check'),
    next,
  ]],
  ['m-cafe', 'الخطوة 6 من 9: مشروع الفاتورة، استقبال الطلب', 'استقبال عدد القهوة وعدد الكيك.', [
    ...show(countsBody('// استقبل عدد القهوة', '// استقبل عدد الكيك')),
    say("**لماذا؟** لا نعرف مسبقاً ماذا سيطلب الزبون، فنسأله، كما تعلمت في درس الإدخال.\n\n**افعل:**\n- اضغط المربع **استقبل عدد القهوة** واكتب `cin >> coffeeCount;`\n- اضغط المربع **استقبل عدد الكيك** واكتب `cin >> cakeCount;`\n\n(يختفي المربع وحده عندما تبدأ الكتابة.)\n\nاضغط **تشغيل**، ثم اكتب `2` واضغط Enter، ثم `1` واضغط Enter.\n**سيظهر:** `Coffee: 2` و`Cake: 1`."),
    task(all(ran, has('\\bcin\\s*>>\\s*coffeeCount\\b[\\s\\S]*\\bcakeCount\\b'), has('\\bcin\\s*>>[^;]*\\bcakeCount\\b'), prints(`${invoiceHead}Coffee: 2\nCake: 1\n`), withInputs(countsBody('cin >> coffeeCount;', 'cin >> cakeCount;'), '1\n2\n')), ['القهوة أولاً ثم الكيك.', 'لكل متغير أمر `cin` خاص به.', 'اكتب `cin >> coffeeCount;` ثم لاحقاً `cin >> cakeCount;`.']),
    say("برنامجك يعرف الآن طلب الزبون. بقي أن يحسب ثمنه.", 'proud'),
    ...ask('m-first-value'),
    next,
  ]],
  ['m-subtotal', 'الخطوة 7 من 9: مشروع الفاتورة، المجموع', 'حساب ثمن الطلب.', [
    ...show(subtotalBody('// أكمل الحساب هنا')),
    say("**لماذا؟** نحسب ثمن كل صنف بالضرب (الخطوة 2)، ثم نجمع الثمنين (الخطوة 1).\n\nالقهوة بـ 20 والكيكة بـ 35.\n\n**افعل:** اضغط المربع **اكتب سطرك هنا** واكتب فيه:\n\n1. `int coffeeTotal =` عدد القهوة ضرب 20.\n2. `int cakeTotal =` عدد الكيك ضرب 35.\n3. `int subtotal =` ثمن القهوة زائد ثمن الكيك.\n\nأنهِ كل سطر بـ `;`. اضغط **تشغيل**، ثم اكتب `2` وEnter، ثم `1` وEnter. لن تظهر أسئلة هنا.\n**سيظهر:** `Subtotal: 75`."),
    task(all(ran, has(`\\bcoffeeTotal\\s*=\\s*${pair('coffeeCount', '\\*', '20')}`), has(`\\bcakeTotal\\s*=\\s*${pair('cakeCount', '\\*', '35')}`), has(`\\bsubtotal\\s*=\\s*${pair('coffeeTotal', '\\+', 'cakeTotal')}`), prints('Subtotal: 75\n'), withInputs(subtotalBody(subtotalCalc), '1\n2\n')), ['احسب ثمن كل صنف وحده أولاً.', 'ثمن الصنف = `coffeeCount` أو `cakeCount` ضرب سعره.', 'اكتب `int coffeeTotal = coffeeCount * 20;` ثم `int cakeTotal = cakeCount * 35;` ثم `int subtotal = coffeeTotal + cakeTotal;`.']),
    say("`75` = قهوتان (40) + كيكة (35). بقي الخصم.", 'proud'),
    next,
  ]],
  ['m-discount', 'الخطوة 8 من 9: مشروع الفاتورة، الخصم', 'طرح الخصم من المجموع.', [
    ...show(invoiceBody('// اكتب جزء الخصم هنا')),
    say("**لماذا؟** الزبون يدفع المجموع ناقص الخصم، وهو الطرح من الخطوة 4.\n\n**افعل:** اضغط المربع **اكتب سطرك هنا** واكتب أربعة أسطر:\n\n1. `cout << \"Enter discount:\" << endl;`\n2. `cin >> discount;`\n3. **هذا السطر لك:** أنشئ `int` اسمه `finalTotal` يحسب ما يدفعه الزبون من `subtotal` و`discount`.\n4. `cout << \"Final total: \" << finalTotal << endl;`\n\nاضغط **تشغيل**، ثم أدخل `2` (قهوة بـ 20) ثم `1` (كيكة بـ 35) ثم `5` (الخصم)، وEnter بعد كل عدد.\n**سيظهر في النهاية:** `Final total: 70`."),
    task(all(ran, readDiscount, has('\\bfinalTotal\\s*=\\s*subtotal\\s*-\\s*discount\\b'), prints(`${invoiceHead}Subtotal: 75\nEnter discount:\nFinal total: 70\n`), withInputs(invoiceBody(discountPart), '1\n2\n10\n')), ['اكتب الأسطر الأربعة بالترتيب.', 'انتبه للفاصلة المنقوطة وعلامات التنصيص.', 'السطر الثالث هو `int finalTotal = subtotal - discount;`.']),
    say("**اكتملت فاتورتك!** 75 ناقص 5 يساوي 70.", 'proud'),
    ...ask('m-final-80'),
    next,
  ]],
  ['m-verify', 'الخطوة 9 من 9: مشروع الفاتورة، الاختبار', 'التأكد من صحة الفاتورة بأعداد جديدة.', [
    ...show(invoiceBody(discountPart), false),
    say("**لماذا؟** نجاح التشغيل مرة لا يكفي، فقد يعمل البرنامج ويعطي رقماً خاطئاً.\n\nسنجرب طلباً جديداً دون تغيير الكود: قهوة `1` (الواحدة 20)، كيك `2` (الواحدة 35)، خصم `10`. أجب عن السؤالين أولاً."),
    ...ask('m-predict-sub', 'm-predict-final'),
    say("**افعل:** اضغط **تشغيل**، ثم أدخل `1` ثم `2` ثم `10`.\n**سيظهر:** `Subtotal: 90` ثم `Final total: 80`."),
    task(all(ran, prints(`${invoiceHead}Subtotal: 90\nEnter discount:\nFinal total: 80\n`), withInputs(invoiceBody(discountPart), '1\n2\n10\n', '3\n0\n5\n')), ['لا تغيّر الكود.', 'أدخل الأعداد بالترتيب الذي يسأل عنه البرنامج.', 'أدخل `1` ثم `2` ثم `10`.']),
    say("النتيجة مطابقة لحسابك، فالفاتورة صحيحة.", 'proud'),
    next,
  ]],
  ['m-reward', 'بنيت فاتورة مقهى', 'ختام التحدي.', [
    { set_editable: false },
    { clear_highlights: true },
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'math-operators' } },
    { mark_concept_learned: { concept_id: 'cafe-invoice' } },
    say("وصلت إلى الهدف الذي رأيته في البداية: برنامج يستقبل الطلب، ويحسب المجموع، ويطرح الخصم.", 'proud'),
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
  learn: 'ستستعمل + و- و* و/ و% والأقواس، وتبني برنامج فاتورة.',
  duration: '٢٠–٣٠ دقيقة',
  icon: 'calculator',
  starterCode: program(introCode),
  scenes,
};
