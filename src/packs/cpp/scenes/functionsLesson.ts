import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const indent = (b: string) => b.split('\n').map((l) => (l ? `    ${l}` : '')).join('\n');
const program = (main: string, functions = '', text = false) => `#include <iostream>\n${text ? '#include <string>\n' : ''}using namespace std;\n\n${functions ? `${functions}\n\n` : ''}int main() {\n${indent(main)}\n    return 0;\n}\n`;
const fn = (head: string, body: string) => `${head} {\n${indent(body)}\n}`;
const print = (text: string) => `cout << "${text}" << endl;`;
const lines = (...l: string[]) => `${l.join('\n')}\n`;

const header = ['City Repair Center', 'Phone: 123456', '----------------'];
const center = (phone = '123456') => ['City Repair Center', `Phone: ${phone}`, '----------------'];
const centerFn = fn('void printCenterInfo()', header.map(print).join('\n'));
const repeated = program([...header, 'Device: Laptop', ...header, 'Device: Printer'].map(print).join('\n'));
const defined = program(print('Repair System'), centerFn);
const called = program(`printCenterInfo();\n\n${print('Device: Laptop')}`, centerFn);
const receipts = program(`${print('Receipt 101')}\nprintCenterInfo();\n\n${print('Receipt 102')}\nprintCenterInfo();`, centerFn);
const phoneOnly = program('// استدعِ الدالة المطلوبة هنا', `${fn('void printAddress()', print('Aden Street'))}\n\n${fn('void printPhone()', print('123456'))}`);
const device = program('printDeviceNumber(501);', fn('void printDeviceNumber(int deviceNumber)', 'cout << "Device Number: " << deviceNumber << endl;'));
const order = program('printOrderInfo("Ali", 305);', fn('void printOrderInfo(string customerName, int orderNumber)', 'cout << "Customer: " << customerName << endl;\ncout << "Order Number: " << orderNumber << endl;'), true);
const booking = program('// استدعِ printBooking هنا', fn('void printBooking(string customer, int roomNumber)', 'cout << customer << endl;\ncout << roomNumber << endl;'), true);
const parking = program('double parkingFee = calculateParkingFee(4);\n\ncout << "Parking Fee: " << parkingFee << endl;', fn('double calculateParkingFee(int hours)', 'double fee = hours * 3;\n\nreturn fee;'));
const machine = program('int hours;\ncin >> hours;\n\n// استدعِ دالتك واعرض النتيجة', '// اكتب دالتك هنا');
const delivery = program('double totalCost = calculateDeliveryCost(5)\n                 + calculateDeliveryCost(8);\n\ncout << "Total Delivery Cost: " << totalCost << endl;', fn('double calculateDeliveryCost(double distance)', 'return distance * 2;'));
const discountFn = fn('double calculateDiscount(int pages)', 'if (pages >= 100) {\n    return 10;\n}\nelse {\n    return 0;\n}');
const discount = program('double discount = calculateDiscount(150);\n\ncout << "Discount: " << discount << endl;', discountFn);
const newRule = program('int pages;\ncin >> pages;\n\ncout << "Discount: " << calculateDiscount(pages) << endl;', discountFn);
const bookingSystem = program(`string customerName = "Mona";
int hours = 12;

double baseCost = calculateBaseCost(hours);
double discount = calculateDiscount(baseCost);
double finalCost = calculateFinalCost(baseCost, discount);

printBookingSummary(customerName, finalCost);`, [
  fn('double calculateBaseCost(int hours)', 'return hours * 20;'),
  fn('double calculateDiscount(double baseCost)', 'if (baseCost >= 200) {\n    return 15;\n}\nelse {\n    return 0;\n}'),
  fn('double calculateFinalCost(double baseCost, double discount)', 'return baseCost - discount;'),
  fn('void printBookingSummary(string customerName, double finalCost)', `${print('BOOKING SUMMARY')}\ncout << "Customer: " << customerName << endl;\ncout << "Final Cost: " << finalCost << endl;`),
].join('\n\n'), true);
const projectStarter = program(`string customerName;
int pages;

cout << "Customer name: ";
cin >> customerName;

cout << "Number of pages: ";
cin >> pages;

// احسب التكلفة الأساسية ثم الخصم ثم النهائي
// اعرض الفاتورة`, '// اكتب دوالك هنا', true);
const masteryStarter = program('// ابنِ الحل بنفسك', '', true);

