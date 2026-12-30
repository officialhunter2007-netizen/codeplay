import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';
import { all, ask, block, has, lacks, next, prints, ran, same, say, show, task } from './scriptedSteps';

const program = (cls: string, main: string) => `#include <iostream>\n#include <string>\nusing namespace std;\n\n${cls}\n\nint main() {\n${main.split('\n').map((l) => (l ? `    ${l}` : '')).join('\n')}\n\n    return 0;\n}\n`;
/** فئة بعضوين عامين ومنشئ، وبعده ما يضاف من دوال. */
const record = (name: string, type: string, field: string, extra = '') => `class ${name} {\npublic:\n    string name;\n    ${type} ${field};\n\n    ${name}(string n, ${type} v) {\n        name = n;\n        ${field} = v;\n    }${extra}\n};`;
const view = (label: string, second: string, field: string, isConst: boolean) => `\n\n    void display()${isConst ? ' const' : ''} {\n        cout << "${label}: " << name << endl;\n        cout << "${second}: " << ${field} << endl;\n    }`;
const device = (extra = '') => record('Device', 'int', 'id', extra);
const deviceView = (isConst: boolean) => view('Device', 'ID', 'id', isConst);

export const s1Open = program(device(deviceView(false)), 'Device d1("Laptop", 101);\n\nd1.display();');
export const s1Const = program(device(deviceView(true)), 'Device d1("Laptop", 101);\n\nd1.display();');
const employee = (extra: string) => program(record('Employee', 'double', 'salary', extra), 'Employee e1("Ahmed", 500);\n\ne1.display();');
export const s1Starter = employee('\n\n    // اكتب دالة العرض هنا');
export const s1Solution = employee(view('Employee', 'Salary', 'salary', true));

export const s2Open = program(device(), 'Device d1("Printer", 205);\n\nd1.name = "Scanner";\n\ncout << d1.name << endl;');
export const s2Const = program(device(), 'const Device d1("Printer", 205);\n\ncout << "Device: " << d1.name << endl;\ncout << "ID: " << d1.id << endl;');
const product = record('Product', 'double', 'price');
export const s2Starter = program(product, '// أنشئ كائنًا ثابتًا هنا\n\n// اعرض اسمه وسعره');
export const s2Solution = program(product, 'const Product p1("Keyboard", 45.5);\n\ncout << "Product: " << p1.name << endl;\ncout << "Price: " << p1.price << endl;');

const monitor = 'const Device d1("Monitor", 301);\n\nd1.display();';
export const s3Broken = program(device(deviceView(false)), monitor);
export const s3Fixed = program(device(deviceView(true)), monitor);
const productMain = 'const Product p1("Keyboard", 45.5);\n\np1.display();';
export const s3Starter = program(record('Product', 'double', 'price', view('Product', 'Price', 'price', false)), productMain);
export const s3Solution = program(record('Product', 'double', 'price', view('Product', 'Price', 'price', true)), productMain);

export const s4Demo = program(`class Device {
private:
    string name;
    int id;

public:
    Device(string n, int i) {
        name = n;
        id = i;
    }${deviceView(true)}

    void changeName(string newName) {
        name = newName;
    }
};`, `Device maintenanceDevice("Laptop", 101);

const Device reviewDevice("Printer", 202);

cout << "Maintenance record:" << endl;
maintenanceDevice.changeName("Office Laptop");
maintenanceDevice.display();

cout << endl;

cout << "Review record:" << endl;
reviewDevice.display();`);
export const orderStarter = program('// اكتب الفئة Order هنا', '// أنشئ طلباً عادياً وآخر ثابتاً، ثم اعرضهما');
export const orderSolution = program(`class Order {
private:
    int id;
    double total;

public:
    Order(int i, double t) {
        id = i;
        total = t;
    }

    void display() const {
        cout << "Order ID: " << id << endl;
        cout << "Total: " << total << endl;
    }

    void changeTotal(double value) {
        total = value;
    }
};`, `Order normal(501, 200);
const Order fixedOrder(502, 400);

normal.changeTotal(250);

cout << "Normal order:" << endl;
normal.display();
cout << endl;
cout << "Fixed order:" << endl;
fixedOrder.display();`);

