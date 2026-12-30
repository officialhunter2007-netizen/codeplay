import type { Challenge, Scene, SceneStep } from '../../../types/scene';
import { all, ask, block, has, lacks, next, prints, ran, same, say, show, task } from './scriptedSteps';

const program = (cls: string, main: string) => `#include <iostream>\n#include <string>\nusing namespace std;\n\n${cls}\n\nint main() {\n${main.split('\n').map((l) => (l ? `    ${l}` : '')).join('\n')}\n\n    return 0;\n}\n`;
/** فئة بأعضاء عامة ومنشئ عادي، مع إضافة اختيارية بعده. */
const record = (name: string, fields: Array<[type: string, field: string, param: string]>, extra = '') => `class ${name} {\npublic:\n${fields.map(([t, f]) => `    ${t} ${f};`).join('\n')}\n\n    ${name}(${fields.map(([t, , p]) => `${t} ${p}`).join(', ')}) {\n${fields.map(([, f, p]) => `        ${f} = ${p};`).join('\n')}\n    }${extra}\n};`;
const base: Array<[string, string, string]> = [['string', 'name', 'n'], ['int', 'id', 'i']];

const device = record('Device', base);
const employee = record('Employee', base);
const pricedDevice = record('Device', [...base, ['double', 'price', 'p']]);
const paidEmployee = record('Employee', [...base, ['double', 'salary', 's']]);
const copyCtor = (cls: string, fields: string[]) => `\n\n    ${cls}(const ${cls}& other) {\n${fields.map((f) => `        ${f} = other.${f};`).join('\n')}\n    }`;

export const s1Demo = program(device, `Device d1("Laptop", 101);

Device d2 = d1;

cout << "Original device: "
     << d1.name << " - " << d1.id << endl;

cout << "New device: "
     << d2.name << " - " << d2.id << endl;`);
const s1Main = (copy: string) => `Employee e1("Mona", 501);\n\n${copy}\n\ncout << e2.name << endl;\ncout << e2.id << endl;`;
export const s1Starter = program(employee, s1Main('// أكمل إنشاء نسخة باسم e2'));
export const s1Solution = program(employee, s1Main('Employee e2 = e1;'));

const s2Main = (extra: string) => `Device original("Monitor", 301, 150.5);

Device copy = original;

cout << "Original:" << endl;
cout << original.name << endl;
cout << original.id << endl;
cout << original.price << endl;

cout << endl;

cout << "Copy:" << endl;
cout << copy.name << endl;
cout << copy.id << endl;
cout << copy.price << endl;${extra}`;
export const s2Demo = program(pricedDevice, s2Main(''));
export const s2Changed = program(pricedDevice, s2Main('\n\ncopy.price = 200;\ncout << "Original price: " << original.price << endl;\ncout << "Copy price: " << copy.price << endl;'));
const s2Task = (body: string) => program(paidEmployee, `Employee e1("Sara", 502, 700);\n\nEmployee e2 = e1;\n\n${body}`);
export const s2Starter = s2Task('// غيّر راتب e2 إلى 900\n\n// اطبع راتب e1 و e2');
export const s2Solution = s2Task('e2.salary = 900;\n\ncout << "Original salary: " << e1.salary << endl;\ncout << "Copy salary: " << e2.salary << endl;');

export const s3Demo = program(record('Device', base, copyCtor('Device', ['name', 'id'])), `Device d1("Printer", 401);

Device d2 = d1;

cout << d2.name << endl;
cout << d2.id << endl;`);
const s3Task = (extra: string) => program(record('Employee', [...base, ['double', 'salary', 's']], extra), `Employee e1("Mona", 702, 850);

Employee e2 = e1;

cout << e2.name << endl;
cout << e2.id << endl;
cout << e2.salary << endl;`);
export const s3Starter = s3Task('\n\n    // اكتب المُنشئ الناسخ هنا');
export const s3Solution = s3Task(copyCtor('Employee', ['name', 'id', 'salary']));

