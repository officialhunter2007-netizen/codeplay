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
const shows = (pattern: string): CheckCondition => ({ type: 'output_matches_regex', pattern });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
/** طرفا عملية تبديلية بأي ترتيب. */
const pair = (a: string, op: string, b: string) => `(?:\\b${a}\\s*${op}\\s*${b}\\b|\\b${b}\\s*${op}\\s*${a}\\b)`;
const declares = (name: string, expression: string) => has(`\\bint\\s+${name}\\s*=\\s*${expression}\\s*;`);

const bookLine = declares('bookCost', pair('bookPrice', '\\*', 'books'));
const penLine = declares('penCost', pair('penPrice', '\\*', 'pens'));
const totalLine = declares('total', pair('bookCost', '\\+', 'penCost'));
const changeLine = declares('change', 'money\\s*-\\s*total\\b');

type Emotion = Extract<SceneStep, { say: string }>['emotion'];
const say = (text: string, emotion: Emotion = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (body: string, editable = true): SceneStep[] => [
  { clear_highlights: true },
  { set_code: { code: program(body), mode: 'typewriter' } },
  { set_editable: editable },
];
const task = (check: CheckCondition, hints: string[]): SceneStep => ({
  wait_for: { event: 'run', check, hints, hint_after_sec: 35 },
});
/** خطوة كتابة سطر واحد: تكتمل بمجرد كتابته، دون انتظار بقية الأسطر. */
const write = (check: CheckCondition, hints: string[]): SceneStep => ({
  wait_for: { event: 'edit', check, hints, hint_after_sec: 35 },
});
/** يفتح موضع الكتابة التالي دون أن يمس ما كتبه الطالب. */
const open = (anchor: string, comment: string): SceneStep => ({ insert_before: { anchor, text: `    // ${comment}\n\n` } });
// لا يقفز السؤال فوق الرسالة والناتج: يقرأ الطالب أولاً ثم يضغط «التالي».
const ask = (id: string): SceneStep[] => [next, { quick_check: { question_id: id } }];

const prices = 'int bookPrice = 10;\nint books = 2;';
const notebooks = `${prices}\n\n// اكتب حساب تكلفة الدفاتر هنا\n\ncout << "Books: " << bookCost << endl;\n`;
const pens = `${prices}\n\nint penPrice = 5;\nint pens = 3;\n\nint bookCost = bookPrice * books;\nint penCost = penPrice * pens;\n\n// اكتب سطر حساب الإجمالي هنا\n\ncout << "Total: " << total << endl;\n`;
const changeStarter = 'int money = 50;\nint total = 35;\n\n// احسب المبلغ المتبقي هنا\n\ncout << "Change: " << change << endl;\n';
const orderStarter = 'cout << 10 + 5 * 2 << endl;\n';

const declarations = 'int books;\nint pens;\nint money;';
const inputs = (first: string, second: string, third: string) => `cout << "Books?" << endl;\n${first}\n\ncout << "Pens?" << endl;\n${second}\n\ncout << "Money?" << endl;\n${third}\n`;
const inputStarter = `${declarations}\n\n${inputs('// استقبل عدد الدفاتر هنا', '// استقبل عدد الأقلام هنا', '// استقبل الميزانية هنا')}`;
const projectHead = `${declarations}\n\nint bookPrice = 10;\nint penPrice = 5;\n\n${inputs('cin >> books;', 'cin >> pens;', 'cin >> money;')}`;
const projectStarter = `${projectHead}\n// احسب تكلفة الدفاتر هنا\n\ncout << "Total: " << total << endl;\n\ncout << "Change: " << change << endl;\n`;
const solution = `${projectHead}\nint bookCost = books * bookPrice;\nint penCost = pens * penPrice;\n\nint total = bookCost + penCost;\nint change = money - total;\n\ncout << "Total: " << total << endl;\ncout << "Change: " << change << endl;\n`;

/** يعيد تشغيل حل الطالب بطلبات لم يرها ويقارنه بالحل المرجعي. */
const behaves: CheckCondition = {
  type: 'behaves_like',
  referenceCode: program(solution),
  tests: [{ input: '1\n4\n40\n', hidden: true }, { input: '3\n2\n100\n', hidden: true }],
};

/** سطر قراءة مباشرة بعد سؤاله. */
const reads = (prompt: string, name: string) => `"${prompt}"[^;]*;\\s*cin\\s*>>\\s*${name}\\s*;`;

const plan: Array<[id: string, title: string, goal: string, steps: SceneStep[]]> = [
  ['welcome', 'برنامج حساب مشتريات المكتبة', 'أن تعرف البرنامج الذي ستبنيه والنتيجة التي ستصل إليها.', [
    ...show('', false),
    say("سنبني برنامجاً لمكتبة.\n\nالدفتر بـ 10، والقلم بـ 5.\n\nالبرنامج سيحسب **الإجمالي** و**الباقي** للزبون.\n\n| البيان | القيمة |\n|---|---|\n| الدفاتر | 2 |\n| الأقلام | 3 |\n| المبلغ مع الزبون | 50 |\n| الإجمالي | 35 |\n| الباقي | 15 |", 'welcome'),
    next,
  ]],
  ['lib-notebooks', 'حساب تكلفة الدفاتر', 'حساب ثمن عدة قطع بالضرب *.', [
    ...show(notebooks),
    say("الدفتر بـ 10، والزبون يريد دفترين.\n\nبدل `10 + 10` نستخدم الضرب، ورمزه `*`.\n\n- `bookPrice`: سعر الدفتر\n- `books`: عدد الدفاتر\n\n**المهمة:** احسب التكلفة في متغير اسمه `bookCost`، ثم اضغط **تشغيل**."),
    task(all(ran, bookLine, shows('Books:\\s*20\\b')), ['نريد حساب تكلفة جميع الدفاتر، وليس سعر دفتر واحد.', 'استخدم سعر الدفتر وعدد الدفاتر في عملية ضرب.', 'السطر المطلوب هو `int bookCost = bookPrice * books;`.']),
    say("غيّر `books` إلى 3 فقط.\n\nتوقّع النتيجة، ثم اضغط **تشغيل**."),
    task(all(ran, has('\\bbooks\\s*=\\s*3\\s*;'), bookLine, shows('Books:\\s*30\\b')), ['غيّر العدد الذي في `books` فقط.', 'أبقِ سطر الحساب كما هو.', 'اكتب `int books = 3;`.']),
    ...ask('lib-mul'),
    next,
  ]],
  ['lib-pens', 'إضافة تكلفة الأقلام', 'إضافة تكلفة صنف إلى آخر بالجمع +.', [
    ...show(pens),
    say("تكلفة الدفاتر 20.\n\nالقلم بـ 5، والزبون يريد 3 أقلام.\n\nالآن نجمع تكلفة الدفاتر مع تكلفة الأقلام."),
    next,
    say("- `bookCost`: تكلفة الدفاتر\n- `penCost`: تكلفة الأقلام\n\n**المهمة:** اجمعهما في متغير اسمه `total`، ثم اضغط **تشغيل**."),
    task(all(ran, totalLine, shows('Total:\\s*35\\b')), ['تكلفة الدفاتر موجودة في `bookCost`.', 'تكلفة الأقلام موجودة في `penCost`.', 'اجمع المتغيرين باستخدام `+`.']),
    say("غيّر `pens` إلى 4 فقط.\n\nتوقّع النتيجة، ثم اضغط **تشغيل**."),
    task(all(ran, has('\\bpens\\s*=\\s*4\\s*;'), totalLine, shows('Total:\\s*40\\b')), ['غيّر العدد الذي في `pens` فقط.', 'أبقِ سطر الإجمالي كما هو.', 'اكتب `int pens = 4;`.']),
    next,
  ]],
  ['lib-remaining', 'حساب المبلغ المتبقي', 'معرفة ما بقي من الميزانية بالطرح -.', [
    ...show(changeStarter),
    say("مع الزبون 50، ومشترياته 35.\n\nالباقي = ما معه ناقص ما اشتراه.\n\n**المهمة:** احسبه في متغير اسمه `change`، ثم اضغط **تشغيل**."),
    task(all(ran, changeLine, shows('Change:\\s*15\\b')), ['المتبقي هو الميزانية بعد دفع ثمن المشتريات.', 'نحتاج إلى عملية طرح.', 'ابدأ بـ `money` ثم اطرح منه `total`.']),
    say("غيّر `money` إلى 40 فقط.\n\nثم اضغط **تشغيل**."),
    task(all(ran, has('\\bmoney\\s*=\\s*40\\s*;'), has('\\btotal\\s*=\\s*35\\s*;'), changeLine, shows('Change:\\s*5\\b')), ['غيّر قيمة `money` فقط.', 'أبقِ `total` كما هو.', 'اكتب `int money = 40;`.']),
    next,
  ]],
  ['lib-order', 'عندما تجتمع عمليتان في حساب واحد', 'ترتيب العمليات واستخدام الأقواس.', [
    ...show(orderStarter),
    say("مجموعة فيها دفتر بـ 10 وقلم بـ 5.\n\nالزبون يريد مجموعتين.\n\n**المهمة:** شغّل البرنامج دون تعديل."),
    task(all(ran, has('10\\s*\\+\\s*5\\s*\\*\\s*2'), shows('^\\s*20\\s*$')), ['اضغط تشغيل دون تعديل.']),
    say("ظهر 20، لكن الصحيح 30.\n\nالكمبيوتر يضرب أولاً: `5 * 2`، ثم يضيف 10.", 'thinking'),
    next,
    say("**سعر المجموعة الواحدة**\n\n```\n10 + 5 = 15\n```\n\n**سعر مجموعتين**\n\n```\n15 × 2 = 30\n```"),
    next,
    say("القوسان `()` يُحسب ما بداخلهما أولاً.\n\n**المهمة:** اجعل السطر هكذا:\n\n```cpp\ncout << (10 + 5) * 2 << endl;\n```\n\nثم اضغط **تشغيل**."),
    task(all(ran, has('\\(\\s*10\\s*\\+\\s*5\\s*\\)\\s*\\*\\s*2'), shows('^\\s*30\\s*$')), ['نريد أن يحسب البرنامج `10 + 5` أولاً.', 'ضع قوساً قبل العدد 10، وقوساً بعد العدد 5.', 'يجب أن يكون السطر `(10 + 5) * 2`.']),
    ...ask('lib-parens'),
    next,
  ]],
  ['lib-input', 'استقبال بيانات الزبون', 'استقبال عدد الدفاتر والأقلام والميزانية باستعمال cin.', [
    ...show(inputStarter),
    say("لا نعرف طلب الزبون مسبقاً، لذلك نسأله.\n\n**المهمة:** اكتب `cin` مكان كل تعليق.\n\nثم شغّل وأدخل: `2` ثم `3` ثم `50`."),
    task(all(ran, has(reads('Books\\?', 'books')), has(reads('Pens\\?', 'pens')), has(reads('Money\\?', 'money'))), ['لكل سؤال تعليمة `cin` تحته مباشرة.', 'احفظ كل قيمة في المتغير الذي يسأل عنه السطر الذي قبلها.', 'الأسطر بالترتيب: `cin >> books;` ثم `cin >> pens;` ثم `cin >> money;`.']),
    say("ممتاز! برنامجك يستقبل أي طلب.\n\nبقي أن نضيف الحسابات.", 'proud'),
    next,
  ]],
  ['lib-project', 'أكمل برنامج المكتبة', 'المشروع: استخدام العمليات التي تعلمتها داخل برنامج واحد متكامل.', [
    ...show(projectStarter),
    say("الآن نجمع كل ما تعلمته، سطراً بعد سطر.\n\n**الخطوة 1:** احسب تكلفة الدفاتر في `bookCost`."),
    write(bookLine, ['تكلفة الدفاتر تساوي سعر الدفتر مضروباً في عدد الدفاتر.', 'تكلفة الصنف تحتاج إلى السعر والعدد.', 'السطر المطلوب: `int bookCost = books * bookPrice;`.']),
    open('cout << "Total: "', 'احسب تكلفة الأقلام هنا'),
    say("**الخطوة 2:** احسب تكلفة الأقلام في `penCost`."),
    write(all(bookLine, penLine), ['راجع ما الذي تريد حسابه في هذه الخطوة: تكلفة صنف، أم إجمالي، أم متبقٍ؟', 'تكلفة الصنف تحتاج إلى السعر والعدد.', 'السطر المطلوب: `int penCost = pens * penPrice;`.']),
    open('cout << "Total: "', 'احسب إجمالي المشتريات هنا'),
    say("**الخطوة 3:** احسب الإجمالي في `total`."),
    write(all(bookLine, penLine, totalLine), ['راجع ما الذي تريد حسابه في هذه الخطوة: تكلفة صنف، أم إجمالي، أم متبقٍ؟', 'الإجمالي يحتاج إلى جمع التكاليف.', 'السطر المطلوب: `int total = bookCost + penCost;`.']),
    open('cout << "Change: "', 'احسب المبلغ المتبقي هنا'),
    say("**الخطوة 4:** احسب الباقي في `change`."),
    write(all(bookLine, penLine, totalLine, changeLine), ['راجع ما الذي تريد حسابه في هذه الخطوة: تكلفة صنف، أم إجمالي، أم متبقٍ؟', 'المتبقي يحتاج إلى طرح الإجمالي من الميزانية.', 'السطر المطلوب: `int change = money - total;`.']),
    say("اكتملت الأسطر.\n\nاضغط **تشغيل**، وأدخل: `2` ثم `3` ثم `50`."),
    task(all(ran, bookLine, penLine, totalLine, changeLine, behaves), ['راجع ما الذي تريد حسابه: تكلفة صنف، أم إجمالي، أم متبقٍ؟', 'تكلفة الصنف تحتاج إلى السعر والعدد. والإجمالي يحتاج إلى جمع التكاليف. والمتبقي يحتاج إلى طرح الإجمالي من الميزانية.', 'أدخل ثلاثة أعداد بالترتيب: الدفاتر ثم الأقلام ثم الميزانية.']),
    next,
  ]],
  ['lib-test', 'اختبر البرنامج بطلب جديد', 'التأكد أن برنامجك يحسب اعتماداً على المدخلات.', [
    ...show(solution, false),
    say("لنجرّب طلباً جديداً دون تعديل الكود.\n\n| الإدخال | القيمة |\n|---|---|\n| الدفاتر | 1 |\n| الأقلام | 4 |\n| المبلغ | 40 |"),
    ...ask('lib-predict'),
    say("اضغط **تشغيل**، وأدخل: `1` ثم `4` ثم `40`."),
    task(all(ran, shows('Total:\\s*30\\b'), shows('Change:\\s*10\\b'), behaves), ['لا تغيّر الكود.', 'أدخل القيم بالترتيب الذي يسأل عنه البرنامج.', 'أدخل `1` ثم `4` ثم `40`.']),
    ...ask('lib-why'),
    { set_editable: false },
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'math-operators' } },
    { mark_concept_learned: { concept_id: 'cafe-invoice' } },
    next,
    { complete_challenge: true },
  ]],
];

const scenes: Scene[] = plan.map(([id, title, goal, steps], index): Scene => ({ id, title, goal, steps, next: plan[index + 1]?.[0] }));

export const mathChallenge: Challenge = {
  id: 'math',
  number: 4,
  title: 'برنامج حساب مشتريات المكتبة',
  shortTitle: 'العمليات',
  description: 'برنامج يحسب مشتريات زبون المكتبة والمبلغ المتبقي من ميزانيته.',
  learn: 'ستستعمل الضرب * والجمع + والطرح - والأقواس ()، وتعيد استخدام cin.',
  duration: '١٥–٢٠ دقيقة',
  icon: 'calculator',
  starterCode: program(''),
  scenes,
};
