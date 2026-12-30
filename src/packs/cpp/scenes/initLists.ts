import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';
import { all, ask, block, has, lacks, mark, next, prints, ran, run, same, say, show, task } from './scriptedSteps';

const indent = (body: string) => body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n');
const file = (types: string, body = '') => `#include <iostream>
#include <string>
using namespace std;

${types}

int main() {
${body ? `${indent(body)}\n\n` : ''}    return 0;
}
`;
const classOf = (name: string, members: string[], publics: string[] = []) => `class ${name} {
private:
${members.map((member) => `    ${member}`).join('\n')}

public:
${publics.join('\n\n')}
};`;
const method = (...lines: string[]) => lines.map((line) => `    ${line}`).join('\n');
const displayOf = (...pairs: Array<[label: string, member: string]>) => method('void display() {',
  ...pairs.map(([label, member]) => `    cout << "${label}: " << ${member} << endl;`), '}');

const compileError = { type: 'has_compile_error' } as const;
const screen = (text: string) => `\`\`\`\n${text}\n\`\`\``;
const learned = (id: string): SceneStep => ({ mark_concept_learned: { concept_id: id } });

/** قائمة تهيئة بهذا الترتيب بعد معاملات المُنشئ: [العضو، نمط قيمته]. */
const initList = (...items: Array<[member: string, value?: string]>) => has(
  `\\)\\s*:\\s*${items.map(([member, value]) => `${member}\\s*[({]\\s*${value ?? '\\w+'}\\s*[)}]`).join('\\s*,\\s*')}\\s*\\{`);
/** يفتح الأعضاء مؤقتاً ويطبع قيم كائن تجريبي، فيُتحقق من وصول كل قيمة إلى عضوها. */
const probe = (reference: string, statements: string): CheckCondition => same(reference,
  [['private:', 'public:'], ['return 0;', `${statements}\n    return 0;`]]);

// ---------- المشهد 1 ----------
const request = (ctor: string) => file(classOf('MaintenanceRequest', ['string deviceName;', 'int requestId;'], [
  ctor, displayOf(['Device', 'deviceName'], ['Request ID', 'requestId'])]), `MaintenanceRequest request("Printer", 204);
request.display();`);
const assigning = request(method('MaintenanceRequest(string name, int id) {', '    deviceName = name;', '    requestId = id;', '}'));
const listed = request(method('MaintenanceRequest(string name, int id)', '    : deviceName(name), requestId(id) {', '}'));
const requestOutput = 'Device: Printer\nRequest ID: 204';
const employee = (ctor: string) => file(classOf('Employee', ['string name;', 'int employeeId;'], [ctor]));
const employeeStarter = employee(method('Employee(string n, int id) {', '    name = n;', '    employeeId = id;', '}'));
const employeeSolution = employee(method('Employee(string n, int id)', '    : name(n), employeeId(id) {', '}'));
const product = (ctor: string) => file(classOf('Product', ['string name;', 'double price;'], [ctor]));
const productStarter = product('    // اكتب مُنشئ Product هنا');
const productSolution = product(method('Product(string n, double p)', '    : name(n), price(p) {', '}'));

// ---------- المشهد 2 ----------
const invoiceClass = `class Invoice {
private:
    int subtotal;
    int tax;
    int total;
};`;
const invoiceCode = file(classOf('Invoice', ['int subtotal;', 'int tax;', 'int total;'], [
  method('Invoice()', '    : total(subtotal + tax),', '      tax(5),', '      subtotal(100) {', '}'),
  displayOf(['Subtotal', 'subtotal'], ['Tax', 'tax'], ['Total', 'total'])]), `Invoice invoice;
invoice.display();`);
const staff = (list: string) => file(classOf('Employee', ['int id;', 'string name;', 'double salary;'], [
  method('Employee(int i, string n, double s)', `    : ${list} {`, '}')]));
const wrongOrder = staff('salary(s), name(n), id(i)');
const rightOrder = staff('id(i), name(n), salary(s)');
const rectangle = (ctor: string) => file(classOf('Rectangle', ['int width;', 'int height;', 'int area;'], [ctor]));
const rectangleStarter = rectangle('    // اكتب مُنشئ Rectangle هنا');
const rectangleSolution = rectangle(method('Rectangle(int w, int h)', '    : width(w), height(h), area(width * height) {', '}'));

