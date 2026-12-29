import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const program = (body: string) => `#include <iostream>
using namespace std;

int main() {
${body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n')}
    return 0;
}
`;

const fixedArrayCode = program(`int count;

cout << "How many products? ";
cin >> count;

int quantities[5];

for (int i = 0; i < count; i++) {
    cout << "Enter quantity: ";
    cin >> quantities[i];
}
`);
const reserveStarter = program(`int count;

cout << "How many products? ";
cin >> count;

// اطلب هنا مساحة تكفي لعدد count
`);
const reserveCode = program(`int count;

cout << "How many products? ";
cin >> count;

if (count <= 0) {
    cout << "Invalid number";
    return 0;
}

int* quantities = new int[count];

cout << "Space reserved for "
     << count << " products.";

delete[] quantities;
`);
const scoresStarter = program(`// احجز مساحة لعشرين عدداً صحيحاً
`);
const threeStarter = program(`int* quantities = new int[3];

// خزّن القيم الثلاث واطبعها هنا

delete[] quantities;
`);
const threeSolution = `int* quantities = new int[3];

quantities[0] = 12;
quantities[1] = 25;
quantities[2] = 40;

cout << quantities[0] << endl;
cout << quantities[1] << endl;
cout << quantities[2] << endl;

delete[] quantities;`;
const productsCode = program(`int count;

cout << "Number of products: ";
cin >> count;

if (count <= 0) {
    cout << "Invalid number";
    return 0;
}

int* quantities = new int[count];

for (int i = 0; i < count; i++) {
    cout << "Enter quantity of product "
         << i + 1 << ": ";

    cin >> quantities[i];
}

cout << "\\nStored quantities:\\n";

for (int i = 0; i < count; i++) {
    cout << quantities[i] << endl;
}

delete[] quantities;
`);
const pricesProofCode = program(`int* prices = new int[4];

prices[0] = 10;
prices[1] = 20;
prices[2] = 30;
prices[3] = 40;

cout << prices[2];

delete[] prices;
`);
const reportStarter = program(`int* prices = new int[4];

prices[0] = 100;
prices[1] = 200;
prices[2] = 300;
prices[3] = 400;

cout << "Report completed";

// أضف هنا السطر الذي يحرر المساحة
`);
const reorderStarter = program(`delete[] prices;

int* prices = new int[3];

prices[0] = 50;
prices[1] = 60;
prices[2] = 70;

cout << prices[1];
`);
const dataCode = program(`int* data = new int[10];

// استخدام البيانات

delete[] data;
`);
const leakCode = program(`for (int i = 0; i < 1000; i++) {
    int* report = new int[1000];
}
`);
const expensesStarter = program(`// المرحلة 1: استقبل عدد المصروفات وتحقق منه

// المرحلة 2: احجز المساحة

// المرحلة 3: أدخل المصروفات

// المرحلة 4: احسب المجموع واطبعه

// المرحلة 5: حرر المساحة
`);
const expensesSolution = `#include <iostream>
using namespace std;

int main() {
    int count;

    cout << "How many expenses? ";
    cin >> count;

    if (count <= 0) {
        cout << "Invalid number";
        return 0;
    }

    double* expenses = new double[count];

    for (int i = 0; i < count; i++) {
        cout << "Enter expense " << i + 1 << ": ";
        cin >> expenses[i];
    }

    double total = 0;

    for (int i = 0; i < count; i++) {
        total += expenses[i];
    }

    cout << "\\nTotal expenses: " << total << endl;

    delete[] expenses;

    return 0;
}`;

const ran: CheckCondition = { type: 'ran_without_error' };
/** يبحث في الكود لا في التعليقات: المطابقة لا تبدأ بعد `//` في سطرها. */
const has = (pattern: string, flags = ''): CheckCondition => ({
  type: 'code_matches_regex', pattern: `^(?:[^\\n/]|/(?!/))*?(?:${pattern})`, flags: `m${flags}`,
});
const shows = (pattern: string): CheckCondition => ({ type: 'output_matches_regex', pattern });
const typed = (pattern: string): CheckCondition => ({ type: 'input_matches_regex', pattern });
const not = (condition: CheckCondition): CheckCondition => ({ type: 'not', condition });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
const tests = (...cases: Array<[string, string]>): CheckCondition => ({
  type: 'custom_tests',
  tests: cases.map(([input, expected], index) => ({ input, expected, hidden: index > 0 })),
});
/** سطر تحرير مكتوب فعلاً، لا داخل تعليق. */
const frees = (name: string): CheckCondition => has(`\\bdelete\\s*\\[\\s*\\]\\s*${name}\\s*;`);

const say = (text: string, emotion: Extract<SceneStep, { say: string }>['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
/** شرح ثم انتظار «التالي». */
const tell = (text: string, emotion?: Extract<SceneStep, { say: string }>['emotion']): SceneStep[] => [say(text, emotion), next];
const show = (code: string, editable: boolean): SceneStep[] => [
  { set_code: { code, mode: 'typewriter' } },
  { set_editable: editable },
];
const task = (check: CheckCondition, hints: string[] = []): SceneStep => ({
  wait_for: { event: 'run', check, hints, hint_after_sec: 35 },
});
const ask = (questionId: string): SceneStep[] => [{ quick_check: { question_id: questionId } }, next];
const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });
const cpp = (code: string) => `\`\`\`cpp\n${code}\n\`\`\``;
const output = (text: string) => `\`\`\`plaintext\n${text}\n\`\`\``;

