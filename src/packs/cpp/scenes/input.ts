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
const projectStarter = program(`// تعريف المتغيرات

// طلب البيانات واستقبالها

// عرض النتيجة
`);

const ran: CheckCondition = { type: 'ran_without_error' };
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
const tests = (...cases: Array<[string, string]>): CheckCondition => ({
  type: 'custom_tests',
  tests: cases.map(([input, expected], index) => ({ input, expected, hidden: index > 0 })),
});

const say = (text: string, emotion: Extract<SceneStep, { say: string }>['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (code: string, editable: boolean): SceneStep[] => [
  { set_code: { code, mode: 'instant' } },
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
    say('أمامك برنامج بسيط يعرض رسالة ترحيب. لكن لدينا تعديل مطلوب: بدلاً من `Sara` اجعل البرنامج يرحب بـ `Omar`. غيّر الاسم في الكود ثم شغّل البرنامج.', 'welcome'),
    task(all(ran, prints('Welcome Omar\n')), ['غيّر النص الذي بين علامتي التنصيص فقط.', 'استبدل `Sara` بـ `Omar` ثم اضغط تشغيل.']),
    say('صحيح. لقد عدّلت البرنامج وأصبح يعرض الاسم الجديد. لكن انتبه: لكي أستخدم اسماً آخر سأحتاج إلى تعديل الكود مرة أخرى. هل يمكن أن يحصل البرنامج على الاسم من الشخص الذي يستخدمه، دون تعديل الكود؟', 'thinking'),
    next,
  ]],
  ['in-flexible', 'اختر طريقة تجعل البرنامج مرناً', [
    ...show(starterCode, false),
    say('نريد أن يعمل البرنامج مع أشخاص مختلفين: في كل تشغيل يُدخل الشخص اسمه، فتظهر له رسالة ترحيب باسمه.', 'thinking'),
    next,
    ...ask('in-flexible'),
    say('نحتاج إلى أن يستقبل البرنامج المعلومات من الشخص الذي يستخدمه، ونسمي هذا **إدخال البيانات (Input)**. أنت تعرف كيف يعرض البرنامج المعلومات بـ `cout`، واليوم ستتعلم كيف يستقبلها.', 'happy'),
    next,
  ]],
  // المرحلة 2: أول تجربة إدخال
  ['in-first-run', 'اجعل البرنامج يستقبل اسمك', [
    ...show(nameCode, false),
    mark('cin >> name;'),
    say('ستلاحظ سطراً جديداً: `cin >> name;`. لا تحاول حفظه الآن، سنفهمه بعد أن ترى كيف يعمل. اضغط تشغيل، وانتظر ظهور `Enter your name:`، ثم اكتب `Sara` واضغط Enter.'),
    task(all(ran, prints('Enter your name:\nWelcome Sara\n')), ['البرنامج لم يتوقف بسبب خطأ. إنه ينتظر منك إدخال الاسم: اكتب `Sara` واضغط Enter.']),
    say('ممتاز! كتبت اسماً أثناء تشغيل البرنامج، فاستقبله الكمبيوتر ثم استخدمه في رسالة الترحيب، ولم نغيّر أي كلمة في الكود.', 'proud'),
    next,
  ]],
  ['in-second-run', 'هل يحتاج الكود إلى تغيير؟', [
    ...show(nameCode, false),
    say('أعد التجربة ولا تغيّر الكود إطلاقاً. شغّل البرنامج وأدخل اسماً مختلفاً: `Omar`.'),
    task(all(ran, prints('Enter your name:\nWelcome Omar\n')), ['شغّل من جديد، وعند ظهور السؤال اكتب `Omar` واضغط Enter.']),
    say('لاحظ الفرق: أدخلت `Sara` أولاً ثم `Omar`، والكود بقي كما هو. أصبح البرنامج يتعامل مع بيانات مختلفة أثناء التشغيل.', 'happy'),
    next,
  ]],
  // المرحلة 3: فهم cin
  ['in-which-line', 'اكتشف السطر المسؤول عن الاستقبال', [
    ...show(nameCode, false),
    say('البرنامج عرض سؤالاً، وانتظر إجابتك، ثم استخدمها. لكن أي سطر استقبل الاسم الذي كتبته؟', 'thinking'),
    next,
    ...ask('in-which-line'),
    mark('cin >> name;'),
    say('السطر `cin >> name;` هو المسؤول عن استقبال الاسم. `cin` هي الأداة التي نقرأ بها ما يدخله المستخدم، و`name` هو المتغير الذي نحفظ فيه القيمة.'),
    next,
  ]],
  ['in-parts', 'افهم كل جزء من التعليمة', [
    ...show(nameCode, false),
    mark('cin'),
    say('قبل أن نستخدم السطر بأنفسنا، لنفهم مكوّناته. أولاً `cin`: تستقبل البيانات التي يكتبها المستخدم.', 'thinking'),
    next,
    mark('>>'),
    say('الرمز `>>` ينقل القيمة المقروءة إلى المتغير الموجود بعده.'),
    next,
    { highlight_text: { anchor: 'name;' } },
    say('`name` هو المتغير الذي ستُحفظ فيه القيمة، و`;` تنهي التعليمة.'),
    next,
    say('عندما يكتب المستخدم `Sara` ويضغط Enter، تقرأ `cin` القيمة ثم تخزّنها في `name`، وبعدها يستطيع `cout << name;` عرضها. لنطابق الأجزاء.', 'happy'),
    next,
    ...ask('in-part-read'),
    ...ask('in-part-arrow'),
    ...ask('in-part-store'),
  ]],
  ['in-direction', 'ما الفرق بين cin وcout؟', [
    ...show(nameCode, false),
    say('`cout` يعرض المعلومات، و`cin` يستقبلها. أمامك ثلاث مهام: اختر التعليمة المناسبة لكل مهمة.', 'playful'),
    next,
    ...ask('in-show-age'),
    ...ask('in-read-age'),
    ...ask('in-show-hello'),
    say('الفرق الأساسي: `cin` يستقبل البيانات، و`cout` يعرضها. لا تعتمد على اتجاه السهم وحده، بل فكّر أولاً في المطلوب من البرنامج.'),
    next,
  ]],
  // المرحلة 4: كتابة أمر الاستقبال
  ['in-city', 'أكمل السطر الناقص', [
    ...show(cityStarter, true),
    mark('اكتب أمر الاستقبال هنا'),
    say('لدينا متغير جاهز اسمه `city`، والبرنامج يعرض سؤالاً لكنه لا يستقبل الإجابة. أضف تعليمة تقرأ اسم المدينة وتحفظه فيه، ثم شغّل وأدخل `Aden`.'),
    task(all(ran, has('\\bcin\\s*>>\\s*city\\s*;'), prints('Enter your city:\nYour city is Aden\n')), [
      'نريد استقبال قيمة من المستخدم.',
      'استخدم الأمر الذي تعلمته قبل قليل.',
      'اكتب `cin` ثم `>>` ثم اسم المتغير.',
    ]),
    say('أنت الآن لا تنسخ تعليمة جاهزة، بل تعرف متى تحتاج إلى `cin` وكيف تكتبها.', 'proud'),
    next,
  ]],
  // المرحلة 5: الترتيب الصحيح
  ['in-silent', 'برنامج يطلب الاسم بصمت', [
    ...show(silentCode, true),
    say('شغّل البرنامج. لاحظ أنه ينتظر إدخال قيمة دون أن يخبرك بما ينبغي كتابته.', 'thinking'),
    task(all(ran, { type: 'output_contains', value: 'Welcome' }), ['شغّل البرنامج، ثم اكتب أي اسم واضغط Enter.']),
    say('هل ترى المشكلة في تجربة المستخدم؟ أضف سطراً يعرض `Enter your name:` قبل أن يستقبل البرنامج الاسم، ثم شغّل.'),
    task(all(ran, has('cout\\s*<<\\s*"Enter your name:"[^;]*;[\\s\\S]*?cin\\s*>>\\s*name\\s*;'), { type: 'output_matches_regex', pattern: '^Enter your name:\\s*Welcome \\S+\\s*$' }), [
      'أين يجب أن يظهر السؤال: قبل القراءة أم بعدها؟',
      'استخدم أمر العرض قبل سطر `cin`.',
      'اكتب `cout << "Enter your name:" << endl;` قبل `cin >> name;`.',
    ]),
    say('البرنامج يستطيع استقبال المعلومات، لكن يجب أن يعرف المستخدم ما المطلوب منه. لذلك نعرض السؤال أولاً ثم نستقبل الإجابة.', 'proud'),
    next,
  ]],
  ['in-reorder', 'هل تنفذ التعليمات بأي ترتيب؟', [
    ...show(wrongOrderCode, false),
    say('في البداية يحتوي المتغير على `Guest`، ثم يعرض البرنامج قيمته، وبعدها يطلب اسمك. توقّع النتيجة، ثم شغّل وأدخل `Mona`.', 'thinking'),
    task(all(ran, prints('Welcome Guest\nEnter your name:\n')), ['شغّل البرنامج، واكتب `Mona` ثم اضغط Enter.']),
    ...ask('in-why-guest'),
    { set_editable: true },
    say('رتّب التعليمات بحيث يطلب البرنامج الاسم أولاً، ثم يستقبله، ثم يعرض رسالة الترحيب. شغّل وأدخل `Mona`.'),
    task(all(ran, has('cout\\s*<<\\s*"Enter your name:"[^;]*;[\\s\\S]*?cin\\s*>>\\s*name\\s*;[\\s\\S]*?cout\\s*<<\\s*"Welcome "\\s*<<\\s*name'), prints('Enter your name:\nWelcome Mona\n')), [
      'ما السطر الذي يستخدم الاسم قبل أن يصل؟',
      'انقل سطر الترحيب إلى ما بعد `cin >> name;`.',
    ]),
    say('يجب أن يستقبل البرنامج القيمة قبل أن يستخدمها في النتيجة. ترتيب الأوامر يحدد ما يحدث أثناء التشغيل.', 'proud'),
    next,
  ]],
  // المرحلة 6: استقبال الأرقام
  ['in-age', 'استقبل عمراً من المستخدم', [
    ...show(ageStarter, true),
    mark('اكتب أمر الاستقبال هنا'),
    say('تذكّر أن `int` يستخدم للأعداد الصحيحة. استقبل العمر واحفظه في `age`، ثم شغّل وأدخل `14`.'),
    task(all(ran, has('\\bcin\\s*>>\\s*age\\s*;'), prints('Enter your age:\nYour age is 14\n')), ['أين ستُحفظ القيمة؟ في المتغير `age`.', 'اكتب `cin >> age;` مكان التعليق.']),
    say('أحسنت. أمر الاستقبال نفسه `cin >>` لم يتغير باختلاف المتغير؛ الذي تغيّر هو نوع البيانات التي نحفظها.', 'proud'),
    next,
  ]],
  ['in-next-year', 'دع الكمبيوتر يحسب بعد الإدخال', [
    ...show(nextYearStarter, true),
    mark('أكمل هنا'),
    say('البرنامج يعرف عمرك الآن. اعرض عمرك في السنة القادمة بالشكل `Next year: 15` عند إدخال `14`. لا تكتب `15` بنفسك، بل اجعل الكمبيوتر يضيف سنة إلى القيمة المستقبلة.'),
    task(all(ran, has('\\bage\\s*\\+\\s*1\\b'), tests(['14\n', 'Enter your age:\nNext year: 15\n'], ['20\n', 'Enter your age:\nNext year: 21\n'])), [
      'تحتاج إلى أمر عرض وعملية جمع على `age`.',
      'ابدأ بـ `cout << "Next year: "` ثم أضف الحساب.',
      'اكتب `cout << "Next year: " << age + 1 << endl;`.',
    ]),
    say('رائع. جمعت بين استقبال البيانات بـ `cin` واستخدامها في عملية حسابية. النتيجة لم تعد ثابتة، بل تعتمد على ما يدخله المستخدم.', 'proud'),
    next,
  ]],
  ['in-decimal', 'استقبل قيمة عشرية', [
    ...show(averageStarter, true),
    mark('اكتب أمر الاستقبال هنا'),
    say('نريد هذه المرة قيمة قد تحتوي على جزء عشري. أكمل أمر الاستقبال، ثم شغّل وأدخل `91.5`.'),
    task(all(ran, has('\\bdouble\\s+average\\b'), has('\\bcin\\s*>>\\s*average\\s*;'), prints('Enter your average:\nYour average is 91.5\n')), ['طريقة الاستقبال هي نفسها التي استخدمتها مع العمر.', 'اكتب `cin >> average;`.']),
    say('طريقة الاستقبال بقيت نفسها، لكن المتغير من نوع `double` فيستقبل قيمة عشرية. المهم أن يناسب نوع المتغير البيانات.', 'happy'),
    next,
  ]],
  // المرحلة 7: أكثر من إدخال
  ['in-two-values', 'اقرأ قيمتين بالترتيب', [
    ...show(twoNumbersCode, false),
    say('البرنامج يستقبل رقمين. توقّع قبل التشغيل: سنُدخل `8` ثم `3`.', 'thinking'),
    next,
    ...ask('in-two-order'),
    { run: { auto_input: '8\n3\n' } },
    { wait_for: { event: 'program_input_finished', check: all(ran, prints('Enter the first number:\nEnter the second number:\nFirst: 8\nSecond: 3\n')), hints: ['راقب القيمة التي ذهبت إلى كل متغير.'] } },
    say('أول تعليمة استقبال أخذت الرقم الأول، والثانية أخذت الرقم التالي. كل `cin` تستقبل القيمة التالية المتاحة بالترتيب.', 'happy'),
    next,
  ]],
  ['in-sum', 'احسب مجموع ما أدخله المستخدم', [
    ...show(sumStarter, true),
    mark('أكمل هنا'),
    say('لدينا متغيران فيهما رقمان أدخلهما المستخدم. اعرض مجموعهما بالشكل `Sum: 7`. جرّب أكثر من مجموعة أرقام، ولا تكتب الناتج بنفسك.'),
    task(all(ran, has('\\ba\\s*\\+\\s*b\\b|\\bb\\s*\\+\\s*a\\b'), tests(
      ['3\n4\n', 'Enter the first number:\nEnter the second number:\nSum: 7\n'],
      ['10\n5\n', 'Enter the first number:\nEnter the second number:\nSum: 15\n'],
      ['12\n8\n', 'Enter the first number:\nEnter the second number:\nSum: 20\n'],
    )), ['المجموع عملية على المتغيرين `a` و`b`.', 'اكتب `cout << "Sum: " << a + b << endl;`.']),
    say('ممتاز. أصبح البرنامج يعمل على بيانات لم تكن معروفة عند كتابة الكود، وهذه هي الفائدة الأساسية من الإدخال.', 'proud'),
    next,
  ]],
  // المرحلة 8: كلمة أم سطر كامل؟
  ['in-missing-word', 'لماذا اختفى الجزء الثاني من الاسم؟', [
    ...show(oneWordCode, false),
    say('البرنامج يطلب الاسم الكامل. شغّله وأدخل `Sara Ahmed` ثم راقب النتيجة.', 'thinking'),
    task(all(ran, prints('Enter your full name:\nWelcome Sara\n')), ['اكتب الكلمتين `Sara Ahmed` في سطر واحد ثم اضغط Enter.']),
    say('لم تظهر كلمة `Ahmed`. هل المشكلة أن `string` لا يقبل المسافات، أم أن طريقة القراءة تتعامل مع النص بطريقة مختلفة؟', 'surprised'),
    next,
    ...ask('in-missing-word'),
    say('`string` يستطيع تخزين نص فيه مسافات، لكن `cin >> name` تقرأ كلمة واحدة وتتوقف عند المسافة.'),
    next,
  ]],
  ['in-getline', 'تعرّف على getline', [
    ...show(fullNameCode, false),
    mark('getline(cin, fullName);'),
    say('نحتاج إلى أمر يقرأ السطر كاملاً. في `getline(cin, fullName);`: ‏`getline` تقرأ السطر كاملاً، و`cin` مصدر البيانات، و`fullName` المتغير الذي نحفظ فيه السطر، والفاصلة تفصل بين المصدر والمتغير.'),
    next,
    say('شغّل المثال وأدخل `Sara Ahmed`.'),
    task(all(ran, prints('Enter your full name:\nWelcome Sara Ahmed\n')), ['اكتب الاسمين معاً في سطر واحد.']),
    say('قارن عند إدخال `Sara Ahmed`: ‏`cin >> fullName;` تعطي `Sara`، أما `getline(cin, fullName);` فتعطي `Sara Ahmed`.', 'happy'),
    next,
  ]],
  ['in-write-getline', 'اكتب قراءة الاسم الكامل', [
    ...show(fullNameStarter, true),
    mark('اكتب تعليمة القراءة هنا'),
    say('شاهدت طريقة قراءة السطر كاملاً وفهمت أجزاءها. اكتب التعليمة بنفسك، وأدخل اسماً من كلمتين وتأكد من ظهوره كاملاً.'),
    task(all(ran, has('\\bgetline\\s*\\(\\s*cin\\s*,\\s*fullName\\s*\\)\\s*;'), tests(
      ['Sara Ahmed\n', 'Enter your full name:\nWelcome Sara Ahmed\n'],
      ['Omar Ali\n', 'Enter your full name:\nWelcome Omar Ali\n'],
    )), [
      'لا نريد قراءة كلمة واحدة، بل السطر كاملاً.',
      'الأمر يبدأ باسم `getline`.',
      'داخل القوسين اكتب `cin` ثم فاصلة ثم اسم المتغير.',
    ]),
    say('ظهر الاسم كاملاً بمسافته.', 'proud'),
    next,
  ]],
  // المرحلة 9: الجمع بين الطريقتين
  ['in-empty-line', 'لماذا استقبل البرنامج سطراً فارغاً؟', [
    ...show(skippedLineCode, false),
    say('هنا طريقتان للإدخال: `cin >>` للعمر و`getline` للمدينة. شغّل البرنامج، أدخل `14` ثم اضغط Enter. هل انتظر حتى تكتب المدينة؟', 'thinking'),
    task(all(ran, prints('Enter your age:\nEnter your city:\nAge: 14\nCity:\n')), ['أدخل العمر `14` فقط ثم راقب الناتج.']),
    say('تجاوز البرنامج إدخال المدينة. الضغط على Enter بعد `14` ترك محرف نهاية السطر في مجرى الإدخال، فوصلت إليه `getline` وقرأته مباشرة على أنه سطر فارغ.', 'surprised'),
    next,
    ...ask('in-empty-line'),
  ]],
  ['in-fix-ws', 'أصلح طريقة القراءة', [
    ...show(skippedLineCode, true),
    mark('getline(cin, city);'),
    say('الحل: `getline(cin >> ws, city);`. ‏`cin` مصدر الإدخال، و`>> ws` يتجاوز المسافات البيضاء قبل القراءة، و`getline` تقرأ السطر، و`city` تحفظه. غيّر سطر القراءة فقط، ثم أدخل `14` و`Aden`.'),
    task(all(ran, has('\\bgetline\\s*\\(\\s*cin\\s*>>\\s*ws\\s*,\\s*city\\s*\\)\\s*;'), tests(
      ['14\nAden\n', 'Enter your age:\nEnter your city:\nAge: 14\nCity: Aden\n'],
      ['20\nSanaa\n', 'Enter your age:\nEnter your city:\nAge: 20\nCity: Sanaa\n'],
    )), ['التغيير داخل قوسي `getline` فقط.', 'ضع `>> ws` بعد `cin` مباشرة.', 'السطر الصحيح: `getline(cin >> ws, city);`.']),
    say('عالجت مشكلة ظهرت بسبب الجمع بين طريقتي الإدخال، ولا بأس إن احتجت إلى إعادة التجربة. ملاحظة: `ws` تتجاوز كل المسافات في بداية السطر، حتى المتعمدة منها، ولا تحتاج إلى تفاصيل ذلك الآن.', 'proud'),
    next,
  ]],
];

