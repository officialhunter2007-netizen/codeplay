import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';
import { all, ask, block, has, lacks, mark, next, prints, ran, say, show, task } from './scriptedSteps';

const indent = (body: string) => body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n');
/** خانة الكتابة: يعرضها المحرر خانةً مميزة، لا تعليقاً. */
const SLOT = '// اكتب سطرك هنا';
const shows = (pattern: string): CheckCondition => ({ type: 'output_matches_regex', pattern });
const screen = (text: string) => `\`\`\`\n${text}\n\`\`\``;
const learned = (id: string): SceneStep => ({ mark_concept_learned: { concept_id: id } });

// ---------- بناء البرامج ----------
const setData = `    void setData(string n, int s) {
        name = n;
        salary = s;
    }`;
const getName = `    string getName() {
        return name;
    }`;
const setSalary = `    void setSalary(int s) {
        salary = s;
    }`;
const getSalary = `    int getSalary() {
        return salary;
    }`;
const showData = `    void showData() {
        cout << name << " - " << salary << endl;
    }`;
const employee = (...methods: string[]) => `class Employee {
private:
    string name;
    int salary;

public:
${methods.join('\n\n')}
};`;
const program = (type: string, body: string, vector = true) => `#include <iostream>
#include <string>
${vector ? '#include <vector>\n' : ''}using namespace std;

${type}

int main() {

${indent(body)}

    return 0;
}
`;
type Person = [variable: string, name: string, salary: number];
const make = ([variable, name, salary]: Person) => `Employee ${variable};\n${variable}.setData("${name}", ${salary});`;
const staff = (...people: Person[]) => `vector<Employee> employees;

${people.map(make).join('\n\n')}

${people.map(([variable]) => `employees.push_back(${variable});`).join('\n')}`;

const AHMED: Person = ['emp1', 'Ahmed', 500];
const SARA: Person = ['emp2', 'Sara', 750];
const OMAR: Person = ['emp3', 'Omar', 900];
const loop = `for (int i = 0; i < employees.size(); i++) {
    employees[i].showData();
}`;
const report = `cout << "Employee report:" << endl;`;

// ---------- المشهد 1 ----------
const basic = employee(setData, showData);
const oneCode = program(basic, `${make(AHMED)}
emp1.showData();`, false);
const twoCode = program(basic, `${staff(AHMED, SARA)}

employees[0].showData();
employees[1].showData();`);
const threeStarter = program(basic, SLOT);

// ---------- المشهد 2 ----------
const loopStarter = program(basic, `${staff(AHMED, SARA, OMAR)}

${report}

${SLOT}`);
const loopCode = program(basic, `${staff(AHMED, SARA, OMAR)}

${report}

${loop}`);
const THREE_REPORT = 'Employee report:\nAhmed - 500\nSara - 750\nOmar - 900';

// ---------- المشهد 3 ----------
const searchable = employee(setData, getName, showData);
const searchBody = `string searchName = "Sara";

bool found = false;

for (int i = 0; i < employees.size(); i++) {

    if (employees[i].getName() == searchName) {

        cout << "Employee found:" << endl;
        employees[i].showData();

        found = true;
        break;
    }
}

if (found == false) {
    cout << "Employee not found." << endl;
}`;
const searchCode = program(searchable, `${staff(AHMED, SARA, OMAR)}

${searchBody}`);

// ---------- المشهد 4 ----------
const updatable = employee(setData, getName, setSalary, showData);
const updateCode = program(updatable, `${staff(AHMED, SARA, OMAR)}

string searchName = "Omar";
int newSalary = 1100;

bool found = false;

for (int i = 0; i < employees.size(); i++) {

    if (employees[i].getName() == searchName) {

        employees[i].setSalary(newSalary);

        found = true;
        cout << "Salary updated." << endl;

        break;
    }
}

if (found == false) {
    cout << "Employee not found." << endl;
}

cout << "\\nUpdated employee list:" << endl;

for (int i = 0; i < employees.size(); i++) {
    employees[i].showData();
}`);
const UPDATED = 'Salary updated.\n\nUpdated employee list:\nAhmed - 500\nSara - 750\nOmar - 1100';