const fixedHints = [
  'راجع الرقم الموجود بين الأقواس المربعة في تعريف المصفوفة.',
  'هل تغيير متغير `count` يعيد إنشاء المصفوفة بحجم جديد؟',
  'المصفوفة تحتوي على خمسة أماكن، مهما كانت قيمة `count`.',
];
const reserveHints = [
  'ابحث عن الطريقة التي تسمح بحجز مساحة أثناء التشغيل.',
  'نريد مساحة لعناصر من النوع `int`.',
  '`new int[count]`',
];
const indexHints = [
  'أول فهرس في المصفوفة هو صفر.',
  'استخدم حلقة تبدأ من `i = 0` وتستمر ما دام `i < count`.',
  'استخدم `quantities[i]` للإدخال، واستخدمها مرة أخرى للعرض.',
];

const spaceRun = (count: number) => task(all(
  ran,
  has('\\bnew\\s+int\\s*\\[\\s*count\\s*\\]'),
  shows(`^How many products\\?\\s*Space reserved for ${count} products\\.\\s*$`),
), [`شغّل البرنامج واكتب \`${count}\` ثم اضغط Enter.`]);

const expensesPrompts = (count: number) => `How many expenses? ${Array.from({ length: count }, (_, i) => `Enter expense ${i + 1}: `).join('')}`;
const totalTests = tests(
  ['4\n15.5\n20\n7.5\n10\n', `${expensesPrompts(4)}\nTotal expenses: 53\n`],
  ['1\n9.25\n', `${expensesPrompts(1)}\nTotal expenses: 9.25\n`],
  ['6\n1\n2\n3\n4\n5\n6\n', `${expensesPrompts(6)}\nTotal expenses: 21\n`],
  ['0\n', 'How many expenses? Invalid number'],
);
const maxTests = tests(
  ['4\n15.5\n20\n7.5\n10\n', `${expensesPrompts(4)}\nTotal expenses: 53\nMax expense: 20\n`],
  ['3\n90\n5\n10\n', `${expensesPrompts(3)}\nTotal expenses: 105\nMax expense: 90\n`],
  ['3\n1\n2\n8\n', `${expensesPrompts(3)}\nTotal expenses: 11\nMax expense: 8\n`],
);
const expensesBase = [
  has('\\bdouble\\s*\\*\\s*expenses\\s*=\\s*new\\s+double\\s*\\[\\s*count\\s*\\]\\s*;'),
];
const finished = all(ran, ...expensesBase, frees('expenses'), totalTests);