const project: Scene = {
  id: 'i-card-project',
  title: 'مشروع: بطاقة بيانات المستخدم',
  checkpoint: true,
  goal: 'برنامج يقرأ الاسم الكامل والعمر والمعدل من المستخدم ثم يعرضها.',
  steps: [
    ...show(projectStarter, true),
    { clear_highlights: true },
    say('وصلنا إلى التطبيق النهائي، دون أي مفهوم جديد. **الخطوة 1:** أنشئ `name` من نوع `string`، و`age` من نوع `int`، و`average` من نوع `double`.'),
    { wait_for: { event: 'edit', check: all(has('\\bstring\\s+name\\s*;'), has('\\bint\\s+age\\s*;'), has('\\bdouble\\s+average\\s*;')), hints: ['لكل متغير: النوع ثم الاسم ثم `;`.'] } },
    say('**الخطوة 2:** اعرض `Enter your name:` مع `endl`، ثم اقرأ السطر كاملاً بـ `getline`.'),
    { wait_for: { event: 'edit', check: has('\\bgetline\\s*\\(\\s*cin\\s*(>>\\s*ws\\s*)?,\\s*name\\s*\\)\\s*;'), hints: ['اكتب `getline(cin, name);` بعد السؤال.'] } },
    say('**الخطوة 3:** اعرض `Enter your age:` واقرأ العمر بـ `cin`، ثم اعرض `Enter your average:` واقرأ المعدل، وكل سؤال مع `endl`.'),
    { wait_for: { event: 'edit', check: all(has('\\bcin\\s*>>\\s*age\\b'), has('\\bcin\\s*>>[^;]*\\baverage\\s*;')), hints: ['اكتب `cin >> age;` ثم `cin >> average;` بعد سؤاليهما.'] } },
    say('**الخطوة 4:** اعرض `Name: ` و`Age: ` و`Average: ` مع القيم، كلٌّ في سطر. ثم شغّل وأدخل `Sara Ahmed` و`14` و`91.5`.'),
    task(all(
      ran,
      has('\\bgetline\\s*\\([^;]*\\bname\\s*\\)\\s*;[\\s\\S]*?\\bcin\\s*>>\\s*age\\b[\\s\\S]*?\\baverage\\s*;'),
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
    say('صنعت برنامجاً يقرأ النصوص والأعداد من المستخدم ويستخدمها في إخراجه. أحسنت!', 'proud'),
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
  title: 'الصندوق الذي يسمع',
  shortTitle: 'الإدخال',
  description: 'حوّل بطاقة باسم ثابت إلى برنامج يسأل ويستمع ويعمل لأي شخص.',
  learn: 'ستستخدم cin وgetline وأنواع البيانات، ثم تبني بطاقة وتختبرها بمدخلات مختلفة.',
  duration: '٢٠–٢٨ دقيقة',
  icon: 'messages',
  starterCode,
  scenes,
};
