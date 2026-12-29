import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const indent = (body: string) => body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n');
const program = (body: string, includes = '#include <vector>\n') => `#include <iostream>
${includes}using namespace std;

int main() {
${indent(body)}

    return 0;
}
`;
const list = (type: string, name: string, values: Array<string | number>) =>
  [`vector<${type}> ${name};`, '', ...values.map((value) => `${name}.push_back(${value});`)].join('\n');
const printLoop = (name: string) => `for (int i = 0; i < ${name}.size(); i = i + 1) {\n    cout << ${name}[i] << endl;\n}`;

// ---------- أدوات الفحص ----------
const ran: CheckCondition = { type: 'ran_without_error' };
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const lacks = (pattern: string): CheckCondition => ({ type: 'not', condition: has(pattern) });
const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
/** يشغّل كود الطالب بعد إضافة سطر الفحص إليه، ويقارنه بالحل بعد الإضافة نفسها. */
const same = (referenceCode: string, ...cases: Array<Array<[from: string, to: string]>>): CheckCondition => ({
  type: 'mutate_and_run',
  referenceCode,
  tests: cases.map((replacements, index) => ({ input: '', hidden: index > 0, replacements: replacements.map(([from, to]) => ({ from, to })) })),
});
const tests = (...cases: Array<[input: string, expected: string]>): CheckCondition => ({
  type: 'custom_tests',
  tests: cases.map(([input, expected], index) => ({ input, expected, hidden: index > 0 })),
});
/** استدعاء `name.op(...)` مع تسامح المسافات. */
const call = (name: string, op: string, arg = '') => `\\b${name}\\s*\\.\\s*${op}\\s*\\(\\s*${arg}\\s*\\)`;
const declares = (type: string, name: string) => `\\bvector\\s*<\\s*(?:std::)?${type}\\s*>\\s*${name}\\s*(?:\\{\\s*\\})?\\s*;`;
const element = (name: string, index: string) => `\\b${name}\\s*\\[\\s*${index}\\s*\\]`;

// ---------- خطوات المشهد ----------
const say = (text: string, emotion: Extract<SceneStep, { say: string }>['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (code: string, editable: boolean): SceneStep[] => [
  { set_code: { code, mode: 'typewriter' } },
  { set_editable: editable },
];
const run: SceneStep = { run: {} };
const task = (check: CheckCondition, hints: string[]): SceneStep => ({ wait_for: { event: 'run', check, hints, hint_after_sec: 35 } });
const ask = (questionId: string): SceneStep[] => [{ quick_check: { question_id: questionId } }, next];
const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });
const block = (code: string) => `\`\`\`cpp\n${code}\n\`\`\``;

// ---------- البرامج ----------
const arrayCode = program(`int appointments[3] = {101, 102, 103};

cout << appointments[0] << endl;
cout << appointments[1] << endl;
cout << appointments[2] << endl;`, '');

const createCode = program(`vector<double> expenses;

cout << "Expense list is ready.";`);
const twoListsStarter = program(`// أنشئ قائمة الدرجات هنا
// أنشئ قائمة الأسعار هنا

cout << "Lists are ready.";`);
const citiesStarter = program(`// أنشئ قائمة المدن هنا

cout << "City list is ready.";`, '// أضف المكتبة الناقصة هنا\n#include <string>\n');

const recorded = 'cout << "Expenses recorded.";';
const pushCode = program(`vector<double> expenses;

expenses.push_back(15.50);
expenses.push_back(8.00);
expenses.push_back(22.00);

${recorded}`);
const emptyExpenses = program(`vector<double> expenses;

// أضف المصروفات هنا

${recorded}`);
const expensesWith = (...values: string[]) => program(`${list('double', 'expenses', values)}\n\n${recorded}`);
/** يطبع القائمة كلها بعد كود الطالب، فيُفحص الترتيب الحقيقي للعناصر. */
const revealOrder = (name: string): [string, string] => ['return 0;', `${printLoop(name)}\n    return 0;`];
const orderCheck = (...values: string[]) => all(ran, same(expensesWith(...values), [revealOrder('expenses')]));

const sizeCode = program(`${list('double', 'expenses', ['15.50', '8.00', '22.00'])}

cout << "Number of expenses: " << expenses.size();`);
const sizeStarter = program(`${list('double', 'expenses', ['12.00', '7.50'])}

// اعرض العدد، ثم أضف مصروفاً، ثم اعرض العدد`);
const sizeSolution = program(`${list('double', 'expenses', ['12.00', '7.50'])}

cout << expenses.size() << endl;
expenses.push_back(9.00);
cout << expenses.size() << endl;`);