const plan: Array<[id: string, title: string, steps: SceneStep[]]> = [
  // المشهد 1: عدد السجلات غير معروف مسبقاً
  ['mem-fixed-size', 'عدد السجلات غير معروف مسبقاً', [
    ...show(fixedArrayCode, false),
    ...tell("**السياق:** يعمل موظف في متجر على برنامج يسجل كميات المنتجات التي وصلت إلى المخزن.\n\nفي بعض الأيام تصل 5 منتجات، وفي أيام أخرى تصل 20 أو 100 منتج.\n\nالمطلوب: برنامج يستقبل عدد المنتجات أولاً، ثم يسجل كمية كل منتج.", 'welcome'),
    mark('int quantities[5];'),
    ...tell("قبل أن نكتب البرنامج، نحتاج إلى تحديد شيء مهم: **كم عنصراً سنخزن؟**\n\nلنفترض أننا كتبنا:\n\n" + cpp('int quantities[5];') + "\n\nهذا يعني أننا أنشأنا مصفوفة تتسع لخمسة أعداد صحيحة فقط.\n\nيمكننا تخزين خمس كميات فيها، لكن ماذا لو أدخل الموظف أن عدد المنتجات 8؟\n\nالمصفوفة لم تصبح أكبر تلقائياً. هي ما زالت تتسع لخمسة عناصر فقط.", 'thinking'),
    ...tell("**المشكلة ليست أننا لا نعرف كيف نخزن البيانات، بل أننا لا نعرف حجم المساحة التي نحتاج إليها إلا بعد تشغيل البرنامج.**", 'thinking'),
    say("**جرّب بنفسك:**\n\nشغّل البرنامج وأدخل `3`، ثم أدخل ثلاث كميات."),
    task(all(ran, typed('^\\s*3\\s'), shows('^How many products\\?\\s*(Enter quantity:\\s*){3}$')), fixedHints),
    say("الآن شغّله مرة أخرى وأدخل `8`، ثم أدخل الكميات."),
    task(all(typed('^\\s*8\\s'), shows('^How many products\\?\\s*(Enter quantity:\\s*)+')), fixedHints),
    // تغيير الكود هنا يمسح نتيجة التشغيل؛ فالتشغيل الفاشل المتعمد لا يُسقط سؤال الفهم التالي.
    ...show(fixedArrayCode.replace('int quantities[5];', 'int quantities[5]; // خمسة أماكن فقط'), false),
    mark('int quantities[5];'),
    ...tell("لاحظ أن المصفوفة لا توفر ثمانية أماكن لمجرد أن المستخدم طلب ذلك.\n\nقد يتوقف البرنامج بخطأ، وقد يبدو أنه عمل؛ وفي الحالتين كتب خارج حدود المصفوفة، وهذا سلوك غير معرّف.", 'surprised'),
    ...ask('mem-fixed-why'),
    ...tell("**خطأ شائع:** أن تعتقد أن هذا السطر:\n\n" + cpp('int quantities[5];') + "\n\nيعني أن حجم المصفوفة سيتغير إذا غيّرت قيمة متغير آخر.\n\nهذا غير صحيح. الرقم `5` هنا يحدد حجم المصفوفة، وليس قيمة ابتدائية قابلة للتغيير."),
    ...tell("**أثبت فهمك:** أكمل الجملة في ذهنك:\n\n«نحتاج إلى طريقة مختلفة عن المصفوفة ذات الحجم الثابت عندما ________.»\n\nثم اضغط «التالي» لتقارن إجابتك.", 'thinking'),
    ...tell("**الإجابة المتوقعة:** عندما لا نعرف عدد العناصر قبل تشغيل البرنامج، ونحتاج إلى تحديد المساحة بعد معرفة العدد.", 'happy'),
  ]],
  // المشهد 2: حجز مساحة بعد معرفة العدد
  ['mem-new', 'حجز مساحة بعد معرفة العدد', [
    ...show(reserveStarter, true),
    ...tell("**السياق:** موظف المتجر أدخل عدد المنتجات التي وصلت اليوم:\n\n**8** منتجات تحتاج إلى تسجيل كمياتها.\n\nالآن أصبح البرنامج يعرف أنه يحتاج إلى ثمانية أماكن، وليس خمسة.", 'welcome'),
    ...tell("في المشهد السابق، كانت المشكلة أن حجم المصفوفة حُدد مسبقاً.\n\nالآن سنستخدم طريقة تسمح للبرنامج بطلب مساحة أثناء التشغيل.\n\nنستخدم الكلمة:\n\n" + cpp('new') + "\n\nوعندما نريد مساحة لمجموعة عناصر، نكتب:\n\n" + cpp('new int[count]')),
    ...tell("معنى ذلك: اطلب مساحة تكفي لتخزين `count` عناصر من النوع `int`.\n\nإذا كانت قيمة `count` تساوي 8، فسيطلب البرنامج مساحة تكفي لثمانية أعداد صحيحة.\n\nانتبه: `new[]` لا يحفظ البيانات التي سيدخلها الموظف، بل يحجز أماكن في الذاكرة يمكن استخدامها لتخزين تلك البيانات."),
    mark('اطلب هنا مساحة تكفي لعدد count'),
    say("البرنامج يقرأ العدد:\n\n" + cpp('int count;\ncin >> count;') + "\n\nبعد أن عرف البرنامج عدد العناصر، كيف يمكنه طلب مساحة تكفي لهذا العدد؟\n\nاحفظ العنوان في مؤشر اسمه `quantities`، واكتب محاولتك بنفسك، ثم شغّل وأدخل `8`.", 'thinking'),
    task(all(ran, has('\\bint\\s*\\*\\s*quantities\\s*=\\s*new\\s+int\\s*\\[\\s*count\\s*\\]\\s*;')), reserveHints),
    ...tell("هذا هو الحل:\n\n" + cpp('int* quantities = new int[count];'), 'proud'),
    ...tell("لنفكك السطر إلى جزأين:\n\n" + cpp('new int[count]') + "\n\nهذا الجزء يطلب مساحة تكفي لعدد `count` من الأعداد الصحيحة.\n\nأما:\n\n" + cpp('quantities') + "\n\nفهو اسم مؤشر سنستخدمه للاحتفاظ بعنوان المساحة التي حجزناها.\n\nأي أن البرنامج لم يحجز مساحة فقط، بل احتفظ أيضاً بعنوانها حتى نستطيع الوصول إليها لاحقاً."),
    ...show(reserveCode, true),
    mark('delete[] quantities;'),
    ...tell("هذا هو الكود الكامل.\n\nوعند إدخال 8 يكون الناتج:\n\n" + output('How many products? 8\nSpace reserved for 8 products.') + "\n\n**ملاحظة:** وضعنا `delete[]` هنا حتى لا نترك المساحة المحجوزة دون تحرير. سنشرح دوره بالتفصيل في مشهد لاحق."),
    say("**جرّب بيدك** ثلاث قيم، دون تغيير أي رقم في الكود:\n\n| العدد المدخل | المساحة المطلوبة |\n| --- | --- |\n| 3 | ثلاثة أعداد صحيحة |\n| 8 | ثمانية أعداد صحيحة |\n| 15 | خمسة عشر عدداً صحيحاً |\n\nابدأ بإدخال `3`."),
    spaceRun(3),
    say("الآن شغّل وأدخل `8`."),
    spaceRun(8),
    say("وأخيراً أدخل `15`."),
    spaceRun(15),
    ...tell("**فكّر قبل أن تضغط «التالي»:**\n\n- ما الذي تغير بين التشغيل الأول والثاني؟\n- هل احتجنا إلى تغيير الرقم داخل تعريف المصفوفة يدوياً؟", 'thinking'),
    ...tell("تغير العدد الذي أدخلته، ومعه حجم المساحة المطلوبة.\n\nولم نغيّر أي رقم في الكود: `new int[count]` يأخذ الحجم من قيمة `count` أثناء التشغيل.", 'happy'),
    ...tell("**خطأ شائع 1:**\n\n" + cpp('int quantities = new int[count];') + "\n\nهذا غير صحيح؛ لأن `new int[count]` يعيد عنوان مساحة، وليس عدداً صحيحاً واحداً.\n\n**التصحيح:**\n\n" + cpp('int* quantities = new int[count];')),
    ...tell("**خطأ شائع 2:**\n\n" + cpp('int* quantities = new int[5];') + "\n\nثم الاعتقاد أن البرنامج حجز مساحة بعدد العناصر الذي أدخله المستخدم.\n\nهذا السطر يحجز خمسة عناصر دائماً، وليس العدد الموجود في `count`."),
    ...show(scoresStarter, true),
    say("**أثبت فهمك:** اكتب سطراً واحداً يحجز مساحة لعشرين عدداً صحيحاً، ويحفظ عنوانها في مؤشر اسمه `scores`، ثم شغّل."),
    task(all(ran, has('\\bint\\s*\\*\\s*scores\\s*=\\s*new\\s+int\\s*\\[\\s*20\\s*\\]\\s*;')), ['اتبع شكل السطر: `int* اسم_المؤشر = new int[العدد];`.']),
    ...tell("إذا كانت قيمة `count` تساوي 20، فما الفرق بين استخدام `new int[20]` و`new int[count]`؟\n\nفكّر ثم اضغط «التالي».", 'thinking'),
    ...tell("في هذه الحالة كلاهما يحجز عشرين عنصراً، لكن استخدام `count` يسمح بتحديد الحجم اعتماداً على قيمة أدخلها المستخدم.", 'happy'),
  ]],
  // المشهد 3: استخدام المساحة المحجوزة
  ['mem-use', 'استخدام المساحة المحجوزة', [
    ...show(threeStarter, false),
    ...tell("**السياق:** حجز البرنامج مساحة لثمانية منتجات، لكن الموظف لم يسجل أي كمية بعد.\n\nلدينا الآن مساحة تكفي لثمانية أعداد صحيحة. لكن حجز المساحة لا يعني أن الكميات أصبحت موجودة فيها.\n\nعلينا أن نضع بيانات المنتجات داخل هذه الأماكن.", 'welcome'),
    ...tell("تذكر كيف كنت تصل إلى عناصر المصفوفة:\n\n" + cpp('quantities[0]\nquantities[1]\nquantities[2]') + "\n\nنستطيع استخدام الفكرة نفسها مع المساحة التي حجزناها باستخدام `new[]`."),
    ...tell("فمثلاً:\n\n" + cpp('quantities[0] = 12;') + "\n\nيضع الرقم 12 في العنصر الأول.\n\nوهذا:\n\n" + cpp('quantities[1] = 25;') + "\n\nيضع الرقم 25 في العنصر الثاني.\n\n**المؤشر `quantities` يحتفظ بعنوان بداية المساحة، ويمكن استخدام الفهرسة للوصول إلى عناصرها.**"),
    { set_editable: true },
    mark('خزّن القيم الثلاث واطبعها هنا'),
    say("**دورك:**\n\n- خزّن `12` في العنصر الأول.\n- خزّن `25` في العنصر الثاني.\n- خزّن `40` في العنصر الثالث.\n- اطبع القيم الثلاث، كل قيمة في سطر.\n\nاكتب وحاول التشغيل."),
    task(all(
      ran,
      has('quantities\\s*\\[\\s*0\\s*\\]\\s*=\\s*12\\b'),
      has('quantities\\s*\\[\\s*1\\s*\\]\\s*=\\s*25\\b'),
      has('quantities\\s*\\[\\s*2\\s*\\]\\s*=\\s*40\\b'),
      has('cout[^;]*quantities\\s*\\['),
      { type: 'output_equals_trim_end', value: '12\n25\n40\n' },
    ), ['أول فهرس في المصفوفة هو صفر.', 'خزّن بالشكل `quantities[0] = 12;` ثم اطبع العنصر بـ `cout << quantities[0] << endl;`.']),
    ...tell("أحسنت. هذا هو الحل:\n\n" + cpp(threeSolution) + "\n\n**الناتج:**\n\n" + output('12\n25\n40'), 'proud'),
    ...show(productsCode, false),
    say("**تطبيق عملي كامل:** تسجيل كميات المنتجات.\n\nشغّل البرنامج، وأدخل `3`، ثم الكميات `12` و`25` و`40`."),
    task(all(ran, typed('^\\s*3\\s+12\\s+25\\s+40\\s*$'), shows('Stored quantities:\\s+12\\s+25\\s+40\\s*$')), ['أدخل `3` ثم `12` ثم `25` ثم `40`، واضغط Enter بعد كل عدد.']),
    ...tell("**مثال للناتج:**\n\n" + output('Number of products: 3\nEnter quantity of product 1: 12\nEnter quantity of product 2: 25\nEnter quantity of product 3: 40\n\nStored quantities:\n12\n25\n40'), 'happy'),
    { set_editable: true },
    say("**غيّر البرنامج بيدك** ليعمل على درجات ثلاثة طلاب بدلاً من كميات المنتجات:\n\n- اطلب عدد الطلاب.\n- احجز مساحة تناسب عددهم.\n- استقبل درجة كل طالب.\n- اطبع الدرجات التي تم تسجيلها.\n\nغيّر الرسائل والأسماء لتتحدث عن الطلاب والدرجات (مثل `students` و`grade`)، ثم شغّل وأدخل `3` وثلاث درجات."),
    task(all(
      ran,
      typed('^\\s*3\\s+\\S+\\s+\\S+\\s+\\S+'),
      has('students?|grades?|scores?|marks?|طالب|طلاب|درج', 'i'),
      not(has('"[^"\\n]*(product|quantit)[^"\\n]*"', 'i')),
      has('\\bnew\\s+(int|double|float)\\s*\\[\\s*[A-Za-z_]\\w*\\s*\\]'),
      has('cin\\s*>>\\s*[A-Za-z_]\\w*\\s*\\['),
      has('cout[^;]*<<\\s*[A-Za-z_]\\w*\\s*\\['),
      frees('[A-Za-z_]\\w*'),
    ), indexHints),
    ...tell("ممتاز. الفكرة نفسها تعمل مع أي بيانات: عدد، ثم حجز، ثم حلقة إدخال، ثم حلقة عرض، ثم تحرير.", 'proud'),
    ...tell("**أسئلة حقيقية، فكّر ثم اضغط «التالي»:**\n\n1. إذا حجزت مساحة لثلاثة عناصر، فما الفهارس الصحيحة التي يمكن استخدامها؟\n2. هل يمكن قراءة `quantities[2]` قبل أن تخزن فيها قيمة؟", 'thinking'),
    ...tell("1. الفهارس الصحيحة: `0` و`1` و`2`.\n2. لا ينبغي ذلك: المكان موجود، لكن لم نضع فيه قيمة بعد، فلا يُعرف ما الذي ستقرؤه."),
    ...tell("**خطأ شائع 1:**\n\n" + cpp('quantities[count] = 50;') + "\n\nإذا كان `count` يساوي 3، فهذا يحاول الوصول إلى الفهرس 3، وهو خارج حدود العناصر الثلاثة.\n\nالفهارس الصحيحة هي:\n\n" + output('0, 1, 2')),
    ...tell("**خطأ شائع 2:**\n\n" + cpp('int* quantities = new int[3];\n\ncout << quantities[0];') + "\n\nثم توقع أن تظهر قيمة صفر.\n\nهذا غير مضمون. عند حجز مصفوفة من أعداد `int` بهذه الطريقة، لا تُهيّأ العناصر تلقائياً إلى الصفر. يجب تخزين قيمة في العنصر قبل قراءة قيمته."),
    ...show(pricesProofCode, false),
    say("**أثبت فهمك:** قبل التشغيل، حدد ما الذي سيطبعه هذا البرنامج، ولماذا.\n\nثم شغّل لتتحقق.", 'thinking'),
    task(all(ran, { type: 'output_equals_trim_end', value: '30' }), ['اضغط تشغيل بعد أن تحدد توقعك.']),
    ...tell("الناتج:\n\n" + output('30') + "\n\nلا يكفي أن تعرف الرقم؛ السبب أن `prices[2]` هو العنصر **الثالث** لأن الفهرسة تبدأ من صفر.", 'happy'),
  ]],
  // المشهد 4: تحرير المساحة
  ['mem-delete', 'متى تنتهي الحاجة إلى المساحة؟', [
    ...show(reportStarter, false),
    ...tell("**السياق:** انتهى الموظف من إدخال الكميات وطباعة التقرير.\n\nلم يعد البرنامج بحاجة إلى مساحة تخزين الكميات التي حجزها لهذا العمل.", 'welcome'),
    ...tell("عندما نكتب:\n\n" + cpp('int* quantities = new int[5];') + "\n\nيطلب البرنامج مساحة من الذاكرة أثناء التشغيل.\n\nوعندما ينتهي من استخدام هذه المساحة، يجب أن يخبر البرنامج أن هذه المساحة لم تعد مطلوبة."),
    ...tell("نستخدم:\n\n" + cpp('delete[] quantities;') + "\n\nهذا الأمر يحرر المساحة التي حجزناها للمصفوفة.\n\nلاحظ أننا استخدمنا الأقواس المربعة `[]`؛ لأننا حجزنا مجموعة عناصر باستخدام `new[]`."),
    { set_editable: true },
    mark('أضف هنا السطر الذي يحرر المساحة'),
    say("انتهى البرنامج من استخدام الأسعار. ما السطر الذي يجب إضافته لتحرير المساحة المحجوزة؟\n\nاكتب محاولتك ثم شغّل.", 'thinking'),
    task(all(ran, frees('prices'), has('cout\\s*<<\\s*"Report completed"[^;]*;[\\s\\S]*delete\\s*\\[\\s*\\]\\s*prices'), shows('^Report completed\\s*$')), ['المساحة محجوزة بـ `new[]`، فبأي أمر تُحرر؟', 'اكتب `delete[] prices;` بعد سطر الطباعة.']),
    ...tell("**الحل:**\n\n" + cpp('cout << "Report completed";\n\ndelete[] prices;\n\nreturn 0;'), 'proud'),
    ...tell("| الأمر | وظيفته |\n| --- | --- |\n| `new int[4]` | يحجز مساحة لأربعة أعداد صحيحة |\n| `prices` | يحتفظ بعنوان بداية المساحة |\n| `prices[0]` | يصل إلى العنصر الأول |\n| `delete[] prices` | يحرر المساحة المحجوزة |"),
    ...tell("انتبه إلى نقطة مهمة: `delete[]` لا يعني حذف المتغير `prices` من الكود، ولا يعني أن المؤشر أصبح تلقائياً آمناً للاستخدام.\n\nهو يحرر المساحة التي كان المؤشر يشير إليها.", 'thinking'),
    ...show(reorderStarter, true),
    say("**تجربة اكتشاف:** رتّب الأسطر ترتيباً صحيحاً، ثم شغّل.\n\nالبرنامج بترتيبه الحالي لا يُترجم.", 'playful'),
    task(all(
      ran,
      has('new\\s+int\\s*\\[\\s*3\\s*\\]\\s*;[\\s\\S]*prices\\s*\\[\\s*0\\s*\\]\\s*=\\s*50[\\s\\S]*cout[^;]*prices\\s*\\[\\s*1\\s*\\][^;]*;[\\s\\S]*delete\\s*\\[\\s*\\]\\s*prices'),
      has('prices\\s*\\[\\s*1\\s*\\]\\s*=\\s*60[\\s\\S]*cout'),
      has('prices\\s*\\[\\s*2\\s*\\]\\s*=\\s*70'),
      not(has('delete\\s*\\[\\s*\\]\\s*prices[\\s\\S]*(cout|prices\\s*\\[)')),
      { type: 'output_equals_trim_end', value: '60' },
    ), ['لا يمكن استخدام المؤشر قبل تعريفه.', 'الترتيب: احجز، ثم خزّن، ثم اطبع، ثم حرر.']),
    ...tell("**الترتيب الصحيح:** احجز، ثم خزّن، ثم استخدم، ثم حرر.\n\n" + cpp('int* prices = new int[3];\n\nprices[0] = 50;\nprices[1] = 60;\nprices[2] = 70;\n\ncout << prices[1];\n\ndelete[] prices;'), 'proud'),
    ...tell("**خطأ شائع:** استخدام\n\n" + cpp('delete prices;') + "\n\nبدلاً من:\n\n" + cpp('delete[] prices;') + "\n\nعندما يكون الحجز باستخدام `new[]`، يجب أن يكون التحرير باستخدام `delete[]`.\n\n**قاعدة عملية:**\n\n" + cpp('new      -> delete\nnew[]    -> delete[]')),
    ...show(dataCode, false),
    ...tell("**أثبت فهمك:**\n\n- ما الذي تم تحريره؟\n- لماذا استخدمنا `delete[]` وليس `delete`؟\n\nأجب ثم اضغط «التالي».", 'thinking'),
    ...tell("المساحة المخصصة لعشرة عناصر هي التي تحررت، واستخدمنا `delete[]` لأن الحجز كان لمصفوفة وليس لعنصر واحد.", 'happy'),
  ]],
  // المشهد 5: تسرب الذاكرة
  ['mem-leak', 'ماذا يحدث إذا نسينا تحرير الذاكرة؟', [
    ...show(program(`int* report = new int[100];

// معالجة التقرير
`), false),
    ...tell("**السياق:** لدى شركة برنامج يستقبل تقارير المخزون طوال اليوم.\n\nفي كل مرة يصل تقرير جديد، يحجز البرنامج مساحة لتخزين بياناته.\n\nلكن المبرمج نسي تحرير المساحة بعد انتهاء معالجة كل تقرير.", 'welcome'),
    ...tell("لننظر إلى هذا البرنامج.\n\nالبرنامج حجز مساحة لمئة عدد صحيح، وانتهت معالجة التقرير، لكن لم نكتب أمر تحرير المساحة.\n\nإذا انتهى البرنامج مباشرة، فغالباً سيحرر نظام التشغيل ذاكرة العملية عند انتهائها.\n\nلكن المشكلة تظهر عندما يستمر البرنامج في العمل، ويكرر الحجز مرات كثيرة دون تحرير المساحات السابقة.", 'thinking'),
    ...show(leakCode, false),
    mark('int* report = new int[1000];'),
    ...tell("في كل دورة من الحلقة، يحجز البرنامج مساحة جديدة.\n\n**أين عنوان المساحة السابقة بعد أن تبدأ الدورة التالية؟**\n\nحاول الإجابة، ثم اضغط «التالي».", 'thinking'),
    ...tell("في كل دورة، يحصل المؤشر `report` على عنوان مساحة جديدة.\n\nلكننا لم نحرر المساحة التي حجزناها في الدورة السابقة، ولم نحتفظ بعنوانها في مؤشر آخر.\n\nعندما نغيّر قيمة المؤشر، نفقد الطريق الذي كنا نصل من خلاله إلى المساحة القديمة. تبقى المساحة محجوزة، لكن البرنامج لم يعد يحتفظ بعنوان يمكنه استخدامه لتحريرها.\n\nهذا يسمى **تسرب الذاكرة** (Memory Leak)."),
    ...tell("**ما يحدث في البرنامج:**\n\n| الدورة | المساحات المحجوزة | أين يشير `report`؟ |\n| --- | --- | --- |\n| الأولى | مساحة 1 | مساحة 1 |\n| الثانية | مساحة 1 (لم تُحرر وفُقد عنوانها)، مساحة 2 | مساحة 2 |\n| الثالثة | مساحة 1، مساحة 2، مساحة 3 | مساحة 3، والعناوين السابقة فُقدت |\n\nرسم توضيحي لتغير عنوان المؤشر، وليس تمثيلاً لحجم الذاكرة الفعلي."),
    { set_editable: true },
    say("**أصلح البرنامج** بحيث تُحرر كل مساحة بعد الانتهاء من استخدامها، ثم شغّل."),
    task(all(ran, has('for\\s*\\([^)]*\\)\\s*\\{[^}]*new\\s+int\\s*\\[\\s*1000\\s*\\][^}]*delete\\s*\\[\\s*\\]\\s*report\\s*;[^}]*\\}'), frees('report')), ['أين يجب أن يكون التحرير: داخل الحلقة أم بعدها؟', 'ضع `delete[] report;` داخل الحلقة بعد سطر الحجز.']),
    ...tell("**الحل:**\n\n" + cpp('for (int i = 0; i < 1000; i++) {\n    int* report = new int[1000];\n\n    // معالجة التقرير\n\n    delete[] report;\n}') + "\n\nالآن كل مساحة يتم تحريرها قبل الانتقال إلى الدورة التالية.", 'proud'),
    ...tell("**سؤالان مهمان، فكّر ثم اضغط «التالي»:**\n\n1. لماذا لا يكفي أن نكتب `report = nullptr` بدلاً من `delete[] report`؟\n2. لماذا يصبح فقدان عنوان المساحة مشكلة إذا لم نحررها قبل ذلك؟", 'thinking'),
    ...tell("- `nullptr` يغير قيمة المؤشر فقط، ولا يحرر المساحة المحجوزة.\n- فقدان العنوان يجعل الوصول إلى المساحة لتحريرها مستحيلاً من خلال ذلك المؤشر."),
    ...show(program(`int* values = new int[3];

values[0] = 10;

delete[] values;

cout << values[0];
`), false),
    mark('cout << values[0];'),
    ...tell("**خطأ شائع آخر: استخدام المساحة بعد تحريرها.**\n\nهنا حررنا المساحة، ثم حاولنا قراءة عنصر منها.\n\nهذا استخدام غير صحيح؛ لأن المساحة لم تعد صالحة للاستخدام من خلال هذا المؤشر.", 'surprised'),
    ...tell("يمكن بعد التحرير كتابة:\n\n" + cpp('values = nullptr;') + "\n\nلكن افهم أن هذا لا يحرر الذاكرة؛ التحرير حصل بالفعل عند `delete[]`."),
    ...tell("**أثبت فهمك:** حدد الحالة الصحيحة.\n\n**الحالة A**\n\n" + cpp('int* p = new int[5];\ndelete[] p;') + "\n\n**الحالة B**\n\n" + cpp('int* p = new int[5];\np = nullptr;') + "\n\n**الحالة C**\n\n" + cpp('int* p = new int[5];\ndelete[] p;\np = nullptr;'), 'thinking'),
    ...tell("- **A:** تحرير صحيح للمساحة.\n- **B:** تسرب ذاكرة؛ فقدنا العنوان دون تحرير المساحة.\n- **C:** تحرير المساحة، ثم جعل المؤشر لا يشير إلى المساحة المحررة.", 'happy'),
  ]],
  // المشهد 6: تسجيل المصروفات اليومية
  ['mem-expenses', 'تحدي عملي: تسجيل المصروفات اليومية', [
    ...show(expensesStarter, true),
    ...tell("**السياق:** يحتاج موظف إلى برنامج يسجل مصروفات العمل اليومية.\n\nعدد المصروفات غير معروف قبل تشغيل البرنامج؛ فقد تكون هناك 4 مصروفات أو 12 أو 30.\n\nالمطلوب أن يتعامل البرنامج مع:\n\n1. عدد المصروفات.\n2. قيمة كل مصروف.\n3. مجموع المصروفات.\n4. تحرير المساحة بعد انتهاء الحساب.", 'welcome'),
    ...tell("لن أكتب البرنامج بدلاً منك.\n\nأمامك المطلوب، وأنت ستبني البرنامج خطوة بخطوة.\n\nتذكر أن عدد المصروفات يأتي من المستخدم، لذلك لا يمكنك الاعتماد على مصفوفة بحجم ثابت."),
    say("**المرحلة 1: استقبال العدد**\n\nاطلب عدد المصروفات وخزّنه في `count`:\n\n" + output('How many expenses? 4') + "\n\nتحقق من أنه أكبر من صفر؛ وإلا فاطبع `Invalid number` وأنهِ البرنامج."),
    task(all(ran, typed('^\\s*[1-9]'), has('cin\\s*>>\\s*count\\b'), tests(['4\n', 'How many expenses? '], ['0\n', 'How many expenses? Invalid number'])), ['عرّف `int count;` ثم اطبع السؤال دون `endl` واقرأ العدد.', 'استخدم `if (count <= 0)` واطبع داخلها `Invalid number` ثم `return 0;`.']),
    say("**المرحلة 2: حجز المساحة**\n\nالآن يعرف البرنامج عدد المصروفات.\n\nاستخدم `new[]` واحفظ عنوان المساحة في مؤشر اسمه `expenses`، ثم شغّل."),
    task(all(ran, ...expensesBase), ['نحتاج إلى مساحة لعناصر من النوع `double`، لأن المصروفات قد تحتوي على أرقام عشرية.', '`new double[...]`']),
    say("**المرحلة 3: إدخال المصروفات**\n\nاستخدم حلقة لتسجيل القيم، وأدخل مثلاً:\n\n" + output('Enter expense 1: 15.5\nEnter expense 2: 20\nEnter expense 3: 7.5\nEnter expense 4: 10')),
    task(all(ran, typed('^\\s*4\\s+\\S+\\s+\\S+\\s+\\S+\\s+\\S+'), ...expensesBase, has('cin\\s*>>\\s*expenses\\s*\\['), shows('^How many expenses\\?\\s*Enter expense 1:\\s*Enter expense 2:\\s*Enter expense 3:\\s*Enter expense 4:')), ['استخدم حلقة تبدأ من `i = 0` وتستمر ما دام `i < count`.', 'اطبع `"Enter expense " << i + 1 << ": "` ثم اقرأ `expenses[i]`.']),
    say("**المرحلة 4: حساب المجموع**\n\nأنشئ متغيراً للمجموع اسمه `total`، واجمع فيه جميع القيم المخزنة، ثم اطبعه بعد سطر فارغ بالشكل:\n\n" + output('Total expenses: 53')),
    task(all(ran, ...expensesBase, has('expenses\\s*\\['), totalTests), ['`total = total + expenses[i];`', 'ابدأ `total` من صفر، واجعل نوعه `double`.', 'اطبع `"\\nTotal expenses: " << total << endl`.']),
    say("**المرحلة 5: تحرير المساحة**\n\nما السطر الذي يجب أن يكون في نهاية العمل، بعد الانتهاء من استخدام البيانات؟\n\nأضفه ثم شغّل.", 'thinking'),
    task(finished, ['حجزت بـ `new[]`، فحرر بالأمر المقابل بعد طباعة المجموع.', '`delete[] expenses;`']),
    ...tell("**الناتج المتوقع:**\n\n" + output('How many expenses? 4\n\nEnter expense 1: 15.5\nEnter expense 2: 20\nEnter expense 3: 7.5\nEnter expense 4: 10\n\nTotal expenses: 53') + "\n\nوهذا الحل المرجعي لتقارنه ببرنامجك:\n\n" + cpp(expensesSolution), 'proud'),
    say("**اختبار التغيير:** شغّل البرنامج مرة أخرى بعدد مختلف عن 4، دون تغيير الكود."),
    task(all(finished, typed('^\\s*(?!4\\s)[1-9]')), ['لا تغيّر الكود؛ غيّر العدد الذي تدخله فقط.']),
    { ask_choice: { question: 'تحدٍّ إضافي واحد: أضف جزءاً يعرض أكبر مصروف تم تسجيله. هل تريد تجربته؟', options: [
      { id: 'max', label: 'أجرّب التحدي', next: 'mem-max' },
      { id: 'skip', label: 'أنتقل إلى الاختبار النهائي', next: 'mem-final' },
    ] } },
  ]],
  ['mem-max', 'تحدٍّ إضافي: أكبر مصروف', [
    { set_editable: true },
    say("**تحدٍّ إضافي:** أضف جزءاً يعرض أكبر مصروف تم تسجيله، في سطر بعد المجموع بالشكل:\n\n" + output('Total expenses: 53\nMax expense: 20') + "\n\nالمساحة يجب أن تبقى غير محررة حتى تنتهي من قراءتها."),
    task(all(ran, ...expensesBase, frees('expenses'), maxTests), ['مر على العناصر المخزنة وقارن كل عنصر بأكبر قيمة وجدتها.', 'ابدأ بأكبر قيمة تساوي `expenses[0]`، وأنهِ المقارنة قبل `delete[]`.']),
    ...tell("ممتاز. مررت على العناصر المخزنة وقارنتها، ثم حررت المساحة بعد آخر استخدام لها.", 'proud'),
  ]],
];

