import type { Challenge, Scene, SceneStep } from '../../../types/scene';
import { all, ask, block, has, lacks, mark, next, prints, ran, say, show, task } from './scriptedSteps';

const HEAD = `#include <iostream>
#include <string>
using namespace std;
`;
const indent = (body: string) => body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n');
const main = (body: string) => `int main()
{
${indent(body)}

    return 0;
}
`;
const file = (types: string, body: string) => `${HEAD}
${types}

${main(body)}`;
/** خانة الكتابة: يعرضها المحرر خانةً مميزة، لا تعليقاً. */
const SLOT = '// اكتب سطرك هنا';

const compileError = { type: 'has_compile_error' } as const;
const shows = (pattern: string, flags?: string) => ({ type: 'output_matches_regex' as const, pattern, ...(flags ? { flags } : {}) });
const screen = (text: string) => `\`\`\`\n${text}\n\`\`\``;
const learned = (id: string): SceneStep => ({ mark_concept_learned: { concept_id: id } });

// ---------- المشهد 1 ----------
const structCode = `${HEAD}
struct ServiceRequest
{
    int number;
    string customer;
    string device;
    string problem;
    string status;
};

void printRequest(ServiceRequest request)
{
    cout << "Request: " << request.number << endl;
    cout << "Customer: " << request.customer << endl;
    cout << "Device: " << request.device << endl;
    cout << "Problem: " << request.problem << endl;
    cout << "Status: " << request.status << endl;
    cout << "--------------------" << endl;
}

void changeStatus(ServiceRequest& request, string newStatus)
{
    request.status = newStatus;
}

int main()
{
    ServiceRequest first;
    ServiceRequest second;

    first.number = 101;
    first.customer = "Ahmed";
    first.device = "Laptop";
    first.problem = "NoPower";
    first.status = "Received";

    second.number = 102;
    second.customer = "Mona";
    second.device = "Printer";
    second.problem = "PaperJam";
    second.status = "Received";

    changeStatus(first, "Completed");

    printRequest(first);
    printRequest(second);

    return 0;
}
`;
const structOutput = `Request: 101
Customer: Ahmed
Device: Laptop
Problem: NoPower
Status: Completed
--------------------
Request: 102
Customer: Mona
Device: Printer
Problem: PaperJam
Status: Received
--------------------`;

// ---------- المشهد 2 ----------
const FIELDS = ['int number;', 'string customer;', 'string device;', 'string problem;', 'string status;'];
const classOf = (name: string, ...fields: string[]) => `class ${name}
{
public:
${fields.map((field) => `    ${field}`).join('\n')}
};`;
const definedMain = 'cout << "ServiceRequest type is defined." << endl;';
const typeCode = file(classOf('ServiceRequest', ...FIELDS), definedMain);
const brokenFieldCode = file(classOf('ServiceRequest', ...FIELDS, 'string technician'), definedMain);

// ---------- المشهد 3 ----------
const fill201 = `request1.number = 201;
request1.customer = "Ali";
request1.device = "Laptop";
request1.problem = "NoPower";
request1.status = "Received";

request2.number = 202;
request2.customer = "Sara";
request2.device = "Printer";
request2.problem = "PaperJam";
request2.status = "Received";`;
const twoObjectsCode = file(classOf('ServiceRequest', ...FIELDS), `ServiceRequest request1;
ServiceRequest request2;

${fill201}

cout << request1.customer << endl;
cout << request2.customer << endl;`);
const fourStarter = file(classOf('ServiceRequest', ...FIELDS), SLOT);

// ---------- المشهد 4 ----------
const methodCode = `${HEAD}
class ServiceRequest
{
public:
    int number;
    string customer;
    string device;
    string status;

    void printDetails()
    {
        cout << "Request: " << number << endl;
        cout << "Customer: " << customer << endl;
        cout << "Device: " << device << endl;
        cout << "Status: " << status << endl;
    }
};

int main()
{
    ServiceRequest request1;

    request1.number = 301;
    request1.customer = "Ali";
    request1.device = "Laptop";
    request1.status = "Received";

    request1.printDetails();

    return 0;
}
`;
const methodOutput = `Request: 301
Customer: Ali
Device: Laptop
Status: Received`;

// ---------- المشهد 5 ----------
const changeSimple = `    void changeStatus(string newStatus)
    {
        if (newStatus == "Received" ||
            newStatus == "InProgress" ||
            newStatus == "Completed")
        {
            status = newStatus;
            cout << "Status updated." << endl;
        }
        else
        {
            cout << "Invalid status. Update rejected." << endl;
        }
    }`;