const thirdCode = program(`${list('double', 'expenses', ['15.50', '8.00', '22.00', '10.00'])}

cout << "Third expense: " << expenses[2];`);
const fourthStarter = program(`${list('int', 'orderNumbers', [701, 702, 703, 704, 705])}

// اعرض رقم الطلب الرابع`);
const endsStarter = program(`${list('int', 'visits', [41, 57, 63])}

// اعرض العنصر الأول ثم الأخير`);
const verifyIndexStarter = program(`${list('int', 'requests', [310, 145, 268, 902])}

// اعرض العنصر الثاني ثم آخر طلب`);

const updateCode = program(`${list('double', 'expenses', ['8.00', '12.00', '20.00'])}

expenses[1] = 14.00;

cout << expenses[0] << endl;
cout << expenses[1] << endl;
cout << expenses[2] << endl;`);
const quantitiesStarter = program(`${list('int', 'quantities', [10, 15, 20, 25])}

// صحح كمية المنتج الثالث، ثم اعرض القائمة كاملة`);
const stockStarter = program(`${list('int', 'stock', [5, 9, 14])}

// صحح كمية المنتج الأول إلى 7، ثم اعرض القائمة كاملة`);

const ordersLoopCode = program(`${list('int', 'orders', [801, 802, 803, 804])}

${printLoop('orders')}`);
const scoresStarter = program(`${list('int', 'scores', [75, 90, 68])}

// اكتب حلقة تعرض كل الدرجات`);
const scoresSolution = program(`${list('int', 'scores', [75, 90, 68])}\n\n${printLoop('scores')}`);

const popCode = program(`${list('int', 'orders', [901, 902, 903, 904])}

orders.pop_back();

${printLoop('orders')}`);
const bookingsStarter = program(`${list('int', 'bookings', [501, 502, 503, 504])}

// احذف آخر حجز، ثم اعرض العدد والأرقام`);
const bookingsSolution = program(`${list('int', 'bookings', [501, 502, 503, 504])}

bookings.pop_back();
cout << bookings.size() << endl;
${printLoop('bookings')}`);
const emptyPopStarter = program(`vector<int> bookings;

// لا تحذف إلا إذا كان في القائمة عنصر
bookings.pop_back();

cout << "Bookings: " << bookings.size() << endl;`);
const emptyPopSolution = program(`vector<int> bookings;

if (bookings.size() > 0) {
    bookings.pop_back();
}

cout << "Bookings: " << bookings.size() << endl;`);

// ---------- المشروع ----------
const readingLoop = `for (int i = 0; i < numberOfShipments; i = i + 1) {
    int quantity;
    cin >> quantity;
    quantities.push_back(quantity);
}`;
const projectHead = `vector<int> quantities;

int numberOfShipments;

cout << "How many shipments? ";
cin >> numberOfShipments;`;
const projectStarter = program(`${projectHead}

// أكمل استقبال الكميات وإضافتها إلى القائمة`);
const stage1 = program(`${projectHead}\n\n${readingLoop}`);
const originals = `cout << endl;\ncout << "Original shipment records:" << endl;\n${printLoop('quantities')}`;
const stage2 = program(`${projectHead}\n\n${readingLoop}\n\n${originals}`);
const correction = `if (quantities.size() >= 2) {\n    quantities[1] = 25;\n}`;
const stage3 = program(`${projectHead}\n\n${readingLoop}\n\n${originals}\n\n${correction}`);
const removal = `if (quantities.size() > 0) {\n    quantities.pop_back();\n}`;
const stage4 = program(`${projectHead}\n\n${readingLoop}\n\n${originals}\n\n${correction}\n\n${removal}`);

const PROMPT = 'How many shipments? ';
const report = (values: number[]) => {
  const left = values.map((value, index) => (index === 1 ? 25 : value)).slice(0, -1);
  return [PROMPT, 'Original shipment records:', ...values, '', 'Final shipment records:', ...left,
    `Number of shipments: ${left.length}`, `Total quantity: ${left.reduce((sum, value) => sum + value, 0)}`, ''].join('\n');
};
const shipments = (...values: number[]): [string, string] => [`${values.length}\n${values.map((value) => `${value}\n`).join('')}`, report(values)];

