import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const program = (body: string) => `#include <iostream>
#include <string>
using namespace std;

int main() {
${body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n')}
    return 0;
}
`;

const starterCode = program('cout << "Welcome Sara" << endl;');
const nameCode = program(`string name;
cout << "Enter your name:" << endl;
cin >> name;
cout << "Welcome " << name << endl;`);
const cityStarter = program(`string city;
cout << "Enter your city:" << endl;
// اكتب أمر الاستقبال هنا
cout << "Your city is " << city << endl;`);
const silentCode = program(`string name;
cin >> name;
cout << "Welcome " << name << endl;`);
const wrongOrderCode = program(`string name = "Guest";
cout << "Welcome " << name << endl;
cout << "Enter your name:" << endl;
cin >> name;`);
const ageStarter = program(`int age;
cout << "Enter your age:" << endl;
// اكتب أمر الاستقبال هنا
cout << "Your age is " << age << endl;`);
const nextYearStarter = program(`int age;
cout << "Enter your age:" << endl;
cin >> age;
// أكمل هنا`);
const averageStarter = program(`double average;
cout << "Enter your average:" << endl;
// اكتب أمر الاستقبال هنا
cout << "Your average is " << average << endl;`);
const twoNumbersCode = program(`int first;
int second;
cout << "Enter the first number:" << endl;
cin >> first;
cout << "Enter the second number:" << endl;
cin >> second;
cout << "First: " << first << endl;
cout << "Second: " << second << endl;`);
const sumStarter = program(`int a;
int b;
cout << "Enter the first number:" << endl;
cin >> a;
cout << "Enter the second number:" << endl;
cin >> b;
// أكمل هنا`);
const oneWordCode = program(`string name;
cout << "Enter your full name:" << endl;
cin >> name;
cout << "Welcome " << name << endl;`);
const fullNameCode = program(`string fullName;
cout << "Enter your full name:" << endl;
getline(cin, fullName);
cout << "Welcome " << fullName << endl;`);
const fullNameStarter = fullNameCode.replace('getline(cin, fullName);', '// اكتب تعليمة القراءة هنا');
const skippedLineCode = program(`int age;
string city;
cout << "Enter your age:" << endl;
cin >> age;
cout << "Enter your city:" << endl;
getline(cin, city);
cout << "Age: " << age << endl;
cout << "City: " << city << endl;`);
const numberNameStarter = program(`int number;
string name;
cout << "Enter a number:" << endl;
cin >> number;
cout << "Enter your name:" << endl;
getline(cin, name);
cout << number << " " << name << endl;`);
const projectStarter = program(`// تعريف المتغيرات

// طلب البيانات واستقبالها

// عرض النتيجة
`);

// البرنامج الذي يجربه الطالب في اللوحة الذهبية؛ لا يظهر في محرره.
const cardSolution = program(`string name;
int age;
double average;
cout << "Enter your name:" << endl;
getline(cin, name);
cout << "Enter your age:" << endl;
cin >> age;
cout << "Enter your average:" << endl;
cin >> average;
cout << "Name: " << name << endl;
cout << "Age: " << age << endl;
cout << "Average: " << average << endl;`);

const ran: CheckCondition = { type: 'ran_without_error' };
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
/** المطلوب شكل الناتج لا قيمة بعينها: أي اسم أو عدد يكتبه الطالب مقبول. */
const shows = (pattern: string, flags?: string): CheckCondition => ({ type: 'output_matches_regex', pattern, ...(flags ? { flags } : {}) });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
const tests = (...cases: Array<[string, string]>): CheckCondition => ({
  type: 'custom_tests',
  tests: cases.map(([input, expected], index) => ({ input, expected, hidden: index > 0 })),
});

const say = (text: string, emotion: Extract<SceneStep, { say: string }>['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (code: string, editable: boolean): SceneStep[] => [
  // يشاهد الطالب عمرو وهو يعدّل الكود ببطء.
  { set_code: { code, mode: 'typewriter' } },
  { set_editable: editable },
];
const task = (check: CheckCondition, hints: string[]): SceneStep => ({
  wait_for: { event: 'run', check, hints, hint_after_sec: 35 },
});
const ask = (questionId: string): SceneStep[] => [{ quick_check: { question_id: questionId } }, next];
const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });

