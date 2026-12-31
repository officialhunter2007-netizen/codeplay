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

const notebookLine = declares('notebookTotal', pair('notebookPrice', '\\*', 'notebookCount'));
const penLine = declares('penTotal', pair('penPrice', '\\*', 'penCount'));
const totalLine = declares('total', pair('notebookTotal', '\\+', 'penTotal'));
const remainingLine = declares('remaining', 'budget\\s*-\\s*total\\b');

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

const prices = 'int notebookPrice = 10;\nint notebookCount = 2;';
const notebooks = `${prices}\n\n// اكتب حساب تكلفة الدفاتر هنا\n\ncout << "Notebooks total: " << notebookTotal << endl;\n`;
const pens = `${prices}\n\nint penPrice = 5;\nint penCount = 3;\n\nint notebookTotal = notebookPrice * notebookCount;\nint penTotal = penPrice * penCount;\n\n// اكتب سطر حساب الإجمالي هنا\n\ncout << "Total: " << total << endl;\n`;
const remainingStarter = 'int budget = 50;\nint total = 35;\n\n// احسب المبلغ المتبقي هنا\n\ncout << "Remaining: " << remaining << endl;\n';
const orderStarter = 'cout << 10 + 5 * 2 << endl;\n';

const declarations = 'int notebookCount;\nint penCount;\nint budget;';
const inputs = (first: string, second: string, third: string) => `cout << "Notebook count:" << endl;\n${first}\n\ncout << "Pen count:" << endl;\n${second}\n\ncout << "Budget:" << endl;\n${third}\n`;
const inputStarter = `${declarations}\n\n${inputs('// استقبل عدد الدفاتر هنا', '// استقبل عدد الأقلام هنا', '// استقبل الميزانية هنا')}`;
const projectHead = `${declarations}\n\nint notebookPrice = 10;\nint penPrice = 5;\n\n${inputs('cin >> notebookCount;', 'cin >> penCount;', 'cin >> budget;')}`;
const projectStarter = `${projectHead}\n// احسب تكلفة الدفاتر هنا\n\ncout << "Total: " << total << endl;\n\ncout << "Remaining: " << remaining << endl;\n`;
const solution = `${projectHead}\nint notebookTotal = notebookCount * notebookPrice;\nint penTotal = penCount * penPrice;\n\nint total = notebookTotal + penTotal;\nint remaining = budget - total;\n\ncout << "Total: " << total << endl;\ncout << "Remaining: " << remaining << endl;\n`;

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
    say("اليوم سننشئ برنامجاً بسيطاً لمكتبة يحسب تكلفة مشتريات الزبون.\n\nسعر الدفتر الواحد 10، وسعر القلم الواحد 5. سيدخل البائع عدد الدفاتر والأقلام، وسيحسب البرنامج تكلفة كل نوع، ثم إجمالي المشتريات، وبعدها المبلغ المتبقي من ميزانية الزبون.\n\n**بيانات طلب تجريبي:**\n\n| البيان | القيمة |\n|---|---|\n| عدد الدفاتر | 2 |\n| عدد الأقلام | 3 |\n| ميزانية الزبون | 50 |\n\n**النتيجة التي نريد الوصول إليها:**\n\n| البيان | القيمة |\n|---|---|\n| إجمالي المشتريات | 35 |\n| المبلغ المتبقي | 15 |", 'welcome'),
    next,
  ]],
  ['lib-notebooks', 'حساب تكلفة الدفاتر', 'حساب ثمن عدة قطع بالضرب *.', [
    ...show(notebooks),
    say("سعر الدفتر الواحد 10، والزبون يريد دفترين. يمكن حساب التكلفة بجمع 10 مرتين، أي `10 + 10`، فتكون 20.\n\nبدلاً من تكرار الجمع، نستطيع استخدام الضرب. في C++ نكتب علامة الضرب هكذا: `*`.\n\n**المهمة:** استبدل التعليق بسطر واحد يحفظ تكلفة الدفاتر في متغير اسمه `notebookTotal`، ثم اضغط **تشغيل**."),
    task(all(ran, notebookLine, shows('Notebooks total:\\s*20\\b')), ['نريد حساب تكلفة جميع الدفاتر، وليس سعر دفتر واحد.', 'استخدم سعر الدفتر وعدد الدفاتر في عملية ضرب.', 'السطر المطلوب هو `int notebookTotal = notebookPrice * notebookCount;`.']),
    say("الآن غيّر عدد الدفاتر من 2 إلى 3، ولا تغيّر سطر الحساب. توقّع النتيجة ثم شغّل البرنامج."),
    task(all(ran, has('\\bnotebookCount\\s*=\\s*3\\s*;'), notebookLine, shows('Notebooks total:\\s*30\\b')), ['غيّر العدد الذي في `notebookCount` فقط.', 'أبقِ سطر الحساب كما هو.', 'اكتب `int notebookCount = 3;`.']),
    ...ask('lib-mul'),
    next,
  ]],
  ['lib-pens', 'إضافة تكلفة الأقلام', 'إضافة تكلفة صنف إلى آخر بالجمع +.', [
    ...show(pens),
    say("تكلفة الدفاتر 20، وسعر القلم الواحد 5، والزبون اشترى 3 أقلام.\n\nسنحسب تكلفة الأقلام بالضرب أولاً، ثم نجمع تكلفة الأقلام وتكلفة الدفاتر لنحصل على إجمالي المشتريات."),
    next,
    say("- `notebookTotal` يحتوي تكلفة الدفاتر.\n- `penTotal` يحتوي تكلفة الأقلام.\n- نريد جمع هاتين القيمتين، لا جمع أسعار القطع أو أعدادها.\n\n**المهمة:** اكتب تعليمة تحفظ مجموع تكلفة الدفاتر والأقلام داخل متغير اسمه `total`، ثم اضغط **تشغيل**."),
    task(all(ran, totalLine, shows('Total:\\s*35\\b')), ['تكلفة الدفاتر موجودة في `notebookTotal`.', 'تكلفة الأقلام موجودة في `penTotal`.', 'اجمع المتغيرين باستخدام `+`.']),
    say("**تجربة إضافية:** غيّر عدد الأقلام من 3 إلى 4 فقط، ثم توقّع النتيجة وشغّل البرنامج."),
    task(all(ran, has('\\bpenCount\\s*=\\s*4\\s*;'), totalLine, shows('Total:\\s*40\\b')), ['غيّر العدد الذي في `penCount` فقط.', 'أبقِ سطر الإجمالي كما هو.', 'اكتب `int penCount = 4;`.']),
    next,
  ]],
  ['lib-remaining', 'حساب المبلغ المتبقي', 'معرفة ما بقي من الميزانية بالطرح -.', [
    ...show(remainingStarter),
    say("أصبح لدينا إجمالي المشتريات، وهو 35، وميزانية الزبون، وهي 50.\n\nلمعرفة المبلغ المتبقي، نطرح تكلفة المشتريات من الميزانية. لاحظ أننا نبدأ بالمبلغ الذي كان مع الزبون، ثم نطرح منه ما أنفقه.\n\n**المهمة:** أنشئ متغيراً باسم `remaining` يحفظ ناتج طرح `total` من `budget`، ثم اضغط **تشغيل**."),
    task(all(ran, remainingLine, shows('Remaining:\\s*15\\b')), ['المتبقي هو الميزانية بعد دفع ثمن المشتريات.', 'نحتاج إلى عملية طرح.', 'ابدأ بـ `budget` ثم اطرح منه `total`.']),
    say("**تجربة فهم:** غيّر الميزانية إلى 40، مع إبقاء إجمالي المشتريات 35، ثم شغّل البرنامج."),
    task(all(ran, has('\\bbudget\\s*=\\s*40\\s*;'), has('\\btotal\\s*=\\s*35\\s*;'), remainingLine, shows('Remaining:\\s*5\\b')), ['غيّر قيمة `budget` فقط.', 'أبقِ `total` كما هو.', 'اكتب `int budget = 40;`.']),
    next,
  ]],
  ['lib-order', 'عندما تجتمع عمليتان في حساب واحد', 'ترتيب العمليات واستخدام الأقواس.', [
    ...show(orderStarter),
    say("قررت المكتبة بيع مجموعة تحتوي على دفتر سعره 10 وقلم سعره 5. اشترى الزبون مجموعتين متطابقتين.\n\nقبل حساب سعر المجموعتين، علينا معرفة سعر المجموعة الواحدة: سعر الدفتر زائد سعر القلم.\n\nبعد ذلك نضرب سعر المجموعة الواحدة في عدد المجموعات. لكن عندما نجمع ونضرب في تعبير واحد، يجب أن نحدد للكمبيوتر ما الذي نريد حسابه أولاً.\n\n**المهمة:** شغّل البرنامج دون تعديل."),
    task(all(ran, has('10\\s*\\+\\s*5\\s*\\*\\s*2'), shows('^\\s*20\\s*$')), ['اضغط تشغيل دون تعديل.']),
    say("الناتج 20، وليس المطلوب.\n\nالكمبيوتر ينفّذ الضرب قبل الجمع. لذلك حسب 5 في 2 أولاً، فحصل على 10، ثم أضاف إليها 10، فكانت النتيجة 20.\n\nلكننا نريد حساب سعر المجموعة كاملة أولاً، ثم ضربه في عدد المجموعات.", 'thinking'),
    next,
    say("**سعر المجموعة الواحدة**\n\n```\n10 + 5 = 15\n```\n\n**سعر مجموعتين**\n\n```\n15 × 2 = 30\n```"),
    next,
    say("نستخدم القوسين `()` لإخبار الكمبيوتر أن يحسب ما بداخلهما أولاً. لذلك نضع الجمع بين القوسين، ونترك الضرب خارجها.\n\n**المهمة:** عدّل سطر الحساب بإضافة قوسين حول الجمع، بحيث يصبح:\n\n```cpp\ncout << (10 + 5) * 2 << endl;\n```\n\nثم اضغط **تشغيل**."),
    task(all(ran, has('\\(\\s*10\\s*\\+\\s*5\\s*\\)\\s*\\*\\s*2'), shows('^\\s*30\\s*$')), ['نريد أن يحسب البرنامج `10 + 5` أولاً.', 'ضع قوساً قبل العدد 10، وقوساً بعد العدد 5.', 'يجب أن يكون السطر `(10 + 5) * 2`.']),
    ...ask('lib-parens'),
    next,
  ]],
  ['lib-input', 'استقبال بيانات الزبون', 'استقبال عدد الدفاتر والأقلام والميزانية باستعمال cin.', [
    ...show(inputStarter),
    say("حتى الآن كانت أعداد الدفاتر والأقلام مكتوبة مسبقاً في البرنامج. لكن البائع لا يعرف ما سيطلبه الزبون قبل أن يصل.\n\nسنجعل البرنامج يسأل عن عدد الدفاتر والأقلام والميزانية، ثم يستقبل الإجابات من المستخدم.\n\n**المهمة:** استبدل كل تعليق بتعليمة إدخال القيمة المناسبة في المتغير المحدد. ثم شغّل البرنامج وأدخل `2` ثم `3` ثم `50`."),
    task(all(ran, has(reads('Notebook count:', 'notebookCount')), has(reads('Pen count:', 'penCount')), has(reads('Budget:', 'budget'))), ['لكل سؤال تعليمة `cin` تحته مباشرة.', 'احفظ كل قيمة في المتغير الذي يسأل عنه السطر الذي قبلها.', 'الأسطر بالترتيب: `cin >> notebookCount;` ثم `cin >> penCount;` ثم `cin >> budget;`.']),
    say("أصبح البرنامج قادراً على استقبال بيانات أي طلب، وليس طلباً محدداً كتبناه مسبقاً. بقي أن نربط هذه البيانات بالحسابات التي تعلمناها.", 'proud'),
    next,
  ]],
  ['lib-project', 'أكمل برنامج المكتبة', 'المشروع: استخدام العمليات التي تعلمتها داخل برنامج واحد متكامل.', [
    ...show(projectStarter),
    say("وصلنا الآن إلى الجزء المهم: سنجمع ما تعلمته في برنامج واحد.\n\nالبرنامج يستقبل عدد الدفاتر والأقلام والميزانية، ثم يحسب تكلفة كل صنف، والإجمالي، والمبلغ المتبقي. سأترك لك أماكن الحساب، وأنت ستكملها واحدة بعد الأخرى.\n\n**الخطوة الأولى:** أنشئ `notebookTotal` من السعر والعدد."),
    write(notebookLine, ['تكلفة الدفاتر تساوي سعر الدفتر مضروباً في عدد الدفاتر.', 'تكلفة الصنف تحتاج إلى السعر والعدد.', 'السطر المطلوب: `int notebookTotal = notebookCount * notebookPrice;`.']),
    open('cout << "Total: "', 'احسب تكلفة الأقلام هنا'),
    say("**الخطوة الثانية:** أنشئ `penTotal` من سعر القلم وعدد الأقلام."),
    write(all(notebookLine, penLine), ['راجع ما الذي تريد حسابه في هذه الخطوة: تكلفة صنف، أم إجمالي، أم متبقٍ؟', 'تكلفة الصنف تحتاج إلى السعر والعدد.', 'السطر المطلوب: `int penTotal = penCount * penPrice;`.']),
    open('cout << "Total: "', 'احسب إجمالي المشتريات هنا'),
    say("**الخطوة الثالثة:** أنشئ المتغير `total` بجمع تكلفة الدفاتر والأقلام."),
    write(all(notebookLine, penLine, totalLine), ['راجع ما الذي تريد حسابه في هذه الخطوة: تكلفة صنف، أم إجمالي، أم متبقٍ؟', 'الإجمالي يحتاج إلى جمع التكاليف.', 'السطر المطلوب: `int total = notebookTotal + penTotal;`.']),
    open('cout << "Remaining: "', 'احسب المبلغ المتبقي هنا'),
    say("**الخطوة الرابعة:** أنشئ المتغير `remaining` بطرح الإجمالي من الميزانية."),
    write(all(notebookLine, penLine, totalLine, remainingLine), ['راجع ما الذي تريد حسابه في هذه الخطوة: تكلفة صنف، أم إجمالي، أم متبقٍ؟', 'المتبقي يحتاج إلى طرح الإجمالي من الميزانية.', 'السطر المطلوب: `int remaining = budget - total;`.']),
    say("اكتملت الأسطر الأربعة. اضغط **تشغيل**، ثم أدخل `2` ثم `3` ثم `50`."),
    task(all(ran, notebookLine, penLine, totalLine, remainingLine, behaves), ['راجع ما الذي تريد حسابه: تكلفة صنف، أم إجمالي، أم متبقٍ؟', 'تكلفة الصنف تحتاج إلى السعر والعدد. والإجمالي يحتاج إلى جمع التكاليف. والمتبقي يحتاج إلى طرح الإجمالي من الميزانية.', 'أدخل ثلاثة أعداد بالترتيب: الدفاتر ثم الأقلام ثم الميزانية.']),
    next,
  ]],
  ['lib-test', 'اختبر البرنامج بطلب جديد', 'التأكد أن برنامجك يحسب اعتماداً على المدخلات.', [
    ...show(solution, false),
    say("برنامجك جاهز. لكن نجاحه مع طلب واحد لا يكفي؛ نحتاج إلى التأكد أنه يحسب بشكل صحيح عندما تتغير بيانات الزبون.\n\nلا تعدّل الكود. أدخل الطلب الجديد وشاهد ما إذا كانت النتائج صحيحة.\n\n| الإدخال | القيمة |\n|---|---|\n| عدد الدفاتر | 1 |\n| عدد الأقلام | 4 |\n| الميزانية | 40 |"),
    ...ask('lib-predict'),
    say("الآن اضغط **تشغيل**، وأدخل القيم بالترتيب: `1` ثم `4` ثم `40`."),
    task(all(ran, shows('Total:\\s*30\\b'), shows('Remaining:\\s*10\\b'), behaves), ['لا تغيّر الكود.', 'أدخل القيم بالترتيب الذي يسأل عنه البرنامج.', 'أدخل `1` ثم `4` ثم `40`.']),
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