/** مرحلة تُفحص قائمتها بعد التنفيذ بإضافة طباعة خفية، على عدة مدخلات. */
const projectCheck = (referenceCode: string, inputs: string[]): CheckCondition => ({
  type: 'mutate_and_run',
  referenceCode,
  tests: inputs.map((input, index) => ({
    input, hidden: index > 0,
    replacements: [{ from: 'return 0;', to: `cout << "|" << endl;\n    ${printLoop('quantities')}\n    return 0;` }],
  })),
});

const listSize = 'quantities\\s*\\.\\s*size\\s*\\(\\s*\\)';
const guardSecond = `if\\s*\\(\\s*(?:${listSize}\\s*(?:>=\\s*2|>\\s*1)|2\\s*<=\\s*${listSize}|1\\s*<\\s*${listSize})\\s*\\)`;
const guardAny = (name: string) => {
  const size = `${name}\\s*\\.\\s*size\\s*\\(\\s*\\)`;
  return `if\\s*\\(\\s*(?:${size}\\s*(?:>\\s*0|>=\\s*1|!=\\s*0)|${size}\\s*\\)|!\\s*${name}\\s*\\.\\s*empty\\s*\\(\\s*\\))`;
};

const plan: Array<[id: string, title: string, steps: SceneStep[]]> = [
  // المشهد 1: الحاجة إلى vector
  ['vx-need', 'مواعيد لا نعرف عددها', [
    ...show(arrayCode, false),
    say('أمامك برنامج عيادة يحفظ ثلاثة أرقام مواعيد في مصفوفة، ثم يعرضها.\n\nسأشغّله لترى النتيجة.', 'welcome'),
    next,
    run,
    say('البرنامج صحيح إذا كنا نريد ثلاثة مواعيد **فقط**.\n\nلكن ماذا لو وصل موعد رابع؟ المصفوفة تتسع لثلاثة عناصر، ولا نستطيع إضافة رابع بمجرد كتابة موقع جديد.', 'thinking'),
    next,
    say('قد تقول: لننشئ مصفوفة تتسع لمئة موعد.\n\nقد يصل أكثر من مئة، وقد يصل عشرة فقط.\n\nنحتاج إلى قائمة تحتفظ بما وصل فعلاً، ويزيد عددها كلما وصل جديد.'),
    next,
    ...ask('vx-which'),
    ...ask('vx-unknown'),
    say('في C++ أداة لهذا اسمها `vector`، وسنتعلمها خطوة خطوة.\n\nقبل ذلك، حالة جديدة: برنامج يستقبل طلبات صيانة من العملاء.', 'happy'),
    next,
    ...ask('vx-maintenance'),
  ]],
  // المشهد 2: إنشاء vector
  ['vx-create', 'أنشئ قائمة المصروفات', [
    ...show(createCode, false),
    mark('vector<double> expenses;'),
    say('شخص يريد تسجيل مصروفاته، ولا يعرف كم مصروفاً سيكتب.\n\nانظر إلى هذا السطر:\n\n' + block('vector<double> expenses;') + '\n\nينشئ قائمة **فارغة** اسمها `expenses`، تخزن أعداداً من نوع `double`.'),
    next,
    mark('#include <vector>'),
    say('لاحظ أننا لم نكتب عدد العناصر.\n\nوأضفنا في الأعلى `#include <vector>`، فبها يعرف المترجم ما هو `vector`.\n\nاضغط «التالي» لأشغّل البرنامج.'),
    next,
    run,
    say('القائمة جاهزة. هي فارغة الآن، وسنملؤها بعد قليل.'),
    next,
    ...ask('vx-why-double'),
    ...show(twoListsStarter, true),
    say('دورك. أنشئ قائمتين:\n\n- `scores` لدرجات صحيحة.\n- `prices` لأسعار عشرية.\n\nاكتب كل واحدة مكان خانتها، ثم اضغط «تشغيل».'),
    task(all(ran, has(declares('int', 'scores')), has(declares('double', 'prices'))), [
      'أي نوع يناسب الدرجة الصحيحة؟ وأي نوع يناسب السعر العشري؟',
      'الشكل: `vector` ثم النوع بين `<` و`>` ثم اسم القائمة ثم `;`.',
      'ابدأ بقائمة الدرجات: ما النوع الذي تضعه بين `<` و`>`؟',
    ]),
    say('ممتاز. النوع بين `<` و`>` يحدد ما تخزنه القائمة.', 'proud'),
    next,
    ...show(citiesStarter, true),
    say('تحقق أخير: أنشئ قائمة اسمها `cities` لأسماء المدن.\n\nانتبه: هذا البرنامج ينقصه أيضاً سطر المكتبة في الأعلى.'),
    task(all(ran, has('#include\\s*<vector>'), has(declares('string', 'cities'))), [
      'أسماء المدن نصوص. ما نوع النصوص؟',
      'تحتاج إلى سطرين: المكتبة في الأعلى، والقائمة داخل `main`.',
      'المكتبة التي تعرّف القوائم تحمل اسم الأداة نفسها.',
    ]),
    say('أحسنت. نوع صحيح، واسم صحيح، والمكتبة في مكانها.', 'proud'),
    { mark_concept_learned: { concept_id: 'vector-create' } },
    next,
  ]],
  // المشهد 3: push_back
  ['vx-push', 'سجّل مصروفاً جديداً', [
    ...show(pushCode, false),
    mark('expenses.push_back(15.50);'),
    say('دفع المستخدم 15.50 ثم 8.00 ثم 22.00.\n\nهذا السطر يضيف القيمة إلى **نهاية** القائمة:\n\n' + block('expenses.push_back(15.50);') + '\n\nلا نحدد الموقع؛ `push_back` تضع الجديد بعد آخر عنصر دائماً.'),
    next,
    ...ask('vx-push-end'),
    ...show(emptyExpenses, true),
    say('دورك. القائمة فارغة، فأضف المصروفات **بهذا الترتيب**:\n\n- مواصلات: `12.00`\n- وجبة: `7.50`\n- إنترنت: `15.00`\n\nثم اضغط «تشغيل».'),
    task(orderCheck('12.00', '7.50', '15.00'), [
      'كل مصروف يحتاج إلى سطر إضافة خاص به.',
      'اسم القائمة، ثم نقطة، ثم `push_back`، ثم القيمة داخل قوسين.',
      'ابدأ بالمواصلات: أول ما تضيفه يصبح أول عنصر.',
    ]),
    say('صحيح: ثلاثة عناصر بالترتيب الذي أضفتها به.', 'proud'),
    next,
    ...show(emptyExpenses, true),
    say('تغيّر المطلوب. أضف المصروفات نفسها بترتيب جديد:\n\n- إنترنت: `15.00`\n- مواصلات: `12.00`\n- وجبة: `7.50`'),
    task(orderCheck('15.00', '12.00', '7.50'), [
      'ترتيب سطور الإضافة هو ترتيب العناصر.',
      'أول سطر إضافة يجب أن يكون للإنترنت.',
    ]),
    say('ممتاز. أنت من يحدد الترتيب بترتيب الإضافة.\n\nتحقق أخير على قيم جديدة.', 'proud'),
    next,
    ...show(emptyExpenses, true),
    say('أضف قيمتين بالترتيب: `5.00` ثم `9.50`.\n\nثم اضغط «تشغيل».'),
    task(orderCheck('5.00', '9.50'), ['سطرا إضافة، بالترتيب المطلوب.']),
    say('والآن أضف قيمة ثالثة `3.25` **بعدهما**، ثم شغّل.'),
    task(orderCheck('5.00', '9.50', '3.25'), ['لا تحذف السطرين. أضف تحتهما سطراً ثالثاً.']),
    say('أحسنت. كل قيمة جديدة ذهبت إلى آخر القائمة.', 'proud'),
    { mark_concept_learned: { concept_id: 'vector-push' } },
    next,
  ]],
  // المشهد 4: size()
  ['vx-size', 'كم مصروفاً سجلنا؟', [
    ...show(sizeCode, false),
    mark('expenses.size()'),
    say('يريد المستخدم معرفة عدد ما سجله، دون أن يعدّ بنفسه.\n\n`expenses.size()` تعيد عدد العناصر الموجودة **الآن**.'),
    next,
    run,
    say('ظهر `3`، مع أننا لم نكتب الرقم 3 في أي مكان.\n\nولو أضفنا مصروفاً رابعاً لصار الناتج `4` وحده.'),
    next,
    ...ask('vx-size-empty'),
    ...ask('vx-size-steps'),
    ...show(sizeStarter, true),
    say('دورك:\n\n1. اعرض عدد المصروفات، ثم `endl`.\n2. أضف مصروفاً ثالثاً بقيمة تختارها.\n3. اعرض العدد مرة أخرى، ثم `endl`.\n\nلا تكتب الرقم بنفسك.'),
    task(all(ran, has(`${call('expenses', 'size')}[\\s\\S]*${call('expenses', 'push_back', '[^;]+')}[\\s\\S]*${call('expenses', 'size')}`),
      same(sizeSolution, [], [['expenses.push_back(7.50);', 'expenses.push_back(7.50);\n    expenses.push_back(1.00);']])), [
      'هل كتبت الرقم 2 بيدك؟ اطلبه من القائمة.',
      'العملية التي تعيد العدد هي `size()`، بأقواسها.',
      'بعد الإضافة استدعِ العملية نفسها مرة ثانية.',
    ]),
    say('صحيح: `2` ثم `3`.', 'proud'),
    next,
    ...ask('vx-size-why'),
    { mark_concept_learned: { concept_id: 'vector-size' } },
  ]],
  // المشهد 5: الوصول بالفهرس
  ['vx-index', 'راجع مصروفاً محدداً', [
    ...show(thirdCode, false),
    mark('expenses[2]'),
    say('نريد المصروف **الثالث** فقط.\n\nكما في المصفوفات، نضع الموقع بين قوسين مربعين: `expenses[2]`.\n\nلماذا 2؟ لأن الأول موقعه 0، والثاني 1، والثالث 2.'),
    next,
    run,
    say('ظهر `22`، وهو المصروف الثالث.\n\nالرقم بين القوسين هو **الموقع**، وليس الترتيب كما نعدّ في الحياة.'),
    next,
    ...ask('vx-fourth'),
    ...show(fourthStarter, true),
    say('هذه طلبات متجر. اعرض رقم الطلب **الرابع**.'),
    task(all(ran, has(element('orderNumbers', '3')), prints('704')), [
      'أول عنصر موقعه صفر.',
      'تحرك موقعاً واحداً مع كل عنصر.',
      'عُدّ من صفر حتى تصل إلى العنصر الرابع.',
    ]),
    say('صحيح: العنصر الرابع في الموقع 3.', 'proud'),
    next,
    ...show(endsStarter, true),
    say('قائمة جديدة فيها ثلاثة زوار.\n\nاعرض العنصر **الأول** ثم **الأخير**، كلٌّ في سطر.'),
    task(all(ran, has(element('visits', '0')), has(element('visits', '(?:2|visits\\s*\\.\\s*size\\s*\\(\\s*\\)\\s*-\\s*1)')), prints('41\n63')), [
      'ما موقع أول عنصر؟',
      'القائمة من ثلاثة عناصر، فآخر موقع أقل من العدد بواحد.',
      'ضع `<< endl` بعد الأول حتى ينزل الثاني إلى سطر جديد.',
    ]),
    say('ممتاز.\n\nتذكّر: العدد 3، وآخر موقع 2.', 'proud'),
    next,
    ...show(verifyIndexStarter, true),
    say('تحقق أخير. اعرض العنصر **الثاني** ثم **آخر طلب**، كلٌّ في سطر.'),
    task(all(ran, has(element('requests', '1')), has(element('requests', '(?:3|requests\\s*\\.\\s*size\\s*\\(\\s*\\)\\s*-\\s*1)')), prints('145\n902')), [
      'حوّل «الثاني» إلى موقع.',
      'كم عنصراً في القائمة؟ آخر موقع أقل منه بواحد.',
    ]),
    say('أحسنت. حوّلت الوصف اليومي إلى الموقع الصحيح.', 'proud'),
    { mark_concept_learned: { concept_id: 'vector-index' } },
    next,
  ]],
  // المشهد 6: تعديل عنصر
  ['vx-update', 'صحّح مبلغاً مسجلاً', [
    ...show(updateCode, false),
    mark('expenses[1] = 14.00;'),
    say('سُجلت المواصلات 12.00، والصحيح 14.00.\n\nلا نعيد إدخال القائمة؛ نصل إلى العنصر بموقعه ونضع فيه القيمة الجديدة:\n\n' + block('expenses[1] = 14.00;')),
    next,
    run,
    say('تغيّر العنصر الثاني فقط.\n\nوبقي العدد ثلاثة: الإسناد **يستبدل**، ولا يضيف.'),
    next,
    ...show(quantitiesStarter, true),
    say('كميات منتجات. صحح كمية المنتج **الثالث** من 20 إلى 18.\n\nثم اعرض الكميات الأربع، كلّ واحدة في سطر.'),
    task(all(ran, has(`${element('quantities', '2')}\\s*=(?!=)\\s*18\\s*;`), lacks('(?:push_back[\\s\\S]*){5}'), prints('10\n15\n18\n25')), [
      'هل تريد زيادة عدد العناصر، أم استبدال قيمة موجودة؟',
      'المنتج الثالث موقعه 2.',
      'استخدم موقع العنصر مع علامة `=`، ثم اعرض العناصر الأربعة.',
    ]),
    say('صحيح.', 'proud'),
    next,
    ...ask('vx-update-proof'),
    ...show(stockStarter, true),
    say('الآن موقع مختلف. صحح كمية المنتج **الأول** إلى 7، ثم اعرض القائمة كاملة.'),
    task(all(ran, has(`${element('stock', '0')}\\s*=(?!=)\\s*7\\s*;`), lacks('(?:push_back[\\s\\S]*){4}'), prints('7\n9\n14')), [
      'ما موقع المنتج الأول؟',
      'استبدل القيمة، ولا تضف عنصراً.',
    ]),
    say('أحسنت: القيمة المطلوبة تغيّرت، والعدد والقيم الأخرى كما هي.', 'proud'),
    { mark_concept_learned: { concept_id: 'vector-update' } },
    next,
  ]],
  // المشهد 7: حلقة مع size()
  ['vx-loop', 'تقرير بكل الطلبات', [
    ...show(ordersLoopCode, false),
    mark('i < orders.size()'),
    say('موظف يريد طباعة كل طلبات اليوم، وعددها يختلف كل يوم.\n\nتذكر `for`؟ سنجعلها تتوقف عند **عدد العناصر**، لا عند رقم ثابت:\n\n' + block(printLoop('orders'))),
    next,
    say('في كل دورة:\n\n- `i` تبدأ من صفر.\n- نعرض العنصر `orders[i]`.\n- تزيد `i` بواحد.\n- نستمر ما دامت `i` أصغر من العدد.'),
    next,
    run,
    say('أربعة طلبات، وتعليمة طباعة واحدة.'),
    next,
    ...ask('vx-loop-why'),
    ...show(scoresStarter, true),
    say('دورك. اكتب حلقة تعرض كل الدرجات، كل درجة في سطر.'),
    task(all(ran, has('\\bfor\\s*\\('), has('<\\s*scores\\s*\\.\\s*size\\s*\\(\\s*\\)'),
      same(scoresSolution, [], [['scores.push_back(68);', 'scores.push_back(68);\n    scores.push_back(55);']])), [
      'العدّاد يبدأ من صفر.',
      'شرط الحلقة: `i` أصغر من عدد العناصر.',
      'داخل الحلقة اعرض العنصر الذي موقعه `i`، ثم `endl`.',
    ]),
    say('حلقتك تعمل.\n\nالآن أضف درجتين جديدتين بـ `push_back` **قبل الحلقة**، ولا تغيّر الحلقة. ثم شغّل.', 'proud'),
    task(all(ran, has('(?:push_back[\\s\\S]*?){5}for\\s*\\('), has('<\\s*scores\\s*\\.\\s*size\\s*\\(\\s*\\)'),
      { type: 'output_matches_regex', pattern: '^75\\s+90\\s+68\\s+-?\\d+\\s+-?\\d+\\s*$' }), [
      'أضف سطرين بعد إضافة 68، وقبل `for`.',
      'لا تغيّر أي شيء داخل الحلقة.',
    ]),
    say('خمس درجات، والحلقة نفسها لم تتغير.\n\nلأنها تسأل القائمة عن عددها بدلاً من أن تحفظه.', 'proud'),
    { mark_concept_learned: { concept_id: 'vector-loop' } },
    next,
  ]],
  // المشهد 8: pop_back
  ['vx-pop', 'ألغِ آخر طلب', [
    ...show(popCode, false),
    mark('orders.pop_back();'),
    say('ألغى العميل آخر طلب، وهو `904`.\n\n`orders.pop_back();` تحذف **آخر** عنصر.\n\nلا تكتب داخل قوسيها رقماً ولا موقعاً.'),
    next,
    run,
    say('بقي `901` و`902` و`903`.\n\nوتغيير القيمة شيء، والحذف شيء آخر: الحذف **يُنقص العدد**.'),
    next,
    ...ask('vx-pop-count'),
    ...show(bookingsStarter, true),
    say('دورك:\n\n1. احذف آخر حجز.\n2. اعرض عدد الحجوزات المتبقية.\n3. اعرض أرقامها، كل رقم في سطر.'),
    task(all(ran, has(call('bookings', 'pop_back')), has(call('bookings', 'size')),
      same(bookingsSolution, [], [['bookings.push_back(504);', 'bookings.push_back(504);\n    bookings.push_back(505);']])), [
      'ابدأ بالحذف، ثم اعرض.',
      'اعرض العدد بـ `size()` ثم `endl`.',
      'استخدم حلقة حتى `bookings.size()` لعرض الأرقام.',
    ]),
    say('صحيح: ثلاثة حجوزات، واختفى الأخير.', 'proud'),
    next,
    ...ask('vx-pop-predict'),
    ...show(emptyPopStarter, true),
    mark('bookings.pop_back();'),
    say('هذه القائمة **فارغة**، والبرنامج يحاول الحذف منها. هذا خطأ خطير، لا تشغّله قبل إصلاحه.\n\nاجعل الحذف يحدث فقط إذا كان في القائمة عنصر. استخدم `if` و`size()`.'),
    task(all(ran, has(guardAny('bookings')), same(emptyPopSolution, [],
      [['vector<int> bookings;', 'vector<int> bookings;\n    bookings.push_back(501);\n    bookings.push_back(502);']])), [
      'متى يكون الحذف آمناً؟ عندما يكون العدد أكبر من صفر.',
      'ضع سطر الحذف داخل قوسي `if`.',
      'الشرط: `bookings.size() > 0`.',
    ]),
    say('ممتاز. من الآن: لا حذف قبل التأكد أن هناك ما يُحذف.', 'proud'),
    { mark_concept_learned: { concept_id: 'vector-pop' } },
    next,
  ]],
];

