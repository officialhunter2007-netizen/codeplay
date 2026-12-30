import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';
import { all, ask, block, has, lacks, next, prints, ran, same, say, show, task } from './scriptedSteps';

const program = (cls: string, main: string) => `#include <iostream>\n#include <string>\nusing namespace std;\n\n${cls}\n\nint main() {\n${main.split('\n').map((l) => (l ? `    ${l}` : '')).join('\n')}\n\n    return 0;\n}\n`;
type Field = [type: string, name: string, param: string];
const cls = (name: string, fields: Field[], methods: string[]) => `class ${name} {\nprivate:\n${fields.map(([t, n]) => `    ${t} ${n};`).join('\n')}\n\npublic:\n    ${name}(${fields.map(([t, , p]) => `${t} ${p}`).join(', ')})\n        : ${fields.map(([, n, p]) => `${n}(${p})`).join(', ')} {\n    }${methods.map((m) => `\n\n${m}`).join('')}\n};`;
const fn = (head: string, body: string[]) => `    ${head} {\n${body.map((l) => `        ${l}`).join('\n')}\n    }`;
const rename = fn('void changeName(string newName)', ['name = newName;']);
const nameId: Field[] = [['string', 'name', 'n'], ['int', 'id', 'i']];
const nameOnly: Field[] = [['string', 'name', 'n']];
const lines = ['cout << "Device: " << name << endl;', 'cout << "ID: " << id << endl;'];

const s1Class = cls('Device', nameId, [rename, fn('void display()', lines)]);
export const s1Open = program(s1Class, 'Device d1("Printer", 105);\n\nd1.display();\n\nd1.changeName("Office Printer");\n\nd1.display();');
export const s1Const = program(s1Class, 'const Device d1("Printer", 105);\n\nd1.display();');
const s1Employee = cls('Employee', nameId, [rename]);
export const s1Starter = program(s1Employee, '// أنشئ الكائن الثابت e1 ثم حاول تغيير اسمه');
export const s1Attempt = program(s1Employee, 'const Employee e1("Ahmed", 501);\n\ne1.changeName("Ali");');

const s2Main = 'const Device d1("Printer", 105);\n\nd1.display();';
export const s2Broken = program(cls('Device', nameId, [fn('void display()', lines)]), s2Main);
export const s2Fixed = program(cls('Device', nameId, [fn('void display() const', lines)]), s2Main);
const s2Employee = (head: string) => program(cls('Employee', nameId, [fn(head, ['cout << "Name: " << name << endl;', 'cout << "ID: " << id << endl;'])]), 'const Employee e1("Ahmed", 501);\n\ne1.show();');
export const s2Starter = s2Employee('void show()');
export const s2Solution = s2Employee('void show() const');

const s3Device = (body: string[]) => program(cls('Device', nameOnly, [fn('void display() const', body)]), 'const Device d1("Printer");\n\nd1.display();');
const printName = 'cout << "Device: " << name << endl;';
export const s3Broken = s3Device(['name = "Unknown";', '', printName]);
export const s3Fixed = s3Device([printName]);
const salary = (extra: string[]) => program(cls('Employee', [['string', 'name', 'n'], ['double', 'salary', 's']], [fn('void showSalary() const', ['cout << "Employee: " << name << endl;', 'cout << "Salary: " << salary << endl;', ...extra])]), 'const Employee e1("Ahmed", 750);\n\ne1.showSalary();');
export const s3Starter = salary(['', 'salary = 900;']);
export const s3Solution = salary([]);

export const s4Demo = program(cls('Device', nameOnly, [fn('void display() const', [printName]), rename]), 'Device d1("Printer");\nconst Device d2("Scanner");\n\nd1.display();\nd2.display();\n\nd1.changeName("Office Printer");\n\nd1.display();');

