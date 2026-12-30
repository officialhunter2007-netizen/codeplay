import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const program = (top: string, body: string) => `#include <iostream>
#include <string>
using namespace std;

${top}

int main() {
${body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n')}
    return 0;
}
`;
const total = (label: string, value: string) => `cout << "${label}: "
     << ${value} << endl;`;

const separateCount = program(`class Device {
public:
    string name;
    int createdCount;

    Device(string n) {
        name = n;
        createdCount = 0;
        createdCount++;
    }

    void display() {
        cout << "Device: " << name << endl;
        cout << "Count: " << createdCount << endl;
    }
};`, `Device d1("Printer");
Device d2("Laptop");

d1.display();
d2.display();`);

const fragment = `class Device {
public:
    string name;
    int createdCount;

    Device(string n) {
        name = n;
        createdCount++;
    }
};
`;

const display = `    void display() {
        cout << "Device: " << name << endl;
    }`;
const getter = `    static int getCreatedCount() {
        return createdCount;
    }`;
const deviceClass = (members: string) => `class Device {
public:
    string name;

    static int createdCount;

    Device(string n) : name(n) {
        createdCount++;
    }${members ? `\n\n${members}` : ''}
};

int Device::createdCount = 0;`;
const threeDevices = (value: string) => `Device d1("Printer");
Device d2("Laptop");
Device d3("Scanner");

d1.display();
d2.display();
d3.display();

${total('Total created devices', value)}`;

const sharedCount = program(deviceClass(display), threeDevices('Device::createdCount'));
const employeeStarter = program('// اكتب الفئة Employee هنا', '// أنشئ ثلاثة موظفين ثم اطبع العدد');
const twelve = program(`class Device {
public:
    static int createdCount;
};

int Device::createdCount = 12;`, 'cout << Device::createdCount << endl;');
const twice = program(deviceClass(''), `Device d1("Printer");
Device d2("Laptop");

${total('Created devices', 'Device::createdCount')}

Device d3("Scanner");

${total('Created devices', 'Device::createdCount')}`);
const employeeClass = (members: string) => `class Employee {
public:
    string name;
    static int createdCount;

    Employee(string n) : name(n) {
        createdCount++;
    }${members}
};

int Employee::createdCount = 0;`;
const employeeRead = program(employeeClass(''), '// 1) أنشئ موظفين\n// 2) اطبع العدد باسم الفئة\n// 3) أنشئ ثالثاً واطبع مرة أخرى');
const getterDemo = program(`class Device {
public:
    static int createdCount;

${getter}
};

int Device::createdCount = 15;`, 'cout << Device::getCreatedCount() << endl;');
const fullApp = program(deviceClass(`${display}\n\n${getter}`), threeDevices('Device::getCreatedCount()'));
const employeeGetter = program(employeeClass('\n\n    // أضف getEmployeeCount هنا'), '// أنشئ ثلاثة موظفين ثم اطبع العدد');
const nameDevice = (declaration: string, body: string) => program(`class Device {
private:
    string name;

public:
    Device(string n) : name(n) {
    }

    ${declaration} {
        cout << "Device: " << name << endl;
    }
};`, body);
const staticName = nameDevice('static void showName()', `Device d1("Printer");

Device::showName();`);
const memberName = nameDevice('void showName()', `Device d1("Printer");
Device d2("Laptop");

d1.showName();
d2.showName();`);
const orderStarter = program(`class Order {
public:
    string customerName;
    static int totalOrders;

    // أضف المُنشئ والدالتين هنا
};

int Order::totalOrders = 0;`, '// أنشئ طلبين ثم استدعِ الدالتين');
const projectStarter = program('// الفئة Device', '// أنشئ أربعة أجهزة واعرضها ثم اعرض العدد');