// المشهد 9: المشروع
const project: Scene = {
  id: 'vx-project',
  title: 'المشروع الختامي: تسليمات المستودع',
  checkpoint: true,
  goal: 'برنامج يستقبل كميات شحنات لا يُعرف عددها، ويعرضها، ويصحح الثانية، ويحذف الأخيرة، ثم يعرض العدد والإجمالي.',
  steps: [
    ...show(projectStarter, true),
    say('مستودع يستقبل شحنات، ولا يعرف الموظف عددها مسبقاً.\n\nسنبني برنامجه على خمس مراحل، مرحلة بعد مرحلة، في الملف نفسه.'),
    next,
    say('**المرحلة 1:** اكتب حلقة تستقبل كمية كل شحنة بـ `cin`، ثم تضيفها إلى `quantities`.\n\nلا تطبع شيئاً داخل الحلقة.\n\nعند التشغيل اكتب مثلاً `4` ثم أربع كميات، واضغط Enter بعد كل عدد.'),
    task(all(ran, has(call('quantities', 'push_back', '[^;]+')), projectCheck(stage1, ['4\n15\n20\n8\n12\n', '2\n3\n4\n', '5\n1\n2\n3\n4\n5\n', '0\n'])), [
      'العدد الذي يدخله المستخدم يحدد كم مرة تتكرر الحلقة.',
      'القائمة تبدأ فارغة، وكل كمية تقرؤها يجب أن تدخلها.',
      'في كل دورة: عرّف `quantity`، واقرأها، ثم أضفها بـ `push_back`.',
    ]),
    say('ممتاز. استقبلت أي عدد من الشحنات دون أن تغيّر حجم أي شيء.', 'proud'),
    next,
    ...ask('vx-why-empty'),
    say('**المرحلة 2:** بعد حلقة الاستقبال:\n\n1. اطبع سطراً فارغاً: `cout << endl;`\n2. اطبع العنوان `Original shipment records:` ثم `endl`.\n3. اعرض كل الكميات بحلقة، كل كمية في سطر.'),
    task(all(ran, has(`<\\s*${listSize}`), projectCheck(stage2, ['4\n15\n20\n8\n12\n', '5\n1\n2\n3\n4\n5\n', '0\n'])), [
      'لا تكتب العدد 4 في شرط الحلقة.',
      'استخدم عدد العناصر الحالي: `quantities.size()`.',
      'تأكد من السطر الفارغ، ثم العنوان حرفياً، ثم الحلقة.',
    ]),
    say('صحيح.', 'proud'),
    next,
    ...ask('vx-loop-stop'),
    say('**المرحلة 3:** اكتشف الموظف أن الشحنة **الثانية** ليست 20 بل `25`.\n\nصحح قيمتها بعد عرض السجلات. وقد تصل شحنة واحدة فقط، فلا تصحح الثانية إلا إذا كانت موجودة.'),
    task(all(ran, has(`${element('quantities', '1')}\\s*=(?!=)\\s*25\\s*;`), has(guardSecond),
      projectCheck(stage3, ['4\n15\n20\n8\n12\n', '1\n7\n', '2\n3\n4\n', '0\n'])), [
      'العدد يبقى كما هو؛ نحن نستبدل قيمة.',
      'العنصر الثاني موقعه 1.',
      'ضع الإسناد داخل `if` يتأكد أن العدد 2 على الأقل.',
    ]),
    say('صححت الشحنة، وحميت البرنامج من قائمة قصيرة.', 'proud'),
    next,
    ...ask('vx-fix-kind'),
    say('**المرحلة 4:** أبلغنا المورد أن **آخر** شحنة أُلغيت.\n\nاحذفها بعد التصحيح، وتأكد أولاً أن القائمة ليست فارغة.'),
    task(all(ran, has(call('quantities', 'pop_back')), has(guardAny('quantities')),
      projectCheck(stage4, ['4\n15\n20\n8\n12\n', '1\n7\n', '2\n3\n4\n', '0\n'])), [
      'الشحنة لم تعد موجودة، فلا يكفي أن تجعل قيمتها صفراً.',
      'العملية التي تحذف آخر عنصر هي `pop_back()`.',
      'ضعها داخل `if (quantities.size() > 0)`.',
    ]),
    say('صحيح.', 'proud'),
    next,
    ...ask('vx-report-when'),
    say('**المرحلة 5:** التقرير النهائي، **بعد** الحذف:\n\n1. `cout << endl;` ثم العنوان `Final shipment records:`.\n2. كل الكميات المتبقية، كل واحدة في سطر.\n3. `Number of shipments: ` ثم العدد.\n4. `Total quantity: ` ثم مجموع الكميات.\n\nاحسب المجموع بحلقة، وأنهِ كل سطر بـ `endl`.'),
    task(all(ran, has(`<\\s*${listSize}`), tests(
      shipments(15, 20, 8, 12), shipments(9), shipments(3, 4), shipments(1, 2, 3, 4, 5),
      ['0\n', `${PROMPT}\nOriginal shipment records:\n\nFinal shipment records:\nNumber of shipments: 0\nTotal quantity: 0\n`],
    )), [
      'التقرير يمثل حال المستودع الآن، بعد الإلغاء.',
      'ابدأ `int total = 0;` ثم أضف كل عنصر داخل حلقة.',
      'راجع العناوين حرفياً، ومنها المسافة بعد النقطتين.',
    ]),
    say('برنامجك يعمل مع أي عدد من الشحنات، حتى الصفر. 🎉\n\nبقي قرار واحد، وهو أهم ما في الدرس.', 'proud'),
    next,
    say('- **المصفوفة:** عدد عناصرها يتحدد عند إنشائها.\n- **`vector`:** يزيد عددها وينقص أثناء التشغيل.\n\nولا يعني هذا أن `vector` أفضل دائماً؛ فالمصفوفة مناسبة عندما يكون العدد معروفاً وثابتاً.'),
    next,
    ...ask('vx-decide'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'vectors-project' } },
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, steps], index): Scene => ({ id, title, steps, next: plan[index + 1]?.[0] ?? project.id })),
  project,
];

export const vectorsChallenge: Challenge = {
  id: 'vectors',
  number: 9,
  title: 'قوائم البيانات المتغيرة',
  shortTitle: 'vector',
  description: 'بيانات تصل وتتغير وتُحذف أثناء العمل.',
  learn: 'تبني برنامجاً يدير قائمة متغيرة باستخدام vector: يضيف ويراجع ويصحح ويحذف ثم يعدّ تقريراً.',
  duration: '٣٥–٤٥ دقيقة',
  icon: 'list',
  starterCode: arrayCode,
  scenes,
};