export const projectStarter = program('// اكتب الفئة Device هنا', '// أنشئ الكائنين ونفّذ المطلوب');
export const projectSolution = program(cls('Device', [['int', 'id', 'i'], ['string', 'name', 'n']], [fn('void display() const', ['cout << "Device ID: " << id << endl;', 'cout << "Name: " << name << endl;']), rename]), `const Device approvedDevice(101, "Laptop");
Device editableDevice(102, "Printer");

cout << "Approved device:" << endl;
approvedDevice.display();

cout << "----------" << endl;

cout << "Editable device:" << endl;
editableDevice.display();

editableDevice.changeName("Office Printer");

cout << "----------" << endl;

cout << "After modification:" << endl;
editableDevice.display();`);

export const outputs = {
  s1: 'Device: Printer\nID: 105\nDevice: Office Printer\nID: 105', s2: 'Device: Printer\nID: 105', s2Task: 'Name: Ahmed\nID: 501',
  s3: 'Device: Printer', s3Task: 'Employee: Ahmed\nSalary: 750', s4: 'Device: Printer\nDevice: Scanner\nDevice: Office Printer',
  project: 'Approved device:\nDevice ID: 101\nName: Laptop\n----------\nEditable device:\nDevice ID: 102\nName: Printer\n----------\nAfter modification:\nDevice ID: 102\nName: Office Printer',
};

const compileError: CheckCondition = { type: 'has_compile_error' };
const out = (v: string) => prints(`${v}\n`);
const constFn = (name: string) => has(`\\bvoid\\s+${name}\\s*\\(\\s*\\)\\s*const\\b`);
const output = (v: string) => `\`\`\`\n${v}\n\`\`\``;
const demo = (v: string): SceneStep[] => [say('اضغط **تشغيل** ولاحظ الناتج.'), task(all(ran, out(v)), ['اضغط زر تشغيل.', 'لا تغيّر الكود الآن.', 'اقرأ الناتج سطراً سطراً.'])];
const expectError = (message: string, check: CheckCondition, hints: string[]): SceneStep[] => [say(message, 'thinking'), task(all(compileError, check), hints)];
const proof = (question: string, answer: string): SceneStep[] => [say(`${question}\n\nفكّر في إجابتك، ثم اضغط **التالي** لتقارنها.`, 'thinking'), next, say(answer, 'proud'), next];
const intro = (concept: string, goal: string, situation: string): SceneStep[] => [say(`**المفهوم:** ${concept}\n\n**الهدف:** ${goal}\n\n**الموقف العملي:**\n${situation}`, 'welcome'), next];
const tell = (message: string): SceneStep[] => [say(message), next];
const mistakes = (items: string[]) => tell(`**أخطاء شائعة:**\n${items.map((i) => `- ${i}`).join('\n')}`);