const privateCode = `${HEAD}
class ServiceRequest
{
private:
    int number;
    string customer;
    string device;
    string status;

public:

    void setDetails(int n, string c, string d)
    {
        number = n;
        customer = c;
        device = d;
        status = "Received";
    }

${changeSimple}

    void printDetails()
    {
        cout << "Request: " << number << endl;
        cout << "Customer: " << customer << endl;
        cout << "Device: " << device << endl;
        cout << "Status: " << status << endl;
    }
};

int main()
{
    ServiceRequest request1;

    request1.setDetails(401, "Ali", "Laptop");

    request1.changeStatus("InProgress");

    request1.changeStatus("Unknown");

    request1.printDetails();

    return 0;
}
`;
const privateOutput = `Status updated.
Invalid status. Update rejected.
Request: 401
Customer: Ali
Device: Laptop
Status: InProgress`;

// ---------- المشهد 6 ----------
const workshopClass = `class ServiceRequest
{
private:
    int number;
    string customer;
    string device;
    string problem;
    string status;

public:

    void setDetails(
        int n,
        string c,
        string d,
        string p)
    {
        number = n;
        customer = c;
        device = d;
        problem = p;
        status = "Received";
    }

    void changeStatus(string newStatus)
    {
        if (newStatus == "Received" ||
            newStatus == "InProgress" ||
            newStatus == "Completed")
        {
            status = newStatus;
            cout << "Request " << number
                 << ": Status updated." << endl;
        }
        else
        {
            cout << "Request " << number
                 << ": Invalid status." << endl;
        }
    }

    void printDetails()
    {
        cout << "Request number: " << number << endl;
        cout << "Customer: " << customer << endl;
        cout << "Device: " << device << endl;
        cout << "Problem: " << problem << endl;
        cout << "Status: " << status << endl;
        cout << "----------------------" << endl;
    }
};`;
const workshopCode = file(workshopClass, `ServiceRequest first;
ServiceRequest second;

first.setDetails(
    501,
    "Ahmed",
    "Laptop",
    "NoPower"
);

second.setDetails(
    502,
    "Mona",
    "Printer",
    "PaperJam"
);

first.changeStatus("InProgress");

first.changeStatus("Unknown");

second.changeStatus("Completed");

cout << "\\n--- Workshop Requests ---" << endl;

first.printDetails();
second.printDetails();`);
const workshopOutput = `Request 501: Status updated.
Request 501: Invalid status.
Request 502: Status updated.

--- Workshop Requests ---
Request number: 501
Customer: Ahmed
Device: Laptop
Problem: NoPower
Status: InProgress
----------------------
Request number: 502
Customer: Mona
Device: Printer
Problem: PaperJam
Status: Completed
----------------------`;
const independentCode = file(workshopClass, `ServiceRequest first;
ServiceRequest second;

first.setDetails(501, "Ahmed", "Laptop", "NoPower");
second.setDetails(502, "Mona", "Printer", "PaperJam");
first.changeStatus("Completed");

first.printDetails();
second.printDetails();`);
const emptyProject = `${HEAD}
${SLOT}

int main()
{
    ${SLOT}

    return 0;
}
`;

/** فحص النظام الذي يبنيه الطالب وحده: الحماية، والكائنان، والرفض، واستقلال البيانات. */
const builtSystem = (first: [number: string, customer: string], second: [number: string, customer: string], rejected: string) => all(
  ran,
  has('class\\s+ServiceRequest'),
  has('private\\s*:'),
  has('void\\s+setDetails\\s*\\('),
  has('void\\s+changeStatus\\s*\\('),
  has('void\\s+printDetails\\s*\\('),
  has('==\\s*"InProgress"'),
  has('==\\s*"Completed"'),
  has('=\\s*"Received"'),
  has(`changeStatus\\s*\\(\\s*"${rejected}"`),
  has('(?:\\.\\s*printDetails\\s*\\(\\s*\\)[\\s\\S]*){2}'),
  shows(`${first[0]}[\\s\\S]*${first[1]}[\\s\\S]*InProgress[\\s\\S]*${second[0]}[\\s\\S]*${second[1]}[\\s\\S]*Completed`),
);
const buildHints = [
  'ابدأ بتعريف الفئة وبياناتها.',
  'حدد البيانات التي ينبغي حمايتها، وضعها تحت `private`.',
  'أنشئ دالة عامة `setDetails` لتعيين بيانات الطلب الأولية، وفيها الحالة `Received`.',
  'أنشئ دالة `changeStatus` تتحقق من الحالة قبل حفظها.',
  'أنشئ كائنين من الفئة.',
  'اختبر كل كائن بصورة مستقلة: غيّر، ثم اعرض الاثنين بـ `printDetails`.',
];