const ran: CheckCondition = { type: 'ran_without_error' };
const out = (...l: string[]): CheckCondition => ({ type: 'output_equals_trim_end', value: lines(...l) });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
const defines = (name: string, parameters?: number, returnsValue?: boolean): CheckCondition => ({ type: 'code_structure', rule: 'function', name, parameters, returnsValue });
const calls = (name: string, minimum = 1): CheckCondition => ({ type: 'code_structure', rule: 'call', name, minimum });
const tests = (cases: Array<[string, string]>): CheckCondition => ({ type: 'custom_tests', tests: cases.map(([input, expected], i) => ({ input, expected, hidden: i > 0 })) });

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
  ['fn-repeat', 'ثلاثة تقارير تكرر أسطر عنوان الشركة. لماذا يزعج تعديل العنوان؟', 'يجب تعديله في كل موضع تكرر فيه', 'لأن البرنامج سيرفض التعديل', 'التعديل ممكن، لكنه يتكرر ويسهل نسيان موضع.'],
  ['fn-hidden', 'لماذا لم تظهر بيانات المركز رغم وجود الدالة؟', 'لأننا عرّفناها ولم نستدعها', 'لأن `void` تمنع الطباعة', '`void` تعني أنها لا تعيد قيمة، ولا تمنع `cout`.'],
  ['fn-after', 'بعد انتهاء أوامر الدالة، أين يذهب البرنامج؟', 'يعود إلى السطر التالي للاستدعاء', 'ينتهي البرنامج', 'ينتهي تنفيذ الدالة فقط، ثم تكمل `main`.'],
  ['fn-times', 'دالة معرّفة مرة ومستدعاة أربع مرات. كم موضعاً تعدّل لتغيير اسم الفرع؟', 'موضعاً واحداً داخل الدالة', 'أربعة مواضع', 'كل الاستدعاءات تنفّذ التعريف نفسه.'],
  ['fn-param', 'في `printDeviceNumber(501)`، ما `501`؟', 'قيمة تُرسل إلى المعامل', 'اسم المعامل', 'اسم المعامل `deviceNumber`.'],
  ['fn-order', 'ماذا يحدث مع `printBooking(12, "Sara")`؟', 'خطأ ترجمة لأن الترتيب لا يطابق الأنواع', 'يصحّح البرنامج الترتيب وحده', 'القيم ترتبط بالمعاملات حسب ترتيبها.'],
  ['fn-return', 'هل `return` و`cout` يؤديان الوظيفة نفسها؟', 'لا، `return` تعيد قيمة و`cout` تعرضها', 'نعم، كلاهما يعرض على الشاشة', '`return` لا تعرض شيئاً.'],
  ['fn-reuse', 'في `f(5) + f(8)`، ماذا نجمع؟', 'القيمتين اللتين أعادتهما الدالة', 'العددين 5 و8 مباشرة', 'تُنفّذ الدالة أولاً ثم تُجمع نتائجها.'],
  ['fn-early', 'ماذا يحدث لو وُضع `return 0;` قبل الشرط؟', 'تنتهي الدالة ولا يُفحص الشرط', 'يُفحص الشرط ثم تعود بصفر', '`return` تنهي الدالة فوراً.'],
  ['fn-one', 'أين تعدّل سعر الساعة في نظام الحجز؟', 'في دالة التكلفة الأساسية', 'في دالة طباعة الملخص', 'دالة الطباعة تعرض نتيجة جاهزة ولا تحسب.'],
];
export const functionsQuestions = raw.map(([id, prompt, right, wrong, explanation], i) => {
  const options = [{ id: 'right', label: right, correct: true }, { id: 'wrong', label: wrong, correct: false, misconception_id: id, explanation }];
  return { id, concept: 'functions', type: 'multiple', prompt, options: i % 2 ? options : options.reverse() };
});