// ---------- المشهد 3 ----------
const constRequest = (ctor: string) => file(classOf('MaintenanceRequest', ['const int requestId;', 'string deviceName;'], [
  ctor, displayOf(['Request ID', 'requestId'], ['Device', 'deviceName'])]), `MaintenanceRequest request(305, "Scanner");

request.display();`);
const constBroken = constRequest(method('MaintenanceRequest(int id, string name) {', '    requestId = id;', '    deviceName = name;', '}'));
const constFixed = constRequest(method('MaintenanceRequest(int id, string name)', '    : requestId(id), deviceName(name) {', '}'));
const skeleton = (type: string) => `#include <iostream>
#include <string>
using namespace std;

// عرّف الفئة ${type} هنا

int main() {
    // أنشئ الكائنات واعرضها هنا

    return 0;
}
`;
const productId = (ctor: string) => file(classOf('Product', ['const int productId;'], [ctor]));
const productIdStarter = productId('    // اكتب مُنشئ Product هنا');
const productIdSolution = productId(method('Product(int id)', '    : productId(id) {', '}'));
const employeeOutput = 'Employee ID: 501\nName: Ahmed\nSalary: 750';
const devicesOutput = `Device ID: 101
Name: Laptop
Maintenance cost: 50
----------
Device ID: 102
Name: Printer
Maintenance cost: 35
----------
Device ID: 103
Name: Scanner
Maintenance cost: 25`;

const scene1: SceneStep[] = [
  ...show(assigning, false),
  say('برنامج **طلبات الصيانة**: لكل طلب اسم جهاز ورقم.\n\nهذا المُنشئ يعمل، ويُسند القيم داخل جسمه. سأشغّله.', 'welcome'),
  next,
  run,
  say('هل لاحظت أن القيم تُسند إلى الأعضاء **داخل جسم المُنشئ**؟\n\nسنكتبه بطريقة تجعل تهيئة الأعضاء جزءاً من إنشاء الكائن نفسه.'),
  next,
  ...show(assigning, true),
  say('جرّب: حوّل المُنشئ إلى هذه الصيغة ثم شغّل:\n\n' + block('MaintenanceRequest(string name, int id)\n    : deviceName(name), requestId(id) {\n}')),
  task(all(ran, initList(['deviceName', 'name'], ['requestId', 'id']), lacks('\\b(?:deviceName|requestId)\\s*=(?!=)'), prints(requestOutput)), [
    'ضع `:` بعد معاملات المُنشئ وقبل `{`.',
    'اكتب اسم العضو ثم المعامل بين قوسين، وافصل بينهما بفاصلة.',
    'احذف سطرَي الإسناد من داخل الجسم.',
  ]),
  ...show(listed, false),
  mark(': deviceName(name), requestId(id) {'),
  say('هذه **قائمة التهيئة**:\n\n- `:` تبدأها بعد المعاملات.\n- `deviceName(name)` تهيّئ العضو بقيمة المعامل.\n- `requestId(id)` كذلك.\n- `{ }` جسم المُنشئ، وهو فارغ لأن التهيئة تمت.', 'proud'),
  next,
  say('الفرق: `deviceName = name` **إسناد** داخل الجسم.\n\nأما `deviceName(name)` فهي **تهيئة** أثناء إنشاء الكائن.\n\nكلتاهما تعمل مع الأعضاء العادية، لكن القائمة تصبح ضرورية لبعض الأعضاء كما سترى.'),
  next,
  ...show(employeeStarter, true),
  say('مهمتك: حوّل مُنشئ `Employee` إلى قائمة تهيئة، دون تغيير أسماء الأعضاء أو المعاملات. ثم شغّل.\n\nلن يظهر ناتج، فالمهم أن يُترجم.'),
  task(all(ran, initList(['name', 'n'], ['employeeId', 'id']), lacks('\\b(?:name|employeeId)\\s*=(?!=)'), probe(employeeSolution, 'Employee probe("Sami", 7); cout << probe.name << probe.employeeId;')), [
    'ابحث عن أول قوس `{` في المُنشئ.',
    'ضع `:` بعد المعاملات وقبل `{`.',
    'انقل الإسنادين إلى القائمة: اسم العضو ثم المعامل بين قوسين.',
  ]),
  say('صحيح.', 'proud'),
  next,
  ...ask('li-colon'),
  ...ask('li-which'),
  ...ask('li-body'),
  ...show(productStarter, true),
  say('إثبات الفهم: اكتب مُنشئاً لفئة `Product` يستقبل الاسم والسعر، ويهيّئ `name` و`price` بقائمة التهيئة.'),
  task(all(ran, initList(['name'], ['price']), probe(productSolution, 'Product probe("Pen", 2.5); cout << probe.name << probe.price;')), [
    'اسم المُنشئ اسم الفئة، ومعاملاه نص وعدد عشري.',
    'سمِّ المعاملين بغير اسمَي العضوين، مثل `n` و`p`.',
    'الصيغة: `Product(...) : name(...), price(...) { }`.',
  ]),
  say('أحسنت.', 'proud'),
  learned('init-list-syntax'),
  next,
];

