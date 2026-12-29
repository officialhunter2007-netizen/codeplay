import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const program = (body: string) => `#include <iostream>\nusing namespace std;\n\nint main() {\n${body.split('\n').map((l) => (l ? `    ${l}` : '')).join('\n')}\n    return 0;\n}\n`;
const lines = (...l: Array<string | number>) => `${l.join('\n')}\n`;
const loop = (size: number, body: string) => `for (int i = 0; i < ${size}; i = i + 1) {\n    ${body}\n}`;

const days = program('double day1 = 120.5;\ndouble day2 = 95.0;\ndouble day3 = 150.0;\ndouble day4 = 110.0;\ndouble day5 = 130.0;');
const sales = program('double sales[5] = {120.5, 95.0, 150.0, 110.0, 130.0};\n\ncout << "Sales record created.";');
const tempStart = program('// عرّف المصفوفة هنا\n\ncout << "Saved";');
const priceStart = program('// عرّف مصفوفة الأسعار هنا\n\ncout << "Saved";');
const prices = program('double prices[5] = {12.5, 20.0, 8.0, 35.0, 15.0};\n\ncout << prices[2];');
const shuffled = program('double prices[5] = {20.0, 35.0, 12.5, 15.0, 8.0};\n\ncout << prices[0];');
const orders = program('int orders[5] = {101, 102, 103, 104, 105};\n\ncout << orders[0] << endl;\ncout << orders[4];');
const employees = program('int employeeIDs[5] = {301, 302, 303, 304, 305};\n\n// اعرض الأول ثم الخامس، كلٌّ في سطر');
const seven = program('int codes[7] = {11, 12, 13, 14, 15, 16, 17};\n\n// اعرض أول عنصر ثم آخر عنصر');
const assign = program('double prices[4] = {10.0, 15.0, 20.0, 25.0};\n\nprices[2] = 22.5;\n\ncout << prices[2];');
const update = program('int prices[4] = {50, 75, 100, 125};\n\n// عدّل ثم اعرض');
const temps = program(`double temperatures[7] = {28.0, 29.5, 30.0, 27.5, 28.5, 31.0, 29.0};\n\n${loop(7, 'cout << temperatures[i] << endl;')}`);
const consumption = program('int consumption[5] = {12, 15, 11, 18, 14};\n\n// اكتب الحلقة هنا');
const four = program(`int consumption[4] = {9, 13, 16, 10};\n\n${loop(5, 'cout << consumption[i] << endl;').replace('i < 5', 'i < 2')}`);
const quantities = program(`int quantities[5];\n\n${loop(5, 'cin >> quantities[i];')}\n\ncout << "Recorded quantities:" << endl;\n\n${loop(5, 'cout << quantities[i] << endl;')}`);
const gradesStart = program('// أنشئ المصفوفة واقرأ أربع درجات ثم اعرضها');
const fees = program('double prices[5] = {12.5, 8.0, 20.0, 15.0, 10.0};\n\ndouble total = 0;\n\n' + loop(5, 'total = total + prices[i];') + '\n\ncout << "Total: " << total;');
const feeStart = program('double deliveryFees[5] = {3.0, 4.5, 2.0, 5.0, 3.5};\n\n// احسب المجموع واعرضه');
const feeInput = program(`double deliveryFees[5];\n\n${loop(5, 'cin >> deliveryFees[i];')}\n\n// احسب المجموع واعرضه`);
const countExample = program(`double orders[5] = {80, 120, 150, 90, 130};\n\nint count = 0;\n\n${loop(5, 'if (orders[i] > 100) {\n        count = count + 1;\n    }')}\n\ncout << "Orders above 100: " << count;`);
const scores = program('int scores[5] = {55, 80, 67, 92, 48};\n\n// عدّ من حصل على 60 أو أكثر');
const below = program(`double orders[5];\n\n${loop(5, 'cin >> orders[i];')}\n\nint count = 0;\n\n${loop(5, 'if (orders[i] > 100) {\n        count = count + 1;\n    }')}\n\ncout << "Orders below 100: " << count;`);
const search = program(`int orderIDs[5] = {201, 205, 208, 212, 219};\n\nbool found = false;\n\n${loop(5, 'if (orderIDs[i] == 208) {\n        found = true;\n    }')}\n\nif (found == true) {\n    cout << "Order found";\n} else {\n    cout << "Order not found";\n}`);
const searchStart = program('int employeeIDs[6] = {410, 415, 420, 425, 430, 435};\nint target;\ncin >> target;\n\n// ابحث عن target ثم اعرض النتيجة');
const stock = program('// 1. مصفوفة الكميات\n\n// 2. حلقة الإدخال\n\n// 3. المجموع والعداد\n\n// 4. حلقة الحساب\n\n// 5. التقرير');

