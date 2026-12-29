import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const indent = (body: string) => body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n');
const program = (body: string) => `#include <iostream>
#include <string>
using namespace std;

int main() {
${indent(body)}

    return 0;
}
`;
/** خانة الكتابة: يعرضها المحرر خانةً مميزة، لا تعليقاً. */
const SLOT = '// اكتب سطرك هنا';

// ---------- أدوات الفحص ----------
const ran: CheckCondition = { type: 'ran_without_error' };
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const shows = (pattern: string): CheckCondition => ({ type: 'output_matches_regex', pattern });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
/** يبدّل القيم في كود الطالب وفي الحل معاً، فلا ينجح من كتب الناتج بيده. */
const same = (referenceCode: string, ...cases: Array<Array<[from: string, to: string]>>): CheckCondition => ({
  type: 'mutate_and_run',
  referenceCode,
  tests: cases.map((replacements, index) => ({ input: '', hidden: index > 0, replacements: replacements.map(([from, to]) => ({ from, to })) })),
});
const tests = (...cases: Array<[input: string, expected: string]>): CheckCondition => ({
  type: 'custom_tests',
  tests: cases.map(([input, expected], index) => ({ input, expected, hidden: index > 0 })),
  // عناوين الطالب وتعليماته قد تكون كلمة واحدة: لا يُشترط عليه طول أمثلة الفحص.
  inputRules: { minTokens: 1 },
});

// ---------- خطوات المشهد ----------
const say = (text: string, emotion: Extract<SceneStep, { say: string }>['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (code: string, editable: boolean): SceneStep[] => [
  { set_code: { code, mode: 'typewriter' } },
  { set_editable: editable },
];
const run: SceneStep = { run: {} };
const task = (check: CheckCondition, hints: string[]): SceneStep => ({ wait_for: { event: 'run', check, hints, hint_after_sec: 35 } });
const ask = (...ids: string[]): SceneStep[] => ids.flatMap((id): SceneStep[] => [{ quick_check: { question_id: id } }, next]);
const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });
const block = (code: string, language = 'cpp') => `\`\`\`${language}\n${code}\n\`\`\``;
const screen = (text: string) => block(text, '');
const learned = (id: string): SceneStep => ({ mark_concept_learned: { concept_id: id } });

// ---------- المشهد 1 ----------
const phoneIntCode = program(`int phoneNumber = 501234567;

cout << phoneNumber;`);
const phoneTextCode = program(`string phoneNumber = "0501234567";

cout << phoneNumber;`);
const printRecord = `cout << productCount << endl;
cout << price << endl;
cout << phoneNumber << endl;
cout << productCode << endl;`;
const recordStarter = program(`${SLOT}

${printRecord}`);
const recordSolution = program(`int productCount = 25;
double price = 14.5;
string phoneNumber = "0501234567";
string productCode = "00482";

${printRecord}`);
const printShipment = `cout << invoiceNumber << endl;
cout << weight << endl;
cout << plate << endl;
cout << pieces << endl;
cout << postalCode << endl;`;
const shipmentStarter = program(`${SLOT}

${printShipment}`);
const shipmentSolution = program(`string invoiceNumber = "000917";
double weight = 2.75;
string plate = "KSA 4821";
int pieces = 340;
string postalCode = "00967";

${printShipment}`);

// ---------- المشهد 2 ----------
const shelfCode = program(`string shelfCode = "WH-2041";

cout << shelfCode;`);
const lengthStarter = program(`string shelfCode = "WH-2041";

cout << "Code: " << shelfCode << endl;
${SLOT}`);
const lengthSolution = program(`string shelfCode = "WH-2041";

cout << "Code: " << shelfCode << endl;
cout << "Length: " << shelfCode.length();`);
const acceptIf = (size: number) => `if (shelfCode.length() == ${size}) {
    cout << "Code accepted";
}
else {
    cout << "Incorrect code length";
}`;
const gateStarter = program(`string shelfCode = "WH-204";

${SLOT}`);
const gateSolution = program(`string shelfCode = "WH-204";\n\n${acceptIf(7)}`);
const postalStarter = program(`string shelfCode = "SA-12 345";

${SLOT}`);
const postalSolution = program(`string shelfCode = "SA-12 345";\n\n${acceptIf(9)}`);

// ---------- المشهد 3 ----------
const areaCode = program(`string deliveryCode = "N-4832";

cout << "Delivery area: " << deliveryCode[0];`);
const positionsCode = program(`string deliveryCode = "N-4832";

cout << deliveryCode[0] << endl;
cout << deliveryCode[2] << endl;
cout << deliveryCode[5] << endl;`);
const partsStarter = program(`string code = "PR-7058";

${SLOT}`);
const partsSolution = program(`string code = "PR-7058";

cout << code[0] << endl;
cout << code[2] << endl;
cout << code[3] << endl;
cout << code[6] << endl;`);
const shipStarter = program(`string code = "SHIP-92";

${SLOT}`);
const shipSolution = program(`string code = "SHIP-92";

cout << code[3] << endl;
cout << code[6] << endl;`);

// ---------- المشهد 4 ----------
const yearCode = program(`string invoiceCode = "INV-2026-0145";

string year = invoiceCode.substr(4, 4);

cout << "Invoice year: " << year;`);
const orderStarter = program(`string orderCode = "ORD-2025-0784";

${SLOT}`);
const orderSolution = program(`string orderCode = "ORD-2025-0784";

cout << orderCode.substr(9, 4);`);
const parcelStarter = program(`string parcelCode = "PK-2026-0418";

${SLOT}`);
const parcelSolution = program(`string parcelCode = "PK-2026-0418";

cout << parcelCode.substr(3, 4);`);
const shopStarter = program(`string shopCode = "SHOP-2024-19";

${SLOT}`);
const shopSolution = program(`string shopCode = "SHOP-2024-19";

cout << shopCode.substr(5, 4);`);

// ---------- المشهد 5 ----------
const search = (variable: string, word: string, found: string, missing: string) => `if (${variable}.find("${word}") != string::npos) {
    cout << "${found}";
}
else {
    cout << "${missing}";
}`;
const damageProgram = (message: string) => program(`string customerMessage = "${message}";

${search('customerMessage', 'damaged', 'Damage report detected', 'No damage keyword found')}`);
const delayedMessage = 'The delivery was delayed';
const delayStarter = program(`string customerMessage = "${delayedMessage}";

${SLOT}`);
const delaySolution = program(`string customerMessage = "${delayedMessage}";

${search('customerMessage', 'delayed', 'Delay report detected', 'No delay keyword found')}`);
const brokenMessage = 'The customer received a broken screen';
const brokenStarter = program(`string customerMessage = "${brokenMessage}";

${SLOT}`);
const brokenSolution = program(`string customerMessage = "${brokenMessage}";

${search('customerMessage', 'broken', 'Broken item report', 'No broken keyword found')}`);