// ---------- المشهد 5 ----------
const five: Person[] = [['e1', 'Ahmed', 500], ['e2', 'Sara', 950], ['e3', 'Omar', 1100], ['e4', 'Mona', 700], ['e5', 'Khaled', 850]];
const filter = (sign: string) => `cout << "Employees with salary above 800:" << endl;

for (int i = 0; i < employees.size(); i++) {

    if (employees[i].getSalary() ${sign} 800) {

        employees[i].showData();

    }
}`;
const full = employee(setData, getSalary, showData);
const challengeStarter = program(basic, SLOT);
const reference = program(full, `${staff(...five)}

${filter('>')}`);
const broken = program(full, `${staff(...five)}

${filter('<')}`);
const ABOVE = 'Employees with salary above 800:\nSara - 950\nOmar - 1100\nKhaled - 850';

/** استدعاء عرض واحد في كل البرنامج: الحلقة تعرض الجميع. */
const singleShow = all(has('\\.\\s*showData\\s*\\('), lacks('\\.\\s*showData\\s*\\([\\s\\S]*\\.\\s*showData\\s*\\('));
const loopOverAll = has('for\\s*\\([^;]*;\\s*\\w+\\s*<\\s*employees\\s*\\.\\s*size\\s*\\(\\s*\\)');