const ran: CheckCondition = { type: 'ran_without_error' };
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const no = (pattern: string): CheckCondition => ({ type: 'not', condition: has(pattern) });
const out = (...l: Array<string | number>): CheckCondition => ({ type: 'output_equals_trim_end', value: lines(...l) });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
const uses = (rule: 'for' | 'if' | 'cin-in-loop', minimum?: number): CheckCondition => ({ type: 'code_structure', rule, minimum });
const tests = (cases: Array<[string, string]>): CheckCondition => ({ type: 'custom_tests', tests: cases.map(([input, expected], i) => ({ input, expected, hidden: i > 0 })) });
const array = (type: string, name: string, size: number) => has(`\\b${type}\\s+${name}\\s*\\[\\s*${size}\\s*\\]`);
const at = (name: string, index: number | string) => has(`<<\\s*${name}\\s*\\[\\s*${index}\\s*\\]`);

const say = (text: string, emotion: Extract<SceneStep, { say: string }>['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const tell = (text: string, emotion?: Extract<SceneStep, { say: string }>['emotion']): SceneStep[] => [say(text, emotion), next];
const show = (code: string, editable = true): SceneStep[] => [{ clear_highlights: true }, { set_code: { code, mode: 'typewriter' } }, { set_editable: editable }];
const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });
const task = (check: CheckCondition, hints: string[]): SceneStep => ({ wait_for: { event: 'run', check: all(ran, check), hints, hint_after_sec: 35 } });
const edit = (check: CheckCondition, hints: string[]): SceneStep => ({ wait_for: { event: 'edit', check, hints } });
const ask = (id: string): SceneStep[] => [{ quick_check: { question_id: id } }, next];
const learned = (id: string): SceneStep => ({ mark_concept_learned: { concept_id: id } });

// [المعرّف، السؤال، الصحيح، الخاطئ، سبب الخطأ]
const raw: Array<[string, string, string, string, string]> = [
  ['ar-many', 'متجر لديه 20 فرعاً. لماذا تصبح المتغيرات المنفصلة غير عملية؟', 'كل قيمة تحتاج اسماً وتعليمات مستقلة', 'C++ لا تسمح بعشرين متغيراً', 'C++ تسمح بذلك؛ المشكلة في صعوبة إدارتها.'],
  ['ar-size', 'لأربع قيم، ماذا نكتب بين `[]` عند التعريف؟', '4، عدد العناصر', '3، آخر موقع', 'عند التعريف نكتب عدد العناصر لا آخر موقع.'],
  ['ar-position', 'في `prices[3]`، ما معنى 3؟', 'موقع العنصر', 'قيمة السعر', 'القيمة هي ما يوجد في ذلك الموقع.'],
  ['ar-last', 'مصفوفة حجمها 7. ما موقع آخر عنصر؟', '6', '7', 'المواقع تبدأ من 0.'],
  ['ar-one', 'هل تعديل `prices[1]` يغيّر كل الأسعار؟', 'لا، يغيّر العنصر الثاني فقط', 'نعم، لأنها مصفوفة واحدة', 'كل موقع يحفظ قيمته المستقلة.'],
  ['ar-index', 'لماذا نستخدم `quantities[i]` بدلاً من `quantities[0]` في الحلقة؟', 'ليُخزَّن كل إدخال في موقع جديد', 'لأن الموقع 0 لا يقبل الإدخال', 'الموقع 0 يقبل، لكن كل قراءة ستمسح سابقتها.'],
  ['ar-sum', '`total` يساوي 7 والقيمة التالية 2. كم يصبح؟', '9', '2', '`total` يحتفظ بالسابق ويضيف الجديد.'],
  ['ar-count', 'لماذا نزيد `count` بواحد ولا نضيف الدرجة؟', 'لأننا نعدّ الأشخاص لا نجمع درجاتهم', 'لأن `count` لا يقبل أكبر من 1', 'العداد يقبل أي عدد صحيح.'],
  ['ar-bool', 'أي قيمتين يحفظهما `bool`؟', '`true` أو `false`', 'أي عدد عشري', '`bool` للإجابة بنعم أو لا.'],
  ['ar-false', 'لماذا نبدأ `found` بـ `false`؟', 'لأننا لم نعثر على شيء قبل الفحص', 'لأن الحلقة لا تعمل مع `true`', 'الحلقة تعمل؛ لكن `true` تدّعي العثور مسبقاً.'],
];
export const arraysQuestions = raw.map(([id, prompt, right, wrong, explanation], i) => {
  const options = [{ id: 'right', label: right, correct: true }, { id: 'wrong', label: wrong, correct: false, misconception_id: id, explanation }];
  return { id, concept: 'arrays', type: 'multiple', prompt, options: i % 2 ? options : options.reverse() };
});