type Say = Extract<SceneStep, { say: string }>;
const say = (text: string, emotion: Say['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (code: string, editable: boolean): SceneStep[] => [
  { set_code: { code, mode: 'typewriter' } },
  { set_editable: editable },
];
const ask = (...ids: string[]): SceneStep[] => ids.flatMap((id): SceneStep[] => [{ quick_check: { question_id: id } }, next]);
const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });
const ran: CheckCondition = { type: 'ran_without_error' };
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const out = (pattern: string): CheckCondition => ({ type: 'output_matches_regex', pattern });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
const task = (check: CheckCondition, ...hints: string[]): SceneStep => ({
  wait_for: { event: 'run', check, hints, hint_after_sec: 40 },
});
const runAsIs = (check: CheckCondition): SceneStep => task(check, 'اضغط تشغيل.', 'لا تغيّر شيئاً في هذه الخطوة.', 'شغّل الكود كما هو.');

const sharedMember = (name: string) => [
  has(`\\bclass\\s+${name}\\b`),
  has('\\bstatic\\s+int\\s+createdCount\\s*;'),
  has(`\\bint\\s+${name}::createdCount\\s*=\\s*0\\s*;`),
  has('createdCount\\s*(\\+\\+|\\+=\\s*1)|\\+\\+\\s*createdCount'),
];
const deviceOutput = 'Registered devices:\nDevice: Laptop\nDevice: Printer\nDevice: Scanner\nDevice: Monitor\n-------------------\nTotal created devices: 4\n';