const scenes: Array<Omit<Scene, 'next'>> = [
  { id: 'cm-object', title: 'سجل جهاز لا يُسمح بتغيير بياناته', goal: 'الكائن الثابت Const Object.', steps: [
    ...show(s1Open, false),
    ...intro('الكائن الثابت `Const Object`', 'إنشاء كائن ثابت وفهم ما الذي تمنعه `const`.', 'في نظام الشركة سجلات أجهزة اعتُمدت بياناتها، ويجب ألا تتغير. المطلوب سجل لجهاز طباعة فيه الاسم ورقم التعريف.\n\nنبدأ **بكائن عادي**.'),
    ...demo(outputs.s1),
    ...tell('`Device d1("Printer", 105);` كائن **عادي**: نستدعي دواله التي تعرض بياناته أو تعدلها، مثل `d1.changeName("Office Printer");`، وقد تغير الاسم فعلاً.\n\nلكن أحياناً لا نريد السماح بتغيير بيانات كائن معين.'),
    { set_editable: true },
    ...expectError('**التجربة الثانية:** في `main` غيّر تعريف الكائن إلى:\n\n```cpp\nconst Device d1("Printer", 105);\n```\n\nثم شغّل. ماذا سيحدث؟', all(has('\\bconst\\s+Device\\s+d1\\b'), has('\\bd1\\.changeName\\s*\\(')), ['أضف كلمة واحدة قبل `Device` داخل `main`.', 'لا تحذف أي سطر.', '`const Device d1("Printer", 105);`']),
    ...tell('لم ينجح البرنامج في الترجمة: الكائن صار ثابتاً، والكود ما زال يستدعي عليه دوال **غير ثابتة**.\n\n`const Device d1` تعني أن استخدام `d1` يجب ألا يعدل بياناته، فلا يُسمح بـ:\n\n```cpp\nd1.changeName("Office Printer");\n```'),
    ...show(s1Const, false),
    ...expectError('هذا كود لا يعدل شيئاً، بل يعرض فقط. شغّله ولاحظ.', has('\\bconst\\s+Device\\s+d1\\b'), ['اضغط تشغيل دون تعديل.', 'الخطأ هنا متوقع.', 'سيظهر عند سطر `d1.display();`.']),
    ...tell('لا يوجد ناتج: الترجمة تفشل عند `display()`. كيف نسمح للكائن الثابت بعرض بياناته دون تعديلها؟ هذا في المشهد التالي.'),
    ...show(s1Starter, true),
    say('**المهمة:** أمامك فئة `Employee`. أنشئ كائناً ثابتاً `e1` للموظف `Ahmed` ورقمه `501`، ثم **حاول** تغيير اسمه إلى `Ali`، وشغّل ولاحظ رسالة المترجم.'),
    task(all(compileError, has('\\bconst\\s+Employee\\s+e1\\s*[({]\\s*"Ahmed"\\s*,\\s*501\\s*[)}]'), has('\\be1\\.changeName\\s*\\(\\s*"Ali"\\s*\\)')), ['استخدم `const` قبل اسم الفئة.', 'أنشئ الكائن بالمُنشئ الموجود: `const Employee e1("Ahmed", 501);`', 'ثم اكتب `e1.changeName("Ali");`']),
    say('هذا هو الخطأ المطلوب. الآن **احذف** سطر `changeName` ثم شغّل. لن يظهر ناتج، لكن الترجمة ستنجح.'),
    task(all(ran, has('\\bconst\\s+Employee\\s+e1\\b'), lacks('\\be1\\.changeName')), ['احذف سطر تغيير الاسم فقط.', 'أبقِ الكائن `e1`.', 'اضغط تشغيل.']),
    ...mistakes(['وضع `const` بعد اسم الكائن بدلاً من قبل اسم الفئة.', 'الاعتقاد أن الكائن الثابت لا يُنشأ بمُنشئ.', 'الاعتقاد أن `const` تمنع قراءة البيانات.']),
    ...proof('1. ما الفرق بين `Device d1` و`const Device d1`؟\n2. هل يمكن إنشاء كائن ثابت بمُنشئ؟\n3. هل يمكن تغيير بياناته بعد إنشائه؟', '1. الأول يمكن تعديل بياناته، والثاني لا.\n2. نعم.\n3. لا.'),
    ...proof('**إثبات الفهم:** اكتب في ذهنك سطراً ينشئ كائناً ثابتاً `p1` من الفئة `Product`، بمُنشئ يستقبل اسم المنتج وسعره.', `مثلاً:\n\n${block('const Product p1("Mouse", 20);')}`),
  ] },
  { id: 'cm-function', title: 'السماح للكائن الثابت بعرض بياناته', goal: 'دالة العضو الثابتة Const Member Function.', steps: [
    ...show(s2Broken, false),
    ...intro('دالة العضو الثابتة `Const Member Function`', 'تحويل دالة عرض عادية إلى دالة يستدعيها كائن ثابت.', 'رفض المترجم دالة العرض. المطلوب السماح بعرض البيانات دون السماح للدالة بتعديلها.'),
    ...expectError('شغّل الكود. السطر `d1.display();` يسبب خطأ ترجمة.', lacks('\\)\\s*const\\s*\\{'), ['اضغط تشغيل دون تعديل.', 'الخطأ متوقع.', 'انظر إلى سطر الاستدعاء.']),
    ...tell(`المشكلة ليست في \`cout\` ولا في البيانات، بل أن \`void display()\` دالة **غير ثابتة**. نخبر C++ أنها لا تعدل الكائن بوضع \`const\` بعد أقواسها مباشرة:\n\n${block('void display() {\n}')}\n\n${block('void display() const {\n}')}\n\nالصيغة الثانية دالة عضو ثابتة، يستدعيها الكائن الثابت.`),
    { set_editable: true },
    say('**أصلحها الآن:** أضف `const` إلى تعريف `display()` ثم شغّل.'),
    task(all(ran, constFn('display'), has('\\bconst\\s+Device\\s+d1\\b'), out(outputs.s2)), ['ابحث عن تعريف `display()`.', '`const` تأتي بعد الأقواس.', '`void display() const {`']),
    ...show(s2Starter, true),
    say(`**المهمة: إصلاح دالة عرض الموظف.** هذا الكود لا يعمل. أصلح تعريف \`show()\` حتى يستدعيها الكائن الثابت.\n\n${output(outputs.s2Task)}`),
    task(all(ran, constFn('show'), has('\\bconst\\s+Employee\\s+e1\\b'), has('\\be1\\.show\\s*\\(\\s*\\)'), out(outputs.s2Task), same(s2Solution, [['const Employee e1("Ahmed", 501);', 'const Employee e1("Omar", 7);']])), ['لا تغيّر تعريف الكائن `e1`.', 'لا تحذف استدعاء `e1.show()`.', 'أضف كلمة `const` في نهاية تعريف الدالة.']),
    ...mistakes(['كتابة `const` قبل `void`.', 'وضع `const` داخل أقواس المعاملات.', 'حذف `const` من الكائن بدلاً من إصلاح الدالة.', 'نسيان أن `const` جزء من تعريف الدالة، لا من اسمها.']),
    ...proof('1. أين نضع `const` في دالة عضو ثابتة؟\n2. لماذا استطاع الكائن الثابت استدعاء `display()` بعد الإصلاح؟\n3. هل يستطيع الكائن العادي استدعاء دالة ثابتة أيضاً؟', '1. بعد أقواس المعاملات.\n2. لأنها أصبحت تعلن أنها لا تعدل الكائن.\n3. نعم.'),
    ...proof('**إثبات الفهم:** اكتب دالة `getId()` ثابتة تعيد رقم الجهاز.', block('int getId() const {\n    return id;\n}')),
  ] },
  { id: 'cm-modify', title: 'محاولة تعديل البيانات داخل دالة ثابتة', goal: 'الدالة الثابتة تقرأ الأعضاء ولا تعدلها.', steps: [
    ...show(s3Broken, false),
    ...intro('منع دالة العضو الثابتة من تعديل الأعضاء', 'التمييز بين قراءة العضو وتعديل قيمته داخل دالة ثابتة.', 'في برنامج تقارير الصيانة، دالة العرض تغيّر اسم الجهاز قبل عرضه. هذا غير مقبول، فوظيفتها العرض فقط.'),
    ...expectError('شغّل الكود ولاحظ النتيجة.', has('\\bname\\s*=\\s*"Unknown"'), ['اضغط تشغيل دون تعديل.', 'الخطأ متوقع.', 'انظر إلى السطر الأول داخل `display()`.']),
    ...tell('`void display() const` لا تستطيع تعديل أعضاء الكائن العادية:\n\n```cpp\nname = "Unknown";      // غير مسموح: تعديل\ncout << name << endl;  // مسموح: قراءة\n```'),
    { set_editable: true },
    say('**أصلح الكود:** احذف سطر التعديل ثم شغّل.'),
    task(all(ran, constFn('display'), lacks('\\bname\\s*=\\s*"Unknown"'), out(outputs.s3)), ['أي سطر يغيّر `name`؟', 'احذفه وأبقِ `const`.', 'يجب أن يظهر `Device: Printer`.']),
    ...show(s3Starter, true),
    say(`**المهمة: إصلاح دالة الراتب** في نظام الموظفين. يجب أن تعرض الاسم والراتب دون تغيير أي منهما.\n\n${output(outputs.s3Task)}`),
    task(all(ran, constFn('showSalary'), lacks('\\bsalary\\s*=[^=]'), has('<<\\s*salary\\b'), out(outputs.s3Task)), ['ابحث عن السطر `salary = 900`.', 'هل هو يعرض الراتب أم يغيره؟', 'احتفظ بسطر العرض واحذف سطر التعديل.']),
    ...mistakes(['الاعتقاد أن `const` تمنع قراءة الأعضاء.', 'إسناد قيمة جديدة إلى عضو داخل دالة ثابتة.', 'حذف `const` من الدالة لتجاوز الخطأ دون فهم.', 'الخلط بين عرض قيمة المتغير وتعديلها.']),
    ...proof('1. هل تقرأ دالة ثابتة `salary`؟\n2. هل تغيّره؟\n3. لماذا نجح `cout << salary` وفشل `salary = 900`؟', '1. نعم.\n2. لا.\n3. الأول قراءة، والثاني تعديل لعضو داخل دالة ثابتة.'),
    ...proof('**إثبات الفهم:** اكتب دالة `getSalary()` ثابتة تعيد قيمة الراتب دون تعديلها.', block('double getSalary() const {\n    return salary;\n}')),
  ] },
  { id: 'cm-choose', title: 'الدالة المناسبة لكل نوع من الكائنات', goal: 'استخدام الدوال الثابتة وغير الثابتة مع الكائنات.', steps: [
    ...show(s4Demo, false),
    ...intro('الدوال الثابتة وغير الثابتة مع الكائنات', 'تمييز الدالة التي يستدعيها أي كائن من التي تحتاج كائناً غير ثابت.', 'جهاز للعرض فقط، وآخر يمكن تعديل اسمه. نعرض الاثنين، ولا نسمح بتعديل الثابت.\n\n**قبل التشغيل:** اقرأ الكود وحدد أي استدعاء سيعمل، وأيها قد يُرفض.'),
    ...demo(outputs.s4),
    ...tell('`void display() const` ثابتة، يستدعيها `d1.display();` و`d2.display();`.\n\n`void changeName(string newName)` غير ثابتة لأنها تعدل الاسم: يستدعيها الكائن العادي `d1`، ولا يستدعيها الكائن الثابت.'),
    { set_editable: true },
    ...expectError('**المهمة:** أضف في `main` قبل `return 0;` السطر التالي ثم شغّل:\n\n```cpp\nd2.changeName("New Scanner");\n```', has('\\bd2\\.changeName\\s*\\('), ['حدّد: هل `d2` ثابت أم عادي؟', 'هل تنتهي `changeName` بـ `const`؟', 'هل تعدل الدالة بيانات الكائن؟']),
    say('خطأ ترجمة لأن `d2` ثابت و`changeName()` غير ثابتة. **استبدل** بالسطر هذا السطر ثم شغّل:\n\n```cpp\nd2.display();\n```'),
    task(all(ran, lacks('\\bd2\\.changeName'), out(`${outputs.s4}\nDevice: Scanner`)), ['احذف سطر الخطأ.', 'اكتب `d2.display();` قبل `return 0;`.', 'هذه دالة ثابتة فستعمل.']),
    ...mistakes(['الاعتقاد أن الكائن العادي لا يستدعي دالة ثابتة.', 'الاعتقاد أن كل دوال الفئة يجب أن تكون ثابتة.', 'إضافة `const` لدالة تغيّر البيانات دون إزالة التغيير.', 'حذف `const` من الكائن ليستدعي دالة تعديل.']),
    ...proof('1. لماذا استدعى `d1` و`d2` الدالة `display()`؟\n2. لماذا استدعى `d1` الدالة `changeName()`؟\n3. لماذا رُفض استدعاؤها من `d2`؟', '1. لأنها ثابتة.\n2. لأنه كائن عادي.\n3. لأن `d2` ثابت وهي غير ثابتة.'),
    ...proof('**إثبات الفهم:** كائن ثابت `report` وكائن عادي `editable`. هل يستدعي كلاهما دالة ثابتة؟ وهل يستدعي كلاهما دالة غير ثابتة؟ ولماذا؟', 'الدالة الثابتة يستدعيها كلاهما. غير الثابتة يستدعيها `editable` فقط، لأنها قد تعدل، و`report` ثابت.'),
  ] },
  { id: 'cm-project', title: 'المشروع: عرض سجلات الأجهزة المعتمدة', goal: 'تطبيق شامل: سجلات ثابتة وأخرى قابلة للتعديل.', steps: [
    ...show(projectStarter, true),
    say('تحتاج الشركة برنامجاً يعرض السجلات المعتمدة، ويسمح بتعديل أسماء السجلات العادية فقط.\n\nأنشئ فئة `Device` فيها `id` و`name`، ثم:\n1. مُنشئ بقائمة التهيئة.\n2. دالة `display()` ثابتة.\n3. دالة `changeName()` غير ثابتة.\n4. كائن ثابت `approvedDevice` (101، Laptop)، وعادي `editableDevice` (102، Printer).\n5. اعرض الكائنين.\n6. غيّر اسم العادي إلى `Office Printer` واعرضه.'),
    say(`**الناتج المطلوب:**\n\n${output(outputs.project)}`),
    task(all(ran, constFn('display'), has('\\)\\s*:\\s*\\w+\\s*\\('), has('\\bvoid\\s+changeName\\s*\\([^)]*\\)\\s*\\{'), has('\\bconst\\s+Device\\s+approvedDevice\\b'), has('(^|\\n)\\s*Device\\s+editableDevice\\b'), has('\\beditableDevice\\.changeName\\s*\\('), out(outputs.project)), ['ابدأ بالفئة: عضوان خاصان ومُنشئ `: id(i), name(n)`.', '`display()` تنتهي بـ `const`، و`changeName` لا.', 'السطر الفاصل هو عشر شرطات `----------`.']),
    ...expectError('**تحدي إضافي** (الخطوة 7): أضف قبل `return 0;`:\n\n```cpp\napprovedDevice.changeName("New Laptop");\n```\n\nيجب أن تفشل الترجمة.', has('\\bapprovedDevice\\.changeName\\s*\\('), ['اكتب السطر في آخر `main`.', 'انسخه كما هو.', 'الخطأ مقصود.']),
    say('**احذف** السطر ثم شغّل من جديد.'),
    task(all(ran, lacks('\\bapprovedDevice\\.changeName'), out(outputs.project)), ['احذف سطر التحدي فقط.', 'يجب أن يعود الناتج السابق.', 'اضغط تشغيل.']),
    ...tell('**التقييم (المجموع 100):**\n- إنشاء كائن ثابت بصورة صحيحة: 20\n- كتابة دالة عضو ثابتة: 25\n- كتابة دالة عضو غير ثابتة: 15\n- التمييز بين الاستدعاءات المسموحة والمرفوضة: 25\n- تنفيذ البرنامج وعرض الناتج الصحيح: 15'),
    ...show(projectSolution, false),
    ...tell('هذا هو **الكود الكامل** للمشروع. قارنه بكودك.'),
  ] },
  { id: 'cm-final', title: 'اختبار الإتقان النهائي', checkpoint: true, goal: 'التحقق من فهم الدرس.', steps: [
    ...show(projectSolution, false),
    { clear_highlights: true },
    ...tell('**تحقق من فهم الدرس:** أربعة أسئلة.'),
    ...ask('c21-object'), ...ask('c21-place'), ...ask('c21-read'), ...ask('c21-call'),
    ...tell('**معيار اجتياز الدرس:** تنشئ كائناً ثابتاً، وتكتب دالة ثابتة لعرض بياناته، وتحدد سبب رفض استدعاء دالة تعدلها.'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'const-members' } },
    { complete_challenge: true },
  ] },
];

export const constMembersChallenge: Challenge = {
  id: 'const-members',
  number: 21,
  title: 'الكائنات الثابتة ودوال الأعضاء الثابتة',
  shortTitle: 'الكائن الثابت',
  description: 'كيف نقرأ بيانات كائن لا يُسمح بتعديله؟',
  learn: 'تنشئ كائناً ثابتاً، وتكتب دوال عضو ثابتة، وتعرف أي استدعاء سيرفضه المترجم ولماذا.',
  duration: '٤٠–٥٥ دقيقة',
  icon: 'struct',
  starterCode: s1Open,
  scenes: scenes.map((scene, i) => ({ ...scene, next: scenes[i + 1]?.id })),
};