const plan: Array<[id: string, title: string, goal: string, steps: SceneStep[]]> = [
  ['cl-scattered', 'عندما تصبح متابعة طلبات الصيانة صعبة', 'اكتشاف مشكلة تنظيم البيانات والعمليات عند التعامل مع طلبات متعددة.', [
    ...show(structCode, false),
    say('في ورشة صيانة أجهزة إلكترونية يستقبل الموظف طلبات إصلاح كل يوم. لكل طلب: **رقم**، و**اسم عميل**، و**نوع جهاز**، و**وصف عطل**، و**حالة إصلاح**.', 'welcome'),
    next,
    say('لدينا طلبان نريد حفظ بياناتهما. سنستخدم `struct` الذي تعلمته لتجميع بيانات كل طلب، ودالة خارجية لعرضها.\n\nجرّب البرنامج أولاً، ثم سنفحص طريقة تنظيمه. شغّله.'),
    task(all(ran, prints(structOutput)), ['اضغط «تشغيل» فقط.']),
    { set_editable: true },
    say('**افحص تنظيم البرنامج بيدك:**\n\n1. غيّر حالة الطلب الأول إلى `InProgress`.\n2. أضف طلباً ثالثاً لجهاز هاتف `Phone`.\n3. اطبع الطلبات الثلاثة.\n\nثم شغّل.'),
    task(all(ran, has('changeStatus\\s*\\(\\s*first\\s*,\\s*"InProgress"'), shows('Request: 101[\\s\\S]*Status: InProgress[\\s\\S]*Request: 102[\\s\\S]*Request: \\d+[\\s\\S]*Device: Phone')), [
      'حالة الطلب الأول تتغير في السطر الذي يستدعي `changeStatus`.',
      'الطلب الثالث يشبه الثاني: عرّفه، ثم املأ حقوله الخمسة، واجعل `device` يساوي `"Phone"`.',
      block('ServiceRequest third;\nthird.number = 103;\nthird.customer = "Omar";\nthird.device = "Phone";\nthird.problem = "BrokenScreen";\nthird.status = "Received";\n\nprintRequest(third);'),
    ]),
    say('الطلبات الثلاثة ظهرت. والآن ابحث: **أين عرّفنا بيانات الطلب؟**', 'proud'),
    mark('struct ServiceRequest'),
    next,
    say('وأين دالة **عرض** الطلب؟'),
    mark('void printRequest'),
    next,
    say('وأين دالة **تغيير الحالة**؟'),
    mark('void changeStatus'),
    next,
    say('**فكّر:** لماذا توجد بيانات الطلب في مكان، والعمليات التي تخص الطلب في مكان آخر؟\n\nلا تستعجل الإجابة. ابحث عن `ServiceRequest` في البرنامج، ثم اضغط «التالي».', 'thinking'),
    next,
    ...ask('cl-where-data'),
    ...ask('cl-where-print'),
    ...ask('cl-can-change'),
    ...ask('cl-is-broken'),
    ...ask('cl-what-parts'),
    say('البرنامج **صحيح** ويعمل. و`struct` ليس خطأ. الملاحظ فقط أننا نمرر بيانات الطلب إلى دوال منفصلة كي تنفذ عمليات **تخصه**.'),
    learned('oop-data-ops'),
    next,
  ]],
  ['cl-type', 'تصميم نوع يمثل طلب الصيانة نفسه', 'تعريف نوع برمجي بكلمة class يجمع ما يخص الطلب.', [
    ...show(typeCode, false),
    say('قررنا إعادة تنظيم التصميم: نريد أن يكون **تعريف طلب الصيانة** هو المكان الذي نحدد فيه بياناته والعمليات التي تخصه.', 'welcome'),
    next,
    say('في C++ ننشئ نوع بيانات خاصاً بنا بكلمة `class`. سننشئ نوعاً اسمه `ServiceRequest` يصف طلب الصيانة.\n\nنكتب الآن **تعريف النوع فقط**، ولم ننشئ طلباً فعلياً بعد. شغّل.'),
    task(all(ran, prints('ServiceRequest type is defined.')), ['اضغط «تشغيل» فقط.']),
    say(`${block('class ServiceRequest')}\n\nنعلن أننا نعرّف نوعاً جديداً اسمه \`ServiceRequest\`.`),
    mark('class ServiceRequest'),
    next,
    say(`${block('{\npublic:')}\n\n\`public\` تعني أن الأعضاء التالية يمكن الوصول إليها **من خارج** الفئة.`),
    mark('public:'),
    next,
    say('والحقول الخمسة هي **البيانات التي يتكون منها طلب الصيانة**.'),
    next,
    say(`${block('};')}\n\nينتهي تعريف الفئة بالفاصلة المنقوطة. انتبه، لا تنسها.\n\nوانتبه أيضاً: لم نعد نكتب \`struct\`، بل \`class\`.`),
    next,
    { set_editable: true },
    say('**أعد تصميم تعريف الطلب.** الورشة تريد أيضاً اسم الفني المسؤول:\n\n1. افتح تعريف `ServiceRequest`.\n2. أضف حقلاً باسم `technician`.\n3. اجعل نوعه `string`.\n4. شغّل.'),
    task(all(ran, has('class\\s+ServiceRequest[\\s\\S]*string\\s+technician\\s*;[\\s\\S]*\\}\\s*;')), [
      'الحقل يوضع داخل قوسي الفئة مع بقية الحقول.',
      'اكتب `string technician;`.',
    ]),
    say('صحيح.', 'proud'),
    next,
    ...show(brokenFieldCode, true),
    say('وهذا سطر كتبه زميلك. شغّل البرنامج، واكتشف **لماذا فشلت الترجمة**.', 'thinking'),
    task(compileError, ['اضغط «تشغيل» أولاً دون أن تغيّر شيئاً.']),
    say('المترجم رفض البرنامج. أصلحه ثم شغّل.'),
    task(all(ran, has('string\\s+technician\\s*;')), [
      'راجع نهاية تصريح `technician`.',
      'قارن السطر الجديد ببقية الحقول.',
      'أضف `;` في نهاية السطر.',
    ]),
    say('أحسنت.', 'proud'),
    next,
    ...ask('cl-what-created'),
    ...ask('cl-is-object'),
    ...ask('cl-why-one-place'),
    say('**إثبات الفهم:** أضف حقلاً جديداً باسم `receivedDate` من النوع `string` إلى الفئة، ثم شغّل.'),
    task(all(ran, has('class\\s+ServiceRequest[\\s\\S]*string\\s+receivedDate\\s*;[\\s\\S]*\\}\\s*;')), [
      'تاريخ الاستلام من بيانات الطلب، فأين تُكتب بيانات الطلب؟',
      'داخل الفئة: `string receivedDate;`.',
    ]),
    ...ask('cl-date-why'),
    learned('oop-class'),
  ]],
  ['cl-objects', 'تسجيل طلبين من النوع نفسه', 'إنشاء كائنات متعددة من فئة واحدة، لكل كائن بياناته.', [
    ...show(twoObjectsCode, false),
    say('بدأت الورشة تستقبل طلبات: **حاسوب** و**طابعة**. لا نريد إعادة كتابة تعريف الفئة لكل طلب.', 'welcome'),
    next,
    say('عندما نكتب **اسم النوع ثم اسماً جديداً**، ننشئ **كائناً** من هذا النوع. ويمكن إنشاء أكثر من كائن من الفئة نفسها.\n\nسننشئ طلبين ونضع في كل منهما بيانات مختلفة. شغّل.'),
    task(all(ran, prints('Ali\nSara')), ['اضغط «تشغيل» فقط.']),
    say(`${block('ServiceRequest request1;')}\n\nأنشأنا كائناً اسمه \`request1\`.`),
    mark('ServiceRequest request1;'),
    next,
    say(`${block('ServiceRequest request2;')}\n\nوكائناً **آخر** اسمه \`request2\`.`),
    mark('ServiceRequest request2;'),
    next,
    say(`${block('request1.customer = "Ali";')}\n\nالنقطة \`.\` تربط اسم الكائن بالعضو الذي نريده.\n\nوحين نكتب \`request2.customer = "Sara";\` نغيّر بيانات الكائن **الثاني**، لا الأول.`),
    next,
    { set_editable: true },
    say('**اكتشف استقلال البيانات:**\n\n1. غيّر اسم العميل في `request1` إلى `Omar`.\n2. أضف حقلاً `technician` إلى الفئة.\n3. فني الأول `Hassan`.\n4. فني الثاني `Nora`.\n5. اطبع العميل والفني لكل طلب هكذا:\n\n' + screen('Omar - Hassan\nSara - Nora')),
    task(all(ran, has('string\\s+technician\\s*;'), has('request1\\s*\\.\\s*technician\\s*=\\s*"Hassan"'), has('request2\\s*\\.\\s*technician\\s*=\\s*"Nora"'), has('<<\\s*request1\\s*\\.\\s*technician'), prints('Omar - Hassan\nSara - Nora')), [
      'الحقل الجديد يُضاف داخل الفئة مرة واحدة، ثم يأخذ كل كائن قيمته.',
      'بين الاسم والفني: `" - "` بمسافة قبل الشرطة وبعدها.',
      block('cout << request1.customer << " - " << request1.technician << endl;'),
    ]),
    say('صحيح. الفئة واحدة، ولكل كائن قيمه.', 'proud'),
    next,
    say('**تجربة خطأ.** اكتب داخل `main` هذا السطر، دون أن تُنشئ `request3`:\n\n' + block('request3.customer = "Khaled";') + '\n\nشغّل، واقرأ رسالة الخطأ.', 'thinking'),
    task(all(compileError, has('request3\\s*\\.\\s*customer')), ['اكتب السطر كما هو داخل `main`، ثم شغّل.']),
    ...ask('cl-name-enough'),
    say('أصلح البرنامج ليعود الناتج:\n\n' + screen('Omar - Hassan\nSara - Nora')),
    task(all(ran, prints('Omar - Hassan\nSara - Nora')), [
      'هل أعلنت عن `request3` قبل استخدامه؟',
      'راجع طريقة إنشاء `request1`.',
      'أنشئ الكائن باستخدام `ServiceRequest request3;` قبل السطر.',
    ]),
    say('أحسنت.', 'proud'),
    next,
    ...ask('cl-type-vs-object'),
    ...ask('cl-same-request'),
    ...ask('cl-why-dot'),
    ...show(fourStarter, true),
    say('**إثبات الفهم:** أنشئ **أربعة** طلبات من `ServiceRequest`، وأعط كل طلب رقماً مختلفاً، ثم اطبع الأرقام الأربعة، كل رقم في سطر.\n\nلن أعطيك أسطر الإنشاء.'),
    task(all(ran, has('(?:\\.\\s*number\\s*=[\\s\\S]*?){4}'), has('(?:<<\\s*\\w+\\s*\\.\\s*number[\\s\\S]*?){4}'), shows('^\\s*(\\d+)\\s+(?!\\1\\s)(\\d+)\\s+(?!(?:\\1|\\2)\\s)(\\d+)\\s+(?!(?:\\1|\\2|\\3)\\s*$)(\\d+)\\s*$')), [
      'كل طلب يحتاج إلى إنشاء، ثم رقم، ثم طباعة.',
      'النوع ثم اسم الكائن: `ServiceRequest a;`.',
      'للرقم: `a.number = 1;` وللطباعة: `cout << a.number << endl;`.',
    ]),
    say('أنشأت أربعة كائنات مستقلة من تعريف واحد.', 'proud'),
    learned('oop-object'),
    next,
  ]],
  ['cl-method', 'جعل طلب الصيانة ينفذ عملياته بنفسه', 'وضع دالة داخل الفئة واستدعاؤها من خلال الكائن.', [
    ...show(methodCode, false),
    say('كنا نطبع بيانات الطلب بتعليمات **خارج** تعريف الفئة. نريد أن تصبح عملية العرض جزءاً من تصميم `ServiceRequest` نفسه.', 'welcome'),
    next,
    say('نستطيع وضع دالة **داخل** الفئة فتصبح جزءاً منها. وعندما نريد عرض طلب معين نستدعيها **من خلال الكائن** الذي يمثله.\n\nشغّل.'),
    task(all(ran, prints(methodOutput)), ['اضغط «تشغيل» فقط.']),
    say('انظر إلى `printDetails`: لم نرسل إليها `number` ولا `customer`. لماذا؟', 'thinking'),
    mark('void printDetails()'),
    next,
    say('لأنها داخل `ServiceRequest`، فتتعامل مع أعضاء **الكائن الذي استدعاها**.'),
    next,
    say(`${block('request1.printDetails();')}\n\nنستدعي عرض البيانات التابع للكائن \`request1\`. ولو أنشأنا \`request2\` واستدعينا \`request2.printDetails();\` لعرضت بيانات \`request2\`.`),
    mark('request1.printDetails();'),
    next,
    { set_editable: true },
    say('**أضف تقريراً فنياً:**\n\n1. أضف حقلاً `problem` إلى الفئة.\n2. ضع فيه لـ `request1` وصفاً مختصراً للعطل.\n3. اطبعه داخل `printDetails` بعد كلمة `Problem: `.\n4. شغّل وتأكد من ظهوره.'),
    task(all(ran, has('string\\s+problem\\s*;'), has('request1\\s*\\.\\s*problem\\s*=\\s*"'), has('<<\\s*problem\\b'), shows('Problem: \\S+')), [
      'ثلاثة أماكن: التعريف في الفئة، والقيمة في `main`، والطباعة في الدالة.',
      'داخل الدالة لا تحتاج اسم الكائن.',
      block('cout << "Problem: " << problem << endl;'),
    ]),
    say('ظهر وصف العطل.', 'proud'),
    next,
    say('**تجربة خطأ مقصودة.** أضف داخل `main` هذا السطر:\n\n' + block('printDetails();') + '\n\nشغّل، وحاول تفسير السبب.', 'thinking'),
    task(all(compileError, has('(?:^|[;{}])\\s*printDetails\\s*\\(\\s*\\)\\s*;')), ['اكتب `printDetails();` وحدها داخل `main`، ثم شغّل.']),
    say('المترجم لا يعرف: تفاصيل **أي** طلب؟\n\nصحّح الاستدعاء ثم شغّل.'),
    task(all(ran, shows('Request: 301')), [
      'هل الدالة داخل الفئة أم خارجها؟',
      'هل تستطيع الدالة الوصول إلى `number` دون كائن؟',
      'استدعها من خلال اسم الكائن والنقطة والأقواس: `request1.printDetails();`.',
    ]),
    say('صحيح.', 'proud'),
    next,
    ...ask('cl-where-method'),
    ...ask('cl-method-name'),
    ...ask('cl-why-call'),
    ...ask('cl-send-number'),
    say('**إثبات الفهم:** أضف داخل الفئة دالة `printNumber` تطبع **رقم الطلب فقط**. ثم أنشئ كائناً ثانياً `request2` برقم مختلف، واستدعِ الدالة **لكل منهما**.'),
    task(all(ran, has('void\\s+printNumber\\s*\\(\\s*\\)'), has('ServiceRequest\\s+[^;]*request2'), has('request1\\s*\\.\\s*printNumber\\s*\\(\\s*\\)'), has('request2\\s*\\.\\s*printNumber\\s*\\(\\s*\\)')), [
      'الدالة تُكتب داخل الفئة بجانب `printDetails`.',
      block('void printNumber()\n{\n    cout << number << endl;\n}'),
      'ثم: `request2.number = 302;` و`request1.printNumber();` و`request2.printNumber();`.',
    ]),
    say('أحسنت: دالة واحدة، وكل كائن يطبع رقمه هو.', 'proud'),
    learned('oop-method'),
    next,
  ]],
  ['cl-private', 'لماذا لا نسمح بتغيير البيانات مباشرة؟', 'حماية بيانات الكائن بـ private والتحكم في تعديلها.', [
    ...show(privateCode, false),
    say('تمر الطلبات بثلاث حالات:\n\n- `Received`: استلمت الورشة الجهاز.\n- `InProgress`: بدأ الفني الإصلاح.\n- `Completed`: انتهى الإصلاح.', 'welcome'),
    next,
    say('لكن في تصميمنا السابق يستطيع أي جزء من البرنامج كتابة أي حالة:\n\n' + block('request1.status = "Finished";\nrequest1.status = "Unknown";') + '\n\nو`Unknown` ليست حالة معتمدة. نريد منع ذلك.', 'thinking'),
    next,
    say('ما تحت `public` يصل إليه أي جزء من البرنامج. نريد **حماية** الحالة، وألا تتغير إلا بدالة تتحقق منها:\n\n- `private` تمنع الوصول المباشر من خارج الفئة.\n- `public` تتيح الدوال التي نسمح باستخدامها.\n\nشغّل.'),
    task(all(ran, prints(privateOutput)), ['اضغط «تشغيل» فقط.']),
    say('البيانات تحت `private`: الوصول المباشر إليها ممنوع من خارج الفئة. لكننا لم نمنع استخدامها.'),
    mark('private:'),
    next,
    say('`changeStatus` تستقبل الحالة الجديدة وتفحصها: المعتمدة تحفظها، وغيرها ترفضه.\n\nنغيّر الحالة **من خلال الدالة**، ولا نستطيع تجاوز الفحص. هذا جوهر **التغليف**: إخفاء البيانات الداخلية وتوفير طريقة مضبوطة للتعامل معها.'),
    mark('void changeStatus'),
    next,
    { set_editable: true },
    say('**التجربة الأولى:** أضف داخل `main`:\n\n' + block('request1.status = "Completed";') + '\n\nحاول التشغيل، واقرأ رسالة المترجم.', 'thinking'),
    task(all(compileError, has('request1\\s*\\.\\s*status\\s*=')), ['اكتب السطر داخل `main`، ثم شغّل.']),
    say('رُفض السطر. ابحث عن مكان تعريف `status`، وحدد السبب.'),
    next,
    say('**التجربة الثانية:** احذف ذلك السطر، وضع مكانه **قبل** `printDetails`:\n\n' + block('request1.changeStatus("Completed");') + '\n\nثم شغّل، وقارن النتيجتين.'),
    task(all(ran, lacks('\\.\\s*status\\s*='), has('changeStatus\\s*\\(\\s*"Completed"'), shows('Status: Completed')), [
      'هل يمكن الوصول إلى أعضاء `private` من `main`؟',
      'استخدم الدالة العامة التي وضعناها لتغيير الحالة.',
      'السطر الجديد يأتي قبل `request1.printDetails();`.',
    ]),
    say('قُبل التغيير، لأنه مرّ من الباب الذي صممناه.', 'proud'),
    next,
    ...ask('cl-why-rejected'),
    ...ask('cl-can-still-change'),
    ...ask('cl-invalid-status'),
    ...ask('cl-private-public'),
    ...ask('cl-status-public'),
    ...ask('cl-method-private'),
    say('**إثبات الفهم:**\n\n1. أضف حقلاً `technician` تحت `private`.\n2. أضف دالة عامة `assignTechnician` تغيّر اسم الفني.\n3. اطبع الفني داخل `printDetails` بعد كلمة `Technician: `.\n4. عيّن الفني من `main` بالدالة، ثم شغّل.'),
    task(all(ran, has('private\\s*:(?:(?!public\\s*:)[\\s\\S])*string[^;(]*\\btechnician\\b'), has('void\\s+assignTechnician\\s*\\(\\s*string'), has('request1\\s*\\.\\s*assignTechnician\\s*\\(\\s*"'), shows('Technician: \\S+')), [
      'الحقل فوق `public:`، والدالة تحتها.',
      block('void assignTechnician(string name)\n{\n    technician = name;\n}'),
      'في `main`: `request1.assignTechnician("Hassan");` قبل `printDetails`.',
    ]),
    say('والآن أثبت الحماية: أضف داخل `main`\n\n' + block('request1.technician = "Nora";') + '\n\nوشغّل.'),
    task(all(compileError, has('request1\\s*\\.\\s*technician\\s*=')), ['اكتب السطر داخل `main`، ثم شغّل.']),
    say('رُفض. احذف السطر ثم شغّل.', 'proud'),
    task(all(ran, lacks('request1\\s*\\.\\s*technician\\s*='), shows('Technician: \\S+')), ['احذف سطر `request1.technician = ...` فقط.']),
    say('الدالة تعيّن الفني، والتعديل المباشر ممنوع. هذا هو التغليف.', 'proud'),
    learned('oop-encapsulation'),
    next,
  ]],
];