const finalQuiz: Scene = {
  id: 'mem-final',
  title: 'اختبار الفهم',
  checkpoint: true,
  goal: 'استخدام new[] و delete[] وفهم أخطاء التعامل مع الذاكرة.',
  steps: [
    ...show(expensesStarter, false),
    { clear_highlights: true },
    ...tell("**اختبار الفهم:** خمسة أسئلة تقيس هل تستطيع استخدام `new[]` و`delete[]` وفهم أخطاء التعامل مع الذاكرة.", 'playful'),
    ...ask('mem-final-reserve'),
    ...ask('mem-final-index'),
    ...ask('mem-final-lost'),
    ...ask('mem-final-free'),
    ...ask('mem-final-after'),
    ...tell("**معيار الإتقان:** أن تستطيع دون نسخ الحل:\n\n- شرح لماذا لا تكفي المصفوفة ذات الحجم الثابت عندما لا نعرف العدد مسبقاً.\n- استقبال العدد من المستخدم وطلب مساحة تناسبه باستخدام `new[]`.\n- حفظ عنوان المساحة في مؤشر.\n- تخزين البيانات وقراءتها باستخدام الفهرسة والحلقات.\n- تحرير المساحة باستخدام `delete[]` بعد الانتهاء.\n- اكتشاف تسرب الذاكرة الناتج عن فقدان عنوان المساحة دون تحريرها.\n- تجنب الوصول إلى البيانات بعد تحرير المساحة."),
    say("**ملاحظة تعليمية:** في C++ الحديثة، يكون `vector` غالباً الاختيار الأفضل عندما نحتاج إلى مجموعة عناصر يتغير حجمها؛ لأنه يدير الذاكرة تلقائياً. لكن تعلم `new[]` و`delete[]` هنا مهم لفهم كيفية حجز الذاكرة وإدارتها يدوياً.\n\nسنؤجل المؤشرات الذكية وإدارة الذاكرة المتقدمة إلى مرحلة لاحقة.", 'proud'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'dynamic-arrays' } },
    { mark_concept_learned: { concept_id: 'delete-array' } },
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, steps], index): Scene => ({ id, title, steps, next: plan[index + 1]?.[0] ?? finalQuiz.id })),
  finalQuiz,
];

export const dynamicMemoryChallenge: Challenge = {
  id: 'dynamic-memory',
  number: 16,
  title: 'الذاكرة الديناميكية في C++',
  shortTitle: 'الذاكرة',
  description: 'كيف يحجز البرنامج مساحة للبيانات عندما لا يعرف عددها مسبقًا؟',
  learn: 'تحجز مساحة أثناء التشغيل بـ new[]، وتخزن فيها بياناتك، ثم تحررها بـ delete[] وتتجنب تسرب الذاكرة.',
  duration: '٣٠–٤٠ دقيقة',
  icon: 'box',
  starterCode: fixedArrayCode,
  scenes,
};