// ---------- المشهد 6 ----------
const fixCode = program(`string productCode = "X-2048";

productCode[0] = 'E';

cout << productCode;`);
const fixStarter = program(`string productCode = "Y-5081";

${SLOT}

cout << productCode;`);
const fixSolution = program(`string productCode = "Y-5081";

productCode[0] = 'E';

cout << productCode;`);
const keepStarter = program(`string productCode = "E-4502";

${SLOT}

cout << productCode;`);
const keepSolution = program(`string productCode = "E-4502";

if (productCode[0] != 'E') {
    productCode[0] = 'E';
}

cout << productCode;`);
const zeroStarter = program(`string productCode = "E-2O48";

${SLOT}

cout << productCode;`);
const zeroSolution = program(`string productCode = "E-2O48";

productCode[3] = '0';

cout << productCode;`);

// ---------- المشهد 7 ----------
const noteCode = program(`string note = "Leave at reception";

note += " - Call before delivery";

cout << note;`);
const careStarter = program(`string deliveryNote = "Handle with care";

${SLOT}

cout << deliveryNote;`);
const careSolution = program(`string deliveryNote = "Handle with care";

deliveryNote += " - Keep upright";

cout << deliveryNote;`);
const arrivalSolution = program(`string deliveryNote = "Handle with care";

deliveryNote += " - Keep upright";
deliveryNote += " - Call on arrival";

cout << deliveryNote;`);
const threeStarter = program(`string deliveryNote = "Gate 2 - Floor 4 - Ask for Sami";

${SLOT}

cout << deliveryNote;`);
const threeSolution = program(`string deliveryNote = "Gate 2 - Floor 4 - Ask for Sami";

deliveryNote += " - Ring twice";

cout << deliveryNote;`);
const replaceStarter = program(`string status = "Waiting for driver";

${SLOT}

cout << status;`);
const replaceSolution = program(`string status = "Waiting for driver";

status = "Delivered";

cout << status;`);

// ---------- المشهد 8 ----------
const addressWord = program(`string address;

cout << "Enter delivery address: ";
cin >> address;

cout << "Saved address: " << address;`);
const addressLine = addressWord.replace('cin >> address;', 'getline(cin, address);');
const houseBroken = program(`int houseNumber;
string streetName;

cout << "House number: ";
cin >> houseNumber;

cout << "Street name: ";
getline(cin, streetName);

cout << streetName;`);
const houseFixed = houseBroken.replace('getline(cin, streetName);', 'getline(cin >> ws, streetName);');
const formStarter = program(`string recipient;
string street;
string instructions;

${SLOT}

cout << "To: " << recipient << endl;
cout << "Street: " << street << endl;
cout << "Note: " << instructions << endl;`);
const formCase = (a: string, b: string, c: string): [string, string] => [`${a}\n${b}\n${c}\n`, `To: ${a}\nStreet: ${b}\nNote: ${c}\n`];

// ---------- المشهد 9 ----------
const projectHead = `string trackingCode;
string deliveryNote;

cout << "Tracking code: ";
getline(cin, trackingCode);

cout << "Delivery instructions: ";
getline(cin, deliveryNote);`;
const projectStarter = program(`${projectHead}

${SLOT}`);
const lengthGate = `if (trackingCode.length() != 12) {
    cout << "Incorrect tracking code length";
}`;
const prefixGate = `else if (trackingCode.find("PK-") != 0) {
    cout << "Incorrect tracking code prefix";
}`;
const yearLines = `    string year = trackingCode.substr(3, 4);
    cout << "Shipment year: " << year << endl;`;
const alertLines = (word: string, alert: string) => `    if (deliveryNote.find("${word}") != string::npos) {
        deliveryNote += " - ${alert}";
    }
    cout << "Delivery instructions: " << deliveryNote << endl;`;
const headerLines = `    cout << "\\n--- Shipment Report ---" << endl;
    cout << "Tracking code: " << trackingCode << endl;`;
const stage = (...body: string[]) => program(`${projectHead}\n\n${body.join('\n')}`);
const stage1 = stage(lengthGate);
const stage2 = stage(lengthGate, prefixGate);
const stage3 = stage(lengthGate, prefixGate, `else {\n${yearLines}\n}`);
const stage4 = stage(lengthGate, prefixGate, `else {\n${yearLines}\n${alertLines('fragile', 'HANDLE WITH CARE')}\n}`);
const finalProgram = (word: string, alert: string) =>
  stage(lengthGate, prefixGate, `else {\n    string year = trackingCode.substr(3, 4);\n${headerLines}\n    cout << "Shipment year: " << year << endl;\n${alertLines(word, alert)}\n}`);

const PROMPTS = 'Tracking code: Delivery instructions: ';
const badLength = `${PROMPTS}Incorrect tracking code length\n`;
const badPrefix = `${PROMPTS}Incorrect tracking code prefix\n`;
const report = (code: string, note: string) =>
  `${PROMPTS}\n--- Shipment Report ---\nTracking code: ${code}\nShipment year: ${code.substr(3, 4)}\nDelivery instructions: ${note}\n`;
const input = (code: string, note = 'Leave at reception') => `${code}\n${note}\n`;
const FRAGILE = 'This box contains fragile glass';

const pickupStarter = program(`string pickupCode;
string pickupNote;

cout << "Pickup code: ";
getline(cin, pickupCode);

cout << "Pickup instructions: ";
getline(cin, pickupNote);

${SLOT}`);
const pickupSolution = program(`string pickupCode;
string pickupNote;

cout << "Pickup code: ";
getline(cin, pickupCode);

cout << "Pickup instructions: ";
getline(cin, pickupNote);

if (pickupCode.length() != 10) {
    cout << "Incorrect pickup code length";
}
else if (pickupCode.find("RT-") != 0) {
    cout << "Incorrect pickup code prefix";
}
else {
    string year = pickupCode.substr(3, 4);
    if (pickupNote.find("cold") != string::npos) {
        pickupNote += " - KEEP REFRIGERATED";
    }
    cout << "\\nPickup year: " << year << endl;
    cout << "Pickup instructions: " << pickupNote << endl;
}`);
const RT = 'Pickup code: Pickup instructions: ';
const pickup = (code: string, note: string) => `${RT}\nPickup year: ${code.substr(3, 4)}\nPickup instructions: ${note}\n`;

