import type { Challenge, Scene, SceneStep } from '../../../types/scene';
import { all, ask, block, has, mark, next, prints, ran, run, say, show, task } from './scriptedSteps';

const HEAD = `#include <iostream>
#include <string>
using namespace std;
`;
const indent = (body: string) => body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n');
const file = (types: string, body: string) => `${HEAD}
${types}

int main() {
${indent(body)}

    return 0;
}
`;
const FIELDS = `private:
    string device;
    string status;`;
const DEFAULT = `    MaintenanceRequest() {
        device = "Not assigned";
        status = "New";
    }`;
const PARAMS = `    MaintenanceRequest(string d, string s) {
        device = d;
        status = s;
    }`;
const DISPLAY = `    void display() {
        cout << "Device: " << device << endl;
        cout << "Status: " << status << endl;
    }`;
const classWith = (...members: string[]) => `class MaintenanceRequest {
${FIELDS}

public:
${members.join('\n\n')}
};`;

const compileError = { type: 'has_compile_error' } as const;
const shows = (pattern: string) => ({ type: 'output_matches_regex' as const, pattern });
const screen = (text: string) => `\`\`\`\n${text}\n\`\`\``;
const learned = (id: string): SceneStep => ({ mark_concept_learned: { concept_id: id } });

/** مُنشئ دون معاملات، ومُنشئ بمعاملين. */
const hasDefault = has('\\bMaintenanceRequest\\s*\\(\\s*\\)\\s*(?::[^{};]*)?\\{');
const hasParams = has('\\bMaintenanceRequest\\s*\\(\\s*(?:const\\s+)?string\\s*&?\\s*\\w+\\s*,\\s*(?:const\\s+)?string\\s*&?\\s*\\w+\\s*\\)');
const defaultObject = has('\\bMaintenanceRequest\\s+\\w+\\s*(?:\\{\\s*\\}\\s*)?[;,]');

// ---------- المشهد 1 ----------
const prepareCode = file(classWith(`    void prepare() {
        device = "Not assigned";
        status = "New";
    }`, DISPLAY), `MaintenanceRequest request;

request.prepare();
request.display();`);
const defaultCode = file(classWith(DEFAULT, DISPLAY), `MaintenanceRequest request;

request.display();`);
const twoCreated = `MaintenanceRequest first;

cout << "First created" << endl;

MaintenanceRequest second;

cout << "Second created" << endl;`;
const orderCode = file(classWith(DEFAULT, DISPLAY), twoCreated);
const tracedCode = file(classWith(DEFAULT.replace('status = "New";', 'status = "New";\n        cout << "Constructor runs" << endl;'), DISPLAY), twoCreated);
const noFieldsCode = file(`class MaintenanceRequest {
public:
${DEFAULT}
};`, 'MaintenanceRequest request;');
const proofStarter = file(classWith(DEFAULT, DISPLAY), '// أنشئ first و second ثم اعرض بيانات كل منهما');

// ---------- المشهد 2 ----------
const paramsCode = file(classWith(PARAMS, DISPLAY), `MaintenanceRequest first("Printer", "Waiting");

MaintenanceRequest second("Server", "In Progress");

first.display();

cout << "----------" << endl;

second.display();`);
const oneArgCode = file(classWith(PARAMS, DISPLAY), `MaintenanceRequest request("Laptop");

request.display();`);
const threeStarter = file(classWith(PARAMS, DISPLAY), '// أنشئ البلاغات الثلاثة ثم اعرضها');

// ---------- المشهد 3 ----------
const overloadCode = file(classWith(DEFAULT, PARAMS, DISPLAY), `MaintenanceRequest first;

MaintenanceRequest second("Printer", "Waiting");

MaintenanceRequest third("Server", "In Progress");

cout << "Request 1:" << endl;
first.display();

cout << "----------" << endl;

cout << "Request 2:" << endl;
second.display();

cout << "----------" << endl;

cout << "Request 3:" << endl;
third.display();`);
const overloadOutput = `Request 1:
Device: Not assigned
Status: New
----------
Request 2:
Device: Printer
Status: Waiting
----------
Request 3:
Device: Server
Status: In Progress`;
const duplicateCode = file(classWith(`    MaintenanceRequest() {
        device = "Not assigned";
    }`, `    MaintenanceRequest() {
        device = "Unknown";
        status = "New";
    }`, DISPLAY), `MaintenanceRequest first;
MaintenanceRequest second("Printer", "Waiting");

first.display();
second.display();`);
const blank = `${HEAD}
// عرّف الفئة MaintenanceRequest هنا

int main() {
    // أنشئ الطلبات واعرضها هنا

    return 0;
}
`;