const plan: Array<[id: string, title: string, goal: string, steps: SceneStep[]]> = [
  ['st-counter', 'عداد داخل كل كائن', 'اكتشاف أن العضو العادي لا يُشارك بين الكائنات.', [
    ...show(separateCount, false),
    say('نظام يسجّل أجهزة الشركة، ونريد عدد الأجهزة المنشأة.\n\nشغّل البرنامج.', 'welcome'),
    runAsIs(all(ran, prints('Device: Printer\nCount: 1\nDevice: Laptop\nCount: 1\n'))),
    say('أنشأنا جهازين. لماذا لم يصبح العدد `2`؟', 'thinking'),
    next,
    mark('int createdCount;'),
    say('`createdCount` عضو عادي، فلكل كائن نسخته.\n\nعداد `d1` أصبح `1`، وعداد `d2` المستقل أصبح `1`.\n\nالمشكلة ليست في الجمع، بل في مكان تخزين العداد.'),
    next,
    { clear_highlights: true },
    { set_editable: true },
    say('الآن نظام موظفين:\n\n1. غيّر `Device` إلى `Employee`.\n2. أنشئ ثلاثة موظفين واعرضهم.\n\nراقب: هل يصل العدد إلى `3`؟'),
    task(all(ran, has('\\bclass\\s+Employee\\b'), out('^\\s*(?:(?:Device|Employee): .*\\nCount: 1\\s*?(?:\\n|$)){3}\\s*$')),
      'ابحث عن مكان تعريف `createdCount`.', 'هل يحصل كل كائن على نسخة مستقلة من هذا العضو؟', 'غيّر اسم الفئة في كل مكان، وأنشئ `e1` و`e2` و`e3`، واستدعِ `display` لكل منها.'),
    say('بقي كل عداد `1`. العداد العادي لا يمثل العدد المشترك.', 'thinking'),
    next,
    ...ask('st-why-separate', 'st-where-problem', 'st-five-copies', 'st-complete'),
  ]],
  ['st-member', 'عداد واحد مشترك', 'تحويل العداد إلى static data member.', [
    ...show(fragment, false),
    say('هذا الجزء من الفئة، والعداد ما زال عضواً عادياً.\n\nما التغيير الذي يجعله مشتركاً؟', 'thinking'),
    next,
    ...ask('st-which-change'),
    ...show(sharedCount, false),
    mark('static int createdCount;'),
    say('`static` تجعل العداد متغيراً واحداً لكل الكائنات.\n\nونعرّفه خارج الفئة:\n\n`int Device::createdCount = 0;`\n\nولا نكرر `static` داخل المُنشئ.\n\nشغّل.'),
    runAsIs(all(ran, prints('Device: Printer\nDevice: Laptop\nDevice: Scanner\nTotal created devices: 3\n'))),
    say('ملاحظة: العداد يحصي ما أُنشئ منذ بدء البرنامج، لا الموجود حالياً، لأننا لا ننقصه عند الحذف.'),
    next,
    ...show(employeeStarter, true),
    say('أنشئ فئة `Employee`:\n\n- عضو عادي `name`.\n- عضو ثابت `createdCount`.\n- مُنشئ يستقبل الاسم ويزيد العداد.\n\nأنشئ ثلاثة موظفين، واطبع العدد.'),
    task(all(ran, ...sharedMember('Employee'), has('<<\\s*(Employee::|\\w+\\.)?createdCount\\b'), out('(^|\\D)3\\s*$')),
      'اكتب `static int createdCount;` داخل الفئة.', 'عرّف العضو خارج الفئة وقيمته صفر.', 'زد العداد داخل المُنشئ.', 'أنشئ ثلاثة كائنات ثم اطبع قيمة العداد.'),
    say('عداد واحد وصل إلى `3`.', 'proud'),
    next,
    ...ask('st-difference', 'st-why-outside', 'st-fourth', 'st-four'),
  ]],
  ['st-scope', 'القراءة باسم الفئة', 'الوصول إلى العضو الثابت دون كائن.', [
    ...show(twelve, false),
    say('تقرير الإدارة يحتاج العدد فقط، لا جهازاً معيناً.\n\nلا يوجد أي كائن في `main`. شغّل.'),
    runAsIs(all(ran, prints('12\n'))),
    mark('Device::createdCount << endl'),
    say('`Device` اسم الفئة.\n\n`::` تحدد النطاق.\n\n`createdCount` العضو الثابت.\n\n- العضو العادي: `d1.name`\n- العضو الثابت: `Device::createdCount`'),
    next,
    ...show(twice, false),
    say('توقّع العددين، ثم شغّل.', 'thinking'),
    runAsIs(all(ran, prints('Created devices: 2\nCreated devices: 3\n'))),
    say('بعد جهازين `2`، وبعد الثالث `3`.\n\nقرأنا بيانات الفئة، لا بيانات كائن محدد.'),
    next,
    ...show(employeeRead, true),
    say('1. أنشئ موظفين.\n2. اطبع العدد باسم الفئة.\n3. أنشئ موظفاً ثالثاً.\n4. اطبع العدد مرة أخرى.'),
    task(all(ran, has('Employee::createdCount\\s*<<|<<\\s*Employee::createdCount[\\s\\S]*<<\\s*Employee::createdCount'), out('(^|\\D)2\\s*\\n(?:.*\\D)?3\\s*$')),
      'لا تنشئ كائناً إضافياً لمجرد قراءة العداد.', 'ابدأ باسم الفئة.', 'استخدم `::` قبل اسم العضو الثابت.'),
    say('قرأت العدد مرتين باسم الفئة.', 'proud'),
    next,
    ...ask('st-why-no-object', 'st-colons', 'st-same-way', 'st-parts'),
  ]],
  ['st-function', 'دالة ثابتة للعدد', 'إنشاء static member function واستدعاؤها.', [
    ...show(getterDemo, false),
    mark('static int getCreatedCount()'),
    say('دالة `static` تابعة للفئة، ونستدعيها دون كائن:\n\n`Device::getCreatedCount()`\n\n`return` تعيد العداد إلى من استدعاها.\n\nشغّل.'),
    runAsIs(all(ran, prints('15\n'))),
    ...show(fullApp, false),
    say('الآن التطبيق الكامل.\n\n`display` دالة عادية تحتاج كائناً.\n\n`getCreatedCount` ثابتة نستدعيها باسم الفئة.'),
    runAsIs(all(ran, prints('Device: Printer\nDevice: Laptop\nDevice: Scanner\nTotal created devices: 3\n'))),
    ...show(employeeGetter, true),
    say('أضف دالة ثابتة `getEmployeeCount()` تعيد عدد الموظفين.\n\nأنشئ ثلاثة، واطبع:\n\n`Employee::getEmployeeCount()`'),
    task(all(ran, has('\\bstatic\\s+int\\s+getEmployeeCount\\s*\\(\\s*\\)'), has('return\\s+(Employee::)?createdCount\\s*;'), has('<<\\s*Employee::getEmployeeCount\\s*\\(\\s*\\)'), out('(^|\\D)3\\s*$')),
      'اكتب `static` قبل نوع الدالة.', 'اجعل نوع الإرجاع `int`.', 'استخدم `return` لإرجاع العداد.', 'استدعِ الدالة باسم الفئة.'),
    say('دالتك تعيد العدد دون حاجة إلى كائن.', 'proud'),
    next,
    ...ask('st-what-static-fn', 'st-need-object', 'st-why-return', 'st-seven'),
  ]],
  ['st-limits', 'حدود الدالة الثابتة', 'لماذا لا تقرأ الدالة الثابتة عضواً عادياً.', [
    ...show(staticName, false),
    say('طلب الفريق دالة ثابتة تعرض اسم الجهاز.\n\nشغّل، واقرأ الخطأ.', 'thinking'),
    task({ type: 'has_compile_error' }, 'اضغط تشغيل.', 'المطلوب أن ترى الخطأ.', 'شغّل الكود كما هو.'),
    mark('static void showName()'),
    say('`name` يخص كائناً بعينه.\n\nوالدالة الثابتة لا ترتبط بكائن.\n\nفأي اسم تعرض: اسم `d1` أم `d2`؟', 'empathetic'),
    next,
    ...show(memberName, false),
    say('أزلنا `static`، فصارت الدالة تعمل على كائن محدد.\n\nشغّل.'),
    runAsIs(all(ran, prints('Device: Printer\nDevice: Laptop\n'))),
    say('- الدالة العادية تصل إلى الأعضاء العادية والثابتة.\n- الدالة الثابتة تصل مباشرة إلى الثابتة فقط.'),
    next,
    ...show(orderStarter, true),
    say('في `Order`:\n\n1. مُنشئ يستقبل اسم العميل ويزيد `totalOrders`.\n2. `showCustomerName()` عادية.\n3. `showTotalOrders()` ثابتة.\n\nأنشئ طلبين، واستدعِ الدالتين بالطريقة المناسبة، واعرض العدد في آخر سطر.'),
    task(all(ran, has('(?<!static\\s)\\bvoid\\s+showCustomerName\\s*\\(\\s*\\)'), has('\\bstatic\\s+void\\s+showTotalOrders\\s*\\(\\s*\\)'),
      has('\\b\\w+\\.showCustomerName\\s*\\(\\s*\\)'), has('Order::showTotalOrders\\s*\\(\\s*\\)\\s*;'), out('(^|\\D)2\\s*$')),
      'هل اسم العميل خاص بكائن معين أم مشترك؟', 'دالة اسم العميل تحتاج إلى معرفة الكائن الذي تعمل عليه.', 'دالة العدد يمكن استدعاؤها باسم الفئة.'),
    say('اسم لكل طلب، وعدد واحد للجميع.', 'proud'),
    next,
    ...ask('st-why-failed', 'st-why-fixed', 'st-access-total', 'st-show-total'),
  ]],
];