export const s4Demo = program(`class Device {
private:
    string name;
    int id;

public:
    Device(string n, int i) {
        name = n;
        id = i;
    }

    Device(const Device& other) {
        name = other.name;
        id = other.id;
    }

    void changeName(string newName) {
        name = newName;
    }

    void display() const {
        cout << "Device: " << name << endl;
        cout << "ID: " << id << endl;
    }
};`, `Device original("Laptop", 801);

Device copied = original;

copied.changeName("Office Laptop");

cout << "Original record:" << endl;
original.display();

cout << endl;

cout << "Copied record:" << endl;
copied.display();`);
export const s4Bug = s4Demo.replace('id = other.id;', 'id = id;');
export const orderStarter = program('// اكتب الفئة Order هنا', '// أنشئ الطلب الأصلي ثم انسخه، وغيّر إجمالي النسخة، واعرض الطلبين');
export const orderSolution = program(`class Order {
private:
    int orderId;
    string customerName;
    double total;

public:
    Order(int i, string c, double t) {
        orderId = i;
        customerName = c;
        total = t;
    }

    Order(const Order& other) {
        orderId = other.orderId;
        customerName = other.customerName;
        total = other.total;
    }

    void changeTotal(double newTotal) {
        total = newTotal;
    }

    void display() const {
        cout << "Order ID: " << orderId << endl;
        cout << "Customer: " << customerName << endl;
        cout << "Total: " << total << endl;
    }
};`, `Order original(9001, "Sara", 350);
Order copied = original;

copied.changeTotal(420);

cout << "Original order:" << endl;
original.display();
cout << endl;
cout << "Copied order:" << endl;
copied.display();`);

export const outputs = {
  s1Demo: 'Original device: Laptop - 101\nNew device: Laptop - 101',
  s1: 'Mona\n501',
  s2Demo: 'Original:\nMonitor\n301\n150.5\n\nCopy:\nMonitor\n301\n150.5',
  s2Changed: 'Original:\nMonitor\n301\n150.5\n\nCopy:\nMonitor\n301\n150.5\nOriginal price: 150.5\nCopy price: 200',
  s2: 'Original salary: 700\nCopy salary: 900',
  s3Demo: 'Printer\n401',
  s3: 'Mona\n702\n850',
  s4: 'Original record:\nDevice: Laptop\nID: 801\n\nCopied record:\nDevice: Office Laptop\nID: 801',
  order: 'Original order:\nOrder ID: 9001\nCustomer: Sara\nTotal: 350\n\nCopied order:\nOrder ID: 9001\nCustomer: Sara\nTotal: 420',
};

const copies = (type: string, to: string, from: string) => has(`\\b${type}\\s+${to}\\s*(=\\s*${from}\\b|\\(\\s*${from}\\s*\\)|\\{\\s*${from}\\s*\\})\\s*;`);
const signature = (cls: string) => has(`\\b${cls}\\s*\\(\\s*(const\\s+${cls}\\s*&|${cls}\\s+const\\s*&)\\s*\\w+\\s*\\)`);
const demo = (code: string, out: string): SceneStep[] => [...show(code, false), say('اضغط **تشغيل** ولاحظ الناتج.'), task(all(ran, prints(`${out}\n`)), ['اضغط زر تشغيل.', 'لا تغيّر الكود.', 'اقرأ الناتج سطراً سطراً.'])];
/** سؤال يفكر فيه الطالب، ثم يضغط التالي فيرى الإجابة. */
const proof = (question: string, answer: string): SceneStep[] => [say(`${question}\n\nفكّر في إجابتك، ثم اضغط **التالي** لتقارنها.`, 'thinking'), next, say(answer, 'proud'), next];
const intro = (goal: string, context: string, explain: string): SceneStep[] => [say(`**الهدف:** ${goal}\n\n**السياق المهني:**\n${context}`, 'welcome'), next, say(explain), next];