const invoice = (name: string, pages: number, rate = 2): [string, string] => [`${name}\n${pages}\n`, lines('Customer name: Number of pages: PRINTING INVOICE', `Customer: ${name}`, `Pages: ${pages}`, `Final Cost: ${pages * rate - (pages >= 50 ? 10 : 0)}`)];
const cleaning = (name: string, rooms: number): [string, string] => [`${name}\n${rooms}\n`, lines(`Customer: ${name}`, `Final Cost: ${rooms * 25 - (rooms >= 5 ? 20 : 0)}`)];
const projectShape = all(
  defines('calculateBaseCost', 1, true), defines('calculateDiscount', 1, true), defines('calculateFinalCost', 2, true), defines('printInvoice', 3),
  calls('calculateBaseCost'), calls('calculateDiscount'), calls('calculateFinalCost'), calls('printInvoice'),
);

const plan: Array<[id: string, title: string, steps: SceneStep[]]> = [
  ['fn-01', 'تكرار العمل نفسه', [
    ...show(repeated),
    say('موظف مركز صيانة يطبع إيصالين، وكل إيصال يبدأ ببيانات المركز.\n\nشغّل البرنامج وتأكد من ظهور الإيصالين.'),
    task(out(...center(), 'Device: Laptop', ...center(), 'Device: Printer'), ['اضغط تشغيل.']),
    say('الآن تغيّر رقم الهاتف إلى `987654`. عدّل **كل** المواضع ثم شغّل.', 'thinking'),
    task(out(...center('987654'), 'Device: Laptop', ...center('987654'), 'Device: Printer'), ['ابحث عن الأسطر المشتركة بين الإيصالين.', 'رقم الهاتف مكتوب في موضعين.']),
    ...tell('المهمة واحدة لكن أوامرها مكررة، وكل تعديل يتكرر. هل يمكن كتابتها في مكان واحد وطلبها عند الحاجة؟', 'thinking'),
    ...ask('fn-repeat'),
  ]],
  ['fn-02', 'وضع المهمة في مكان مستقل', [
    ...show(defined),
    mark('void printCenterInfo()'),
    say('هذا جزء مستقل لمهمة محددة، اسمه **دالة**.\n\n`void`: لا تعيد قيمة. `printCenterInfo`: اسمها. `()`: مكان المعلومات. `{ }`: أوامرها.\n\nشغّل ولاحظ ما يظهر.'),
    task(out('Repair System'), ['اضغط تشغيل.']),
    say('لم تظهر بيانات المركز: **التعريف لا يعني التنفيذ**.\n\nأنشئ دالة `printWorkingHours` تطبع `Working Hours: 8 AM - 5 PM`، خارج `main`، ثم شغّل.'),
    task(all(defines('printWorkingHours', 0), { type: 'code_contains', value: 'Working Hours: 8 AM - 5 PM' }, out('Repair System')), ['اكتبها فوق `main`.', '`void printWorkingHours() { ... }` دون `;` بعد القوسين.', 'اسم الدالة بلا مسافات.']),
    ...ask('fn-hidden'),
    learned('function-define'),
  ]],
  ['fn-03', 'طلب تنفيذ الدالة', [
    ...show(called),
    mark('printCenterInfo();'),
    say('اسم الدالة ثم `()` ثم `;` هو **الاستدعاء**.\n\nاحذف سطر الاستدعاء من `main`، ثم شغّل ولاحظ.'),
    task(all({ type: 'not', condition: calls('printCenterInfo') }, defines('printCenterInfo'), out('Device: Laptop')), ['احذف السطر الذي داخل `main` فقط، لا تعريف الدالة.']),
    say('التعريف باقٍ، لكن أحداً لم يطلبه. أعد الاستدعاء وشغّل.'),
    task(all(calls('printCenterInfo'), out(...center(), 'Device: Laptop')), ['اكتب `printCenterInfo();` في أول `main`.']),
    ...ask('fn-after'),
    ...show(phoneOnly),
    say('لديك دالتان. اعرض **رقم الهاتف فقط**.'),
    task(all(calls('printPhone'), { type: 'not', condition: calls('printAddress') }, out('123456')), ['استدعِ الدالة التي تطبع الرقم.', '`printPhone();`']),
    learned('function-call'),
  ]],
  ['fn-04', 'تعديل المهمة من مكان واحد', [
    ...show(receipts),
    say('الدالة تُستدعى كلما احتجناها.\n\n1. أضف `Receipt 103` مع استدعاء الدالة.\n2. غيّر الهاتف داخل الدالة إلى `777888`.\n3. شغّل.'),
    task(all(calls('printCenterInfo', 3), defines('printCenterInfo'), out(...[101, 102, 103].flatMap((n) => [`Receipt ${n}`, ...center('777888')]))), ['الإيصال الثالث في `main`: طباعة رقمه ثم الاستدعاء.', 'رقم الهاتف يوجد داخل تعريف الدالة فقط.']),
    ...tell('تعريف واحد، ثلاثة استدعاءات، وتعديل واحد ظهر في الجميع.', 'proud'),
    ...ask('fn-times'),
  ]],
  ['fn-05', 'الدالة تحتاج إلى معلومة', [
    ...show(device),
    mark('int deviceNumber'),
    say('`deviceNumber` **معامل**: متغير يستقبل القيمة المرسلة عند الاستدعاء.\n\nغيّر `501` إلى `702` وشغّل.'),
    task(out('Device Number: 702'), ['غيّر الرقم داخل قوسي الاستدعاء.']),
    say('أضف استدعاءً ثانياً بالرقم `903`.'),
    task(all(calls('printDeviceNumber', 2), out('Device Number: 702', 'Device Number: 903')), ['`printDeviceNumber(903);` تحت الاستدعاء الأول.']),
    ...ask('fn-param'),
    learned('function-parameters'),
  ]],
  ['fn-06', 'إرسال معلومات متعددة', [
    ...show(order),
    mark('string customerName, int orderNumber'),
    say('معاملان تفصل بينهما فاصلة، **والترتيب مهم**.\n\nاطبع طلبين بالدالة نفسها: Mona رقم 410، ثم Omar رقم 512.'),
    task(all(calls('printOrderInfo', 2), out('Customer: Mona', 'Order Number: 410', 'Customer: Omar', 'Order Number: 512')), ['استدعاءان للدالة نفسها.', 'الاسم أولاً بين `""` ثم الرقم.']),
    ...show(booking),
    say('موقف جديد: اعرض حجز `Sara` في الغرفة `12`.'),
    task(all(calls('printBooking'), out('Sara', '12')), ['طابق ترتيب القيم مع المعاملات.', '`printBooking("Sara", 12);`']),
    ...ask('fn-order'),
  ]],
  ['fn-07', 'دالة تحسب وتعيد النتيجة', [
    ...show(parking),
    mark('return fee;'),
    say('`double` نوع القيمة المعادة، و`return` تعيدها إلى من استدعى الدالة **دون طباعة**.\n\nغيّر الساعات إلى `6`، توقّع، ثم شغّل.'),
    task(out('Parking Fee: 18'), ['القيمة داخل قوسي الاستدعاء.']),
    say('الآن اجعل سعر الساعة `4` داخل الدالة.'),
    task(out('Parking Fee: 24'), ['غيّر `3` إلى `4` في سطر الحساب.']),
    ...ask('fn-return'),
    ...show(machine),
    say('مهمتك: دالة `calculateMachineCost` تستقبل عدد الساعات وتعيد التكلفة بسعر **7** للساعة.\n\nخزّن النتيجة واعرضها هكذا: `Machine Cost: 35`. شغّل وأدخل `5`.'),
    task(all(defines('calculateMachineCost', 1, true), calls('calculateMachineCost'), tests([['5\n', 'Machine Cost: 35\n'], ['9\n', 'Machine Cost: 63\n']])), ['الدالة نوعها `double` وفيها `return`.', '`return hours * 7;`', 'في `main`: `double cost = calculateMachineCost(hours);`']),
    learned('function-return'),
  ]],
  ['fn-08', 'استخدام القيمة المعادة', [
    ...show(delivery),
    mark('calculateDeliveryCost(5)'),
    say('كل استدعاء يعيد قيمة تدخل في الحساب: 10 + 16.\n\nاحسب ثلاثة طلبات بمسافات **3 و6 و10** واعرض المجموع.'),
    task(all(calls('calculateDeliveryCost', 3), out('Total Delivery Cost: 38')), ['أضف استدعاءً ثالثاً.', 'اجمع نتائج الاستدعاءات في `totalCost`.']),
    ...ask('fn-reuse'),
  ]],
  ['fn-09', 'قاعدة عمل داخل الدالة', [
    ...show(discount),
    mark('pages >= 100'),
    say('الدالة تفحص وتقرر: 100 صفحة أو أكثر خصمها 10.\n\nاختبر الحد نفسه: أرسل `100`، توقّع، ثم شغّل.', 'thinking'),
    task(all(calls('calculateDiscount'), { type: 'code_matches_regex', pattern: 'calculateDiscount\\s*\\(\\s*100\\s*\\)' }, out('Discount: 10')), ['غيّر القيمة في الاستدعاء إلى `100`.']),
    ...show(newRule),
    say('قاعدة جديدة: خصم **15** إذا **تجاوز** العدد 200، وإلا صفر.\n\nعدّل الدالة، ثم شغّل وأدخل `200`.'),
    task(all(defines('calculateDiscount', 1, true), tests([['200\n', 'Discount: 0\n'], ['199\n', 'Discount: 0\n'], ['201\n', 'Discount: 15\n']])), ['هل يدخل 200 نفسه في القاعدة؟', 'استخدم `>` لا `>=`.', '`if (pages > 200)` ثم `return 15;`']),
    ...ask('fn-early'),
  ]],
  ['fn-10', 'كل دالة لمهمة واحدة', [
    ...show(bookingSystem),
    say('أربع دوال: تكلفة أساسية، خصم، مبلغ نهائي، ثم عرض. و`main` تنسّق الترتيب.\n\nغيّر الساعات إلى `8` وشغّل.'),
    task(out('BOOKING SUMMARY', 'Customer: Mona', 'Final Cost: 160'), ['غيّر `int hours = 12;`.']),
    say('اجعل سعر الساعة `25` والخصم `30`، **دون لمس دالة الطباعة**.'),
    task(all(defines('printBookingSummary', 2), calls('calculateFinalCost'), out('BOOKING SUMMARY', 'Customer: Mona', 'Final Cost: 170')), ['لكل قاعدة دالتها.', 'السعر في `calculateBaseCost` والخصم في `calculateDiscount`.']),
    ...ask('fn-one'),
  ]],
  ['fn-11', 'مشروع: فاتورة خدمة طباعة', [
    ...show(projectStarter),
    ...tell('مشروعك: سعر الصفحة **2**، وخصم **10** عند 50 صفحة أو أكثر.\n\nستبنيه دالة بعد دالة.', 'welcome'),
    say('**1:** دالة `calculateBaseCost` تستقبل عدد الصفحات وتعيد التكلفة.'),
    edit(defines('calculateBaseCost', 1, true), ['`double calculateBaseCost(int pages)` فوق `main`.', '`return pages * 2;`']),
    say('**2:** دالة `calculateDiscount` تستقبل عدد الصفحات وتعيد الخصم.'),
    edit(defines('calculateDiscount', 1, true), ['`if (pages >= 50) return 10;` ثم `return 0;`']),
    say('**3:** دالة `calculateFinalCost` تستقبل التكلفة والخصم وتعيد النهائي.'),
    edit(defines('calculateFinalCost', 2, true), ['معاملان، و`return baseCost - discount;`']),
    say('**4:** دالة `printInvoice` تستقبل الاسم والصفحات والمبلغ، وتطبع كل سطر:\n\n`PRINTING INVOICE`\n`Customer: Ali`\n`Pages: 60`\n`Final Cost: 110`\n\nثم استدعِ الدوال بالترتيب في `main`، وشغّل بالاسم `Ali` و`60` صفحة.'),
    task(all(projectShape, tests([invoice('Ali', 60), invoice('Sara', 30), invoice('Omar', 50), invoice('Mona', 49), invoice('Zaid', 75)])), ['احسب ثم اطبع.', 'خزّن كل نتيجة في متغير وأرسلها للدالة التالية.', 'الحد 50 يشمل الخصم: `>=`.']),
    say('غيّر سعر الصفحة إلى **3** دون تغيير قاعدة الخصم، ثم شغّل.'),
    task(all(projectShape, tests([invoice('Ali', 60, 3), invoice('Sara', 30, 3), invoice('Omar', 50, 3)])), ['السعر في دالة واحدة فقط.']),
    ...tell('ممتاز! عدّلت القاعدة من موضع واحد.', 'proud'),
  ]],
];

