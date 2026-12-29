import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';
import { closingScene, mutate, structure } from './advanced';

const program = (body: string) => `#include <iostream>\n#include <string>\nusing namespace std;\n\n${body}\n`;
const stock = program(`void addStock(int quantity, int amount) {\n    quantity = quantity + amount;\n}\n\nint main() {\n    int stock = 25;\n\n    addStock(stock, 10);\n\n    cout << "Stock: " << stock;\n\n    return 0;\n}`);
const points = program(`void addPoints(int score, int bonus) {\n    score = score + bonus;\n}\n\nint main() {\n    int points = 70;\n    addPoints(points, 5);\n    cout << points;\n    return 0;\n}`);
const tax = program(`int addTax(int price, int tax) {\n    return price + tax;\n}\n\nint main() {\n    int originalPrice = 200;\n    int finalPrice = addTax(originalPrice, 30);\n    cout << "Original price: " << originalPrice << endl;\n    cout << "Final price: " << finalPrice;\n    return 0;\n}`);
const invoice = (fn: string) => program(`${fn}\n\nint main() {\n    int products = 120;\n    int total = invoiceTotal(products, 15);\n    cout << products << endl;\n    cout << total;\n    return 0;\n}`);
const person = `struct Employee {\n    string name;\n    int salary;\n};\n\n`;
const salary = program(`${person}void increaseSalary(Employee employee) {\n    employee.salary = employee.salary + 500;\n}\n\nint main() {\n    Employee worker = {"Ahmed", 3000};\n    increaseSalary(worker);\n    cout << worker.name << endl;\n    cout << worker.salary;\n    return 0;\n}`);
const rename = program(`${person}void changeName(Employee employee, string newName) {\n    // غيّر اسم السجل الأصلي\n}\n\nint main() {\n    Employee worker = {"Ali", 2800};\n    changeName(worker, "Omar");\n    cout << worker.name << endl;\n    cout << worker.salary;\n    return 0;\n}`);
const orders = program(`int calculateOrderTotal(int price, int deliveryFee) {\n    // Complete this function\n}\n\nvoid sellStock(int quantity, int soldAmount) {\n    // Complete this function\n}\n\nint main() {\n    int productPrice = 800;\n    int deliveryFee = 50;\n    int stock = 20;\n\n    int total = calculateOrderTotal(productPrice, deliveryFee);\n\n    sellStock(stock, 3);\n\n    cout << "Product price: " << productPrice << endl;\n    cout << "Order total: " << total << endl;\n    cout << "Remaining stock: " << stock << endl;\n\n    return 0;\n}`);
const ordersSolved = orders
  .replace('    // Complete this function', '    return price + deliveryFee;')
  .replace('void sellStock(int quantity', 'void sellStock(int& quantity')
  .replace('    // Complete this function', '    quantity = quantity - soldAmount;');

const say = (text: string): SceneStep => ({ say: text });
const ask = (id: string): SceneStep => ({ quick_check: { question_id: id } });
const load = (code: string): SceneStep[] => [{ set_code: { code, mode: 'instant' } }, { set_editable: true }];
const task = (text: string, conditions: CheckCondition[], hints: string[]): SceneStep => (
  { give_task: { text, check: { type: 'all', conditions: [{ type: 'ran_without_error' }, ...conditions] }, hints } }
);
const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const byRef = (functionName: string, name: string) => structure('reference-parameter', { functionName, name });
const next = (id: string): SceneStep => ({ goto: { scene_id: id } });