export const outputs = {
  s1: 'Device: Laptop\nID: 101', s1Task: 'Employee: Ahmed\nSalary: 500', s2Open: 'Scanner', s2: 'Device: Printer\nID: 205',
  s2Task: 'Product: Keyboard\nPrice: 45.5', s3: 'Device: Monitor\nID: 301',
  s4: 'Maintenance record:\nDevice: Office Laptop\nID: 101\n\nReview record:\nDevice: Printer\nID: 202',
  order: 'Normal order:\nOrder ID: 501\nTotal: 250\n\nFixed order:\nOrder ID: 502\nTotal: 400',
};

const compileError: CheckCondition = { type: 'has_compile_error' };
const constDisplay = has('\\bvoid\\s+display\\s*\\(\\s*\\)\\s*const\\b');
const nameAssign = has('\\bname\\s*=\\s*"Scanner"');
const out = (value: string) => prints(`${value}\n`);
const runDemo = (value: string, message = 'اضغط **تشغيل** ولاحظ الناتج.'): SceneStep[] => [say(message), task(all(ran, out(value)), ['اضغط زر تشغيل.', 'لا تغيّر الكود الآن.', 'اقرأ الناتج سطراً سطراً.'])];
const expectError = (message: string, check: CheckCondition, hints: string[]): SceneStep[] => [say(message, 'thinking'), task(all(compileError, check), hints)];
const proof = (question: string, answer: string): SceneStep[] => [say(`${question}\n\nفكّر في إجابتك، ثم اضغط **التالي** لتقارنها.`, 'thinking'), next, say(answer, 'proud'), next];
const intro = (goal: string, context: string, explain: string): SceneStep[] => [say(`**الهدف:** ${goal}\n\n**السياق المهني:**\n${context}`, 'welcome'), next, say(explain), next];
const tip = (title: string, items: string[]): SceneStep[] => [say(`**${title}:**\n${items.map((i) => `- ${i}`).join('\n')}`), next];
const expected = (value: string) => `\`\`\`\n${value}\n\`\`\``;