const mastery: Scene = {
  id: 'fn-12',
  title: 'اختبار الإتقان: خدمة التنظيف',
  checkpoint: true,
  goal: 'برنامج تنظيف مكاتب مقسّم إلى دوال، دون قالب.',
  steps: [
    ...show(masteryStarter),
    say('بلا قالب هذه المرة. اقرأ **الاسم** (كلمة واحدة) ثم **عدد الغرف** دون رسائل طلب.\n\nالغرفة بـ **25**، وخصم **20** عند 5 غرف أو أكثر.\n\nقسّم العمل إلى دالتين على الأقل، إحداهما تعيد قيمة، واعرض:\n`Customer: Sara`\n`Final Cost: 105`'),
    task(all(
      { type: 'code_structure', rule: 'function', minimum: 3 },
      { type: 'code_structure', rule: 'function', returnsValue: true, minimum: 2 },
      tests([cleaning('Sara', 5), cleaning('Ali', 3), cleaning('Omar', 4), cleaning('Mona', 8)]),
    ), ['حدد المهام: حساب التكلفة، ثم العرض.', 'دالة الحساب تستقبل عدد الغرف وتعيد المبلغ.', 'اختبر الحد 5: الخصم يشمله.']),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    ...tell('أتقنت الدوال: تعرّفها وتستدعيها وترسل إليها وتستفيد من نتيجتها.', 'proud'),
    { complete_challenge: true },
  ],
};

export const functionsLesson: Challenge = {
  id: 'functions',
  number: 7,
  title: 'الدوال',
  shortTitle: 'الدوال',
  description: 'كيف نبني مهام قابلة لإعادة الاستخدام؟',
  learn: 'تعرّف الدوال وتستدعيها، وترسل إليها المعلومات، وتستخدم نتائجها.',
  duration: '٣٥–٥٠ دقيقة',
  icon: 'blocks',
  starterCode: repeated,
  scenes: [...plan.map(([id, title, steps], i): Scene => ({ id, title, steps, next: plan[i + 1]?.[0] ?? mastery.id })), mastery],
};