const show4 = (g: number[]): [string, string] => [lines(...g), lines(...g)];
const sum = (v: number[]): [string, string] => [lines(...v), lines(`Total: ${v.reduce((a, b) => a + b, 0)}`)];
const less = (v: number[]): [string, string] => [lines(...v), lines(`Orders below 100: ${v.filter((x) => x < 100).length}`)];
const find = (t: number): [string, string] => [lines(t), lines([410, 415, 420, 425, 430, 435].includes(t) ? 'Employee found' : 'Employee not found')];
const report = (v: number[]): [string, string] => [lines(...v), lines('Stock quantities:', ...v, `Total stock: ${v.reduce((a, b) => a + b, 0)}`, `Products needing restock: ${v.filter((x) => x < 10).length}`)];

const plan: Array<[id: string, title: string, steps: SceneStep[]]> = [
  ['ar-01', 'تقرير المبيعات', [
    ...show(days),
    say('موظف يسجل مبيعات خمسة أيام، لكل يوم متغير.\n\nأصبحت المدة **سبعة أيام**: أضف `day6` و`day7` بقيمتين من اختيارك، ثم شغّل.'),
    task(all(has('\\bday6\\s*=\\s*\\d'), has('\\bday7\\s*=\\s*\\d')), ['انظر إلى أسماء المتغيرات ونمطها.', '`double day6 = 100;` ومثله `day7`.']),
    ...tell('الكود صحيح، لكن كل يوم جديد احتاج متغيراً جديداً. ماذا لو كانت 30 يوماً؟ واستعمال متغير واحد يمسح القيمة السابقة.', 'thinking'),
    ...ask('ar-many'),
  ]],
  ['ar-02', 'سجل واحد للمبيعات', [
    ...show(sales, false),
    mark('double sales[5]'),
    ...tell('**المصفوفة** قيم من النوع نفسه تحت اسم واحد.\n\n`double` النوع، `sales` الاسم، `[5]` عدد العناصر، `{ }` القيم.'),
    ...show(tempStart),
    say('اكتب مصفوفة `temperatures` للقيم: 28.5 و30.0 و27.5 و29.0، ثم شغّل.'),
    task(all(has('\\bdouble\\s+temperatures\\s*\\[\\s*4\\s*\\]\\s*=\\s*\\{\\s*28\\.5\\s*,\\s*30(\\.0*)?\\s*,\\s*27\\.5\\s*,\\s*29(\\.0*)?\\s*\\}\\s*;'), out('Saved')), ['كم قيمة سنخزن؟', 'أقواس مربعة للحجم، ومعقوفة للقيم.', '`double temperatures[4] = {...};`']),
    ...show(priceStart),
    say('طلب جديد: عرّف `prices` من النوع `double` لأسعار **ستة** منتجات، دون قيم.'),
    task(all(array('double', 'prices', 6), out('Saved')), ['النوع ثم الاسم ثم الحجم.', 'الحجم بين `[]` وتنتهي بـ `;`.']),
    ...ask('ar-size'),
    learned('array-index'),
  ]],
  ['ar-03', 'سعر منتج محدد', [
    ...show(prices),
    mark('prices[2]'),
    say('الرقم بين `[]` **موقع** العنصر لا قيمته.\n\nاعرض السعر `35` باستخدام موقعه، ثم شغّل.'),
    task(all(at('prices', 3), out(35)), ['لا تضع السعر داخل الأقواس.', 'ابحث عن ترتيب 35 بين القيم.', 'العدّ يبدأ من صفر.']),
    ...show(shuffled),
    say('تغيّر ترتيب الأسعار. اعرض `35` من جديد.'),
    task(all(at('prices', 1), out(35)), ['أين أصبح 35 الآن؟']),
    ...ask('ar-position'),
  ]],
  ['ar-04', 'الترقيم يبدأ من صفر', [
    ...show(orders, false),
    mark('orders[0]'),
    ...tell('**موقع أول عنصر صفر.** خمسة عناصر مواقعها: 0، 1، 2، 3، 4.\n\n`orders[0]` هو 101، و`orders[4]` هو 105.'),
    ...show(employees),
    say('اعرض رقم الموظف **الأول** ثم **الخامس**، كلٌّ في سطر.'),
    task(all(at('employeeIDs', 0), at('employeeIDs', 4), out(301, 305)), ['أول موقع صفر.', 'الخامس ليس في الموقع 5.', '`cout << employeeIDs[0] << endl;`']),
    ...show(seven),
    say('مصفوفة حجمها **7** دون جدول مواقع. اعرض أولها وآخرها.'),
    task(all(at('codes', 0), at('codes', 6), out(11, 17)), ['آخر موقع = الحجم ناقص واحد.']),
    ...ask('ar-last'),
  ]],
  ['ar-05', 'تعديل بيانات منتج', [
    ...show(assign, false),
    mark('prices[2] = 22.5;'),
    ...tell('`=` تضع القيمة الجديدة مكان القديمة في هذا الموقع وحده.'),
    ...show(update),
    say('غيّر سعر المنتج **الثاني** إلى `80`، ثم اعرضه.'),
    task(all(has('\\bprices\\s*\\[\\s*1\\s*\\]\\s*=\\s*80\\s*;'), no('\\bprices\\s*\\[\\s*[023]\\s*\\]\\s*=[^=]'), at('prices', 1), out(80)), ['ما موقع المنتج الثاني؟', 'الاسم والموقع يسار `=`.', '`=` للإسناد و`==` للمقارنة.']),
    say('الآن غيّر سعر المنتج **الرابع** إلى `140`، ثم اعرض الثاني والرابع في سطرين.'),
    task(all(has('\\bprices\\s*\\[\\s*3\\s*\\]\\s*=\\s*140\\s*;'), no('\\bprices\\s*\\[\\s*[02]\\s*\\]\\s*=[^=]'), out(80, 140)), ['الرابع موقعه 3.', 'أضف `<< endl` بين السطرين.']),
    ...ask('ar-one'),
    learned('array-assign'),
  ]],
  ['ar-06', 'فحص درجات الحرارة', [
    ...show(temps),
    mark('temperatures[i]'),
    say('بدل سبعة أوامر، حلقة تغيّر الموقع `i` من 0 إلى 6. شغّل.'),
    task(uses('for'), ['اضغط تشغيل.']),
    ...show(consumption),
    say('اطبع كل قراءات الاستهلاك بحلقة، كل قراءة في سطر.'),
    task(all(uses('for'), has('consumption\\s*\\[\\s*i\\s*\\]'), no('<=\\s*5'), out(12, 15, 11, 18, 14)), ['نحتاج متغيراً للموقع.', 'استعمله داخل `[]`.', '`i < 5` لأن آخر موقع 4.']),
    ...show(four),
    say('المصفوفة الآن أربعة عناصر والحلقة تعرض بعضها فقط. أصلحها.'),
    task(all(uses('for'), no('<=\\s*4'), no('i\\s*<\\s*([5-9]|\\d\\d)'), out(9, 13, 16, 10)), ['راجع شرط الحلقة.', 'المواقع من 0 إلى 3.']),
    learned('array-loop'),
  ]],
  ['ar-07', 'قراءات من المستخدم', [
    ...show(quantities),
    mark('cin >> quantities[i];'),
    say('كل دورة تقرأ قيمة وتخزنها في موقع جديد.\n\nشغّل وأدخل: 10، 15، 8، 20، 12.'),
    task(uses('cin-in-loop'), ['أدخل رقماً ثم Enter، خمس مرات.']),
    ...show(gradesStart),
    say('سجّل درجات **أربعة** طلاب بمصفوفة `grades`: اقرأها بـ `cin` دون رسائل طلب، ثم اعرض كل درجة في سطر.'),
    task(all(array('int', 'grades', 4), uses('cin-in-loop'), no('<=\\s*4'), tests([show4([90, 75, 60, 88]), show4([1, 2, 3, 4])])), ['حلقة للقراءة وحلقة للعرض.', '`cin >> grades[i];`']),
    say('تجربة جديدة: عدّل البرنامج ليستقبل **ست** درجات.'),
    task(all(array('int', 'grades', 6), uses('cin-in-loop'), no('<=\\s*6'), tests([show4([5, 6, 7, 8, 9, 10]), show4([60, 50, 40, 30, 20, 10])])), ['غيّر حجم المصفوفة وحدود **كل** حلقة.']),
    ...ask('ar-index'),
  ]],
  ['ar-08', 'إجمالي المشتريات', [
    ...show(fees, false),
    mark('total = total + prices[i];'),
    ...tell('`total` يبدأ من صفر **قبل** الحلقة، ثم يضاف إليه عنصر في كل دورة.'),
    ...show(feeStart),
    say('احسب مجموع رسوم التوصيل واعرضه هكذا: `Total: 18`'),
    task(all(uses('for'), has('deliveryFees\\s*\\[\\s*i\\s*\\]'), no('<=\\s*5'), out('Total: 18')), ['متغير مجموع يبدأ من صفر.', 'أضف العنصر الحالي في كل دورة.', 'اطبع بعد الحلقة.']),
    ...show(feeInput),
    say('الرسوم الآن من المستخدم. توقّع المجموع لـ 1، 2، 3، 4، 5 ثم اكتب الحساب وشغّل.'),
    task(all(uses('cin-in-loop'), no('<=\\s*5'), tests([sum([1, 2, 3, 4, 5]), sum([0, 0, 0, 0, 0]), sum([2.5, 2.5, 10, 0, 1])])), ['المجموع نوعه `double`.', 'ابدأ `total` من صفر.']),
    ...ask('ar-sum'),
    learned('array-average'),
  ]],
  ['ar-09', 'طلبات تجاوزت قيمة', [
    ...show(countExample, false),
    mark('count = count + 1;'),
    ...tell('لا نجمع القيم؛ نزيد العداد **واحداً** عند تحقق الشرط فقط.'),
    ...show(scores),
    say('عدّ المتدربين الذين درجتهم **60 أو أكثر**، واعرض: `Passed: 3`'),
    task(all(uses('for'), uses('if'), has('scores\\s*\\[\\s*i\\s*\\]\\s*>'), no('<=\\s*5'), out('Passed: 3')), ['المطلوب العدد لا المجموع.', 'العداد يبدأ من صفر.', '`>= 60` داخل `if`.']),
    ...show(below),
    say('البرنامج يعدّ ما **فوق** 100 والمطلوب ما **تحت** 100. عدّل المقارنة وحدها ثم شغّل.'),
    task(tests([less([80, 120, 150, 90, 130]), less([100, 200, 300, 400, 500]), less([99, 100, 101, 1, 2])]), ['غيّر علامة واحدة.']),
    ...ask('ar-count'),
  ]],
  ['ar-10', 'البحث عن قيمة', [
    ...tell('قبل البحث: نوع جديد `bool` يحفظ إجابة نعم أو لا: `true` أو `false`.\n\n`bool found = false;` تعني: لم نجده بعد.', 'thinking'),
    ...ask('ar-bool'),
    ...show(search),
    mark('found = true;'),
    say('نفحص العناصر واحداً واحداً، وإذا طابق أحدها `==` صار `found` صحيحاً. **بعد** الحلقة نعرض النتيجة. شغّل.'),
    task(out('Order found'), ['اضغط تشغيل.']),
    ...show(searchStart),
    say('ابحث عن `target` في أرقام الموظفين، واعرض `Employee found` أو `Employee not found`.\n\nشغّل وأدخل `430`.'),
    task(all(uses('for'), uses('if'), no('<=\\s*6'), tests([find(430), find(999), find(410), find(435), find(411)])), ['هل نعرف النتيجة قبل الفحص؟', 'قارن `employeeIDs[i] == target`.', 'اطبع النتيجة بعد الحلقة.']),
    ...ask('ar-false'),
  ]],
];