const scene1: SceneStep[] = [
  ...show(prepareCode, false),
  say('شركة تسجل **بلاغات الصيانة**، وكل بلاغ فيه اسم جهاز وحالة.\n\nهنا أنشأنا الكائن، ثم جهّزناه بسطر ثانٍ:\n\n' + block('MaintenanceRequest request;\nrequest.prepare();'), 'welcome'),
  next,
  run,
  say('البرنامج يعمل. لكن لو نسينا `prepare` لبقي البلاغ بلا تجهيز.\n\nنريد أن تتم التهيئة **تلقائياً** لحظة إنشاء الكائن.'),
  next,
  ...show(defaultCode, false),
  mark('MaintenanceRequest() {'),
  say('هذا هو **المُنشئ** (Constructor)، دالة خاصة:\n\n- اسمها اسم الفئة نفسه.\n- ليس لها نوع إرجاع، ولا حتى `void`.\n- تعمل تلقائياً عند إنشاء الكائن.\n\nوالمُنشئ الذي لا يستقبل شيئاً يسمى **Default Constructor**.'),
  next,
  say('حذفنا `request.prepare()`.\n\nسطر `MaintenanceRequest request;` وحده ينشئ البلاغ ويجهّزه.'),
  next,
  run,
  next,
  ...show(orderCode, false),
  say('الآن ننشئ كائنين، ونطبع رسالة بعد كل إنشاء.\n\nتوقّع قبل أن تشغّل: متى يعمل المُنشئ؟ وكم مرة؟'),
  next,
  ...ask('ct-order'),
  ...ask('ct-times'),
  ...show(tracedCode, false),
  mark('cout << "Constructor runs" << endl;'),
  say('لنتأكد بأعيننا: أضفتُ مؤقتاً سطر طباعة داخل المُنشئ. راقب الترتيب.'),
  next,
  run,
  say('مع كل كائن جديد يعمل المُنشئ مرة، **لحظة إنشائه**، قبل السطر الذي يليه.', 'proud'),
  next,
  ...show(noFieldsCode, true),
  say('تحدي الخطأ: شغّل هذا البرنامج واقرأ رسالة المترجم.'),
  task(compileError, ['اضغط «تشغيل» كما هو.']),
  say('المُنشئ يهيئ `device` و`status`.\n\nأصلح الفئة ثم شغّل.', 'thinking'),
  task(all(ran, has('private\\s*:[\\s\\S]*\\bstring\\s+device\\b'), has('\\bstring\\s+(?:device\\s*,\\s*)?status\\b'), hasDefault), [
    'أين عرّفنا بيانات الكائن؟',
    'هل حُذف قسم `private`؟',
    'أضف `private:` ثم `string device;` و`string status;`.',
  ]),
  say('صحيح: لا يهيئ المُنشئ إلا متغيرات معرّفة في الفئة.', 'proud'),
  next,
  ...show(proofStarter, true),
  say('إثبات الفهم: أنشئ كائنين `first` و`second`، ثم اعرض بياناتهما.'),
  task(all(ran, has('\\bMaintenanceRequest\\s+first\\b'), has('\\bsecond\\b'), has('first\\s*\\.\\s*display\\s*\\('), has('second\\s*\\.\\s*display\\s*\\('),
    prints('Device: Not assigned\nStatus: New\nDevice: Not assigned\nStatus: New')), [
    'لا تحتاج إلى أي دالة تهيئة.',
    'أنشئ كل كائن بتعليمة: النوع ثم الاسم ثم `;`.',
    'استدعِ `display()` من كل كائن.',
  ]),
  ...ask('ct-why-auto'),
  learned('constructor-default'),
];