const project: Scene = {
  id: 'st-project',
  title: 'المشروع الختامي: إحصاء أجهزة الشركة',
  goal: 'بناء نظام يعرض كل جهاز والعدد الإجمالي.',
  checkpoint: true,
  next: 'st-mastery',
  steps: [
    { clear_highlights: true },
    ...show(projectStarter, true),
    say('1. فئة `Device`.\n2. `name` عضو عادي خاص `private`.\n3. `createdCount` عضو ثابت عام.\n4. المُنشئ يزيد العداد.\n5. `display()` تطبع `Device: ` ثم الاسم.\n6. `getCreatedCount()` ثابتة.\n7. أربعة أجهزة: `Laptop` و`Printer` و`Scanner` و`Monitor`.'),
    say('الناتج المطلوب:\n\n```\nRegistered devices:\nDevice: Laptop\nDevice: Printer\nDevice: Scanner\nDevice: Monitor\n-------------------\nTotal created devices: 4\n```'),
    task(all(ran, ...sharedMember('Device'), has('\\bprivate\\s*:[^}]*\\bstring\\s+name\\s*;'), has('(?<!static\\s)\\bvoid\\s+display\\s*\\(\\s*\\)'),
      has('\\bstatic\\s+int\\s+getCreatedCount\\s*\\(\\s*\\)'), has('<<\\s*Device::getCreatedCount\\s*\\(\\s*\\)'), prints(deviceOutput)),
      'ابدأ بالفئة: الاسم، ثم العداد الثابت، ثم المُنشئ.', 'عرّف `int Device::createdCount = 0;` بعد الفئة.', 'استدعِ `display` لكل كائن، و`getCreatedCount` باسم الفئة.'),
    say('نظامك يعمل. الآن التحدي:\n\nأضف `static void showDeviceName()` تطبع `name`، ثم شغّل ولاحظ.', 'thinking'),
    task(all({ type: 'has_compile_error' }, has('\\bstatic\\s+void\\s+showDeviceName\\s*\\(\\s*\\)[^}]*\\bname\\b')),
      'اكتب الدالة داخل الفئة.', 'ابدأ السطر بـ `static void showDeviceName()`.', 'اطبع `name` داخلها ثم شغّل.'),
    say('ظهر خطأ الترجمة.\n\nقرّر: عادية أم ثابتة؟\n\nأصلح الدالة، واستدعها على جهاز محدد، ثم شغّل.'),
    task(all(ran, has('(?<!static\\s)\\bvoid\\s+showDeviceName\\s*\\(\\s*\\)'), has('\\b\\w+\\.showDeviceName\\s*\\(\\s*\\)\\s*;'), out('Total created devices: 4')),
      'هل الاسم يخص كل الأجهزة أم جهازاً واحداً؟', 'الدالة التي تقرأ `name` تحتاج إلى كائن.', 'احذف `static`، ثم اكتب `d1.showDeviceName();`.'),
    ...ask('st-project-why'),
  ],
};