const scene2: SceneStep[] = [
  { set_code: { code: file(invoiceClass), mode: 'typewriter' } },
  { set_editable: false },
  say('فاتورة صيانة فيها: `subtotal` التكلفة الأساسية، و`tax` الضريبة، و`total` النهائية التي **تعتمد** على السابقين.'),
  next,
  say('سؤال قبل الكود: إذا كتبنا تهيئة `total` أولاً في القائمة، فهل تُهيّأ أولاً فعلاً؟', 'thinking'),
  next,
  ...ask('li-first'),
  ...show(invoiceCode, false),
  say('اقرأ المُنشئ، وتوقّع قيمة `total` **قبل** التشغيل.'),
  next,
  ...ask('li-predict'),
  run,
  say('الناتج `105`.\n\nقد يحذرك المترجم من أن ترتيب القائمة لا يطابق ترتيب التعريف.'),
  next,
  mark('int subtotal;'),
  say('C++ تهيّئ الأعضاء **بترتيب تعريفها في الفئة**:\n\n1. `subtotal` = 100\n2. `tax` = 5\n3. `total` = 105\n\nترتيب كتابتها في القائمة لا يغيّر ذلك. ومطابقة الترتيب أوضح وأسلم.'),
  next,
  ...show(wrongOrder, true),
  say('مهمتك: أعد كتابة قائمة التهيئة لتطابق ترتيب تعريف الأعضاء، ثم شغّل. لا تغيّر تعريف الأعضاء.'),
  task(all(ran, has('int\\s+id\\s*;\\s*string\\s+name\\s*;\\s*double\\s+salary\\s*;'), initList(['id', 'i'], ['name', 'n'], ['salary', 's'])), [
    'لا تبدأ بترتيب القائمة الحالية.',
    'ارجع إلى تعريف الأعضاء تحت `private`.',
    'اكتبها في القائمة بالترتيب نفسه.',
  ]),
  say('صحيح.', 'proud'),
  next,
  ...ask('li-decides'),
  ...ask('li-salary'),
  ...ask('li-why-match'),
  ...show(rectangleStarter, true),
  say('إثبات الفهم: الأعضاء `width` ثم `height` ثم `area`.\n\nاكتب مُنشئ `Rectangle` يستقبل العرض والارتفاع، ويهيّئ الثلاثة في القائمة بترتيب صحيح، و`area` حاصل ضربهما.'),
  task(all(ran, initList(['width'], ['height'], ['area', '(?:width\\s*\\*\\s*height|height\\s*\\*\\s*width|\\w+\\s*\\*\\s*\\w+)']),
    probe(rectangleSolution, 'Rectangle probe(3, 4); cout << probe.width << probe.height << probe.area;')), [
    'معاملان فقط: العرض والارتفاع.',
    'الترتيب في القائمة: `width` ثم `height` ثم `area`.',
    'قيمة `area` هي `width * height`.',
  ]),
  say('أحسنت.', 'proud'),
  learned('init-order'),
  next,
];