const project: Scene = {
  id: 'ar-11',
  title: 'مشروع: تقرير المخزون',
  checkpoint: true,
  goal: 'تسجيل خمس كميات وعرضها مع الإجمالي وعدد ما يقل عن 10.',
  steps: [
    ...show(stock),
    ...tell('متجر يسجل كميات **خمسة** منتجات ويحتاج تقريراً: الكميات، مجموعها، وعدد ما يقل عن **10**.\n\nسنبنيه على مراحل.', 'welcome'),
    say('**1:** أنشئ مصفوفة `stock` من الأعداد الصحيحة.'),
    edit(array('int', 'stock', 5), ['كم موقعاً نحتاج؟', '`int stock[5];`']),
    say('**2:** اقرأ الكميات الخمس بحلقة.'),
    edit(all(uses('cin-in-loop'), has('cin\\s*>>\\s*stock\\s*\\[')), ['هل يتغير الموقع في كل دورة؟', '`cin >> stock[i];`']),
    say('**3:** أنشئ `total` للمجموع و`low` للعداد، واحسبهما بحلقة.'),
    edit(all(uses('for', 2), uses('if'), has('\\btotal\\s*=\\s*0'), has('\\blow\\s*=\\s*0')), ['كلاهما يبدأ من صفر قبل الحلقة.', '`total = total + stock[i];`', 'إن كان `stock[i] < 10` فزد `low` واحداً.']),
    say('**4:** اعرض بهذا الشكل:\n\n`Stock quantities:`\nثم كل كمية في سطر، ثم\n`Total stock: 59`\n`Products needing restock: 2`\n\nشغّل وأدخل 15، 7، 20، 5، 12.'),
    task(all(array('int', 'stock', 5), uses('cin-in-loop'), no('<=\\s*5'), tests([report([15, 7, 20, 5, 12]), report([10, 11, 12, 13, 14]), report([1, 2, 3, 4, 5]), report([10, 9, 10, 9, 10])])), ['العنوان قبل حلقة العرض.', 'سطر لكل معلومة مع `endl`.', 'القيمة 10 لا تحتاج تزويداً.']),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    learned('arrays-project'),
    ...tell('أحسنت! برنامجك نجح مع كميات لم ترها. صرت تخزن وتصل وتعدّل وتمرّ على المصفوفة.', 'proud'),
    { complete_challenge: true },
  ],
};

export const arraysLesson: Challenge = {
  id: 'arrays',
  number: 8,
  title: 'المصفوفات',
  shortTitle: 'المصفوفات',
  description: 'كيف نحفظ مجموعة قيم تحت اسم واحد؟',
  learn: 'تخزن مجموعة قيم في مصفوفة وتصل إليها وتعدّلها وتعالجها بالحلقات.',
  duration: '٤٠–٥٥ دقيقة',
  icon: 'train',
  starterCode: days,
  scenes: [...plan.map(([id, title, steps], i): Scene => ({ id, title, steps, next: plan[i + 1]?.[0] ?? project.id })), project],
};