const plan: Array<[id: string, title: string, goal: string, steps: SceneStep[]]> = [
  ['ol-many', 'مشكلة تخزين أكثر من موظف', 'اكتشاف أن المجموعة يمكن أن تحتوي على كائنات من فئة معينة.', [
    ...show(oneCode, false),
    say('قسم الموارد البشرية لديه برنامج يسجل بيانات الموظفين. شغّله.', 'welcome'),
    task(all(ran, prints('Ahmed - 500')), ['اضغط «تشغيل» فقط.']),
    say('هذا البرنامج يسجل **موظفاً واحداً** ويعرض بياناته. لكن القسم لا يتعامل مع موظف واحد فقط.\n\nيمكننا إنشاء كائن آخر باسم مختلف، لكن ماذا لو احتجنا إلى تسجيل **50 موظفاً**؟', 'thinking'),
    next,
    say('تعلمت سابقاً `vector` لتخزين مجموعة من العناصر. سنستخدم الفكرة نفسها، لكن بدل الأعداد الصحيحة سنخزن **كائنات** من الفئة `Employee`:\n\n' + block('vector<Employee> employees;')),
    next,
    ...ask('ol-which-type'),
    say('لاحظ أننا كتبنا `Employee` بين علامتي الزاوية. هذا يحدد **نوع العناصر** التي ستخزنها المجموعة، فهي مخصصة لكائنات الموظفين.'),
    next,
    ...show(twoCode, false),
    say('هذا البرنامج الكامل. شغّله.'),
    task(all(ran, prints('Ahmed - 500\nSara - 750')), ['اضغط «تشغيل» فقط.']),
    say('أنشأنا كائنين، ثم أضفناهما إلى المجموعة بـ `push_back`.'),
    mark('employees.push_back(emp1);'),
    next,
    say(`${block('employees[0].showData();')}\n\nنصل إلى **الكائن الأول** داخل المجموعة، ثم نستدعي دالة العضو الخاصة به.\n\nلم نتخلَّ عن الفئة ولا الكائنات. صرنا فقط ننظم عدة كائنات داخل مجموعة واحدة.`),
    mark('employees[0].showData();'),
    next,
    { set_editable: true },
    say('**بيانات موظف ثالث:** `Omar` وراتبه `900`.\n\nأضفه إلى البرنامج، واجعله يظهر بعد الموظفين السابقين.'),
    task(all(ran, has('setData\\s*\\(\\s*"Omar"\\s*,\\s*900\\s*\\)'), has('(?:push_back\\s*\\([\\s\\S]*?){3}'), has('employees\\s*\\[\\s*2\\s*\\]\\s*\\.\\s*showData\\s*\\('), prints('Ahmed - 500\nSara - 750\nOmar - 900')), [
      'أنشئ كائناً جديداً من `Employee`.',
      'أدخل بياناته باستخدام `setData`.',
      'أضفه إلى المجموعة.',
      'اعرضه باستخدام فهرسه، وهو `2`.',
    ]),
    say('ظهر Omar بعدهما.', 'proud'),
    next,
    ...ask('ol-element-type'),
    ...show(threeStarter, true),
    say('**إثبات الفهم:** أنشئ **مجموعة واحدة** فيها ثلاثة موظفين، ثم اعرضهم بالترتيب:\n\n' + screen('Huda - 400\nSami - 620\nLina - 880')),
    task(all(ran, has('vector\\s*<\\s*Employee\\s*>'), lacks('vector\\s*<[\\s\\S]*vector\\s*<'), has('(?:push_back\\s*\\([\\s\\S]*?){3}'), has('\\[\\s*\\w+\\s*\\]\\s*\\.\\s*showData'), prints('Huda - 400\nSami - 620\nLina - 880')), [
      'مجموعة واحدة نوعها `vector<Employee>`، لا مجموعة لكل موظف.',
      'لكل موظف: إنشاء، ثم `setData`، ثم `push_back`.',
      'اعرضهم من المجموعة: `employees[0]` ثم `[1]` ثم `[2]`.',
    ]),
    say('أحسنت.', 'proud'),
    learned('objvec-create'),
    next,
  ]],
  ['ol-report', 'إعداد تقرير بجميع الموظفين', 'عرض كل الكائنات بحلقة بدل استدعائها واحداً واحداً.', [
    ...show(loopStarter, true),
    say('أضاف القسم موظفين، ويحتاج إلى تقرير يعرض **جميع المسجلين**. قد نكتب:\n\n' + block('employees[0].showData();\nemployees[1].showData();\nemployees[2].showData();'), 'welcome'),
    next,
    say('إذا أصبح لدينا **100 موظف**، هل سنكتب 100 سطر؟\n\nأنت تعلمت الحلقات. **حاول** أن تكتب في الخانة حلقة تعرض جميع الكائنات، ثم شغّل.', 'thinking'),
    task(all(ran, loopOverAll, has('employees\\s*\\[\\s*(?!\\d)\\w+\\s*\\]\\s*\\.\\s*showData'), singleShow, prints(THREE_REPORT)), [
      'راجع قيمة بداية `i`.',
      'راجع عدد العناصر في المجموعة: `employees.size()`.',
      'راجع أن شرط الاستمرار يسمح بالوصول إلى جميع العناصر، وأن الفهرس هو `i`.',
      block(loop),
    ]),
    say(`كل عنصر في \`employees\` كائن من \`Employee\`، وكلما تغيرت \`i\` وصلنا إلى كائن مختلف:\n\n${block(loop)}\n\nفي البداية \`i\` صفر فنصل إلى أول موظف، ثم واحد فنصل إلى الثاني، وهكذا حتى تنتهي العناصر.`, 'proud'),
    next,
    say('**اكتشف السبب:** غيّر شرط الحلقة إلى `i < 2`، ثم شغّل.'),
    task(all(ran, has('i\\s*<\\s*2\\b'), prints('Employee report:\nAhmed - 500\nSara - 750')), ['غيّر `employees.size()` في الشرط إلى `2`.']),
    ...ask('ol-why-two'),
    say('**أضف موظفين:**\n\n' + screen('Khaled - 650\nMona - 820') + '\n\nأعد شرط الحلقة كما كان، و**لا تضف أي أمر عرض جديد**. يجب أن يعرض التقرير الخمسة.'),
    task(all(ran, loopOverAll, singleShow, has('setData\\s*\\(\\s*"Khaled"\\s*,\\s*650'), has('setData\\s*\\(\\s*"Mona"\\s*,\\s*820'), prints(`${THREE_REPORT}\nKhaled - 650\nMona - 820`)), [
      'راجع قيمة بداية `i`.',
      'راجع عدد العناصر في المجموعة: هل أضفت الاثنين بـ `push_back`؟',
      'راجع أن الشرط `i < employees.size()`.',
    ]),
    say('خمسة موظفين، والحلقة نفسها لم تتغير.', 'proud'),
    next,
    ...ask('ol-what-changes'),
    ...ask('ol-what-is-ei'),
    ...ask('ol-why-one-line'),
    learned('objvec-loop'),
  ]],
  ['ol-search', 'البحث عن موظف بالاسم', 'تحديد كائن معين داخل vector بناءً على بياناته.', [
    ...show(searchCode, false),
    say('موظف في القسم يحتاج إلى معرفة **راتب `Sara`**. السجل فيه عدة موظفين:\n\n' + screen('Ahmed - 500\nSara - 750\nOmar - 900\nKhaled - 650\nMona - 820') + '\n\nوليس من العملي عرض الجميع كلما احتجنا إلى معلومة واحدة.', 'welcome'),
    next,
    say('نعرف كيف نمر على الجميع، لكن **كيف نعرف أن الموظف الذي وصلنا إليه هو Sara؟**\n\nنحتاج إلى مقارنة اسم الموظف الحالي بالاسم المطلوب.', 'thinking'),
    next,
    say(`الاسم داخل \`private\`، فلا نقرأ \`name\` مباشرة. نضيف دالة عامة تعيده:\n\n${block('string getName() {\n    return name;\n}')}`),
    mark('string getName()'),
    next,
    say(`ثم نقارن:\n\n${block('if (employees[i].getName() == searchName)')}\n\nإذا تطابق الاسمان فقد وجدنا الموظف المطلوب.`),
    mark('employees[i].getName() == searchName'),
    next,
    say('شغّل البرنامج.'),
    task(all(ran, prints('Employee found:\nSara - 750')), ['اضغط «تشغيل» فقط.']),
    say('الحلقة تفحص الموظفين واحداً بعد الآخر. عند Ahmed لا يتطابق الاسم، وعند Sara يتحقق الشرط فتُعرض بياناتها.\n\nو`break` تنهي البحث بعد العثور.'),
    mark('break;'),
    next,
    { set_editable: true },
    say('**تجربة اكتشاف:** غيّر `searchName` إلى `"Nader"`، ثم شغّل.'),
    task(all(ran, has('searchName\\s*=\\s*"Nader"'), prints('Employee not found.')), ['غيّر النص داخل علامتي التنصيص فقط.']),
    say('لماذا لم تظهر بيانات موظف؟ وهل يعني ذلك أن البرنامج توقف عن البحث عند أول موظف؟', 'thinking'),
    next,
    ...ask('ol-why-not-found'),
    say('**أضف الموظف** `Nader` براتب `1000`، واجعل البرنامج يعرض بياناته.'),
    task(all(ran, has('setData\\s*\\(\\s*"Nader"\\s*,\\s*1000'), has('searchName\\s*=\\s*"Nader"'), has('getName\\s*\\(\\s*\\)\\s*=='), prints('Employee found:\nNader - 1000')), [
      'أنشئ الكائن، وأدخل بياناته، ثم `push_back` **قبل** البحث.',
      'افحص الاسم الذي تعيده الدالة.',
      'قارنه بالاسم المطلوب بـ `==`.',
    ]),
    say('وجده. والآن ابحث عن **اسم غير موجود**، وتأكد من رسالة عدم العثور.', 'proud'),
    task(all(ran, has('setData\\s*\\(\\s*"Nader"'), lacks('searchName\\s*=\\s*"(?:Ahmed|Sara|Omar|Nader)"'), prints('Employee not found.')), [
      'لا تحذف Nader، غيّر `searchName` فقط.',
      'إذا انتهت الحلقة وبقيت `found` تساوي `false` تظهر رسالة عدم العثور.',
    ]),
    say('صحيح.', 'proud'),
    next,
    ...ask('ol-why-getname'),
    ...ask('ol-when-if'),
    ...ask('ol-what-found'),
    ...ask('ol-found-after'),
    ...ask('ol-how-walked'),
    learned('objvec-search'),
  ]],
  ['ol-update', 'تحديث بيانات موظف محدد', 'تغيير بيانات كائن داخل vector دون المساس بالبقية.', [
    ...show(updateCode, false),
    say('بعد مراجعة الرواتب قررت الشركة رفع راتب **Omar** من 900 إلى **1100**:\n\n' + screen('Ahmed - 500\nSara - 750\nOmar - 900') + '\n\nالمطلوب تعديل راتبه فقط.', 'welcome'),
    next,
    say(`كيف نصل إلى راتبه دون تغيير رواتب البقية؟ البيانات \`private\`، فنستخدم دالة عضو تغيّر الراتب:\n\n${block('void setSalary(int s) {\n    salary = s;\n}')}`, 'thinking'),
    mark('void setSalary(int s)'),
    next,
    say(`تستقبل راتباً جديداً وتخزنه في \`salary\`.\n\nولتحديد الموظف نستخدم **البحث** من المشهد السابق، وعندما نجد Omar نستدعي الدالة على كائنه نفسه:\n\n${block('employees[i].setSalary(1100);')}\n\n\`i\` تحدد موقع من وجدناه، فيتغير راتبه هو فقط. شغّل.`),
    task(all(ran, prints(UPDATED)), ['اضغط «تشغيل» فقط.']),
    say('راتب Ahmed بقي 500، وSara بقي 750، وOmar أصبح 1100: وصلنا إلى الكائن الصحيح.\n\nوالمجموعة ما زالت ثلاثة موظفين. لم نضف ولم نحذف.', 'proud'),
    next,
    { set_editable: true },
    say('**قرار جديد:**\n\n- `Ahmed` يصبح راتبه `700`.\n- `Sara` يصبح راتبها `950`.\n\nعامل كل تعديل **على حدة**، واجعل الراتبين الجديدين يظهران معاً في القائمة الأخيرة. وتحقق أنك لم تلمس بيانات غيرهما. لا تغيّر أرقام `setData`.'),
    task(all(ran, has('setData\\s*\\(\\s*"Ahmed"\\s*,\\s*500'), has('setData\\s*\\(\\s*"Sara"\\s*,\\s*750'), has('\\]\\s*\\.\\s*setSalary\\s*\\('), has('getName\\s*\\(\\s*\\)\\s*=='), shows('Ahmed - 700\\s+Sara - 950\\s+Omar - (?:900|1100)\\s*$')), [
      'استخدم الاسم المطلوب في شرط البحث.',
      'عندما يتحقق الشرط استدعِ دالة تعديل الراتب.',
      'اعرض جميع الموظفين بعد انتهاء التعديل.',
      'قارن الرواتب قبل التعديل وبعده. يمكنك وضع شرطين داخل الحلقة: واحد لـ Ahmed وآخر لـ Sara، دون `break`.',
    ]),
    say('عُدّل الاثنان، ولم يتأثر غيرهما.', 'proud'),
    next,
    ...ask('ol-why-not-direct'),
    ...ask('ol-which-changes'),
    ...ask('ol-adds-element'),
    ...ask('ol-name-missing'),
    learned('objvec-update'),
  ]],
];