const plan: Array<[id: string, title: string, steps: SceneStep[]]> = [
  // المرحلة 1: اكتشاف الحاجة إلى الإدخال
  ['welcome', 'برنامج لا يعرف إلا اسماً واحداً', [
    ...show(starterCode, true),
    mark('Sara'),
    say("أمامك برنامج بسيط يعرض رسالة ترحيب.\n\nلكن لدينا تعديل مطلوب.\n\nبدلاً من `Sara`، اجعل البرنامج يرحب بـ `Omar`.\n\nغيّر الاسم في الكود ثم شغّل البرنامج.", 'welcome'),
    task(all(ran, shows('^welcome[ \\t]+omar\\s*$', 'i')), ['استبدل `Sara` بـ `Omar` داخل علامتي التنصيص ثم اضغط تشغيل.', 'غيّر النص الذي بين علامتي التنصيص فقط.']),
    say("صحيح. لقد عدّلت البرنامج وأصبح يعرض الاسم الجديد.\n\nلكن انتبه إلى شيء: لكي أستخدم اسماً آخر، سأحتاج إلى تعديل الكود مرة أخرى.\n\nهل يمكن أن نجعل البرنامج يحصل على الاسم من الشخص الذي يستخدمه، دون أن نضطر إلى تعديل الكود؟", 'thinking'),
    next,
  ]],
  ['in-flexible', 'اختر طريقة تجعل البرنامج مرناً', [
    ...show(starterCode, false),
    say("نريد أن يعمل البرنامج مع أشخاص مختلفين.\n\nفي كل مرة نشغّله، نريد أن يستطيع الشخص إدخال اسمه، وأن تظهر له رسالة ترحيب باسمه.\n\nما الطريقة التي تحقق ذلك؟", 'thinking'),
    next,
    ...ask('in-flexible'),
    say("بالضبط.\n\nنحتاج إلى أن يستقبل البرنامج المعلومات من الشخص الذي يستخدمه.\n\nفي البرمجة نسمي هذه العملية **إدخال البيانات (Input)**.\n\nأنت تعرف بالفعل كيف تجعل البرنامج يعرض المعلومات باستخدام `cout`.\n\nاليوم ستتعلم كيف تجعله يستقبل المعلومات أيضاً.", 'happy'),
    next,
  ]],
  // المرحلة 2: أول تجربة إدخال
  ['in-first-run', 'اجعل البرنامج يستقبل اسمك', [
    ...show(nameCode, false),
    mark('cin >> name;'),
    say("أمامك برنامج جديد.\n\nستلاحظ وجود سطر لم تستخدمه في الدروس السابقة:\n\n```cpp\ncin >> name;\n```\n\nلا تحاول حفظه الآن. سنفهمه بعد أن ترى كيف يعمل.\n\nاتبع الخطوات:\n\n1. اضغط تشغيل.\n2. انتظر حتى يظهر السؤال `Enter your name:`.\n3. اكتب `Sara` في منطقة إدخال البرنامج.\n4. اضغط Enter."),
    task(all(ran, shows('^Enter your name:\\s+Welcome \\S+\\s*$')), ['البرنامج لم يتوقف بسبب خطأ. إنه ينتظر منك إدخال الاسم: اكتب `Sara` واضغط Enter.']),
    say("ممتاز!\n\nلقد كتبت اسماً أثناء تشغيل البرنامج، واستقبله الكمبيوتر، ثم استخدمه في رسالة الترحيب.\n\nلم نحتج إلى تغيير أي كلمة في الكود.", 'proud'),
    next,
  ]],
  ['in-second-run', 'اختبر هل الكود يحتاج إلى تغيير', [
    ...show(nameCode, false),
    say("الآن أريد منك إعادة التجربة.\n\nلا تغيّر الكود إطلاقاً.\n\nشغّل البرنامج، وأدخل اسماً مختلفاً: `Omar`."),
    task(all(ran, shows('^Enter your name:\\s+Welcome \\S+\\s*$')), ['شغّل من جديد، وعند ظهور السؤال اكتب `Omar` واضغط Enter.']),
    say("لاحظ الفرق.\n\nفي المرة الأولى أدخلت `{{prev}}`، وفي الثانية أدخلت `{{last}}`.\n\nلكن الكود بقي كما هو.\n\nإذن أصبح البرنامج قادراً على التعامل مع بيانات مختلفة أثناء التشغيل.", 'happy'),
    next,
  ]],
  // المرحلة 3: فهم cin
  ['in-which-line', 'اكتشف السطر المسؤول عن الاستقبال', [
    ...show(nameCode, false),
    say("البرنامج عرض سؤالاً، وانتظر إجابتك، ثم استخدمها في رسالة الترحيب.\n\nلكن أي سطر قام باستقبال الاسم الذي كتبته؟", 'thinking'),
    next,
    ...ask('in-which-line'),
    mark('cin >> name;'),
    say("صحيح.\n\nهذا السطر هو المسؤول عن استقبال الاسم:\n\n```cpp\ncin >> name;\n```\n\nكلمة `cin` هي الأداة التي نستخدمها لقراءة ما يدخله المستخدم.\n\nأما `name` فهو المتغير الذي نحفظ فيه القيمة المستقبلة."),
    next,
  ]],
  ['in-parts', 'افهم كل جزء من التعليمة', [
    ...show(nameCode, false),
    mark('cin >> name;'),
    say("قبل أن نستخدم هذا السطر بأنفسنا، دعنا نفهم مكوّناته.", 'thinking'),
    next,
    say("| الجزء | الشرح |\n| --- | --- |\n| `cin` | يستقبل البيانات التي يكتبها المستخدم. |\n| `>>` | ينقل القيمة المقروءة إلى المتغير الموجود بعده. |\n| `name` | المتغير الذي ستُحفظ فيه القيمة. |\n| `;` | ينهي التعليمة. |"),
    next,
    say("عندما يكتب المستخدم `Sara` ويضغط Enter، تقرأ `cin` القيمة، ثم تُخزّنها في `name`.\n\nبعد ذلك، عندما نكتب:\n\n```cpp\ncout << name;\n```\n\nيستطيع البرنامج عرض القيمة التي استقبلها.", 'happy'),
    next,
    ...ask('in-part-read'),
    ...ask('in-part-arrow'),
    ...ask('in-part-store'),
  ]],
  ['in-direction', 'ما الفرق بين cin وcout؟', [
    ...show(nameCode, false),
    say("تعلمت في الدرس الأول أن `cout` يعرض المعلومات.\n\nواليوم تعلمت أن `cin` يستقبل المعلومات.\n\nلنختبر فهمك.\n\nأمامك ثلاث مهام. اختر التعليمة المناسبة لكل مهمة.", 'playful'),
    next,
    ...ask('in-show-age'),
    ...ask('in-read-age'),
    ...ask('in-show-hello'),
    say("ممتاز.\n\nالفرق الأساسي:\n\n- `cin`: يستقبل البيانات.\n- `cout`: يعرض البيانات.\n\nلا تعتمد على اتجاه السهم وحده. فكر في المطلوب من البرنامج أولاً."),
    next,
  ]],
  // المرحلة 4: كتابة أمر الاستقبال
  ['in-city', 'أكمل السطر الناقص', [
    ...show(cityStarter, true),
    mark('اكتب أمر الاستقبال هنا'),
    say("لدينا متغير جاهز اسمه `city`.\n\nالبرنامج يعرض سؤالاً، لكنه لا يستقبل الإجابة بعد.\n\nأضف تعليمة تجعل البرنامج يقرأ اسم المدينة ويحفظه داخل المتغير.\n\nبعدها شغّل البرنامج وأدخل `Aden`."),
    task(all(ran, has('\\bcin\\s*>>\\s*city\\s*;'), shows('^Enter your city:\\s+Your city is \\S+\\s*$')), [
      'نريد استقبال قيمة من المستخدم.',
      'استخدم الأمر الذي تعلمته قبل قليل.',
      'اكتب `cin` ثم `>>` ثم اسم المتغير.',
    ]),
    say("أنت الآن لم تعد تنسخ تعليمة جاهزة؛ بل أصبحت تعرف متى تحتاج إلى `cin` وكيف تكتبها.", 'proud'),
    next,
  ]],
  // المرحلة 5: الترتيب الصحيح
  ['in-silent', 'برنامج يطلب الاسم بصمت', [
    ...show(silentCode, true),
    say("شغّل البرنامج.\n\nلاحظ أنه ينتظر منك إدخال قيمة، لكنه لم يعرض سؤالاً يخبرك بما ينبغي كتابته.", 'thinking'),
    task(all(ran, { type: 'output_contains', value: 'Welcome' }), ['شغّل البرنامج، ثم اكتب أي اسم واضغط Enter.']),
    say("هل ترى مشكلة في تجربة المستخدم؟\n\nأضف سطراً يجعل البرنامج يعرض `Enter your name:` قبل أن يستقبل الاسم."),
    task(all(ran, has('cout\\s*<<\\s*"Enter your name:"[^;]*;[\\s\\S]*?cin\\s*>>\\s*name\\s*;'), { type: 'output_matches_regex', pattern: '^Enter your name:\\s*Welcome \\S+\\s*$' }), [
      'أين يجب أن يظهر السؤال: قبل القراءة أم بعدها؟',
      'استخدم أمر العرض قبل سطر `cin`.',
      'اكتب `cout << "Enter your name:" << endl;` قبل `cin >> name;`.',
    ]),
    say("صحيح.\n\nالبرنامج يستطيع استقبال المعلومات، لكن يجب أن يعرف المستخدم ما الذي يُطلب منه.\n\nلذلك نعرض السؤال أولاً، ثم نستقبل الإجابة.", 'proud'),
    next,
  ]],
  ['in-reorder', 'هل تنفذ التعليمات بأي ترتيب؟', [
    ...show(wrongOrderCode, false),
    say("لنكتشف شيئاً مهماً: **متى** يقرأ البرنامج ما تكتبه؟\n\nفي هذا البرنامج وضعنا داخل `name` كلمة `Guest`، ومعناها «ضيف».\n\nشغّل البرنامج، وعندما يسألك عن اسمك اكتب `Mona` واضغط Enter.\n\nثم انظر جيداً: بأي اسم رحّب بك؟", 'thinking'),
    task(all(ran, prints('Welcome Guest\nEnter your name:\n')), ['شغّل البرنامج، واكتب `Mona` ثم اضغط Enter.']),
    say("انظر إلى **النتيجة**: كتبت `Mona`، لكن الترحيب قال `Guest`!\n\nالسبب أن الكمبيوتر ينفّذ الأسطر واحداً بعد الآخر، من الأعلى إلى الأسفل:\n\n1. وضع `Guest` داخل `name`.\n2. رحّب بما في داخله: `Welcome Guest`.\n3. سألك عن اسمك.\n4. استقبل `Mona`، لكن الترحيب كان قد انتهى.\n\nاقرأ على مهلك، ثم اضغط «التالي».", 'surprised'),
    next,
    ...ask('in-why-guest'),
    { set_editable: true },
    say("رتّب التعليمات بحيث يطلب البرنامج الاسم أولاً، ثم يستقبله، ثم يعرض رسالة الترحيب."),
    task(all(ran, has('cout\\s*<<\\s*"Enter your name:"[^;]*;[\\s\\S]*?cin\\s*>>\\s*name\\s*;[\\s\\S]*?cout\\s*<<\\s*"Welcome "\\s*<<\\s*name'), shows('^Enter your name:\\s+Welcome \\S+\\s*$')), [
      'ما السطر الذي يستخدم الاسم قبل أن يصل؟',
      'انقل سطر الترحيب إلى ما بعد `cin >> name;`.',
    ]),
    say("ممتاز.\n\nتعلمت الآن شيئاً أساسياً: يجب أن يستقبل البرنامج القيمة قبل أن يستخدمها في النتيجة المطلوبة.\n\nترتيب الأوامر يحدد ما يحدث أثناء التشغيل.", 'proud'),
    next,
  ]],
  // المرحلة 6: استقبال الأرقام
  ['in-age', 'استقبل عمراً من المستخدم', [
    ...show(ageStarter, true),
    mark('اكتب أمر الاستقبال هنا'),
    say("تذكر أن `int` يستخدم للأعداد الصحيحة.\n\nنريد الآن أن يستقبل البرنامج العمر ويحفظه في المتغير `age`.\n\nأدخل `14` بعد التشغيل."),
    task(all(ran, has('\\bcin\\s*>>\\s*age\\s*;'), shows('^Enter your age:\\s+Your age is [1-9]\\d*\\s*$')), ['أين ستُحفظ القيمة؟ في المتغير `age`.', 'اكتب `cin >> age;` في خانة «سطرك هنا».']),
    say("أحسنت.\n\nلاحظ أن أمر الاستقبال نفسه هو `cin >>`.\n\nلم يتغير بسبب اختلاف المتغير؛ الذي تغير هو نوع البيانات التي نحفظها.", 'proud'),
    next,
  ]],
  ['in-next-year', 'دع الكمبيوتر يحسب بعد الإدخال', [
    ...show(nextYearStarter, true),
    mark('أكمل هنا'),
    say("البرنامج يحفظ عمرك في `age`.\n\n**المطلوب:** أن يعرض عمرك في السنة القادمة. فإذا كتبت `14` يظهر:\n\n```\nNext year: 15\n```\n\nفي الخانة اكتب `cout`، ثم ضع `<<` قبل كل قطعة:\n\n1. الكلمة `\"Next year: \"` بين علامتي اقتباس.\n2. ثم `age + 1` بلا اقتباس، فيضيف الكمبيوتر سنة.\n\nلا تكتب `15` بنفسك، فقد يكون عمر غيرك `20`."),
    task(all(ran, has('\\bage\\s*\\+\\s*1\\b'), tests(['14\n', 'Enter your age:\nNext year: 15\n'], ['20\n', 'Enter your age:\nNext year: 21\n'])), [
      'ابدأ السطر بـ `cout <<` ثم الكلمة `"Next year: "`.',
      'بعد الكلمة ضع `<<` ثم `age + 1` بلا علامتي اقتباس.',
      'اكتب `cout << "Next year: " << age + 1 << endl;`.',
    ]),
    say("رائع.\n\nلقد جمعت الآن بين شيئين تعلمتهما:\n\nاستقبال البيانات باستخدام `cin`، واستخدام البيانات في عملية حسابية.\n\nالنتيجة لم تعد ثابتة؛ بل تعتمد على ما يدخله المستخدم.", 'proud'),
    next,
  ]],
  ['in-decimal', 'استقبل قيمة عشرية', [
    ...show(averageStarter, true),
    mark('اكتب أمر الاستقبال هنا'),
    say("نريد هذه المرة استقبال قيمة قد تحتوي على جزء عشري.\n\nأكمل أمر الاستقبال، ثم شغّل البرنامج وأدخل `91.5`."),
    task(all(ran, has('\\bdouble\\s+average\\b'), has('\\bcin\\s*>>\\s*average\\s*;'), shows('^Enter your average:\\s+Your average is [1-9][\\d.]*\\s*$')), ['طريقة الاستقبال هي نفسها التي استخدمتها مع العمر.', 'اكتب `cin >> average;`.']),
    say("لاحظ أن طريقة الاستقبال بقيت نفسها.\n\nلكن المتغير من نوع `double`، ولذلك يمكنه استقبال قيمة عددية عشرية.\n\nالمهم أن يكون نوع المتغير مناسباً للبيانات التي نريد استقبالها.", 'happy'),
    next,
  ]],
  // المرحلة 7: أكثر من إدخال
  ['in-two-values', 'اقرأ قيمتين بالترتيب', [
    ...show(twoNumbersCode, false),
    say("البرنامج أصبح يستقبل رقمين.\n\nلكنني أريد منك أن تتوقع ما سيحدث قبل التشغيل.\n\nإذا أدخلت `8`، ثم أدخلت `3`، أي قيمة ستُحفظ في `first`، وأي قيمة ستُحفظ في `second`؟", 'thinking'),
    next,
    ...ask('in-two-order'),
    say("راقب النتيجة الآن: سأشغّل البرنامج وأُدخل `8` ثم `3` بدلاً منك."),
    next,
    { run: { auto_input: '8\n3\n' } },
    { wait_for: { event: 'program_input_finished', check: all(ran, prints('Enter the first number:\nEnter the second number:\nFirst: 8\nSecond: 3\n')), hints: ['راقب القيمة التي ذهبت إلى كل متغير.'] } },
    say("صحيح.\n\nأول تعليمة استقبال أخذت الرقم الأول، والثانية أخذت الرقم التالي.\n\nكل تعليمة `cin` تستقبل القيمة التالية المتاحة بالترتيب.", 'happy'),
    next,
  ]],
  ['in-sum', 'احسب مجموع ما أدخله المستخدم', [
    ...show(sumStarter, true),
    mark('أكمل هنا'),
    say("البرنامج يطلب رقمين ويحفظهما في `a` و`b`، لكنه **لا يعرض شيئاً** بعد.\n\n**المطلوب:** أن يعرض مجموعهما. فإذا كتبت `3` ثم `4` يظهر:\n\n```\nSum: 7\n```\n\nفي الخانة اكتب `cout`، ثم ضع `<<` قبل كل قطعة:\n\n1. الكلمة `\"Sum: \"` بين علامتي اقتباس، فتظهر كما هي.\n2. ثم `a + b` بلا اقتباس، فيحسب الكمبيوتر المجموع."),
    task(all(ran, has('\\ba\\s*\\+\\s*b\\b|\\bb\\s*\\+\\s*a\\b'), tests(
      ['3\n4\n', 'Enter the first number:\nEnter the second number:\nSum: 7\n'],
      ['10\n5\n', 'Enter the first number:\nEnter the second number:\nSum: 15\n'],
      ['12\n8\n', 'Enter the first number:\nEnter the second number:\nSum: 20\n'],
    )), ['ابدأ السطر بـ `cout <<` ثم الكلمة `"Sum: "`.', 'بعد الكلمة ضع `<<` ثم `a + b` بلا علامتي اقتباس.', 'اكتب `cout << "Sum: " << a + b << endl;` في خانة «سطرك هنا».']),
    say("ممتاز.\n\nأصبح البرنامج يستقبل البيانات ويستخدمها في الحساب ويعرض الناتج.\n\nهذه هي الفائدة الأساسية من الإدخال: أن يعمل البرنامج على بيانات لم تكن معروفة عند كتابة الكود.", 'proud'),
    next,
  ]],
  // المرحلة 8: كلمة أم سطر كامل؟
  ['in-missing-word', 'لماذا اختفى الجزء الثاني من الاسم؟', [
    ...show(oneWordCode, false),
    say("البرنامج يطلب الاسم الكامل.\n\nجرّب إدخال `Sara Ahmed` ثم راقب النتيجة.", 'thinking'),
    task(all(ran, shows('^Enter your full name:\\s+Welcome \\S+\\s*$'), { type: 'input_matches_regex', pattern: '^\\s*\\S+[ \\t]+\\S' }), ['اكتب اسماً من كلمتين مثل `Sara Ahmed` في سطر واحد ثم اضغط Enter.']),
    say("كتبت `{{last}}`، لكن البرنامج رحّب بـ `{{word}}` فقط، ولم يظهر `{{rest}}`.\n\nهل المشكلة أن المتغير `string` لا يقبل المسافات؟ أم أن طريقة القراءة تتعامل مع النص بطريقة مختلفة؟", 'surprised'),
    next,
    ...ask('in-missing-word'),
    say("صحيح.\n\nالمتغير `string` يستطيع تخزين نص يحتوي على مسافات.\n\nلكن الأمر `cin >> name` يقرأ كلمة واحدة فقط، ويتوقف عند المسافة البيضاء.\n\nلذلك قرأ `{{word}}` ولم يقرأ `{{rest}}`."),
    next,
  ]],
  ['in-getline', 'تعرّف على getline', [
    ...show(fullNameCode, false),
    mark('getline(cin, fullName);'),
    say("نحتاج الآن إلى أمر يستطيع قراءة السطر النصي كاملاً، وليس كلمة واحدة فقط.\n\nفي C++ توجد تعليمة اسمها `getline`.\n\nانظر إلى المثال:\n\n```cpp\nstring fullName;\ncout << \"Enter your full name:\" << endl;\ngetline(cin, fullName);\ncout << \"Welcome \" << fullName << endl;\n```\n\nلاحظ التعليمة الجديدة:\n\n```cpp\ngetline(cin, fullName);\n```\n\nتتكون من ثلاثة أجزاء مهمة:\n\n- `getline`: الأمر الذي يقرأ السطر كاملاً.\n- `cin`: مصدر البيانات التي أدخلها المستخدم.\n- `fullName`: المتغير الذي نريد حفظ السطر فيه.\n\nالفاصلة تفصل بين مصدر البيانات والمتغير."),
    next,
    say("عندما تكتب `Sara Ahmed` وتضغط Enter، تحتفظ التعليمة بالاسم كاملاً، بما في ذلك المسافة.\n\nشغّل المثال وأدخل `Sara Ahmed`."),
    task(all(ran, shows('^Enter your full name:\\s+Welcome \\S+[ \\t]+\\S[^\\n]*\\s*$')), ['اكتب الاسمين معاً في سطر واحد.']),
    say("مقارنة توضيحية:\n\n| التعليمة | النتيجة عند إدخال {{last}} |\n| --- | --- |\n| `cin >> fullName;` | {{word}} |\n| `getline(cin, fullName);` | {{last}} |", 'happy'),
    next,
  ]],
  ['in-write-getline', 'اكتب طريقة قراءة الاسم الكامل', [
    ...show(fullNameStarter, true),
    mark('اكتب تعليمة القراءة هنا'),
    say("لقد شاهدت طريقة قراءة السطر كاملاً وفهمت أجزاءها.\n\nالآن اكتب التعليمة بنفسك.\n\nأدخل اسماً يحتوي على كلمتين، وتأكد من ظهوره كاملاً."),
    task(all(ran, has('\\bgetline\\s*\\(\\s*cin\\s*,\\s*fullName\\s*\\)\\s*;'), tests(
      ['Sara Ahmed\n', 'Enter your full name:\nWelcome Sara Ahmed\n'],
      ['Omar Ali\n', 'Enter your full name:\nWelcome Omar Ali\n'],
    )), [
      'لا نريد قراءة كلمة واحدة، بل السطر كاملاً.',
      'الأمر يبدأ باسم `getline`.',
      'داخل القوسين اكتب `cin` ثم فاصلة ثم اسم المتغير.',
    ]),
    say("أحسنت، كتبتها بنفسك.\n\nصار برنامجك يقرأ الاسم كاملاً مهما كان عدد كلماته.", 'proud'),
    next,
  ]],
  // المرحلة 9: الجمع بين الطريقتين
  ['in-empty-line', 'لماذا لم يطلب البرنامج اسم المدينة؟', [
    ...show(skippedLineCode, false),
    say("شغّل البرنامج.\n\nأدخل عمرك، مثلاً `14`، واضغط Enter. ثم لاحظ ما يحدث.", 'thinking'),
    task(all(ran, shows('^Enter your age:\\s+Enter your city:\\s+Age: [1-9]\\d*\\s+City:\\s*$')), ['أدخل العمر فقط ثم راقب الناتج.']),
    say("غريب! لم ينتظرك البرنامج لتكتب المدينة.\n\nدعنا نفهم ما حدث.", 'surprised'),
    next,
    mark('cin >> age;'),
    say("كتبت العمر ثم ضغطت Enter.\n\nهذا السطر أخذ **العمر فقط**، ولم يأخذ Enter معه."),
    next,
    { clear_highlights: true },
    mark('getline(cin, city);'),
    say("وصل البرنامج إلى هنا، فوجد **Enter الذي بقي** من قبل.\n\nفاعتبر أن السطر انتهى، ولم ينتظر أن تكتب المدينة."),
    next,
    say("وإذا لم تفهم تماماً لماذا بقي Enter، أو كيف قرأه `getline`، فلا مشكلة أبداً. كثير من المبتدئين يقفون هنا.\n\nالمهم الآن أن تتذكر هذه القاعدة:\n\n**إذا** كتبت `getline` بعد `cin >>`، **فاكتب** داخلها `cin >> ws`، **حتى** ينتظرك البرنامج ولا يتجاوز القراءة.", 'empathetic'),
    next,
  ]],
  ['in-fix-ws', 'أصلح طريقة القراءة', [
    ...show(skippedLineCode, true),
    mark('getline(cin, city);'),
    say("نريد تجاوز Enter الباقي قبل قراءة المدينة.\n\nأضف `>> ws` بعد `cin` في هذا السطر:\n\n```cpp\ngetline(cin >> ws, city);\n```\n\nثم شغّل البرنامج، وأدخل `14`، ثم `Aden`."),
    task(all(ran, has('\\bgetline\\s*\\(\\s*cin\\s*>>\\s*ws\\s*,\\s*city\\s*\\)\\s*;'), tests(
      ['14\nAden\n', 'Enter your age:\nEnter your city:\nAge: 14\nCity: Aden\n'],
      ['20\nSanaa\n', 'Enter your age:\nEnter your city:\nAge: 20\nCity: Sanaa\n'],
    )), ['التغيير داخل قوسي `getline` فقط.', 'ضع `>> ws` بعد `cin` مباشرة.', 'السطر الصحيح: `getline(cin >> ws, city);`.']),
    say("ممتاز! قرأ البرنامج العمر والمدينة.", 'proud'),
    next,
    { clear_highlights: true },
    ...show(numberNameStarter, true),
    say("جرّب وحدك.\n\nأصلح سطر قراءة الاسم حتى لا يتجاوزه البرنامج، ثم شغّل وأدخل `7` ثم `Sara`."),
    task(all(ran, has('\\bgetline\\s*\\(\\s*cin\\s*>>\\s*ws\\s*,\\s*name\\s*\\)\\s*;'), tests(
      ['7\nSara\n', 'Enter a number:\nEnter your name:\n7 Sara\n'],
      ['3\nOmar Ali\n', 'Enter a number:\nEnter your name:\n3 Omar Ali\n'],
    )), ['ما الذي أضفته في المثال السابق؟', 'ضع `>> ws` بعد `cin` داخل `getline`.']),
    say("أحسنت، طبّقت الحل بنفسك.\n\nولا تقلق إن احتجت إلى تلميح أو أكثر من محاولة، فهذا طبيعي.\n\nتذكر فقط: **بعد** `cin >>`، **إذا** أردت قراءة سطر كامل، فاكتب `getline(cin >> ws, ...)` **حتى** لا يتجاوزه البرنامج.", 'proud'),
    next,
  ]],
];