const plan: Array<[id: string, title: string, steps: SceneStep[]]> = [
  // المشهد 1: الفرق بين النص والرقم
  ['tx-phone', 'رقم الهاتف الذي اختفى منه الصفر', [
    ...show(phoneIntCode, false),
    say('موظف متجر يسجل هواتف العملاء.\n\nأدخل رقم عميل:\n\n' + screen('0501234567') + '\n\nسأشغّل البرنامج. راقب **أول رقم** في النتيجة.', 'welcome'),
    next,
    run,
    say('ظهر `501234567`. **اختفى الصفر الأول!**\n\nالموظف لم يخطئ. المشكلة أن المبرمج خزّن الرقم في `int`.', 'surprised'),
    next,
    say('`int` للأعداد التي **نحسب** بها: نجمعها ونطرحها. والعدد `0501` يساوي العدد `501`، فلا يبقى للصفر معنى.\n\nلكن رقم الهاتف لا نحسب به. نريده **كما كُتب تماماً**.\n\nلهذا نستخدم `string`، أي النص.'),
    next,
    ...show(phoneTextCode, false),
    mark('"0501234567"'),
    say('تغيّر شيئان:\n\n1. النوع صار `string`.\n2. الرقم صار بين علامتي اقتباس `"` و`"`.\n\nسأشغّله.'),
    next,
    run,
    say('ظهر `0501234567` كاملاً.\n\nليس كل ما يتكون من أرقام يجب أن يكون `int`:\n\n- العمر `25`: نحسب به، فهو `int`.\n- الهاتف: نحفظه كما هو، فهو `string`.', 'proud'),
    next,
    ...ask('tx-why-string', 'tx-sum-phones'),
    ...show(recordStarter, true),
    say('دورك. هذا سجل متجر:\n\n| المعلومة | القيمة | الاسم في الكود |\n| --- | --- | --- |\n| عدد المنتجات | 25 | `productCount` |\n| سعر المنتج | 14.5 | `price` |\n| رقم الهاتف | 0501234567 | `phoneNumber` |\n| رمز المنتج | 00482 | `productCode` |\n\nعرّف المتغيرات الأربعة في الخانة، واختر لكل واحد `int` أو `double` أو `string`. ثم اضغط «تشغيل».'),
    task(all(ran, has('\\bint\\s+productCount\\b'), has('\\bdouble\\s+price\\b'), has('\\bstring\\s+phoneNumber\\b'), has('\\bstring\\s+productCode\\b'),
      prints('25\n14.5\n0501234567\n00482')), [
      'اسأل نفسك عن كل قيمة: هل سأجري بها حساباً؟',
      'رقم الهاتف ورمز المنتج يجب أن يبقيا كما كُتبا، بأصفارهما.',
      'النص يكتب بين علامتي اقتباس، مثل: `string productCode = "00482";`.',
    ]),
    say('صحيح. اخترت النوع بحسب **ما ستفعله** بالقيمة.', 'proud'),
    next,
    ...ask('tx-zero-code', 'tx-id-number'),
    ...show(shipmentStarter, true),
    say('تحقق أخير بمعلومات جديدة. عرّفها كلها، ثم شغّل:\n\n| المعلومة | القيمة | الاسم |\n| --- | --- | --- |\n| رقم فاتورة | 000917 | `invoiceNumber` |\n| وزن شحنة | 2.75 | `weight` |\n| لوحة مركبة | KSA 4821 | `plate` |\n| قطع المخزون | 340 | `pieces` |\n| رمز بريدي | 00967 | `postalCode` |'),
    task(all(ran, has('\\bstring\\s+invoiceNumber\\b'), has('\\bdouble\\s+weight\\b'), has('\\bstring\\s+plate\\b'), has('\\bint\\s+pieces\\b'), has('\\bstring\\s+postalCode\\b'),
      prints('000917\n2.75\nKSA 4821\n340\n00967')), [
      'لا تجعل كل شيء نصاً: الوزن وعدد القطع نحسب بهما.',
      'رقم الفاتورة والرمز البريدي يبدآن بأصفار يجب أن تبقى.',
      'خمسة أسطر، كل سطر: النوع ثم الاسم ثم `=` ثم القيمة ثم `;`.',
    ]),
    say('ممتاز. ميّزت بين ما نحسبه وما نحفظه كما هو.', 'proud'),
    learned('text-vs-number'),
    next,
  ]],
  // المشهد 2: length()
  ['tx-length', 'ملصق الرف والرمز الناقص', [
    ...show(shelfCode, false),
    say('في المستودع، رمز كل رف **سبعة أحرف**، مثل `WH-2041`.\n\nأدخل موظف `WH-204`، ونقص حرف. أنت تراه بعينك، لكن البرنامج يحتاج إلى طريقة **يعدّ** بها.', 'welcome'),
    next,
    say('النص يعرف طوله. نكتب اسم المتغير، ثم نقطة، ثم `length()`:\n\n' + block('shelfCode.length()') + '\n\nفتعطينا **عدد الأحرف** كلها: الحروف والأرقام والشرطة.'),
    next,
    ...show(lengthStarter, true),
    say('دورك. السطر الأول يعرض الرمز. اكتب في الخانة سطراً يعرض:\n\n' + screen('Length: 7') + '\n\nاكتب `cout`، ثم ضع `<<` قبل كل قطعة:\n\n- الكلمة `"Length: "` بين علامتي اقتباس.\n- ثم `shelfCode.length()` بلا اقتباس.'),
    task(all(ran, has('\\bshelfCode\\s*\\.\\s*length\\s*\\(\\s*\\)'), same(lengthSolution, [], [['"WH-2041"', '"WH-20419"']])), [
      'نحتاج إلى الدالة التي تعيد عدد الأحرف.',
      'اسم المتغير، ثم نقطة، ثم `length` ثم قوسان `()`.',
      'اكتب `cout << "Length: " << shelfCode.length();`.',
    ]),
    say('ظهر `7`. لاحظ أن الشرطة `-` معدودة:\n\n| الحرف | W | H | - | 2 | 0 | 4 | 1 |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n| العدّ | 1 | 2 | 3 | 4 | 5 | 6 | 7 |', 'proud'),
    next,
    ...ask('tx-dash', 'tx-digits-or-chars', 'tx-predict-short', 'tx-predict-long'),
    ...show(gateStarter, true),
    say('الآن اجعل البرنامج يقرر وحده. الرمز هنا `WH-204`.\n\nاكتب شرطاً:\n\n- إذا كان الطول `7` يعرض `Code accepted`.\n- وإلا (`else`) يعرض `Incorrect code length`.\n\nللمقارنة استخدم `==` مع العدد `7`.'),
    task(all(ran, has('if\\s*\\([^)]*\\.\\s*length\\s*\\(\\s*\\)'), same(gateSolution, [], [['"WH-204"', '"WH-2041"']], [['"WH-204"', '"WH-20419"']])), [
      'نقارن نتيجة `length()` بالعدد 7.',
      'ابدأ هكذا: `if (shelfCode.length() == 7) {` ثم أغلق القوس بعد سطر القبول.',
      block(acceptIf(7)),
    ]),
    say('صحيح: رُفض الرمز الناقص.', 'proud'),
    next,
    ...ask('tx-why-check', 'tx-delete-char'),
    ...show(postalStarter, true),
    say('متطلب جديد: الرمز هنا **تسعة** أحرف، وفيه مسافة.\n\nاكتب الشرط نفسه، لكن بالطول المناسب. المسافة أيضاً حرف يُعدّ.'),
    task(all(ran, has('if\\s*\\([^)]*\\.\\s*length\\s*\\(\\s*\\)'), same(postalSolution, [], [['"SA-12 345"', '"SA-12345"']], [['"SA-12 345"', '"WH-2041"']])), [
      'لا تستخدم 7 هنا. ما الطول المطلوب الآن؟',
      'الشرط: `shelfCode.length() == 9`، ثم الرسالتان نفسهما.',
    ]),
    say('أحسنت. تعرف الآن ما تعدّه `length()` وكيف تستخدم النتيجة.', 'proud'),
    learned('text-length'),
    next,
  ]],
  // المشهد 3: []
  ['tx-index', 'قسم الشحن من أول حرف', [
    ...show(areaCode, false),
    say('شركة توصيل تحدد المنطقة من **الحرف الأول** في الرمز:\n\n- `N` الشمال\n- `S` الجنوب\n- `E` الشرق\n\nموظف الفرز يريد هذا الحرف وحده من `N-4832`.', 'welcome'),
    next,
    mark('deliveryCode[0]'),
    say('لكل حرف **موقع**، وأول موقع هو **صفر**:\n\n| الحرف | N | - | 4 | 8 | 3 | 2 |\n| --- | --- | --- | --- | --- | --- | --- |\n| الموقع | 0 | 1 | 2 | 3 | 4 | 5 |\n\nلنأخذ حرفاً نكتب اسم النص، ثم موقعه بين قوسين مربعين: `deliveryCode[0]`.'),
    next,
    run,
    say('ظهر الحرف `N` وحده.', 'proud'),
    next,
    ...show(positionsCode, false),
    say('تجربة أخرى. قبل أن أشغّل، ابحث في الجدول: ما الحرف في الموقع `2`؟ وفي الموقع `5`؟\n\n| الحرف | N | - | 4 | 8 | 3 | 2 |\n| --- | --- | --- | --- | --- | --- | --- |\n| الموقع | 0 | 1 | 2 | 3 | 4 | 5 |'),
    next,
    run,
    say('الموقع `2` فيه `4`، وهو الحرف **الثالث**.\n\nوالشرطة لها موقع أيضاً، فلا نقفز فوقها.'),
    next,
    ...show(partsStarter, true),
    say('دورك مع `PR-7058`. اعرض أربعة أشياء، كل واحد في سطر:\n\n1. الحرف الأول.\n2. الشرطة.\n3. أول رقم.\n4. آخر رقم.\n\nاكتب لكل واحد سطراً هكذا: `cout << code[ ] << endl;` وضع الموقع بين القوسين.'),
    task(all(ran, has('code\\s*\\[\\s*0\\s*\\]'), same(partsSolution, [], [['"PR-7058"', '"AB-1234"']])), [
      'عُدّ من صفر، حرفاً حرفاً، والشرطة معها.',
      'الحرف الأول في الموقع 0، والشرطة في الموقع 2.',
      'أول رقم في الموقع 3، وآخر رقم في الموقع 6.',
    ]),
    say('صحيح: `P` ثم `-` ثم `7` ثم `8`.', 'proud'),
    next,
    ...ask('tx-dash-position', 'tx-first-digit', 'tx-one-two', 'tx-last-index', 'tx-out-of-range'),
    ...show(shipStarter, true),
    say('تحقق أخير مع `SHIP-92`. اعرض الحرف `P`، ثم آخر حرف، كلٌّ في سطر.\n\nالمواقع هنا مختلفة، فعُدّ من جديد.'),
    task(all(ran, has('code\\s*\\['), same(shipSolution, [], [['"SHIP-92"', '"ABCD-17"']])), [
      'اكتب تحت كل حرف رقمه: S تحته 0، وH تحته 1.',
      '`P` في الموقع 3.',
      'النص سبعة أحرف، فآخر موقع فيه 6.',
    ]),
    say('أحسنت. تصل الآن إلى أي حرف بموقعه.', 'proud'),
    learned('text-index'),
    next,
  ]],
  // المشهد 4: substr()
  ['tx-substr', 'سنة الفاتورة', [
    ...show(yearCode, false),
    say('قسم المحاسبة يريد **السنة** من رقم الفاتورة:\n\n' + screen('INV-2026-0145') + '\n\nالقوس `[]` يعطي حرفاً واحداً، ونحن نريد أربعة متجاورة.', 'welcome'),
    next,
    mark('substr(4, 4)'),
    say('`substr` تقصّ جزءاً من النص. نعطيها رقمين:\n\n1. **من أين** تبدأ (الموقع).\n2. **كم حرفاً** تأخذ.\n\n| الحرف | I | N | V | - | 2 | 0 | 2 | 6 |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n| الموقع | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |\n\nالسنة تبدأ عند `4`، وطولها `4`: `substr(4, 4)`.'),
    next,
    run,
    say('ظهر `2026`.\n\nالرقم الثاني **عدد** الأحرف، وليس موقع النهاية. والنص الأصلي لم يتغير؛ أخذنا منه نسخة وحفظناها في `year`.'),
    next,
    ...ask('tx-substr-count', 'tx-substr-original'),
    ...show(orderStarter, true),
    say('دورك. من `ORD-2025-0784` اعرض **الرقم الأخير** فقط:\n\n' + screen('0784') + '\n\nقبل الكتابة حدد:\n\n1. موقع أول حرف تريده (عُدّ من صفر).\n2. كم حرفاً تريد.\n\nثم اكتب: `cout << orderCode.substr( , );`'),
    task(all(ran, has('orderCode\\s*\\.\\s*substr\\s*\\('), same(orderSolution, [], [['"ORD-2025-0784"', '"ABC-1111-5293"']])), [
      'حدد أول حرف من الجزء المطلوب: الصفر الذي بعد الشرطة الثانية.',
      'O تحته 0، وR تحته 1... تابع العدّ، ولا تنسَ الشرطتين.',
      'يبدأ من الموقع 9 وفيه أربعة أحرف: `substr(9, 4)`.',
    ]),
    say('صحيح: `0784`، والصفر في أوله بقي لأنه نص.', 'proud'),
    next,
    ...show(parcelStarter, true),
    say('الآن من `PK-2026-0418` اعرض **السنة** فقط.\n\nانتبه: البادئة هنا حرفان وشرطة، لا ثلاثة أحرف.'),
    task(all(ran, has('parcelCode\\s*\\.\\s*substr\\s*\\('), same(parcelSolution, [], [['"PK-2026-0418"', '"AB-1987-0001"']])), [
      'P في الموقع 0، وK في 1، والشرطة في 2.',
      'السنة تبدأ من الموقع 3 وفيها أربعة أحرف.',
    ]),
    say('ممتاز. تغيّر موضع البداية فتغيّر الرقم الأول.', 'proud'),
    next,
    ...ask('tx-substr-start-or-count', 'tx-substr-wrong-start'),
    ...show(shopStarter, true),
    say('تحقق أخير. من `SHOP-2024-19` اعرض السنة.'),
    task(all(ran, has('shopCode\\s*\\.\\s*substr\\s*\\('), same(shopSolution, [], [['"SHOP-2024-19"', '"CART-1999-77"']])), [
      'البادئة هنا أطول: أربعة أحرف ثم شرطة.',
      'ابدأ من الموقع 5 وخذ أربعة.',
    ]),
    say('أحسنت. تحدد البداية والعدد بنفسك.', 'proud'),
    learned('text-substr'),
    next,
  ]],
  // المشهد 5: find()
  ['tx-find', 'كلمة داخل بلاغ عميل', [
    ...show(damageProgram('The package arrived damaged'), false),
    say('متجر إلكتروني تصله بلاغات. كل بلاغ فيه كلمة `damaged` (تالف) يذهب إلى قسم خاص.\n\nلا نقارن الرسالة كلها؛ نريد أن **نبحث داخلها**.', 'welcome'),
    next,
    mark('customerMessage.find("damaged")'),
    say('`find` تبحث عن كلمة داخل النص:\n\n' + block('customerMessage.find("damaged")') + '\n\n- إذا وجدتها أعطتنا **موقع** بدايتها.\n- وإذا لم تجدها أعطتنا علامة خاصة اسمها `string::npos`، ومعناها «غير موجود».'),
    next,
    say('لذلك نسأل:\n\n' + block('if (customerMessage.find("damaged") != string::npos)') + '\n\n`!=` معناها «لا يساوي». أي: **إذا لم تكن النتيجة «غير موجود»**، فالكلمة موجودة.'),
    next,
    run,
    say('ظهر `Damage report detected`، فالكلمة موجودة.\n\nالآن دورك في التجربة: غيّر في الرسالة كلمة `damaged` إلى `safely`، ثم شغّل.'),
    { set_editable: true },
    task(all(ran, has('customerMessage\\s*=\\s*"[^"]*safely[^"]*"'), prints('No damage keyword found')), [
      'غيّر الكلمة التي في **الرسالة** بين علامتي الاقتباس فقط.',
      'لا تغيّر الكلمة التي داخل `find`.',
    ]),
    say('ظهر `No damage keyword found`. لم تجد `find` الكلمة، فذهب البرنامج إلى `else`.', 'proud'),
    next,
    ...ask('tx-find-part', 'tx-npos'),
    ...show(delayStarter, true),
    say('دورك. قسم التأخير يبحث عن `delayed`.\n\nاكتب شرطاً مثل الذي رأيته:\n\n- إذا وُجدت الكلمة يعرض `Delay report detected`.\n- وإلا يعرض `No delay keyword found`.'),
    task(all(ran, has('find\\s*\\(\\s*"delayed"\\s*\\)'), has('npos'), same(delaySolution, [],
      [[`"${delayedMessage}"`, '"My order was delayed for two days"']], [[`"${delayedMessage}"`, '"The item arrived today"']])), [
      'ابدأ بـ `if (customerMessage.find("delayed") != string::npos) {`.',
      'داخل القوسين الأولين رسالة الوجود، وبعد `else` رسالة عدم الوجود.',
      block(search('customerMessage', 'delayed', 'Delay report detected', 'No delay keyword found')),
    ]),
    say('صحيح. وبحثك يجد الكلمة حتى لو كانت في **وسط** الرسالة.', 'proud'),
    next,
    ...ask('tx-find-case', 'tx-find-place'),
    ...show(brokenStarter, true),
    say('تحقق أخير برسالة جديدة. ابحث عن `broken`:\n\n- إذا وُجدت: `Broken item report`\n- وإلا: `No broken keyword found`'),
    task(all(ran, has('find\\s*\\(\\s*"broken"\\s*\\)'), has('npos'), same(brokenSolution, [],
      [[`"${brokenMessage}"`, '"Nothing is Broken here"']], [[`"${brokenMessage}"`, '"A broken box"']])), [
      'الشكل نفسه، بكلمة ورسالتين جديدتين.',
      block(search('customerMessage', 'broken', 'Broken item report', 'No broken keyword found')),
    ]),
    say('أحسنت. `find` تبحث فقط، ولا تغيّر الرسالة.', 'proud'),
    learned('text-find'),
    next,
  ]],
  // المشهد 6: تعديل حرف
  ['tx-update', 'تصحيح حرف في رمز', [
    ...show(fixCode, false),
    say('في مستودع أجهزة، رمز القسم يبدأ بالحرف `E`.\n\nكتب موظف `X-2048`. الأرقام صحيحة، والحرف الأول فقط خطأ.', 'welcome'),
    next,
    mark("productCode[0] = 'E';"),
    say('القوس `[]` لا يقرأ الحرف فقط، بل **يغيّره** أيضاً:\n\n' + block("productCode[0] = 'E';") + '\n\nانتبه للعلامة:\n\n- حرف واحد: اقتباس **مفرد** `\'E\'`.\n- نص كامل: اقتباس **مزدوج** `"E-2048"`.'),
    next,
    run,
    say('ظهر `E-2048`. تغيّر الحرف الأول وحده، وبقية الرمز كما هي.'),
    next,
    ...ask('tx-which-char', 'tx-quote'),
    ...show(fixStarter, true),
    say('دورك. الرمز هنا `Y-5081`. صحّح حرفه الأول إلى `E` في الخانة.\n\nلا تكتب الرمز كله من جديد.'),
    task(all(ran, has("productCode\\s*\\[\\s*0\\s*\\]\\s*=\\s*'E'"), same(fixSolution, [], [['"Y-5081"', '"Z-3104"']])), [
      'ما موقع الحرف الأول؟',
      'اسم المتغير، ثم `[0]`، ثم `=`، ثم الحرف باقتباس مفرد.',
      "اكتب `productCode[0] = 'E';`.",
    ]),
    say('صحيح.', 'proud'),
    next,
    ...show(keepStarter, true),
    say("هذا الرمز `E-4502` **صحيح** أصلاً. اكتب كوداً يغيّر الحرف الأول **فقط إذا كان خطأ**:\n\n- إذا كان `productCode[0]` لا يساوي `'E'`.\n- فاجعله `'E'`."),
    task(all(ran, has('if\\s*\\(\\s*productCode\\s*\\[\\s*0\\s*\\]'), same(keepSolution, [], [['"E-4502"', '"X-4502"']])), [
      '«لا يساوي» تُكتب `!=`.',
      "ابدأ بـ `if (productCode[0] != 'E') {`.",
      block("if (productCode[0] != 'E') {\n    productCode[0] = 'E';\n}"),
    ]),
    say('ممتاز. برنامجك يصحح الخطأ، ولا يلمس الصحيح.', 'proud'),
    next,
    ...ask('tx-others-change', 'tx-wrong-index'),
    ...show(zeroStarter, true),
    say("تحقق أخير. في `E-2O48` كتب الموظف الحرف `O` مكان الرقم `0`.\n\nاعثر على **موقعه**، وصحّحه إلى `'0'`."),
    task(all(ran, has("productCode\\s*\\[\\s*3\\s*\\]\\s*=\\s*'0'"), prints('E-2048')), [
      'هذه المرة ليس الحرف الأول. عُدّ من صفر.',
      'E في 0، والشرطة في 1، و2 في 2.',
      "اكتب `productCode[3] = '0';`.",
    ]),
    say('أحسنت. غيّرت الحرف المطلوب وحده، في موقعه.', 'proud'),
    learned('text-update'),
    next,
  ]],
  // المشهد 7: +=
  ['tx-append', 'تعليمات جديدة على ملاحظة التوصيل', [
    ...show(noteCode, false),
    say('عميل كتب في ملاحظة التوصيل:\n\n' + screen('Leave at reception') + '\n\nثم طلب شيئاً إضافياً: `Call before delivery`.\n\nنريد **الاثنين** معاً.', 'welcome'),
    next,
    mark('note += " - Call before delivery";'),
    say('`+=` تضيف نصاً إلى **نهاية** النص الموجود:\n\n' + block('note += " - Call before delivery";') + '\n\nبدأنا النص الجديد بمسافة وشرطة ومسافة، حتى لا يلتصق بالقديم.'),
    next,
    run,
    say('ظهر القديم ثم الجديد.\n\nقارن:\n\n- `note = "..."` **تستبدل** القديم.\n- `note += "..."` **تضيف** بعده.'),
    next,
    ...ask('tx-equal-vs-plus', 'tx-space'),
    ...show(careStarter, true),
    say('دورك. أضف `Keep upright` إلى الملاحظة، حتى يظهر:\n\n' + screen('Handle with care - Keep upright')),
    task(all(ran, has('deliveryNote\\s*\\+='), prints('Handle with care - Keep upright')), [
      'نريد المحافظة على النص القديم.',
      'اسم المتغير ثم `+=` ثم النص الجديد بين علامتي اقتباس.',
      'اكتب `deliveryNote += " - Keep upright";`.',
    ]),
    say('صحيح.\n\nالآن أضف تعليمات **ثالثة** `Call on arrival` في سطر جديد تحت سطرك، ثم شغّل.', 'proud'),
    task(all(ran, has('(?:\\+=[\\s\\S]*?){2}cout'), prints('Handle with care - Keep upright - Call on arrival')), [
      'لا تحذف سطرك الأول.',
      'أضف تحته `deliveryNote += " - Call on arrival";`.',
    ]),
    say('ممتاز. تستطيع استخدام `+=` أكثر من مرة.', 'proud'),
    next,
    ...ask('tx-append-twice', 'tx-append-where'),
    ...show(threeStarter, true),
    say('ملاحظة فيها ثلاثة أجزاء. أضف إليها `Ring twice` دون أن تفقد شيئاً، بالفاصل نفسه ` - `.'),
    task(all(ran, has('deliveryNote\\s*\\+='), same(threeSolution, [], [['Ask for Sami', 'Ask for Huda']])), [
      'إضافة لا استبدال.',
      'لا تنسَ المسافة والشرطة داخل النص الجديد.',
    ]),
    say('صحيح.', 'proud'),
    next,
    ...show(replaceStarter, true),
    say('والآن العكس. حالة الشحنة `Waiting for driver`، وقد سُلّمت.\n\nالمطلوب أن تصبح `Delivered` **وحدها**. هل تضيف أم تستبدل؟'),
    task(all(ran, has('status\\s*=(?!=)\\s*"Delivered"\\s*;\\s*cout'), prints('Delivered')), [
      'الحالة القديمة لم تعد صحيحة، فلا نحتفظ بها.',
      'استخدم `=` وليس `+=`.',
    ]),
    say('أحسنت. تعرف متى **تضيف** ومتى **تستبدل**.', 'proud'),
    learned('text-append'),
    next,
  ]],
  // المشهد 8: getline
  ['tx-getline', 'العنوان الذي فُقد نصفه', [
    ...show(addressWord, false),
    say('متجر يطلب عنوان التوصيل.\n\nشغّل البرنامج، واكتب هذا العنوان ثم اضغط Enter:\n\n' + screen('14 King Street, Apartment 3') + '\n\nثم انظر: ماذا حفظ البرنامج؟', 'thinking'),
    task(all(ran, shows('^Enter delivery address:\\s*Saved address: \\S+\\s*$')), ['اضغط «تشغيل»، واكتب العنوان كاملاً في سطر واحد ثم Enter.']),
    say('انظر إلى **النتيجة**: حُفظ `14` فقط!\n\nلأن `cin >>` تقرأ **كلمة واحدة**، وتتوقف عند أول مسافة.', 'surprised'),
    next,
    say('لقراءة **السطر كله** حتى Enter نستخدم `getline`، وقد مرّت بك في درس الإدخال:\n\n' + block('getline(cin, address);') + '\n\n- `cin`: من أين نقرأ (لوحة المفاتيح).\n- `address`: أين نحفظ.'),
    next,
    { set_editable: true },
    say('دورك. استبدل سطر `cin >> address;` بسطر `getline`، ثم شغّل واكتب العنوان نفسه.'),
    task(all(ran, has('getline\\s*\\(\\s*cin\\s*,\\s*address\\s*\\)\\s*;'), tests(
      ['14 King Street, Apartment 3\n', 'Enter delivery address: Saved address: 14 King Street, Apartment 3\n'],
      ['Building 12, Floor 3\n', 'Enter delivery address: Saved address: Building 12, Floor 3\n'],
    )), [
      'العنوان فيه عدة كلمات ومسافات.',
      'المصدر أولاً ثم المتغير.',
      'اكتب `getline(cin, address);`.',
    ]),
    say('وصل العنوان كاملاً.\n\nجرّب على مهلك: `Maha Hassan` أو `Leave the package at reception`. المسافات لم تعد توقف القراءة.', 'proud'),
    next,
    ...ask('tx-cin-one-word', 'tx-when-cin', 'tx-when-getline'),
    ...show(houseBroken, false),
    say('اختبار مرتبط بما تعلمته: البرنامج يقرأ رقم البيت بـ `cin >>`، ثم اسم الشارع بـ `getline`.\n\nشغّله، واكتب `14` ثم Enter. هل انتظر اسم الشارع؟', 'thinking'),
    task(all(ran, shows('^House number:\\s*Street name:\\s*$')), ['اكتب `14` فقط ثم Enter، وراقب ما يحدث.']),
    say('لم ينتظر!\n\nضغطة Enter بعد `14` بقيت في الانتظار، فقرأتها `getline` وظنتها سطراً فارغاً.\n\nالحل الذي تعرفه: `ws` تتجاوز هذا الفراغ قبل القراءة.'),
    next,
    { set_editable: true },
    say('أصلح سطر `getline` باستخدام `ws`، ثم شغّل وأدخل `14` ثم `King Street`.'),
    task(all(ran, has('getline\\s*\\(\\s*cin\\s*>>\\s*ws\\s*,\\s*streetName\\s*\\)'), tests(
      ['14\nKing Street\n', 'House number: Street name: King Street\n'],
      ['7\nPalm Road East\n', 'House number: Street name: Palm Road East\n'],
    )), [
      'التغيير داخل قوسي `getline` فقط.',
      'ضع `>> ws` بعد `cin` مباشرة.',
      'اكتب `getline(cin >> ws, streetName);`.',
    ]),
    say('صحيح.', 'proud'),
    next,
    ...ask('tx-after-cin'),
    ...show(formStarter, true),
    say('تحقق أخير: نموذج توصيل فيه اسم المستلم والشارع والتعليمات، وكلها قد تكون **عدة كلمات**.\n\nاقرأ الثلاثة في الخانة بهذا الترتيب: `recipient` ثم `street` ثم `instructions`، بلا أسئلة على الشاشة.'),
    task(all(ran, has('getline[\\s\\S]*getline[\\s\\S]*getline'), tests(
      formCase('Maha Hassan', 'Building 12, Floor 3', 'Leave the package at reception'),
      formCase('Omar', 'King Street', 'Call'),
    )), [
      'كل حقل قد يحتوي على مسافات، فأي طريقة تناسبه؟',
      'ثلاثة أسطر `getline`، سطر لكل متغير.',
      block('getline(cin, recipient);\ngetline(cin, street);\ngetline(cin, instructions);'),
    ]),
    say('أحسنت. وصلت كل قيمة كاملة.', 'proud'),
    learned('text-getline'),
    next,
  ]],
];