const scene3: SceneStep[] = [
  { set_code: { code: file(classOf('MaintenanceRequest', ['const int requestId;', 'string deviceName;'])), mode: 'typewriter' } },
  { set_editable: false },
  say('رقم طلب الصيانة **لا يجوز تغييره** بعد إنشائه، أما اسم الجهاز فيمكن.\n\nلذلك الرقم `const`.'),
  next,
  say('كيف نعطي `requestId` قيمته عند الإنشاء، وهو لا يسمح بالتغيير بعد ذلك؟ جرّبنا الطريقة القديمة أولاً.', 'thinking'),
  next,
  ...show(constBroken, true),
  say('شغّل، ولاحظ رسالة المترجم.'),
  task(compileError, ['اضغط «تشغيل» كما هو.']),
  say('`const` تعني أن العضو لا تتغير قيمته بعد تهيئته.\n\nوجسم المُنشئ يبدأ **بعد** تهيئة الأعضاء، فالإسناد هناك تغيير مرفوض.\n\nهيّئ `requestId` في قائمة التهيئة، ثم شغّل.', 'thinking'),
  task(all(ran, has('const\\s+int\\s+requestId\\s*;'), initList(['requestId', 'id'], ['deviceName', 'name']), prints('Request ID: 305\nDevice: Scanner')), [
    'ضع `:` بعد معاملات المُنشئ.',
    '`requestId` معرّف أولاً، فهيّئه أولاً.',
    'احذف الإسنادين من الجسم.',
  ]),
  say('صحيح: أخذ الرقم قيمته أثناء الإنشاء، ثم لا يتغير.', 'proud'),
  next,
  ...show(skeleton('Employee'), true),
  say('مهمتك: نظام موظفين، فيه بالترتيب:\n\n- `employeeId` ثابت.\n- `name`.\n- `salary` (عشري).\n\nاكتب مُنشئاً يهيّئ الثلاثة بالقائمة، ودالة `display`. ثم أنشئ موظفاً `501, "Ahmed", 750` واعرضه:\n\n' + screen(employeeOutput)),
  task(all(ran, has('const\\s+int\\s+employeeId\\s*;'), initList(['employeeId'], ['name'], ['salary']), prints(employeeOutput)), [
    'اجعل `employeeId` من النوع `const int`.',
    'لا تكتب `employeeId = id` داخل جسم المُنشئ.',
    'هيّئ الأعضاء بعد `:` بترتيب تعريفها.',
  ]),
  say('ممتاز.', 'proud'),
  next,
  ...ask('li-const-means'),
  ...ask('li-const-assign'),
  ...ask('li-const-read'),
  ...show(productIdStarter, true),
  say('إثبات الفهم: العضو `const int productId`، واسم المعامل `id`.\n\nاكتب المُنشئ بسطر التهيئة المناسب.'),
  task(all(ran, initList(['productId', 'id']), probe(productIdSolution, 'Product probe(9); cout << probe.productId;')), [
    'العضو الثابت لا يُسند إليه داخل الجسم.',
    'الصيغة: `: productId(id)`.',
  ]),
  say('صحيح.', 'proud'),
  learned('init-const'),
  next,
  say('**المشروع النهائي: سجلات مركز الصيانة.** التقييم من 100:\n\n- كتابة قائمة التهيئة: 25\n- تهيئة جميع الأعضاء: 20\n- ترتيب التهيئة: 20\n- استخدام `const`: 20\n- إنشاء الكائنات وعرضها: 15'),
  next,
  ...show(skeleton('Device'), true),
  say('ابنِ فئة `Device` فيها بالترتيب: `id` ثابت، و`name`، و`cost`. هيّئها كلها بالقائمة، ثم أنشئ ثلاثة أجهزة واعرضها:\n\n' + screen(devicesOutput)),
  task(all(ran, has('class\\s+Device\\b'), has('const\\s+int\\s+id\\s*;\\s*string\\s+name\\s*;\\s*double\\s+cost\\s*;'), initList(['id'], ['name'], ['cost']),
    lacks('\\b(?:id|name|cost)\\s*=(?!=)'), prints(devicesOutput)), [
    'ابدأ بالأعضاء الثلاثة تحت `private` بالترتيب المطلوب.',
    'المُنشئ: `Device(int i, string n, double c) : ...`.',
    'دالة `display` تطبع العناوين الثلاثة حرفياً.',
    'بين كل جهازين اطبع عشر شرطات.',
  ]),
  say('مشروعك يعمل. 🎉\n\nبقي **اختبار الإتقان**: ثلاثة أسئلة.', 'proud'),
  next,
  ...ask('li-final-where'),
  ...ask('li-final-order'),
  ...ask('li-final-const'),
  say('أتقنت قائمة التهيئة: تكتبها، وتعرف ترتيبها، وتهيّئ بها العضو الثابت.', 'proud'),
  { celebrate: { level: 'high' } },
  { award_stars: { count: 3 } },
  learned('init-list-project'),
  next,
  { complete_challenge: true },
];

const scenes: Scene[] = [
  { id: 'li-syntax', title: 'تهيئة الأعضاء مباشرة', steps: scene1, next: 'li-order' },
  { id: 'li-order', title: 'ترتيب التهيئة', steps: scene2, next: 'li-const' },
  { id: 'li-const', title: 'رقم لا يتغير', checkpoint: true, goal: 'فئة بعضو ثابت تُهيّأ كل أعضائها بقائمة التهيئة.', steps: scene3 },
];

export const initListsChallenge: Challenge = {
  id: 'init-lists',
  number: 20,
  title: 'قائمة تهيئة الأعضاء',
  shortTitle: 'قائمة التهيئة',
  description: 'تهيئة أعضاء الفئة لحظة إنشائها.',
  learn: 'تهيّئ الأعضاء بقائمة التهيئة، وتفهم ترتيبها، وتهيّئ العضو الثابت.',
  duration: '٣٠–٤٠ دقيقة',
  icon: 'box',
  starterCode: assigning,
  scenes,
};