const mastery: Scene = {
  id: 'st-mastery',
  title: 'تقييم الإتقان',
  goal: 'تفسير static وحدوده.',
  checkpoint: true,
  steps: [
    say('مهارات الدرس من `100`:\n\n- العادي والثابت: `20`\n- تعريف العضو الثابت: `20`\n- `ClassName::member`: `15`\n- الدالة الثابتة: `20`\n- الثابتة والعادية: `15`\n- المشروع ونتيجته: `10`\n\nأجب لتثبت أنك فهمت، لا نسخت.'),
    next,
    ...ask('st-m-why-static', 'st-m-define', 'st-m-access', 'st-m-function', 'st-m-error'),
    say('صرت تميّز بين ما يخص كائناً واحداً وما تشترك فيه كل الكائنات.', 'proud'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'static-members' } },
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, goal, steps], i): Scene => ({ id, title, goal, steps, next: plan[i + 1]?.[0] ?? project.id })),
  project,
  mastery,
];

export const staticMembersChallenge: Challenge = {
  id: 'static-members',
  number: 22,
  title: 'static: بيانات مشتركة بين الكائنات',
  shortTitle: 'static',
  description: 'كيف نعدّ كل الأجهزة بعداد واحد تشترك فيه الكائنات؟',
  learn: 'تستخدم العضو الثابت والدالة الثابتة وتعرف حدود وصولها.',
  duration: '٣٠–٤٠ دقيقة',
  icon: 'box',
  starterCode: separateCount,
  scenes,
};