const project: Scene = {
  id: 'i-card-project',
  title: 'المشروع الختامي: برنامج يستقبل بيانات المستخدم',
  checkpoint: true,
  goal: 'برنامج يقرأ الاسم الكامل والعمر والمعدل من المستخدم ثم يعرضها.',
  steps: [
    ...show(projectStarter, true),
    { clear_highlights: true },
    { reference_output: { code: cardSolution, label: 'كيف يجب أن تكون النتيجة', stdin: 'Sara Ahmed\n14\n91.5\n', terminal: true, split: true } },
    say("وصلنا إلى التطبيق النهائي.\n\nأنت تعرف الآن كيف يستقبل البرنامج النصوص والأعداد، وكيف يقرأ اسماً كاملاً، وكيف يستخدم المدخلات في إخراج النتائج.\n\nاجمع هذه المهارات في برنامج واحد.\n\nالمطلوب: إنشاء برنامج يستقبل:\n\n- الاسم الكامل.\n- العمر.\n- المعدل.\n\nثم يعرض بطاقة البيانات.\n\nفي المربع **الذهبي** برنامج جاهز يعمل مثل المطلوب. جرّبه: اكتب اسمك ثم Enter، ثم عمرك ثم Enter، ثم معدلك ثم Enter. وقارن به نتيجتك وأنت تبني الكود.\n\n**الخطوة 1: إنشاء المتغيرات**\n\n`name` من نوع `string`.\n\n`age` من نوع `int`.\n\n`average` من نوع `double`."),
    { wait_for: { event: 'edit', check: all(has('\\bstring\\s+name\\s*(=\\s*"[^"]*"\\s*)?;'), has('\\bint\\s+age\\s*(=\\s*\\d+\\s*)?;'), has('\\bdouble\\s+average\\s*(=\\s*[\\d.]+\\s*)?;')), hints: ['لكل متغير: النوع ثم الاسم ثم `;`.'] } },
    say("**الخطوة 2:** اطلب من المستخدم اسمه بالسؤال `Enter your name:` مع `endl`، ثم اقرأ السطر كاملاً باستخدام `getline`."),
    { wait_for: { event: 'edit', check: has('\\bgetline\\s*\\(\\s*cin\\s*(>>\\s*ws\\s*)?,\\s*name\\s*\\)\\s*;'), hints: ['اكتب `getline(cin, name);` بعد السؤال.'] } },
    say("**الخطوة 3:** اطلب العمر بالسؤال `Enter your age:` واستقبله باستخدام `cin`.\n\nثم اطلب المعدل بالسؤال `Enter your average:` واستخدم `cin` لاستقباله. ضع `endl` بعد كل سؤال."),
    { wait_for: { event: 'edit', check: all(has('\\bcin\\s*>>\\s*(ws\\s*>>\\s*)?age\\b'), has('\\bcin\\s*>>[^;]*\\baverage\\s*;')), hints: ['اكتب `cin >> age;` ثم `cin >> average;` بعد سؤاليهما.'] } },
    say("**الخطوة 4:** اعرض المعلومات بالترتيب، كلٌّ في سطر: `Name: ` ثم `Age: ` ثم `Average: `.\n\nشغّل وأدخل `Sara Ahmed` ثم `14` ثم `91.5`."),
    task(all(
      ran,
      has('\\bgetline\\s*\\([^;]*\\bname\\s*\\)\\s*;[\\s\\S]*?\\bcin\\s*>>\\s*(ws\\s*>>\\s*)?age\\b[\\s\\S]*?\\baverage\\s*;'),
      tests(
        ['Sara Ahmed\n14\n91.5\n', 'Enter your name:\nEnter your age:\nEnter your average:\nName: Sara Ahmed\nAge: 14\nAverage: 91.5\n'],
        ['Omar Ali\n20\n85.75\n', 'Enter your name:\nEnter your age:\nEnter your average:\nName: Omar Ali\nAge: 20\nAverage: 85.75\n'],
      ),
    ), [
      'اطبع كل معلومة بأمر `cout` مستقل، واستخدم المتغير خارج علامتي التنصيص.',
      'مثال السطر الأول: `cout << "Name: " << name << endl;`.',
      'تأكد أن الأسئلة هي: `Enter your name:` ثم `Enter your age:` ثم `Enter your average:`.',
    ]),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'cin-input' } },
    { mark_concept_learned: { concept_id: 'input-project' } },
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, steps], index): Scene => ({ id, title, steps, next: plan[index + 1]?.[0] ?? project.id })),
  project,
];

export const inputChallenge: Challenge = {
  id: 'input',
  number: 3,
  title: 'إدخال البيانات',
  shortTitle: 'الإدخال',
  description: 'كيف يستقبل البرنامج المعلومات؟',
  learn: 'تكتب برنامجاً يطلب بيانات من المستخدم، ويستقبلها في متغيرات، ويستخدمها في الحساب، ويعرض النتائج.',
  duration: '٢٠–٢٨ دقيقة',
  icon: 'messages',
  starterCode,
  scenes,
};