const scenes: Array<Omit<Scene, 'next'>> = [
  { id: 'cc-init', title: 'إنشاء سجل جديد من سجل موجود', goal: 'Copy Initialization: إنشاء كائن جديد من كائن موجود.', steps: [
    ...show(s1Demo, false),
    ...intro('أن تكتشف طريقة إنشاء كائن جديد من كائن موجود، وتفهم أن النسخ يحدث أثناء إنشاء الكائن.', 'في قسم تقنية المعلومات سجل لجهاز حاسوب باسم `Laptop` ورقم تعريف `101`. يريد الموظف إنشاء سجل آخر بالبيانات نفسها، بدل إعادة كتابتها يدوياً.',
      `نعرف كيف ننشئ كائناً باستخدام المُنشئ:\n\n${block('Device d1("Laptop", 101);')}\n\nويمكننا أيضاً إنشاء كائن جديد من كائن موجود:\n\n${block('Device d2 = d1;')}\n\nينشئ هذا السطر كائناً جديداً اسمه \`d2\` يبدأ ببيانات \`d1\`. وهو **ليس إسناداً** إلى كائن موجود، لأن \`d2\` لم يكن موجوداً قبله. هنا يستخدم C++ **مُنشئ النسخ**.`),
    ...demo(s1Demo, outputs.s1Demo),
    ...proof('هل كتبنا اسم الجهاز ورقمه مرتين؟ أم أن الكائن الجديد حصل عليهما من الكائن الأول؟', 'كتبناهما مرة واحدة. بيانات الكائن الجديد جاءت من `d1`.'),
    ...show(s1Starter, true),
    say('**المهمة:** تعمل على نظام سجلات الموظفين. أنشئ نسخة من الموظف الأول باسم `e2`، مستخدماً الكائن `e1` نفسه مصدراً للبيانات. اكتبها في موضع السطر المطلوب.\n\n**الناتج المطلوب:**\n\n```\nMona\n501\n```'),
    task(all(ran, copies('Employee', 'e2', 'e1'), prints(`${outputs.s1}\n`), same(s1Solution, [['Employee e1("Mona", 501);', 'Employee e1("Omar", 777);']])), ['نريد إنشاء كائن جديد، وليس تغيير `e1`.', 'استخدم اسم الفئة، ثم اسم الكائن الجديد، ثم الكائن المصدر.', '`Employee e2 = e1;`']),
    ...proof('1. ما الذي أنشأه السطر `Employee e2 = e1;`؟\n2. هل احتجنا إلى إرسال الاسم والرقم مرة أخرى؟\n3. هل أصبح `e2` كائناً جديداً أم اسماً آخر للكائن `e1`؟', '1. كائناً جديداً من نوع `Employee` اسمه `e2`، يبدأ ببيانات `e1`.\n2. لا، أخذهما من `e1`.\n3. كائن جديد، وليس اسماً آخر لـ `e1`.'),
    say('**أخطاء شائعة:**\n- كتابة `Employee e2;` والاعتقاد أنها تنسخ بيانات `e1`.\n- الاعتقاد أن `e2` مجرد اسم آخر للكائن `e1`.\n- إعادة كتابة بيانات الموظف بدل استخدام الكائن المصدر.'),
    next,
    ...proof(`${block('Device d1("Printer", 202);\nDevice d2 = d1;')}\n\nهل لدينا كائن واحد أم كائنان؟ وما بيانات كل منهما؟`, 'لدينا كائنان مستقلان، ويبدأ كلاهما بالاسم `Printer` والرقم `202`.'),
  ] },
  { id: 'cc-default', title: 'ما الذي ينسخه C++ تلقائياً؟', goal: 'المُنشئ الناسخ الافتراضي ينسخ الأعضاء واحداً واحداً.', steps: [
    ...show(s2Demo, false),
    ...intro('أن تفهم أن C++ يستطيع إنشاء مُنشئ ناسخ تلقائياً، وأنه ينسخ أعضاء الكائن واحداً واحداً.', 'يعمل فريق الجرد على سجلات فيها اسم الجهاز ورقمه وسعره، ويريد التأكد من أن النسخ ينقلها كلها.',
      'استخدمنا `Device d2 = d1;` ولم نكتب مُنشئاً يستقبل كائناً من نوع `Device`. فلماذا نجح البرنامج؟\n\nلأن C++ يوفر **مُنشئاً ناسخاً افتراضياً** إذا لم يكن هناك ما يمنع توليده. وهو ينسخ كل عضو إلى العضو المقابل:\n- `name` إلى `name`\n- `id` إلى `id`\n- `price` إلى `price`'),
    ...demo(s2Demo, outputs.s2Demo),
    { set_editable: true },
    say('**تجربة اكتشاف:** أضف هذه الأسطر الثلاثة قبل `return 0;` مباشرة، ثم شغّل:\n\n```cpp\ncopy.price = 200;\ncout << "Original price: " << original.price << endl;\ncout << "Copy price: " << copy.price << endl;\n```'),
    task(all(ran, has('\\bcopy\\.price\\s*=\\s*200\\b'), prints(`${outputs.s2Changed}\n`)), ['اكتب الأسطر قبل `return 0;`.', 'أولاً غيّر `copy.price`، ثم اطبع السعرين.', 'انسخ الأسطر الثلاثة كما هي.']),
    ...proof('لماذا لم يتغير سعر الجهاز الأصلي عندما غيرنا سعر النسخة؟', 'لأن `price` عضو عادي من النوع `double`. عند النسخ حصل الكائن الجديد على قيمة مستقلة لهذا العضو.'),
    ...show(s2Starter, true),
    say('**المهمة:** سجل موظف فيه الاسم والرقم والراتب. غيّر راتب النسخة `e2` فقط إلى `900`، ثم اطبع الراتبين.\n\n**الناتج المتوقع:**\n\n```\nOriginal salary: 700\nCopy salary: 900\n```'),
    task(all(ran, has('\\be2\\.salary\\s*=\\s*900\\b'), lacks('\\be1\\.salary\\s*=[^=]'), has('<<\\s*e1\\.salary\\b'), has('<<\\s*e2\\.salary\\b'), prints(`${outputs.s2}\n`)), ['ابحث عن مُنشئ يستقبل كائناً من الفئة نفسها. هل كتبناه؟', 'C++ يستطيع توفير مُنشئ ناسخ افتراضي.', 'غيّر `e2.salary`، ثم اطبع `e1.salary` و`e2.salary` كلاً على حدة.']),
    ...proof('1. لماذا استطاع البرنامج نسخ الكائن ولم نكتب مُنشئاً ناسخاً؟\n2. ما الأعضاء التي نُسخت في مثال الجهاز؟\n3. لماذا بقي راتب الموظف الأصلي دون تغيير؟', '1. لأن C++ وفّر مُنشئاً ناسخاً افتراضياً.\n2. `name` و`id` و`price`.\n3. لأن للنسخة قيمتها المستقلة من `salary`.'),
    say('**أخطاء شائعة:**\n- الاعتقاد أن المُنشئ العادي هو الذي ينفذ النسخ.\n- الاعتقاد أن النسخ التلقائي غير موجود ما لم يكتبه المبرمج.\n- الاعتقاد أن تعديل عضو عادي في النسخة يغير العضو المقابل في الأصل.'),
    next,
    ...proof(`${block('Employee e1("Ali", 600);\nEmployee e2 = e1;\n\ne2.salary = 800;')}\n\nما قيمة راتب كل موظف؟`, '- راتب `e1` يساوي `600`.\n- راتب `e2` يساوي `800`.'),
  ] },
  { id: 'cc-define', title: 'كتابة مُنشئ ناسخ داخل الفئة', goal: 'تعريف Copy Constructor ونسخ البيانات من الكائن المصدر.', steps: [
    ...show(s3Demo, false),
    ...intro('أن تكتب مُنشئاً ناسخاً بنفسك، وتفهم كيف يستقبل الكائن المصدر وينسخ بياناته.', 'في نظام الأجهزة يريد الفريق أن يحدد صراحةً طريقة النسخ داخل الفئة `Device`، بدل الاعتماد على ما يوفره المترجم.',
      `الصيغة الأساسية:\n\n${block('Device(const Device& other)')}\n\nهذا مُنشئ، لذلك:\n- اسمه هو اسم الفئة \`Device\`.\n- لا نكتب له نوع إرجاع.\n- يستقبل كائناً آخر من الفئة نفسها.\n- نستخدم \`other\` للوصول إلى بيانات المصدر.\n\n\`&\` تجعل المعامل **مرجعاً** إلى المصدر بدل إنشاء نسخة أخرى لتمريره. و\`const\` تمنع المُنشئ من تعديل المصدر من خلال هذا المرجع.`),
    ...demo(s3Demo, outputs.s3Demo),
    ...proof('عندما أنشأنا `d2`، من أين جاءت قيمة `name`؟', 'من السطر `name = other.name;`. فـ `name` على اليسار تخص الكائن الجديد، و`other.name` تخص المصدر. وبالمثل `id = other.id;` تنقل رقم التعريف.'),
    ...show(s3Starter, true),
    say('**المهمة:** اكتب داخل الفئة `Employee` مُنشئاً ناسخاً ينسخ **الأعضاء الثلاثة**.\n\n**الناتج المتوقع:**\n\n```\nMona\n702\n850\n```'),
    task(all(ran, signature('Employee'), prints(`${outputs.s3}\n`), same(s3Solution, [['Employee e1("Mona", 702, 850);', 'Employee e1("Omar", 9, 1200);']])), ['اكتب اسم الفئة، ثم أقواس المعاملات.', 'المعامل يجب أن يكون `const Employee& other`.', 'انسخ الأعضاء الثلاثة من `other` إلى أعضاء الكائن الجديد.']),
    say('**أخطاء شائعة:**\n- كتابة نوع إرجاع قبل اسم المُنشئ.\n- استخدام اسم مختلف عن اسم الفئة.\n- نسيان `&` في المعامل.\n- نسخ الاسم والرقم ونسيان الراتب.\n- كتابة `Employee(Employee other)`: هذا يمرر الكائن **بالقيمة**، وتمريره يحتاج إلى نسخة، فتتكرر استدعاءات النسخ بلا نهاية.'),
    next,
    ...proof(`${block('Employee(const Employee& other) {\n    name = other.name;\n    id = other.id;\n    salary = other.salary;\n}')}\n\nأي كائن يمثل \`other\`؟ وأي كائن تمثل الأعضاء على يسار علامة \`=\`؟`, '- `other` هو الكائن المصدر الذي ننسخ منه.\n- الأعضاء على يسار `=` تخص الكائن الجديد الذي يجري إنشاؤه.'),
  ] },
  { id: 'cc-apply', title: 'اختبار النسخة بعد تعديل بياناتها', goal: 'التطبيق النهائي: تعديل النسخة لا يغير الأصل.', steps: [
    ...show(s4Demo, false),
    ...intro('أن تستخدم المُنشئ الناسخ في برنامج متكامل، وتثبت أن تعديل النسخة لا يغير الأصل.', 'في قسم إدارة الأصول يحتاج الموظف إلى نسخ سجل جهاز، ثم تغيير اسم الجهاز في النسخة لتقرير داخلي، مع بقاء السجل الأصلي كما هو.',
      'الفئة `Device` هنا تحتوي على:\n- اسم الجهاز ورقم تعريفه.\n- مُنشئ عادي ومُنشئ ناسخ.\n- دالة لتغيير الاسم ودالة لعرض البيانات.\n\nبعد النسخ سنغير اسم النسخة فقط ونقارن.'),
    ...demo(s4Demo, outputs.s4),
    ...show(s4Bug, true),
    say(`**اكتشف الخطأ:** في المُنشئ الناسخ هنا خطأ:\n\n${block('Device(const Device& other) {\n    name = other.name;\n    id = id;\n}')}\n\nهل نقلنا رقم التعريف من المصدر فعلاً؟ السطر \`id = id;\` لا يستخدم \`other\`. **أصلحه** ثم شغّل، وتأكد من ظهور الرقم \`801\` في النسخة.`, 'thinking'),
    task(all(ran, has('\\bid\\s*=\\s*other\\.id\\s*;'), lacks('\\bid\\s*=\\s*id\\s*;'), prints(`${outputs.s4}\n`)), ['أي سطر لا يذكر `other`؟', 'رقم التعريف يجب أن يأتي من الكائن المصدر.', '`id = other.id;`']),
    ...show(orderStarter, true),
    say('**المهمة النهائية:** نظام إدارة الطلبات. أنشئ فئة `Order` فيها `orderId` و`customerName` و`total`، ثم:\n1. مُنشئ عادي يستقبل بيانات الطلب.\n2. مُنشئ ناسخ ينسخ جميع الأعضاء.\n3. دالة `changeTotal()` تغير الإجمالي.\n4. دالة `display() const` تعرض البيانات.\n5. طلب أصلي.\n6. نسخة منه.\n7. تغيير إجمالي **النسخة فقط**.\n8. عرض الطلبين.'),
    say(`**الناتج المتوقع** (بينهما سطر فارغ):\n\n\`\`\`\n${outputs.order}\n\`\`\``),
    task(all(ran, signature('Order'), has('\\bvoid\\s+changeTotal\\s*\\('), has('\\bvoid\\s+display\\s*\\(\\s*\\)\\s*const\\b'), has('orderId\\s*(=|\\(|\\{)\\s*\\w+\\.orderId'), has('customerName\\s*(=|\\(|\\{)\\s*\\w+\\.customerName'), has('total\\s*(=|\\(|\\{)\\s*\\w+\\.total'), has('\\bOrder\\s+\\w+\\s*(=\\s*\\w+|\\(\\s*\\w+\\s*\\)|\\{\\s*\\w+\\s*\\})\\s*;'), has('\\.changeTotal\\s*\\(\\s*420'), prints(`${outputs.order}\n`)), ['تحتاج إلى ثلاثة أعضاء داخل الفئة، وثلاثة أسطر لنسخ بياناتها.', 'استخدم `const Order& other` في المُنشئ الناسخ.', 'بعد إنشاء `copied` من `original` نفّذ `copied.changeTotal(420);`.']),
    say('**أخطاء شائعة:**\n- نسيان نسخ `customerName` أو عضو آخر.\n- استخدام `id = id` بدل `id = other.id`.\n- تعديل الطلب الأصلي بدل النسخة.\n- كتابة المُنشئ الناسخ كدالة تبدأ بنوع إرجاع.\n- الخلط بين إنشاء كائن جديد بالنسخ وتعديل كائن موجود.'),
    next,
    ...proof(`${block('Device d1("Printer", 501);\n\nDevice d2 = d1;\n\nDevice d3 = d2;\n\nd3.changeName("Scanner");')}\n\nما الاسم الذي سيظهر لكل كائن؟`, '- `d1`: Printer\n- `d2`: Printer\n- `d3`: Scanner\n\nأُنشئ `d2` من `d1`، ثم `d3` من `d2`. وتغيير اسم `d3` لم يغير الآخرين.'),
  ] },
  { id: 'cc-final', title: 'اختبار إتقان الدرس', checkpoint: true, goal: 'التحقق من فهم المُنشئ الناسخ.', steps: [
    ...show(s4Demo, false),
    { clear_highlights: true },
    say('**اختبار الإتقان:** أربعة أسئلة.', 'playful'),
    next,
    ...ask('cc-final-line'), ...ask('cc-final-default'), ...ask('cc-final-signature'), ...ask('cc-final-self'),
    say('**معيار الإتقان:** لا تكفي نتيجة جيدة في الاختبار. يجب أن تستطيع بنفسك:\n- إنشاء كائن جديد من كائن موجود.\n- تفسير سبب عمل النسخ التلقائي.\n- كتابة مُنشئ ناسخ صحيح.\n- نسخ جميع أعضاء الكائن من المصدر.\n- تعديل النسخة والتحقق من بقاء الأصل دون تغيير.'),
    next,
    say('**تنبيه للمرحلة التالية:** هذا المُنشئ مناسب لأعضاء `string` والأرقام في أمثلتنا. لكن لا تعمم ذلك على كائنات فيها مؤشرات تدير ذاكرة ديناميكية: نسخ عنوان المؤشر لا ينشئ نسخة مستقلة من الذاكرة. النسخ العميق درس مستقل لاحقاً.', 'proud'),
    next,
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'copy-constructor' } },
    { complete_challenge: true },
  ] },
];

export const copyConstructorChallenge: Challenge = {
  id: 'copy-constructor',
  number: 25,
  title: 'نسخ كائنات C++ باستخدام المُنشئ الناسخ',
  shortTitle: 'المُنشئ الناسخ',
  description: 'كيف ننشئ كائناً جديداً من بيانات كائن موجود؟',
  learn: 'تنشئ كائناً من كائن موجود، وتكتب مُنشئاً ناسخاً ينسخ كل الأعضاء، وتعدّل النسخة دون أن يتغير الأصل.',
  duration: '٣٥–٥٠ دقيقة',
  icon: 'struct',
  starterCode: s1Demo,
  scenes: scenes.map((scene, i) => ({ ...scene, next: scenes[i + 1]?.id })),
};