// المشهد 6: اختبار النظام
const project: Scene = {
  id: 'cl-project',
  title: 'اختبار نظام طلبات الصيانة قبل استخدامه',
  checkpoint: true,
  goal: 'بناء سجل طلبات صغير، والتحقق من استقلال الطلبات وصحة عملياتها.',
  steps: [
    ...show(workshopCode, false),
    say('أصبح لدينا تصميم لطلب الصيانة. لكن نجاح تجربة واحدة لا يعني أنه يعمل في جميع الحالات.\n\nسنختبر **طلبين**: نغيّر حالة الأول، ونرسل حالة غير معتمدة، ثم نعرض الاثنين. يجب أن يحتفظ كل طلب ببياناته. شغّل.', 'welcome'),
    task(all(ran, prints(workshopOutput)), ['اضغط «تشغيل» فقط.']),
    say('ادرس الناتج جيداً. في الخطوة التالية **سأخفي الكود**، وتبنيه أنت.'),
    next,
    ...show(emptyProject, true),
    say('**ابنِ نظاماً يسجل طلبين:**\n\n- لكل طلب رقم واسم عميل ونوع جهاز ووصف عطل وحالة.\n- لا تسمح بتعديل البيانات مباشرة من خارج الفئة.\n- كل طلب يبدأ بحالة `Received`.\n- اسمح بـ `InProgress` أو `Completed` أو `Received`، وارفض غيرها.\n- دالة تعرض جميع بيانات الطلب.\n- كائنان من الفئة نفسها.'),
    next,
    say('استخدم الأسماء: `ServiceRequest`، و`setDetails`، و`changeStatus`، و`printDetails`.\n\nالطلبان: `501 Ahmed Laptop NoPower` و`502 Mona Printer PaperJam`.\n\n| الاختبار | الإجراء | النتيجة المطلوبة |\n| --- | --- | --- |\n| 1 | إنشاء الأول | يبدأ بـ Received |\n| 2 | إنشاء الثاني | يحتفظ ببياناته |\n| 3 | تغيير حالة الأول | InProgress |\n| 4 | إرسال Unknown للأول | يرفض |\n| 5 | تغيير حالة الثاني | Completed |\n| 6 | عرض الطلبين | بيانات مستقلة |'),
    task(builtSystem(['501', 'Ahmed'], ['502', 'Mona'], 'Unknown'), buildHints),
    say('بنيت النظام وحدك. 🎉 والآن أخطاء متعمدة، واحداً بعد الآخر.', 'proud'),
    next,
    say('**الخطأ الأول:** أضف داخل `main`\n\n' + block('first.status = "Completed";') + '\n\nثم شغّل. لماذا لا يعمل؟', 'thinking'),
    task(all(compileError, has('first\\s*\\.\\s*status\\s*=')), ['اكتب السطر داخل `main` (استعمل اسم كائنك الأول `first`)، ثم شغّل.']),
    ...ask('cl-error-private'),
    say('**الخطأ الثاني:** استبدل ذلك السطر بهذا، ثم شغّل:\n\n' + block('first.changeStatus = "Completed";'), 'thinking'),
    task(all(compileError, has('first\\s*\\.\\s*changeStatus\\s*=')), ['غيّر السطر إلى `first.changeStatus = "Completed";` ثم شغّل.']),
    ...ask('cl-error-call'),
    say('صحّح السطر حتى يعمل البرنامج من جديد.'),
    task(all(ran, lacks('first\\s*\\.\\s*(?:status|changeStatus)\\s*=')), [
      'إنها دالة، فكيف نستدعي الدالة؟',
      'استخدم القوسين: `first.changeStatus("Completed");`.',
    ]),
    ...show(independentCode, false),
    say('**الخطأ الثالث** خطأ في الظن. انظر إلى `main`: غيّرنا حالة **الأول** فقط.\n\nتوقّع حالة الثاني، ثم شغّل.', 'thinking'),
    task(all(ran, shows('Ahmed[\\s\\S]*Status: Completed[\\s\\S]*Mona[\\s\\S]*Status: Received')), ['اضغط «تشغيل».']),
    ...ask('cl-second-changed'),
    ...ask('cl-why-one-class'),
    ...ask('cl-what-independent'),
    ...ask('cl-why-private'),
    ...ask('cl-why-inside'),
    ...ask('cl-class-enough'),
    ...show(emptyProject, true),
    say('**إثبات الفهم النهائي:** مشروع فارغ، دون رجوع إلى الكود السابق.\n\nالمهمة نفسها بطلبين جديدين: `601 Huda Tablet BrokenScreen` و`602 Samir Phone Battery`. الأول `InProgress`، ثم أرسل له `Done` فيُرفض. والثاني `Completed`. ثم اعرض الاثنين.'),
    task(builtSystem(['601', 'Huda'], ['602', 'Samir'], 'Done'), buildHints),
    say('البرنامج يعمل. لكن التشغيل وحده لا يكفي: **اشرح لي تصميمك.**', 'proud'),
    next,
    ...ask('cl-explain-type'),
    ...ask('cl-explain-object'),
    ...ask('cl-explain-call'),
    ...ask('cl-explain-protect'),
    ...ask('cl-explain-proof'),
    say('أتقنت الدرس: تعرّف فئة من الصفر، وتنشئ كائنات، وتضع دوالها داخلها، وتميز `public` من `private`، وتحمي البيانات وتتحقق منها، وتفسر استقلال الكائنات. 🌟', 'proud'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    learned('oop-project'),
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, goal, steps], index): Scene => ({ id, title, goal, steps, next: plan[index + 1]?.[0] ?? project.id })),
  project,
];

export const classesChallenge: Challenge = {
  id: 'classes',
  number: 17,
  title: 'تصميم الفئات والكائنات',
  shortTitle: 'class',
  description: 'نظام متابعة طلبات الصيانة في ورشة أجهزة إلكترونية.',
  learn: 'تعرّف فئة، وتنشئ منها كائنات، وتضع دوالها داخلها، وتحمي بياناتها.',
  duration: '٦٠–٧٥ دقيقة',
  icon: 'struct',
  starterCode: structCode,
  scenes,
};