// المشهد 5: التحدي
const project: Scene = {
  id: 'ol-project',
  title: 'اختبار سجل الموظفين',
  checkpoint: true,
  goal: 'استخدام مجموعة الكائنات في مهمة إدارية متكاملة دون نسخ الحل السابق.',
  steps: [
    ...show(challengeStarter, true),
    say('وصلت قائمة جديدة، وطُلب منك تقرير بمن **تتجاوز رواتبهم 800**. لن أعرض الحل أولاً.\n\n| الموظف | الراتب |\n| --- | --- |\n| Ahmed | 500 |\n| Sara | 950 |\n| Omar | 1100 |\n| Mona | 700 |\n| Khaled | 850 |', 'welcome'),
    next,
    say('المعلومات موجودة داخل الكائنات، فلا نحتاج فئة جديدة ولا مجموعة ثانية.\n\nفكّر: **نصل** إلى الموظف، **نقرأ** راتبه، **نتحقق** من الشرط، ثم **نعرض** إن تحقق.'),
    next,
    say('**المطلوب:**\n\n1. خزّن الموظفين في `vector<Employee>`.\n2. مرّ عليهم جميعاً.\n3. اعرض من راتبه أكبر من 800.\n4. لا تعرض من راتبه 800 أو أقل.\n\nابدأ بالسطر: `Employees with salary above 800:`\n\nالفئة أمامك، وقد ينقصها ما تحتاج إليه **لقراءة الراتب**.'),
    task(all(ran, has('vector\\s*<\\s*Employee\\s*>'), has('int\\s+getSalary\\s*\\(\\s*\\)'), loopOverAll, has('>\\s*800\\b|>=\\s*801\\b|\\b800\\s*<(?!<)'), singleShow, prints(ABOVE)), [
      'أنشئ كائناً لكل موظف، وأضفه بـ `push_back`.',
      'الراتب `private`: أضف دالة عامة `int getSalary()` تعيده.',
      'داخل الحلقة شرط `if` على `employees[i].getSalary()`، وداخله العرض.',
    ]),
    say(`برنامجك يعمل. 🎉 هذا الحل المرجعي لتقارنه:\n\n${block(filter('>'))}`, 'proud'),
    next,
    ...show(broken, true),
    say('**اختبار الخطأ والإصلاح.** غيّرتُ علامة المقارنة في الشرط. شغّل، وانظر من ظهر.', 'thinking'),
    task(all(ran, shows('Ahmed - 500\\s+Mona - 700')), ['اضغط «تشغيل» دون تعديل.']),
    ...ask('ol-why-different'),
    say('أصلح البرنامج، ثم شغّل.'),
    task(all(ran, has('getSalary\\s*\\(\\s*\\)\\s*>\\s*800'), prints(ABOVE)), [
      'هل المشكلة في إنشاء الكائنات؟',
      'هل المشكلة في الوصول إلى راتب الموظف؟',
      'راجع اتجاه علامة المقارنة.',
      'قارن الشرط بالمطلوب: أكبر من 800.',
    ]),
    say('عاد التقرير صحيحاً. والآن **اشرح** لي تقريرك.', 'proud'),
    next,
    ...ask('ol-why-sara'),
    ...ask('ol-why-mona'),
    ...ask('ol-exactly-800'),
    say('**تقييم الإتقان: 0 من 7.** سبعة أسئلة، سؤال لكل مهارة.'),
    next,
    ...ask('ol-m1'),
    ...ask('ol-m2'),
    ...ask('ol-m3'),
    ...ask('ol-m4'),
    ...ask('ol-m5'),
    ...ask('ol-m6'),
    ...ask('ol-m7'),
    say('مررت على السبع:\n\n1. أنشئ `vector` من نوع `Employee`.\n2. أضيف كائنات إلى المجموعة.\n3. أصل إلى كائن بالفهرسة.\n4. أمرّ على الجميع بـ `for`.\n5. أقرأ بيانات كائن من خلال دواله.\n6. أبحث عن كائن ببياناته.\n7. أعدّل كائناً دون التأثير على الآخرين. 🌟', 'proud'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    learned('objvec-project'),
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, goal, steps], index): Scene => ({ id, title, goal, steps, next: plan[index + 1]?.[0] ?? project.id })),
  project,
];

export const objectListsChallenge: Challenge = {
  id: 'object-lists',
  number: 18,
  title: 'إدارة مجموعة من الكائنات',
  shortTitle: 'كائنات في vector',
  description: 'نظام داخلي لإدارة بيانات الموظفين في شركة.',
  learn: 'تخزن كائنات في vector، وتمر عليها، وتبحث فيها، وتعدّل واحداً منها.',
  duration: '٦٠–٧٥ دقيقة',
  icon: 'list',
  starterCode: oneCode,
  scenes,
};