const scene2: SceneStep[] = [
  ...show(defaultCode, false),
  say('صار الموظف يعرف الجهاز عند التسجيل: `Printer` حالته `Waiting`، و`Server` حالته `In Progress`.\n\nلكن مُنشئنا يعطي **كل** البلاغات القيم نفسها.'),
  next,
  ...show(paramsCode, false),
  mark('MaintenanceRequest(string d, string s) {'),
  say('نجعل المُنشئ **يستقبل** بيانات (Parameterized Constructor):\n\n- `d` يستقبل اسم الجهاز.\n- `s` يستقبل الحالة.\n\nثم ينقلهما إلى `device` و`status`.'),
  next,
  mark('MaintenanceRequest first("Printer", "Waiting");'),
  say('عند هذا السطر تذهب `"Printer"` إلى `d`، و`"Waiting"` إلى `s`، ثم تُحفظ في متغيرات الكائن.'),
  next,
  run,
  say('تتبّع معي انتقال البيانات في السطر:\n\n' + block('MaintenanceRequest first("Printer", "Waiting");')),
  next,
  ...ask('ct-d'),
  ...ask('ct-s'),
  ...ask('ct-device'),
  ...ask('ct-status'),
  ...ask('ct-d-device'),
  ...show(oneArgCode, true),
  say('تحدي الخطأ: نريد بلاغاً لجهاز `Laptop` بحالة `Open`.\n\nشغّل أولاً واقرأ الرسالة.'),
  task(compileError, ['اضغط «تشغيل» كما هو.']),
  say('الآن أصلح سطر الإنشاء وشغّل.', 'thinking'),
  task(all(ran, has('\\brequest\\s*[({]\\s*"Laptop"\\s*,\\s*"Open"\\s*[)}]'), prints('Device: Laptop\nStatus: Open')), [
    'افتح تعريف المُنشئ.',
    'عدّ المعاملات بين القوسين.',
    'قارنها بالقيم التي مررتها.',
  ]),
  say('صحيح: معاملان، فقيمتان.', 'proud'),
  next,
  ...show(threeStarter, true),
  say('تحدٍّ عملي: أنشئ ثلاثة كائنات ثم اعرضها بالترتيب:\n\n' + screen('Router    New\nMonitor   Waiting\nKeyboard  Completed') + '\n\nالشرط: لا تعدّل `device` ولا `status` بعد الإنشاء. مرّر القيم إلى المُنشئ.'),
  task(all(ran, has('"Router"\\s*,\\s*"New"\\s*[)}]'), has('"Monitor"\\s*,\\s*"Waiting"\\s*[)}]'), has('"Keyboard"\\s*,\\s*"Completed"\\s*[)}]'), has('\\.\\s*display\\s*\\('),
    shows('Device: Router\\s+Status: New[\\s\\S]*Device: Monitor\\s+Status: Waiting[\\s\\S]*Device: Keyboard\\s+Status: Completed')), [
    'لكل جهاز كائن باسم مختلف.',
    'الترتيب داخل القوسين: الجهاز ثم الحالة.',
    'ثم استدعِ `display()` من كل كائن.',
  ]),
  say('أحسنت.', 'proud'),
  next,
  say('دون تشغيل، فسّر هذا السطر:\n\n' + block('MaintenanceRequest request("Camera", "Under Repair");')),
  next,
  ...ask('ct-when'),
  ...ask('ct-receives'),
  ...ask('ct-stored'),
  learned('constructor-params'),
];