// المشهد 9: المشروع
const project: Scene = {
  id: 'tx-project',
  title: 'المشروع الختامي: تجهيز بيانات الشحنة',
  checkpoint: true,
  goal: 'برنامج يفحص رمز الشحنة، ويستخرج سنتها، ويضيف تنبيهاً إلى التعليمات عند الحاجة، ثم يطبع تقريراً.',
  steps: [
    ...show(projectStarter, true),
    say('شركة توصيل تجهّز الشحنات قبل تسليمها للسائق.\n\nلكل شحنة:\n\n- **رمز تتبع** مثل `PK-2026-0418`: طوله 12، ويبدأ بـ `PK-`، وفيه السنة.\n- **تعليمات** كاملة، وإذا ذُكر فيها `fragile` (قابل للكسر) نضيف تنبيهاً.\n\nالقراءة جاهزة لك. سنكتب الباقي مرحلة مرحلة.', 'welcome'),
    next,
    say('**المرحلة 1 من 5: الطول**\n\nإذا لم يكن طول `trackingCode` يساوي `12` فاعرض:\n\n' + screen('Incorrect tracking code length') + '\n\n«لا يساوي» تُكتب `!=`. وإن كان الطول صحيحاً فلا تعرض شيئاً الآن.'),
    task(all(ran, has('trackingCode\\s*\\.\\s*length\\s*\\(\\s*\\)'), tests(
      [input('PK-2026-418'), badLength], [input('PK-2026-0418'), PROMPTS], [input('PK-2026-04180'), badLength],
    )), [
      'شرط واحد بـ `if`، بلا `else` الآن.',
      block(lengthGate),
    ]),
    say('صحيح. افحص دائماً **قبل** أن تقصّ أي جزء من النص.', 'proud'),
    next,
    say('**المرحلة 2 من 5: البادئة**\n\nتحت قوس `if` المغلق أضف `else if`: إذا لم تكن `PK-` في **الموقع صفر** فاعرض:\n\n' + screen('Incorrect tracking code prefix') + '\n\nتذكّر: `find` تعطي موقع الكلمة.'),
    task(all(ran, has('find\\s*\\(\\s*"PK-"\\s*\\)'), tests(
      [input('AB-2026-0418'), badPrefix], [input('PK-2026-0418'), PROMPTS], [input('PK-418'), badLength], [input('20-PK-260418'), badPrefix],
    )), [
      'نريد أن تبدأ البادئة من أول الرمز، أي من الموقع 0.',
      'الشرط: `trackingCode.find("PK-") != 0`.',
      block(prefixGate),
    ]),
    say('صحيح.', 'proud'),
    next,
    say('**المرحلة 3 من 5: السنة**\n\nأضف `else` أخيرة، وهي حالة الرمز **السليم**. بداخلها:\n\n1. خذ السنة بـ `substr` في متغير `year`.\n2. اعرض `Shipment year: ` ثم السنة ثم `endl`.\n\nالسنة تبدأ بعد `PK-` مباشرة.'),
    task(all(ran, has('substr\\s*\\('), tests(
      [input('PK-2026-0418'), `${PROMPTS}Shipment year: 2026\n`], [input('PK-2025-0092'), `${PROMPTS}Shipment year: 2025\n`], [input('AB-2026-0418'), badPrefix],
    )), [
      'P في 0، وK في 1، والشرطة في 2.',
      '`substr(3, 4)`: من الموقع 3 أربعة أحرف.',
      block(`else {\n${yearLines}\n}`),
    ]),
    say('ممتاز.', 'proud'),
    next,
    say('**المرحلة 4 من 5: التنبيه**\n\nداخل `else` وتحت سطر السنة:\n\n1. إذا وُجدت `fragile` في `deliveryNote`، أضف إلى **نهايتها** ` - HANDLE WITH CARE`.\n2. ثم في كل الأحوال اعرض `Delivery instructions: ` ثم التعليمات ثم `endl`.'),
    task(all(ran, has('find\\s*\\(\\s*"fragile"\\s*\\)'), has('deliveryNote\\s*\\+='), tests(
      [input('PK-2026-0418', FRAGILE), `${PROMPTS}Shipment year: 2026\nDelivery instructions: ${FRAGILE} - HANDLE WITH CARE\n`],
      [input('PK-2025-0092'), `${PROMPTS}Shipment year: 2025\nDelivery instructions: Leave at reception\n`],
    )), [
      'البحث بـ `find`، والمقارنة بـ `string::npos`.',
      'الإضافة بـ `+=` حتى تبقى تعليمات العميل.',
      block(alertLines('fragile', 'HANDLE WITH CARE')),
    ]),
    say('صحيح.', 'proud'),
    next,
    say('**المرحلة 5 من 5: رأس التقرير**\n\nداخل `else`، و**قبل** سطر `Shipment year`، أضف سطرين:\n\n1. `cout << "\\n--- Shipment Report ---" << endl;`\n2. اعرض `Tracking code: ` ثم الرمز ثم `endl`.\n\n`\\n` تنزل إلى سطر جديد.'),
    task(all(ran, tests(
      [input('PK-2026-0418', FRAGILE), report('PK-2026-0418', `${FRAGILE} - HANDLE WITH CARE`)],
      [input('PK-2025-0092'), report('PK-2025-0092', 'Leave at reception')],
      [input('PK-2026-418'), badLength], [input('AB-2026-0418'), badPrefix],
    )), [
      'السطران داخل `else`، فالرمز المرفوض لا يأخذ تقريراً.',
      'رتّب الأسطر: العنوان، ثم الرمز، ثم السنة، ثم التعليمات.',
      block(headerLines.replace(/^ {4}/gm, '')),
    ]),
    say('برنامجك يعمل. 🎉 قارنه بالحل المرجعي:\n\n' + block(finalProgram('fragile', 'HANDLE WITH CARE').split('getline(cin, deliveryNote);\n\n')[1]!.replace('\n\n    return 0;\n}\n', '').replace(/^ {4}/gm, '')), 'proud'),
    next,
    say('لا تكتفِ بحالة واحدة. شغّل وجرّب بنفسك:\n\n| جرّب | المتوقع |\n| --- | --- |\n| رمزاً قصيراً أو طويلاً | رفض بسبب الطول |\n| `AB-2026-0418` | رفض بسبب البادئة |\n| تعليمات بلا `fragile` | تبقى كما هي |\n\nثم اضغط «التالي».'),
    next,
    ...ask('tx-why-getline', 'tx-why-not-int', 'tx-year-position', 'tx-why-only-fragile', 'tx-find-vs-append'),
    say('**تغيير من الإدارة:** لم نعد نبحث عن `fragile`، بل عن `urgent`، والتنبيه صار ` - PRIORITY DELIVERY`.\n\nعدّل برنامجك بنفسك، ثم شغّل.'),
    task(all(ran, has('find\\s*\\(\\s*"urgent"\\s*\\)'), tests(
      [input('PK-2026-0418', 'urgent medicine'), report('PK-2026-0418', 'urgent medicine - PRIORITY DELIVERY')],
      [input('PK-2025-0092', FRAGILE), report('PK-2025-0092', FRAGILE)],
    )), [
      'كلمتان تغيّرتان فقط: كلمة البحث ونص التنبيه.',
      'في `find` اكتب `"urgent"`، وفي `+=` اكتب `" - PRIORITY DELIVERY"`.',
    ]),
    say('ممتاز.\n\nبقيت المهمة الأخيرة، وتكتبها **وحدك** دون حل مرجعي.', 'proud'),
    next,
    ...show(pickupStarter, true),
    say('**استلام طلب من متجر.** القراءة جاهزة. اكتب الباقي:\n\n1. طول الرمز `10`، وإلا: `Incorrect pickup code length`\n2. يبدأ بـ `RT-`، وإلا: `Incorrect pickup code prefix`\n3. السنة بعد `RT-`، مثل `RT-2026-57`.\n4. إذا ذُكر `cold` أضف ` - KEEP REFRIGERATED`.\n5. اطبع:\n\n' + screen('\\nPickup year: 2026\nPickup instructions: ...') + '\n\n(`\\n` في البداية، و`endl` بعد كل سطر).'),
    task(all(ran, has('substr\\s*\\('), has('find\\s*\\('), tests(
      [input('RT-2026-57', 'keep cold please'), pickup('RT-2026-57', 'keep cold please - KEEP REFRIGERATED')],
      [input('RT-2025-09', 'at the front desk'), pickup('RT-2025-09', 'at the front desk')],
      [input('RT-2026-5'), `${RT}Incorrect pickup code length\n`],
      [input('PK-2026-57'), `${RT}Incorrect pickup code prefix\n`],
    )), [
      'الترتيب كما في المشروع: طول، ثم بادئة، ثم سنة، ثم بحث، ثم طباعة.',
      'غيّر الأرقام والكلمات بحسب التنسيق الجديد: 10 و`RT-` و`cold`.',
      'السنة: `pickupCode.substr(3, 4)`.',
      'تأكد أن `\\n` قبل `Pickup year: ` وأن العناوين حرفية.',
    ]),
    say('أنجزت معالجة كاملة للنصوص بنفسك: قستها، وقصصتها، وبحثت فيها، وأضفت إليها. 🌟', 'proud'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    learned('text-project'),
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, steps], index): Scene => ({ id, title, steps, next: plan[index + 1]?.[0] ?? project.id })),
  project,
];

export const textChallenge: Challenge = {
  id: 'text',
  number: 11,
  title: 'التعامل مع النصوص ومعالجتها',
  shortTitle: 'النصوص',
  description: 'رموز وعناوين وبلاغات تحتاج إلى فحص ومعالجة.',
  learn: 'تقيس النص، وتصل إلى حروفه، وتقصّ جزءاً منه، وتبحث فيه وتعدّله، وتقرأ سطراً كاملاً.',
  duration: '٥٠–٦٥ دقيقة',
  icon: 'message',
  starterCode: phoneIntCode,
  scenes,
};