const scenes: Scene[] = [
  { id: 'welcome', title: 'لماذا لم تتغير كمية المخزون؟', steps: [
    ...load(stock),
    say('لدينا 25 قطعة في المخزون، ووصلت 10. الدالة addStock يفترض أن تضيفها. لا تصلح شيئاً الآن، شغّل وراقب الرقم.'),
    task('شغّل البرنامج كما هو.', [prints('Stock: 25')], ['اضغط تشغيل دون تعديل الكود.']),
    task('توقعنا 35 وظهر 25. أضف داخل addStock بعد الجمع: cout << "Inside function: " << quantity << endl; ثم شغّل.',
      [prints('Inside function: 35\nStock: 25')], ['ضع السطر داخل قوسي الدالة.', 'مكانه بعد سطر الجمع مباشرة.', 'انسخ النص كما هو، ومنه المسافة بعد النقطتين.']),
    say('استلمت الدالة نسخة من قيمة stock في متغير اسمه quantity. الجمع صحيح، لكنه غيّر النسخة لا الأصل.'),
    ask('pr-predict'),
    task('غيّر المخزون إلى 40 والشحنة إلى 15، ثم شغّل وقارن بتوقعك.',
      [has('\\bstock\\s*=\\s*40\\b'), has('addStock\\s*\\(\\s*stock\\s*,\\s*15\\s*\\)'), prints('Inside function: 55\nStock: 40')],
      ['غيّر القيمة داخل main.', 'الشحنة هي الرقم الثاني في النداء.']),
    ask('pr-why'),
    next('ref-fix'),
  ] },
  { id: 'ref-fix', title: 'اجعل الدالة تعدّل المخزون الحقيقي', steps: [
    ...load(stock),
    say('يمكن أن تُرجع الدالة الرقم الجديد فنضعه في stock. وهناك طريقة أخرى: أن تستقبل المتغير الأصلي نفسه. تأمل المعامل الأول quantity.'),
    task('غيّر طريقة استقبال المعامل الأول ليصل التعديل إلى stock، ثم شغّل.', [byRef('addStock', 'quantity'), prints('Stock: 35')],
      ['قارن ما تغيّره الدالة بما تطبعه main.', 'رمز صغير يوضع بعد نوع المعامل int.', 'اكتب int& quantity في التعريف. اترك النداء addStock(stock, 10) بلا &.']),
    say('int& quantity تعني أن quantity مرجع، أي اسم آخر لـstock نفسه. والنداء لم يتغير: الرمز & في التعريف لا في النداء.'),
    task('غيّر stock إلى 60 والشحنة إلى 15. توقّع الناتج ثم شغّل.', [byRef('addStock', 'quantity'), prints('Stock: 75')], ['أبقِ & في التعريف.', 'الشحنة هي الرقم الثاني في النداء.']),
    task('الآن احذف & من تعريف الدالة وشغّل مجدداً.', [{ type: 'not', condition: byRef('addStock', 'quantity') }, prints('Stock: 60')], ['احذف & فقط، واترك باقي الكود.']),
    ask('pr-toggle'), ask('pr-definition'), ask('pr-call'),
    ...load(points),
    task('حالة جديدة: اجعل addPoints تضيف المكافأة إلى نقاط main نفسها.',
      [byRef('addPoints', 'score'), mutate(points.replace('int score,', 'int& score,'), [{}, { hidden: true, replacements: [{ from: 'points = 70', to: 'points = 12' }] }])],
      ['أي متغير يجب أن يتغير؟', 'راجع طريقة استقبال score.', 'اجعل المعامل الأول int& score.']),
    { mark_concept_learned: { concept_id: 'reference-parameter' } },
    next('ref-keep'),
  ] },
  { id: 'ref-keep', title: 'متى لا نريد تغيير الأصل؟', steps: [
    ...load(tax),
    say('في المخزون أردنا تغيير المسجَّل. أما السعر الأصلي فنحتاجه كما هو: الدالة تأخذ قيمته، وتحسب، وتعيد النتيجة بـreturn.'),
    task('غيّر السعر الأصلي إلى 500 والضريبة إلى 75. توقّع السطرين ثم شغّل.', [prints('Original price: 500\nFinal price: 575')], ['السعر في main، والضريبة في النداء.']),
    task('استبدل int price بـint& price في التعريف، ثم شغّل وراقب السعر الأصلي.', [byRef('addTax', 'price'), prints('Original price: 500\nFinal price: 575')], ['أضف & بعد int الأولى داخل قوسي addTax.']),
    ask('pr-noassign'),
    say('المرجع يتيح تعديل الأصل لكنه لا يفرضه. ولا حاجة إليه هنا، لأننا نريد نتيجة جديدة فقط.'),
    ...load(invoice('// اكتب الدالة invoiceTotal هنا')),
    task('اكتب invoiceTotal لتعيد قيمة المنتجات مع رسوم التوصيل، دون تغيير products.',
      [mutate(invoice('int invoiceTotal(int products, int delivery) {\n    return products + delivery;\n}'), [{}, { hidden: true, replacements: [{ from: 'products = 120', to: 'products = 999' }, { from: 'products, 15', to: 'products, 40' }] }])],
      ['الدالة تستقبل رقمين وتعيد int.', 'هل تحتاج إلى تغيير الأصل؟', 'استخدم return لإعادة المجموع.']),
    next('ref-struct'),
  ] },
  { id: 'ref-struct', title: 'تعديل بيانات موظف', steps: [
    ...load(salary),
    say('سجل أحمد فيه راتب 3000، ونريد زيادته 500 في السجل نفسه. شغّل أولاً.'),
    task('شغّل البرنامج ولاحظ الراتب.', [prints('Ahmed\n3000')], ['شغّل دون تعديل.']),
    ask('pr-struct-why'),
    task('عدّل تعريف increaseSalary فقط لتستقبل السجل بالمرجع، ثم شغّل.', [byRef('increaseSalary', 'employee'), prints('Ahmed\n3500')],
      ['قارن بما فعلناه في المخزون.', 'النوع هنا Employee بدلاً من int.', 'اكتب Employee& employee.']),
    task('غيّر الاسم إلى Sara والراتب إلى 4000، واجعل الزيادة 1000.', [byRef('increaseSalary', 'employee'), prints('Sara\n5000')], ['البيانات في سطر worker.', 'الزيادة داخل الدالة.']),
    ask('pr-struct-copy'),
    ...load(rename),
    task('موقف مختلف: أكمل changeName لتغيّر اسم السجل الأصلي.',
      [byRef('changeName', 'employee'), mutate(rename.replace('Employee employee,', 'Employee& employee,').replace('// غيّر اسم السجل الأصلي', 'employee.name = newName;'), [{}, { hidden: true, replacements: [{ from: '"Omar"', to: '"Lina"' }] }])],
      ['الحقل المطلوب هو name.', 'أين خُزنت البيانات الأصلية؟', 'استقبل Employee& ثم اكتب employee.name = newName;']),
    next('ref-orders'),
  ] },
  { id: 'ref-orders', title: 'قرار في نظام الطلبات', steps: [
    ...load(orders),
    say('مهمتان: حساب إجمالي جديد دون تغيير سعر المنتجات، وخصم المباع من المخزون الفعلي. حدّد ما يجب أن يتغير قبل أن تكتب.'),
    task('أكمل الدالتين، ثم شغّل.', [byRef('sellStock', 'quantity'), mutate(ordersSolved, [{}, { hidden: true, replacements: [{ from: 'productPrice = 800', to: 'productPrice = 300' }, { from: 'deliveryFee = 50', to: 'deliveryFee = 25' }, { from: 'stock = 20', to: 'stock = 17' }, { from: 'sellStock(stock, 3)', to: 'sellStock(stock, 5)' }] }])],
      ['أي الدالتين يجب أن تغيّر متغيراً أصلياً؟', 'راجع طريقة استقبال quantity في دالة البيع.', 'اجعلها int& quantity، واخصم soldAmount.', 'دالة الحساب: return price + deliveryFee;']),
    task('احذف & من sellStock وشغّل.', [{ type: 'not', condition: byRef('sellStock', 'quantity') }, prints('Product price: 800\nOrder total: 850\nRemaining stock: 20')], ['احذف & فقط.']),
    ask('pr-back20'),
    task('أعد &، ثم اختبر: السعر 300، التوصيل 25، المخزون 17، البيع 5.', [byRef('sellStock', 'quantity'), has('\\bstock\\s*=\\s*17\\b'), prints('Product price: 300\nOrder total: 325\nRemaining stock: 12')], ['القيم الثلاث في أول main.', 'كمية البيع في النداء.']),
    ask('pr-overtime'),
    next('ref-final'),
  ] },
  { id: 'ref-final', title: 'اختبار الفهم', steps: [say('أربعة أسئلة أخيرة، وفسّر كل اختيار لنفسك.'), ask('pr-q1'), ask('pr-q2'), ask('pr-q3'), ask('pr-q4'), next('ref-done')] },
  closingScene('ref-done', ['pass-by-value', 'pass-by-reference']),
];

export const passByReferenceChallenge: Challenge = {
  id: 'pass-by-ref',
  number: 13,
  title: 'كيف تعدّل الدالة البيانات الأصلية؟',
  shortTitle: 'النسخة والمرجع',
  description: 'اكتشف متى تعمل الدالة على نسخة، ومتى تعدّل المتغير الأصلي بالمرجع.',
  learn: 'اكتشف متى تعمل الدالة على نسخة، ومتى تعدّل المتغير الأصلي بالمرجع.',
  duration: '٣٠–٤٠ دقيقة',
  icon: 'wand',
  starterCode: stock,
  scenes,
};