const scenes: Array<Omit<Scene, 'next'>> = [
  { id: 'co-function', title: 'منع دالة العرض من تعديل الجهاز', goal: 'const member function: دالة للقراءة فقط.', steps: [
    ...show(s1Open, false),
    ...intro('أن تعرف كيف تعلن أن دالة داخل الفئة مخصصة لقراءة بيانات الكائن، وليس لتعديلها.', 'في نظام جرد الشركة دالة تعرض اسم الجهاز ورقمه فقط، ولا ينبغي أن تغير أي بيانات أثناء العرض.',
      `لدينا فئة \`Device\` فيها اسم الجهاز ورقمه، ودالة \`display()\` لعرضهما. لكن لا شيء في تعريفها يوضح أنها للقراءة فقط.\n\nيمكننا إضافة \`const\` **بعد** أقواس الدالة:\n\n${block('void display() const')}\n\nهذا يخبر المترجم أن الدالة لا يُسمح لها بتعديل أعضاء الكائن العادية مباشرة. انتبه: تأتي بعد \`()\` وليس قبل اسم الدالة.`),
    ...runDemo(outputs.s1),
    { set_editable: true },
    say('الدالة تعرض بيانات الجهاز، لكن هل منعناها فعلياً من تعديلها؟\n\nأضف داخل `display()` هذا السطر، ثم شغّل:\n\n```cpp\nname = "Scanner";\n```', 'thinking'),
    task(all(ran, nameAssign), ['اكتب السطر داخل `display()`.', 'ضعه بعد سطر طباعة `ID`.', '`name = "Scanner";`']),
    say('لم يظهر خطأ، لأن الدالة لم تُعلن `const`. وتغيرت قيمة `name` داخل الكائن.'),
    next,
    ...expectError('الآن غيّر تعريف الدالة إلى `void display() const`، وأبقِ سطر `name = "Scanner";` داخلها، ثم شغّل. **نتوقع خطأ ترجمة.**', all(constDisplay, nameAssign), ['أضف `const` بعد أقواس الدالة.', 'لا تحذف سطر التعديل بعد.', '`void display() const {`']),
    say('ظهر خطأ الترجمة: الدالة أصبحت `const` ولا يُسمح لها بتعديل `name`.\n\n**احذف** سطر `name = "Scanner";` ثم شغّل.'),
    task(all(ran, constDisplay, lacks('\\bname\\s*=\\s*"Scanner"'), out(outputs.s1)), ['احذف السطر الذي أضفته فقط.', 'أبقِ `const`.', 'يجب أن يظهر اسم `Laptop` ورقم `101`.']),
    ...show(s1Starter, true),
    say(`**المهمة:** أضف للفئة \`Employee\` دالة \`display\` تعرض البيانات ولا يُسمح لها بتغييرها، معلنة بـ \`const\`.\n\n${expected(outputs.s1Task)}`),
    task(all(ran, constDisplay, out(outputs.s1Task), same(s1Solution, [['Employee e1("Ahmed", 500);', 'Employee e1("Omar", 750);']])), ['ابحث عن أقواس الدالة `()`.', 'الكلمة `const` تأتي بعد الأقواس.', 'اكتب `void display() const`، ثم ضع أوامر الطباعة داخلها.']),
    ...proof('1. ما الفرق بين `display()` و`display() const`؟\n2. أين نضع `const` عند تعريف دالة عضو ثابتة؟\n3. هل تستطيع `display() const` قراءة `name`؟', '1. `display() const` لا يُسمح لها بتعديل أعضاء الكائن العادية مباشرة.\n2. بعد أقواس الدالة.\n3. نعم، القراءة مسموحة.'),
    ...tip('أخطاء شائعة', ['كتابة `const void display()` بدلاً من الصيغة المطلوبة.', 'الاعتقاد أن دالة `const` لا تستطيع قراءة بيانات الكائن.', 'نسيان `const` عند تعريف الدالة داخل الفئة.']),
    say(`**إثبات الفهم:**\n\n${block('void showPrice() const {\n    cout << price;\n}')}\n\nهل تستطيع هذه الدالة عرض السعر؟ وهل تستطيع تنفيذ \`price = 100\` داخلها؟`, 'thinking'),
    ...ask('co-proof-price'),
  ] },
  { id: 'co-object', title: 'كائن لا يسمح بتعديل بياناته', goal: 'const object: التمييز بين الدالة الثابتة والكائن الثابت.', steps: [
    ...show(s2Open, false),
    ...intro('أن تميز بين الدالة التي لا تعدل الكائن، والكائن الذي لا يسمح بتعديل بياناته من خلاله.', 'موظف في قسم المراجعة يفتح سجل جهاز. لا يحتاج إلى تعديله، بل يريد الاحتفاظ به كما هو.',
      `تعلمنا كيف نجعل دالة معينة لا تعدل البيانات. فماذا لو أردنا **كائناً كاملاً** لا نسمح بتعديله بعد إنشائه؟\n\n${block('const Device d1("Printer", 205);')}\n\nلاحظ أن \`const\` هنا **قبل اسم الفئة**، ولا يمكن تعديل بيانات \`d1\` من خلاله.`),
    ...runDemo(outputs.s2Open),
    { set_editable: true },
    ...expectError('هل من المناسب أن يغير موظف المراجعة اسم الجهاز؟\n\nحوّل الكائن إلى `const Device d1("Printer", 205);`، وأبقِ السطر `d1.name = "Scanner";`، ثم شغّل.', all(has('\\bconst\\s+Device\\s+d1\\b'), has('\\bd1\\.name\\s*=')), ['أضف كلمة واحدة قبل `Device` داخل `main`.', 'لا تحذف سطر التعديل.', '`const Device d1("Printer", 205);`']),
    say('**خطأ ترجمة:** `d1` كائن ثابت، فلا يسمح البرنامج بتعديل بياناته من خلاله.\n\nهذا هو الكود الصحيح: نقرأ فقط.'),
    ...show(s2Const, false),
    ...runDemo(outputs.s2),
    ...show(s2Starter, true),
    say(`**المهمة:**\n1. أنشئ كائناً ثابتاً اسمه \`p1\`.\n2. خزّن فيه المنتج \`Keyboard\` بسعر \`45.5\`.\n3. اعرض الاسم والسعر هكذا، ثم شغّل:\n\n${expected(outputs.s2Task)}`),
    task(all(ran, has('\\bconst\\s+Product\\s+p1\\b'), has('<<\\s*p1\\.name\\b'), has('<<\\s*p1\\.price\\b'), out(outputs.s2Task)), ['ابدأ تعريف الكائن بكلمة `const`.', 'استخدم الصيغة `const Product`.', '`const Product p1("Keyboard", 45.5);`']),
    ...expectError('4. جرّب الآن تغيير السعر: أضف `p1.price = 60;` قبل `return 0;` ثم شغّل ولاحظ خطأ الترجمة.', all(has('\\bconst\\s+Product\\s+p1\\b'), has('\\bp1\\.price\\s*=\\s*60')), ['اكتب السطر بعد إنشاء `p1`.', 'أبقِ `const`.', '`p1.price = 60;`']),
    say('رفض المترجم التعديل لأن `p1` ثابت. **احذف** سطر `p1.price = 60;` ثم شغّل.'),
    task(all(ran, lacks('\\bp1\\.price\\s*=[^=]'), has('\\bconst\\s+Product\\s+p1\\b'), out(outputs.s2Task)), ['احذف سطر التعديل فقط.', 'أبقِ الكائن ثابتاً.', 'يجب أن يعود الناتج السابق.']),
    ...proof('1. ما وظيفة `const` عندما نضعها قبل اسم الفئة؟\n2. هل يمكن قراءة `name` من كائن ثابت؟\n3. هل يمكن تنفيذ `p1.price = 60` بعد إنشائه؟', '1. تجعل الكائن ثابتاً لا يمكن تعديل بياناته من خلاله.\n2. نعم.\n3. لا، خطأ ترجمة.'),
    ...tip('أخطاء شائعة', ['وضع `const` بعد اسم الكائن بدلاً من قبل نوعه.', 'الاعتقاد أن الكائن الثابت لا يمكن إنشاؤه باستخدام constructor.', 'الاعتقاد أن قراءة بيانات الكائن الثابت ممنوعة.']),
    ...proof(`${block('const Product p1("Mouse", 20);\n\ncout << p1.price;')}\n\nهل السطر الأخير مسموح؟`, 'نعم، لأن قراءة السعر لا تعدل الكائن.'),
  ] },
  { id: 'co-compatible', title: 'دالة عرض تعمل مع الكائنات الثابتة', goal: 'توافق دوال الأعضاء مع const objects.', steps: [
    ...show(s3Broken, false),
    ...intro('أن تكتشف لماذا قد يفشل استدعاء دالة العرض من كائن ثابت، ثم تصلح المشكلة بنفسك.', 'في نظام الشركة سجل مفتوح للتعديل يستخدمه موظف الصيانة، وسجل ثابت يقرؤه موظف المراجعة. كلاهما يحتاج `display()`.',
      `**الكائن الثابت لا يستطيع استدعاء دالة عضو غير معلنة بـ \`const\`**، لأن المترجم لا يملك ضماناً بأنها لن تعدل الكائن. لذلك نعرّف دالة العرض هكذا:\n\n${block('void display() const')}\n\nأما دوال التعديل مثل \`changeName()\` فتبقى عادية، لأنها تحتاج إلى تغيير البيانات.`),
    ...expectError('شغّل الكود كما هو. **نتوقع خطأ ترجمة** عند استدعاء `display()`.', lacks('\\)\\s*const\\s*\\{'), ['اضغط تشغيل دون تعديل.', 'اقرأ سطر الاستدعاء `d1.display();`.', 'الخطأ مقصود.']),
    { set_editable: true },
    say('نحن لا نحاول تعديل البيانات، فلماذا رُفض الاستدعاء؟ لأن الدالة لم تُعلن `const`.\n\n**غيّر سطراً واحداً:** من `void display() {` إلى `void display() const {` ثم شغّل.'),
    task(all(ran, constDisplay, has('\\bconst\\s+Device\\s+d1\\b'), has('\\bd1\\.display\\s*\\(\\s*\\)'), out(outputs.s3)), ['افحص تعريف `display()`.', 'أضف كلمة واحدة بعد الأقواس.', '`void display() const {`']),
    ...show(s3Starter, true),
    say(`**المهمة:** اكتشف سبب خطأ الترجمة وأصلحه **دون** تغيير تعريف الكائن أو حذف الاستدعاء.\n\n${expected(outputs.s2Task)}`),
    task(all(ran, constDisplay, has('\\bconst\\s+Product\\s+p1\\b'), has('\\bp1\\.display\\s*\\(\\s*\\)'), out(outputs.s2Task)), ['افحص تعريف `display()` وليس استدعاءها.', 'هل أعلنت الدالة أنها لا تعدل الكائن؟', 'أضف `const` بعد أقواس الدالة.']),
    ...proof('1. لماذا رفض المترجم استدعاء `display()` من `p1`؟\n2. ما التعديل المطلوب في تعريف الدالة؟\n3. هل يستطيع كائن عادي استدعاء دالة معلنة بـ `const`؟', '1. لأن `p1` ثابت والدالة لم تكن `const`.\n2. إضافة `const` بعد أقواسها.\n3. نعم.'),
    ...tip('أخطاء شائعة', ['إضافة `const` إلى الكائن فقط وترك دالة العرض كما هي.', 'حذف `const` من الكائن بدل إصلاح الدالة.', 'الاعتقاد أن دوال `const` لا يمكن استدعاؤها من الكائنات العادية.']),
    ...proof(`${block('Device d1("Laptop", 101);\nconst Device d2("Printer", 202);\n\nd1.display();\nd2.display();')}\n\nما الشرط الذي يجب أن يتحقق في \`display()\` حتى يعمل الاستدعاءان؟`, 'أن تكون معلنة بـ `const`، فيستدعيها الكائن العادي والثابت.'),
  ] },
  { id: 'co-apply', title: 'مراجعة سجلات الأجهزة دون تعديلها', goal: 'التطبيق النهائي: التمييز بين دوال القراءة ودوال التعديل.', steps: [
    ...show(s4Demo, false),
    ...intro('أن تطبق المفاهيم الثلاثة في تصميم واحد، وتميز بين دوال القراءة ودوال التعديل.', 'يستطيع موظف الصيانة تغيير اسم الجهاز، أما موظف المراجعة فيتعامل مع نسخة ثابتة من السجل.',
      'سنحتاج إلى:\n- كائن عادي يمكن تعديله.\n- كائن ثابت لا يسمح بالتعديل.\n- دالة عرض تعمل مع الاثنين.\n- دالة تعديل تعمل مع العادي فقط.\n\nلا مفهوم جديد هنا، بل اختبار قرارك عند تصميم الفئة.'),
    ...runDemo(outputs.s4),
    ...proof('- لماذا نجح `maintenanceDevice.changeName()`؟\n- لماذا نجح `reviewDevice.display()`؟\n- لماذا لا يمكن استدعاء `reviewDevice.changeName()`؟', '- `maintenanceDevice` كائن عادي، فيستدعي دالة التعديل.\n- `reviewDevice` ثابت، و`display()` دالة `const`.\n- `changeName()` ليست `const`، فلا يستدعيها الكائن الثابت.'),
    { set_editable: true },
    ...expectError('أضف قبل `return 0;` السطر التالي ثم شغّل:\n\n```cpp\nreviewDevice.changeName("Scanner");\n```', has('\\breviewDevice\\.changeName\\s*\\('), ['اكتب السطر في آخر `main`.', 'انسخه كما هو.', 'الخطأ هنا مقصود.']),
    say('**خطأ ترجمة** كما توقعنا. الآن **استبدل** بذلك السطر هذا السطر، ثم شغّل:\n\n```cpp\nmaintenanceDevice.display();\n```'),
    task(all(ran, lacks('\\breviewDevice\\.changeName'), out(`${outputs.s4}\nDevice: Office Laptop\nID: 101`)), ['احذف سطر الخطأ أولاً.', 'اكتب السطر الجديد قبل `return 0;`.', '`maintenanceDevice.display();`']),
    say('يعمل البرنامج: الكائن العادي يستطيع استدعاء دالة العرض الثابتة.', 'proud'),
    next,
    ...show(orderStarter, true),
    say('**المهمة النهائية:** نظام طلبات الشركة.\n1. أنشئ فئة `Order` فيها رقم الطلب والإجمالي.\n2. constructor يستقبل رقم الطلب ثم الإجمالي.\n3. دالة `display()` تكون `const`.\n4. دالة `changeTotal()` عادية لتغيير الإجمالي.\n5. كائن عادي وكائن ثابت.\n6. غيّر إجمالي **العادي فقط**، واعرض الاثنين.'),
    say(`**الناتج المطلوب:**\n\n${expected(outputs.order)}\n\nلتصل إلى \`250\` مع استخدام \`changeTotal\`: أنشئ الطلب العادي بإجمالي \`200\`، ثم غيّره إلى \`250\` **قبل** عرضه.`),
    task(all(ran, constDisplay, has('\\bvoid\\s+changeTotal\\s*\\([^)]*\\)\\s*\\{'), has('\\bconst\\s+Order\\s+\\w+'), has('\\.changeTotal\\s*\\('), out(outputs.order)), ['ستحتاج إلى دالتين: واحدة للعرض وأخرى للتعديل.', 'دالة العرض تنتهي بـ `const`، أما دالة التعديل فلا.', 'استخدم `const Order` للطلب الثابت، ولا تستدعِ منه دالة التعديل.']),
    ...tip('أخطاء شائعة', ['جعل `changeTotal()` دالة `const` ثم محاولة تعديل الإجمالي داخلها.', 'نسيان `const` في `display()`.', 'محاولة تعديل بيانات الكائن الثابت.', 'الاعتقاد أن الكائن العادي لا يستطيع استدعاء دالة `const`.']),
    ...proof(`${block('void display() const;\nvoid changeTotal(double value);')}\n\nحدد الدالة المناسبة: عرض رقم الطلب، عرض الإجمالي، تغيير الإجمالي.`, '- عرض رقم الطلب: `display()`\n- عرض الإجمالي: `display()`\n- تغيير الإجمالي: `changeTotal()`'),
    ...proof(`**السؤال الأخير:**\n\n${block('const Order order(501, 250);')}\n\nهل يمكننا استدعاء الدالتين؟`, '- `order.display()` مسموح.\n- `order.changeTotal(300)` غير مسموح.'),
  ] },
  { id: 'co-final', title: 'اختبار إتقان الدرس', checkpoint: true, goal: 'التحقق من فهم const مع الدوال والكائنات.', steps: [
    ...show(s4Demo, false),
    { clear_highlights: true },
    say('**اختبر فهمك:** أربعة أسئلة.', 'playful'),
    next,
    ...ask('co-final-function'), ...ask('co-final-object'), ...ask('co-final-call'), ...ask('co-final-error'),
    say('**معيار الإتقان:** أن تستطيع دون مساعدة:\n- كتابة دالة عضو للقراءة باستخدام `const`.\n- إنشاء كائن ثابت باستخدام `const`.\n- تفسير رفض المترجم استدعاء دالة غير ثابتة من كائن ثابت.\n- التمييز بين دالة القراءة ودالة التعديل عند تصميم فئة عملية.'),
    next,
    say('**النتيجة التعليمية:** لم تعد `const` كلمة تضيفها عشوائياً؛ أصبحت تعرف متى تحمي الكائن، ومتى تكون دالة العضو للقراءة فقط.', 'proud'),
    next,
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'const-protection' } },
    { complete_challenge: true },
  ] },
];

export const constObjectsChallenge: Challenge = {
  id: 'const-objects',
  number: 24,
  title: 'حماية بيانات الكائنات باستخدام const',
  shortTitle: 'const',
  description: 'كيف نسمح بقراءة بيانات الكائن دون تعديلها عن طريق الخطأ؟',
  learn: 'تكتب دوال أعضاء للقراءة بـ const، وتنشئ كائنات ثابتة، وتميز بين دوال القراءة ودوال التعديل.',
  duration: '٣٥–٥٠ دقيقة',
  icon: 'struct',
  starterCode: s1Open,
  scenes: scenes.map((scene, i) => ({ ...scene, next: scenes[i + 1]?.id })),
};