const scene3: SceneStep[] = [
  ...show(paramsCode, false),
  say('هناك طريقتان: بلاغ لم يُحدد جهازه بعد، وبلاغ ببياناته.\n\nلكن مُنشئنا يطلب معاملين، فلم يعد `MaintenanceRequest request;` صالحاً.'),
  next,
  ...show(overloadCode, false),
  mark('MaintenanceRequest() {'),
  say('نضع **مُنشئين** في الفئة نفسها. هذا يسمى **Constructor Overloading**.\n\nالاسم واحد، ويختلفان في عدد المعاملات أو أنواعها.'),
  next,
  mark('MaintenanceRequest second("Printer", "Waiting");'),
  say('تختار C++ تلقائياً: دون قيم ← المُنشئ الأول. ومع نصّين ← المُنشئ الثاني.\n\nقبل التشغيل، حدد المُنشئ في كل حالة.'),
  next,
  ...ask('ct-pick-a'),
  ...ask('ct-pick-b'),
  ...ask('ct-pick-c'),
  say('شغّل البرنامج بنفسك، وتحقق من ظهور القيم الافتراضية في البلاغ الأول وحده.'),
  task(all(ran, prints(overloadOutput)), ['اضغط «تشغيل».']),
  say('صحيح.', 'proud'),
  next,
  ...show(duplicateCode, true),
  say('تحدي الخطأ: هنا مُنشئان. شغّل واقرأ الرسالة.'),
  task(compileError, ['اضغط «تشغيل» كما هو.']),
  say('أصلح الفئة: مُنشئ دون معاملات يهيئ الحقلين، وآخر يستقبل معاملين.', 'thinking'),
  task(all(ran, hasDefault, hasParams, prints('Device: Not assigned\nStatus: New\nDevice: Printer\nStatus: Waiting')), [
    'قارن ما بين القوسين في المُنشئين.',
    'هل يختلف عدد المعاملات أو أنواعها؟',
    'اجعل الثاني `MaintenanceRequest(string d, string s)`، وأعد للأول `status = "New";`.',
  ]),
  say('أحسنت. اختلاف ما داخل المُنشئ لا يميزه، بل معاملاته.', 'proud'),
  next,
  ...show(blank, true),
  say('مهمتك: النسخة الأولى من نظام البلاغات، **من الصفر**.\n\nالفئة فيها: الجهاز، والحالة، ومُنشئ دون معاملات، ومُنشئ بمعاملين، و`display` تطبع:\n\n' + screen('Device: ...\nStatus: ...') + '\n\nثم أنشئ واعرض أربعة بلاغات: واحداً دون بيانات، ثم `Printer` و`Router` و`Server`. اختر حالاتها بنفسك.'),
  task(all(ran, hasDefault, hasParams, defaultObject,
    shows('Device: Printer\\s+Status: \\S[\\s\\S]*Device: Router\\s+Status: \\S[\\s\\S]*Device: Server\\s+Status: \\S'),
    shows('(?:Device: [\\s\\S]*){4}')), [
    'ابدأ بالمتغيرين تحت `private`.',
    'اكتب المُنشئين و`display` تحت `public`.',
    'البلاغ الأول دون أقواس: `MaintenanceRequest a;`.',
    'اطبع العنوانين `Device: ` و`Status: ` حرفياً.',
  ]),
  say('الطريقتان تعملان، وC++ تختار المُنشئ.', 'proud'),
  next,
  ...ask('ct-delete-default'),
  learned('constructor-overload'),
  say('**الاختبار التطبيقي النهائي.** المعايير، 20 درجة لكل منها:\n\n1. المُنشئ دون معاملات.\n2. المُنشئ ذو المعاملات.\n3. فهم تعدد المُنشئات.\n4. إنشاء الكائنات بطريقة صحيحة.\n5. تفسير النتائج واكتشاف الأخطاء.'),
  next,
  ...show(blank, true),
  say('ابنِ من جديد برنامجاً صغيراً لطلبات الصيانة، دون الرجوع إلى السابق:\n\n1. طلب دون تحديد الجهاز.\n2. طلب ببيانات محددة.\n3. اعرض كل طلب بسطرَي `Device: ` و`Status: `.'),
  task(all(ran, hasDefault, hasParams, defaultObject, has('\\bMaintenanceRequest\\s+\\w+\\s*[({]\\s*"'), shows('(?:Device: [^\\n]*\\nStatus: [^\\n]*[\\s\\S]*){2}')), [
    'فئة فيها متغيران، ومُنشئان، ودالة عرض.',
    'في `main` استخدم الطريقتين.',
    'استدعِ دالة العرض من كل كائن.',
  ]),
  say('برنامجك يعمل. بقي سؤال التخرج: **دون تشغيل**، أي مُنشئ يعمل مع كل كائن؟\n\n' + block('MaintenanceRequest a;\nMaintenanceRequest b("Printer", "Waiting");\nMaintenanceRequest c("Router", "New");'), 'proud'),
  next,
  ...ask('ct-grad-a'),
  ...ask('ct-grad-b'),
  ...ask('ct-grad-c'),
  say('أتقنت المُنشئات: لا تكتبها فقط، بل تفسر أيّها يعمل ولماذا. 🎉', 'proud'),
  { celebrate: { level: 'high' } },
  { award_stars: { count: 3 } },
  learned('constructors-project'),
  next,
  { complete_challenge: true },
];

const scenes: Scene[] = [
  { id: 'ct-default', title: 'تهيئة البلاغ عند إنشائه', steps: scene1, next: 'ct-params' },
  { id: 'ct-params', title: 'بلاغ ببيانات محددة', steps: scene2, next: 'ct-overload' },
  { id: 'ct-overload', title: 'طريقتان لإنشاء البلاغ', checkpoint: true, goal: 'فئة بمُنشئين، وكائنات تُنشأ بالطريقتين.', steps: scene3 },
];

export const constructorsChallenge: Challenge = {
  id: 'constructors',
  number: 19,
  title: 'المُنشئات: كائنات ببيانات جاهزة',
  shortTitle: 'المُنشئات',
  description: 'الكائن يولد وبياناته جاهزة.',
  learn: 'تكتب مُنشئاً دون معاملات وآخر بمعاملات، وتفسر أيهما تختاره C++.',
  duration: '٣٥–٤٥ دقيقة',
  icon: 'box',
  starterCode: prepareCode,
  scenes,
};
