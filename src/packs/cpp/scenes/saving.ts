import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const indent = (body: string) => body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n');
const program = (body: string, definitions = '', includes: string[] = ['fstream']) => `#include <iostream>
${includes.map((name) => `#include <${name}>\n`).join('')}using namespace std;

${definitions ? `${definitions}\n\n` : ''}int main() {
${indent(body)}

    return 0;
}
`;
const textIncludes = ['fstream', 'string'];
/** خانة الكتابة: يعرضها المحرر خانةً مميزة، لا تعليقاً. */
const SLOT = '// اكتب سطرك هنا';

// ---------- أدوات الفحص ----------
type Files = Record<string, string>;
const ran: CheckCondition = { type: 'ran_without_error' };
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const shows = (pattern: string): CheckCondition => ({ type: 'output_matches_regex', pattern });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
interface Case { files: Files; input?: string; expected?: Files }
/**
 * يشغّل كود الطالب والحل المرجعي على «قرص» محدد الملفات. أول حالة هي ما يراه الطالب،
 * والبقية مخفية فلا ينجح من كتب القيم بيده.
 */
const onDisk = (referenceCode: string, ...cases: Case[]): CheckCondition => ({
  type: 'mutate_and_run',
  referenceCode,
  tests: cases.map(({ files, input = '', expected }, index) => ({
    input,
    hidden: index > 0,
    initialFiles: files,
    ...(expected ? { expectedFiles: expected } : {}),
  })),
  inputRules: { minTokens: 0 },
});

// ---------- خطوات المشهد ----------
const say = (text: string, emotion: Extract<SceneStep, { say: string }>['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (code: string, editable: boolean): SceneStep[] => [
  { set_code: { code, mode: 'typewriter' } },
  { set_editable: editable },
];
const task = (check: CheckCondition, hints: string[]): SceneStep => ({ wait_for: { event: 'run', check, hints, hint_after_sec: 35 } });
const ask = (...ids: string[]): SceneStep[] => ids.flatMap((id): SceneStep[] => [{ quick_check: { question_id: id } }, next]);
const block = (code: string, language = 'cpp') => `\`\`\`${language}\n${code}\n\`\`\``;
const screen = (text: string) => block(text, '');
/** محتوى ملف كما تركه آخر تشغيل. */
const fileNow = (name: string) => screen(`{{file:${name}}}`);
const learned = (id: string): SceneStep => ({ mark_concept_learned: { concept_id: id } });

// ---------- المشهد 1: السجلات اختفت ----------
const salesLoop = `int total = 0;
int sale;

for (int i = 1; i <= 3; i++) {
    cout << "Enter sale amount: ";
    cin >> sale;
    total += sale;
}`;
const salesMemory = program(`${salesLoop}

cout << "Total sales: " << total;`, '', []);

// ---------- المشهد 2: ofstream ----------
const firstWrite = program(`ofstream report("daily_sales.txt");

report << "Total sales: 500";`);
const saveStarter = program(`${salesLoop}

${SLOT}`);
const saveSolution = program(`${salesLoop}

ofstream report("daily_sales.txt");
report << total;`);

// ---------- المشهد 3: ifstream ----------
const readStarter = program(`int total;

${SLOT}

cout << "Previous sales: " << total;`);
const readSolution = program(`int total;

ifstream report("daily_sales.txt");
report >> total;

cout << "Previous sales: " << total;`);
const sales = (value: string): Files => ({ 'daily_sales.txt': value });

// ---------- المشهد 4: أكثر من قيمة ----------
const INVENTORY = 'Keyboard 4 25\nMouse 10 8\nMonitor 3 150';
const PRINTERS = 'Printer 2 80\nLaptop 5 700\nChair 12 35';
const inventory = (content: string): Files => ({ 'inventory.txt': content });
const declare = `string product;
int quantity;
double price;`;
const printThree = `cout << product << "\\n";
cout << quantity << "\\n";
cout << price << "\\n";`;
const oneStarter = program(`ifstream file("inventory.txt");

${declare}

${SLOT}

${printThree}`, '', textIncludes);
const oneSolution = program(`ifstream file("inventory.txt");

${declare}

file >> product >> quantity >> price;

${printThree}`, '', textIncludes);
const loopBody = `    cout << "Product: " << product << "\\n";
    cout << "Quantity: " << quantity << "\\n";
    cout << "Price: " << price << "\\n\\n";`;
const allProducts = program(`ifstream file("inventory.txt");

${declare}

while (file >> product >> quantity >> price) {
${loopBody}
}`, '', textIncludes);
const gradesFile = (content: string): Files => ({ 'grades.txt': content });
const loopStarter = program(`ifstream file("grades.txt");

string student;
int grade;

${SLOT}`, '', textIncludes);
const loopSolution = program(`ifstream file("grades.txt");

string student;
int grade;

while (file >> student >> grade) {
    cout << student << ": " << grade << "\\n";
}`, '', textIncludes);

// ---------- المشهد 5: الملف غير موجود ----------
const readLoop = `while (file >> product >> quantity >> price) {
    cout << product << " ";
    cout << quantity << " ";
    cout << price << "\\n";
}`;
const openCheck = `if (!file.is_open()) {
    cout << "Error: Cannot open inventory file.";
    return 0;
}`;
const uncheckedReport = program(`ifstream file("inventory.txt");

${declare}

${readLoop}`, '', textIncludes);
const checkStarter = program(`ifstream file("inventory.txt");

${SLOT}

${declare}

${readLoop}`, '', textIncludes);
const checkSolution = program(`ifstream file("inventory.txt");

${openCheck}

${declare}

${readLoop}`, '', textIncludes);
const pricesStarter = program(SLOT, '', textIncludes);
const pricesSolution = program(`ifstream file("prices.txt");

if (!file.is_open()) {
    cout << "Cannot open prices.txt";
    return 0;
}

string item;
double price;

while (file >> item >> price) {
    cout << item << " " << price << "\\n";
}`, '', textIncludes);
const prices = (content: string): Files => ({ 'prices.txt': content });

// ---------- المشهد 6: المشروع ----------
const expenseStruct = `struct Expense {
    string item;
    double amount;
};`;
const projectIncludes = ['fstream', 'string', 'vector'];
const writerStarter = program(`vector<Expense> expenses;

${SLOT}`, expenseStruct, projectIncludes);
const collect = `for (int i = 0; i < 3; i++) {
    Expense entry;
    cin >> entry.item >> entry.amount;
    expenses.push_back(entry);
}`;
const storeLines = `ofstream file("expenses.txt");

for (int i = 0; i < expenses.size(); i++) {
    file << expenses[i].item << " " << expenses[i].amount << "\\n";
}`;
const writerSolution = program(`vector<Expense> expenses;

${collect}

${storeLines}`, expenseStruct, projectIncludes);
const DAY = 'Paper 15\nInk 40\nTransport 20';
const expenses = (content: string): Files => ({ 'expenses.txt': content });
const reportBody = `string item;
double amount;
double total = 0;

cout << "Expense Report\\n\\n";

while (file >> item >> amount) {
    cout << item << ": " << amount << "\\n";
    total += amount;
}

cout << "\\nTotal: " << total;`;
const readerStarter = program(`ifstream file("expenses.txt");

${SLOT}`, '', textIncludes);
const readerSolution = program(`ifstream file("expenses.txt");

${reportBody}`, '', textIncludes);
const safeReader = program(`ifstream file("expenses.txt");

if (!file.is_open()) {
    cout << "Cannot open expenses file";
    return 0;
}

${reportBody}`, '', textIncludes);
const gradeWriterStarter = program(SLOT, '', textIncludes);
const gradeWriterSolution = program(`ofstream file("staff.txt");

string name;
int grade;

for (int i = 0; i < 3; i++) {
    cin >> name >> grade;
    file << name << " " << grade << "\\n";
}`, '', textIncludes);
const gradeReaderSolution = program(`ifstream file("staff.txt");

if (!file.is_open()) {
    cout << "Cannot open staff file";
    return 0;
}

string name;
int grade;

while (file >> name >> grade) {
    cout << name << ": " << grade << "\\n";
}`, '', textIncludes);
const staff = (content: string): Files => ({ 'staff.txt': content });
const STAFF = 'Ali 90\nSara 85\nOmar 77';

const plan: Array<[id: string, title: string, goal: string, steps: SceneStep[]]> = [
  ['fi-lost', 'سجلات اختفت بعد إغلاق البرنامج', 'اكتشاف أن بيانات التشغيل لا تبقى بعد انتهاء البرنامج.', [
    ...show(salesMemory, false),
    say('محل يستخدم هذا البرنامج ليجمع مبيعات اليوم.\n\nلن نفترض شيئاً، سنختبره بأنفسنا: هل يحتفظ بالبيانات بعد أن يغلق؟', 'welcome'),
    next,
    say('**نهاية اليوم.** شغّل البرنامج، وأدخل `100` ثم `250` ثم `150`، مع Enter بعد كل رقم.'),
    task(all(ran, shows('Total sales: \\d+')), ['اضغط «تشغيل»، ثم اكتب كل رقم واضغط Enter.']),
    say('حسب المجموع، وانتهى البرنامج. أُغلق.'),
    next,
    say('**صباح اليوم التالي.** يريد الموظف مجموع الأمس.\n\nشغّل البرنامج من جديد. هل ترى مجموع الأمس في أي مكان؟ لكي ينتهي، أدخل `0` ثلاث مرات.', 'thinking'),
    task(all(ran, shows('Total sales: \\d+')), ['شغّل مرة أخرى، وأدخل ثلاثة أصفار.']),
    say('بدأ من الصفر، كأن الأمس لم يحدث.', 'surprised'),
    next,
    ...ask('fi-where-500', 'fi-fixed-500'),
    say('البرنامج حسب جيداً، لكنه احتفظ بالنتيجة في **متغير**، والمتغير يعيش أثناء التشغيل فقط.\n\nنحتاج إلى مكان **خارج البرنامج** نحفظ فيه، ثم نعود إليه في تشغيل لاحق.'),
    learned('file-need'),
    next,
  ]],
  ['fi-write', 'احفظ نتيجة العمل في ملف حقيقي', 'كتابة نتيجة محسوبة في ملف نصي باستخدام ofstream.', [
    ...show(firstWrite, false),
    say('الموظف لا يريد إعادة إدخال العمليات كل يوم. يريد المجموع محفوظاً في ملف اسمه `daily_sales.txt`.\n\nهذا برنامج قصير. شغّله، ولاحظ: ماذا يظهر على الشاشة؟', 'thinking'),
    task(onDisk(firstWrite, { files: {}, expected: sales('Total sales: 500') }), ['اضغط «تشغيل» فقط.']),
    say('لم يظهر شيء على الشاشة، ومع ذلك عمل البرنامج.\n\nفتحتُ لك الملف `daily_sales.txt`، وهذا ما بداخله:\n\n' + fileNow('daily_sales.txt'), 'surprised'),
    next,
    say('لم نكتب `cout`، بل `report`:\n\n- `cout` يرسل إلى **الشاشة**.\n- `report` يرسل إلى **الملف** الذي فتحناه.'),
    next,
    say('والآن السطر الذي فتح الملف:\n\n' + block('ofstream report("daily_sales.txt");') + '\n\n- `ofstream`: نريد **الكتابة** في ملف.\n- `report`: الاسم الذي نتعامل به مع الملف.\n- `"daily_sales.txt"`: اسم الملف.\n\nولهذا أضفنا `#include <fstream>` في الأعلى.'),
    next,
    ...show(saveStarter, true),
    say('**دورك.** هذا برنامج المبيعات. احفظ المجموع الذي **حسبه** في `daily_sales.txt`، ولا تكتب رقماً بيدك.\n\nفي الملف المجموع وحده. ثم شغّل وأدخل `100` و`250` و`150`.'),
    task(all(ran, has('ofstream'), has('<<\\s*total\\b'), onDisk(saveSolution,
      { files: {}, input: '100\n250\n150\n', expected: sales('500') },
      { files: {}, input: '200\n300\n100\n', expected: sales('600') },
    )), [
      'استخدم الأداة التي كتبت بها النص في التجربة الأولى.',
      'افتح الملف أولاً، ثم أرسل إليه.',
      'بعد الحلقة: `ofstream report("daily_sales.txt");` ثم `report << total;`.',
    ]),
    say('أحسنت. داخل `daily_sales.txt` الآن:\n\n' + fileNow('daily_sales.txt') + '\n\nأتى الرقم من حساب برنامجك، لا من يدك.', 'proud'),
    next,
    ...ask('fi-cout-or-file', 'fi-know-before'),
    learned('file-write'),
  ]],
  ['fi-read', 'استرجع البيانات التي حفظتها', 'قراءة قيمة محفوظة باستخدام ifstream وعرضها.', [
    ...show(readStarter, true),
    say('في اليوم التالي انتهى برنامج الحفظ، لكن الملف `daily_sales.txt` باقٍ وفيه:\n\n' + screen('600') + '\n\nنريد برنامجاً **آخر** يأخذ الرقم من الملف، دون أن يكتبه أحد من جديد.', 'welcome'),
    next,
    say('أكمل الخانة: افتح الملف للقراءة، وضع ما فيه في `total`.'),
    task(all(ran, has('ifstream'), has('>>\\s*total\\b'), onDisk(readSolution,
      { files: sales('600') }, { files: sales('1250') },
    )), [
      'استخدمنا `ofstream` للكتابة. هل نحتاج النوع نفسه للقراءة؟',
      'هناك نوع يبدأ بـ `i`: من الملف **إلى** البرنامج.',
      'افتح الملف ثم أدخل القيمة: `ifstream report("daily_sales.txt");` ثم `report >> total;`.',
    ]),
    say('وصل الرقم.\n\n' + block('ifstream report("daily_sales.txt");\nreport >> total;') + '\n\nالأول يفتح الملف **للقراءة**، والثاني يأخذ القيمة ويضعها في `total`.', 'proud'),
    next,
    say('انتبه: الملف لم يرسل الرقم إلى الشاشة. انتقل أولاً إلى **متغير** داخل البرنامج، ثم عرضنا المتغير بـ `cout`.'),
    next,
    say('غيّرتُ أنا محتوى الملف إلى `950`. لا تغيّر الكود، وشغّل.', 'thinking'),
    task(all(ran, onDisk(readSolution, { files: sales('950') }, { files: sales('17') })), ['أعد سطرَي القراءة كما كتبتهما، ثم اضغط «تشغيل».']),
    say('تغيّر الناتج ولم يتغيّر الكود: البرنامج يقرأ من الملف فعلاً.\n\nالآن جعلتُ محتواه `1250`. شغّل.'),
    task(all(ran, onDisk(readSolution, { files: sales('1250') }, { files: sales('8') })), ['اضغط «تشغيل» دون تعديل.']),
    say('صحيح.\n\nوالآن **حذفتُ الملف**. شغّل، وانظر إلى الرقم.', 'thinking'),
    task(ran, ['اضغط «تشغيل» فقط.']),
    say('هذا الرقم **لم يأتِ من أي ملف**، ومع ذلك عرضه البرنامج كأنه صحيح ولم يعترض.\n\nهذه مشكلة خطيرة. سنحقق فيها بعد مشهد.', 'surprised'),
    next,
    ...ask('fi-from-to', 'fi-cout-report'),
    learned('file-read'),
  ]],
  ['fi-values', 'كيف يقرأ البرنامج أكثر من قيمة؟', 'قراءة عدة قيم بالترتيب، ثم قراءة كل السجلات بحلقة.', [
    ...show(oneStarter, true),
    say('مستودع صغير. في `inventory.txt` لكل منتج: اسمه، ثم كميته، ثم سعره:\n\n' + screen(INVENTORY) + '\n\nفي السطر الأول ثلاث قيم تفصلها مسافات. نريد كل قيمة في متغيرها.', 'welcome'),
    next,
    say('اقرأ **القيم الثلاث** في سطر قراءة واحد. استخدمتَ `>>` لقيمة واحدة، ويمكن تكراره.'),
    task(all(ran, has('>>\\s*product\\s*>>\\s*quantity\\s*>>\\s*price'), onDisk(oneSolution,
      { files: inventory(INVENTORY) }, { files: inventory(PRINTERS) },
    )), [
      'ثلاث قيم، وثلاثة متغيرات.',
      'ضع `>>` قبل كل متغير، بترتيب القيم في الملف.',
      block('file >> product >> quantity >> price;'),
    ]),
    say('قرأها بالتتابع: `Keyboard` إلى `product`، ثم `4` إلى `quantity`، ثم `25` إلى `price`.\n\nكل `>>` يأخذ القيمة **التالية**، ويتجاوز المسافات والأسطر الجديدة.', 'proud'),
    next,
    say('جعلتُ الملف كله في سطر واحد:\n\n' + screen('Keyboard 4 25 Mouse 10 8 Monitor 3 150') + '\n\nتوقّع ما سيظهر، ثم شغّل دون تعديل.', 'thinking'),
    task(all(ran, onDisk(oneSolution, { files: inventory(INVENTORY.replace(/\n/g, ' ')) })), ['اضغط «تشغيل» وقارن بتوقعك.']),
    ...ask('fi-only-three'),
    ...show(allProducts, false),
    say('نريد **كل** المنتجات. انظر إلى سطر `while` واقرأ الحلقة قبل أن تشغّلها.', 'thinking'),
    next,
    ...ask('fi-loop-predict'),
    say('عاد الملف إلى أسطره الثلاثة. شغّل، وقارن.'),
    task(all(ran, onDisk(allProducts, { files: inventory(INVENTORY) })), ['اضغط «تشغيل».']),
    say('في كل دورة يحاول قراءة ثلاث قيم، ويستمر **ما دامت القراءة ناجحة**. لذلك لا يحتاج إلى معرفة عدد المنتجات.', 'proud'),
    next,
    say('ملف جديد:\n\n' + screen(PRINTERS) + '\n\nشغّل دون تعديل.'),
    task(all(ran, onDisk(allProducts, { files: inventory(PRINTERS) })), ['اضغط «تشغيل».']),
    say('قلبتُ قيمتين في أول سجل، فصار:\n\n' + screen('Printer 80 2') + '\n\nتوقّع الكمية والسعر، ثم شغّل.', 'thinking'),
    task(all(ran, onDisk(allProducts, { files: inventory(PRINTERS.replace('Printer 2 80', 'Printer 80 2')) })), ['اضغط «تشغيل».']),
    ...ask('fi-swapped'),
    say('أعدتُ الترتيب الصحيح. لكن موظفاً كتب كمية بالحروف:\n\n' + screen(INVENTORY.replace('Mouse 10 8', 'Mouse ten 8')) + '\n\nشغّل، وعُدّ المنتجات التي ظهرت.'),
    task(all(ran, onDisk(allProducts, { files: inventory(INVENTORY.replace('Mouse 10 8', 'Mouse ten 8')) })), ['اضغط «تشغيل».']),
    say('ظهر منتج واحد فقط، مع أن في الملف ثلاثة.', 'surprised'),
    next,
    ...ask('fi-ten', 'fi-read-once'),
    ...show(loopStarter, true),
    say('**دورك وحدك.** في `grades.txt` لكل طالب اسمه ودرجته:\n\n' + screen('Lina 88\nHadi 93') + '\n\nاكتب حلقة تقرأ **كل** الطلاب، وتعرض كل واحد هكذا:\n\n' + screen('Lina: 88')),
    task(all(ran, has('while\\s*\\([^)]*>>\\s*student\\s*>>\\s*grade'), onDisk(loopSolution,
      { files: gradesFile('Lina 88\nHadi 93') }, { files: gradesFile('Noor 70\nZain 65\nRami 99') },
    )), [
      'شرط الحلقة هو القراءة نفسها.',
      'قيمتان في كل دورة: الاسم ثم الدرجة.',
      block('while (file >> student >> grade) {\n    cout << student << ": " << grade << "\\n";\n}'),
    ]),
    say('أحسنت.', 'proud'),
    learned('file-values'),
    next,
  ]],
  ['fi-missing', 'ماذا لو لم نجد الملف؟', 'التحقق من نجاح فتح الملف قبل القراءة.', [
    ...show(uncheckedReport, false),
    say('موظف المستودع يريد تقرير المنتجات. الملف موجود الآن. شغّل وتأكد أن البرنامج يعمل.'),
    task(all(ran, onDisk(uncheckedReport, { files: inventory(INVENTORY) })), ['اضغط «تشغيل».']),
    say('يعمل.\n\nالآن غيّرتُ اسم الملف إلى `inventory_old.txt`. هل سيجد البرنامج ما يطلبه؟ شغّل ولاحظ.', 'thinking'),
    task(all(ran, onDisk(uncheckedReport, { files: { 'inventory_old.txt': INVENTORY } })), ['اضغط «تشغيل».']),
    say('لا منتجات، ولا رسالة، ولا اعتراض. قد يظن الموظف أن المستودع **فارغ**!', 'surprised'),
    next,
    say('كتابة اسم الملف لا تعني أنه فُتح: قد يكون محذوفاً، أو اسمه مختلفاً، أو في مجلد آخر، أو لا تملك صلاحية قراءته.\n\nلذلك **نسأل** قبل القراءة.'),
    next,
    say('نسأل الملف هكذا:\n\n' + block('file.is_open()') + '\n\nتعطي `true` إذا فُتح، و`false` إذا لم يُفتح.\n\nوعلامة `!` تعكس الجواب، فـ `!file.is_open()` معناها: **لم يُفتح**.'),
    next,
    ...show(checkStarter, true),
    say('**أصلح البرنامج.** إذا لم يُفتح الملف فاعرض:\n\n' + screen('Error: Cannot open inventory file.') + '\n\nثم أنهِ البرنامج هنا بـ `return 0;` حتى لا يبدأ القراءة.\n\nالملف ما زال باسمه القديم.'),
    task(all(ran, has('!\\s*file\\s*\\.\\s*is_open\\s*\\(\\s*\\)'), onDisk(checkSolution,
      { files: { 'inventory_old.txt': INVENTORY } }, { files: inventory(INVENTORY) },
    )), [
      'اسأل الملف عن حالة فتحه بشرط `if`.',
      'استخدم `!file.is_open()`.',
      block(openCheck),
    ]),
    say('الآن يقول البرنامج ما حدث بوضوح.\n\nأعدتُ للملف اسمه الصحيح. شغّل.', 'proud'),
    task(all(ran, onDisk(checkSolution, { files: inventory(INVENTORY) })), ['اضغط «تشغيل» دون تعديل.']),
    say('فُتح الملف، فمرّ البرنامج من الشرط وقرأ.'),
    next,
    ...ask('fi-check-order', 'fi-not-meaning', 'fi-open-reasons'),
    ...show(pricesStarter, true),
    say('**مهمة بلا كود جاهز.** اكتب برنامجاً:\n\n1. يفتح `prices.txt` للقراءة.\n2. إن لم يُفتح يعرض `Cannot open prices.txt` وينتهي.\n3. وإلا يعرض كل سطر: الاسم، مسافة، السعر.\n\nفي الملف:\n\n' + screen('Bread 2\nMilk 3')),
    task(all(ran, has('ifstream'), has('is_open'), has('while'), onDisk(pricesSolution,
      { files: prices('Bread 2\nMilk 3') }, { files: prices('Tea 7\nRice 12\nOil 9') }, { files: {} },
    )), [
      'ابدأ بفتح الملف، ثم اسأل عنه، ثم اقرأ.',
      'متغيران: `string item;` و`double price;`.',
      'حلقة القراءة: `while (file >> item >> price)`.',
    ]),
    say('كتبت برنامجاً يقرأ بأمان. 👏', 'proud'),
    learned('file-check'),
    next,
  ]],
];

// المشهد 6: المشروع
const project: Scene = {
  id: 'fi-project',
  title: 'اختبار عملي: تقرير المصروفات اليومية',
  checkpoint: true,
  goal: 'برنامج يحفظ المصروفات، وبرنامج آخر يسترجعها ويحسب مجموعها.',
  steps: [
    ...show(writerStarter, true),
    say('مكتب صغير اشترى اليوم:\n\n| البيان | المبلغ |\n| --- | --- |\n| Paper | 15 |\n| Ink | 40 |\n| Transport | 20 |\n\nستبني **برنامجين**: الأول يحفظ، والثاني يقرأ. لا مفاهيم جديدة.', 'welcome'),
    next,
    say('**البرنامج الأول.** \n\n1. اقرأ ثلاثة مصروفات (الاسم ثم المبلغ).\n2. ضع كلاً منها في `Expense`، وأضفه إلى `expenses`.\n3. احفظها كلها في `expenses.txt`، كل مصروف في سطر، وبينهما مسافة.\n\nلا تطبع شيئاً على الشاشة. عند التشغيل اكتب:\n\n' + screen(DAY)),
    task(all(ran, has('push_back'), has('ofstream'), onDisk(writerSolution,
      { files: {}, input: `${DAY}\n`, expected: expenses(DAY) },
      { files: {}, input: 'Pens 5\nTea 9\nWater 3\n', expected: expenses('Pens 5\nTea 9\nWater 3') },
    )), [
      'راجع: `cin >> entry.item >> entry.amount;` ثم `expenses.push_back(entry);`.',
      'تحتاج حلقة ثانية تمر على عناصر `expenses`.',
      'افتح ملفاً للكتابة، وأرسل إليه بـ `<<` الاسم ثم مسافة ثم المبلغ ثم `"\\n"`.',
      block(`${collect}\n\n${storeLines}`),
    ]),
    say('انتهى البرنامج الأول، واختفى معه `vector`. لكن هذا ما تركه في `expenses.txt`:\n\n' + fileNow('expenses.txt') + '\n\nتأكد أن السجلات الثلاثة كلها هنا.', 'proud'),
    next,
    ...show(readerStarter, true),
    say('**البرنامج الثاني.** لا يعرف `vector` السابق ولا متغيراته. كل ما عنده هو الملف.\n\nاقرأ كل المصروفات، واعرضها، واجمعها، بهذا الشكل تماماً (سطر فارغ بعد العنوان وقبل المجموع):\n\n' + screen('Expense Report\n\nPaper: 15\nInk: 40\nTransport: 20\n\nTotal: 75')),
    task(all(ran, has('while\\s*\\([^)]*>>'), onDisk(readerSolution,
      { files: expenses(DAY) }, { files: expenses('Pens 5\nTea 9') },
    )), [
      'متغير للاسم، ومتغير للمبلغ، ومتغير للمجموع يبدأ بصفر.',
      'اقرأ القيمتين بالترتيب داخل شرط `while`.',
      'اجمع المبلغ داخل الحلقة، واعرض المجموع بعدها.',
      block(reportBody),
    ]),
    say('البيانات عادت من الملف. 🎉\n\nالآن نختبر برنامجك في ظروف لا تتوقعها.', 'proud'),
    next,
    say('**اختبار 1:** غيّرتُ محتوى الملف:\n\n' + screen('Paper 30\nInk 50\nTransport 10') + '\n\nتوقّع المجموع، ثم شغّل دون تعديل.', 'thinking'),
    task(all(ran, shows('Total: 90'), onDisk(readerSolution, { files: expenses('Paper 30\nInk 50\nTransport 10') })), ['اضغط «تشغيل».']),
    say('`90`. برنامجك يحسب مما في الملف.\n\n**اختبار 2:** **حذفتُ** `expenses.txt`. عدّل برنامجك ليعرض:\n\n' + screen('Cannot open expenses file') + '\n\nثم ينتهي دون تقرير. شغّل بعد التعديل.'),
    task(all(ran, has('is_open'), onDisk(safeReader,
      { files: {} }, { files: expenses(DAY) },
    )), [
      'التحقق مكانه بعد فتح الملف وقبل أي قراءة.',
      block('if (!file.is_open()) {\n    cout << "Cannot open expenses file";\n    return 0;\n}'),
    ]),
    say('صحيح.\n\n**اختبار 3:** أعدتُ الملف، لكن بدّلتُ ترتيب **السجلات**:\n\n' + screen('Ink 40\nPaper 15\nTransport 20') + '\n\nهل سيفسد التقرير؟ شغّل.', 'thinking'),
    task(all(ran, onDisk(safeReader, { files: expenses('Ink 40\nPaper 15\nTransport 20') })), ['اضغط «تشغيل».']),
    ...ask('fi-record-order'),
    say('**اختبار 4:** كتب أحدهم المبلغ بالحروف:\n\n' + screen('Paper 15\nInk forty\nTransport 20') + '\n\nشغّل، واقرأ المجموع بعين فاحصة.', 'thinking'),
    task(all(ran, onDisk(safeReader, { files: expenses('Paper 15\nInk forty\nTransport 20') })), ['اضغط «تشغيل».']),
    say('المجموع `15`، ويبدو تقريراً عادياً، لكنه **ناقص**.', 'surprised'),
    next,
    ...ask('fi-forty', 'fi-why-lost'),
    ...show(gradeWriterStarter, true),
    say('**المعيار الأخير، وحدك تماماً.** \n\nاكتب برنامجاً يقرأ **ثلاثة موظفين** (الاسم ثم الدرجة)، ويحفظهم في `staff.txt`، كل موظف في سطر. لا تطبع شيئاً.\n\nعند التشغيل اكتب:\n\n' + screen(STAFF)),
    task(all(ran, has('ofstream'), onDisk(gradeWriterSolution,
      { files: {}, input: `${STAFF}\n`, expected: staff(STAFF) },
      { files: {}, input: 'Mona 66\nAdam 99\nYara 80\n', expected: staff('Mona 66\nAdam 99\nYara 80') },
    )), [
      'ملف للكتابة، ومتغيران، وحلقة ثلاث دورات.',
      'في كل دورة: اقرأ من `cin`، ثم اكتب في الملف مع مسافة و`"\\n"`.',
    ]),
    say('حُفظوا. في `staff.txt`:\n\n' + fileNow('staff.txt'), 'proud'),
    next,
    ...show(gradeWriterStarter, true),
    say('وفي **تشغيل مستقل**، اكتب برنامجاً يسترجعهم ويعرض كل واحد هكذا: `Ali: 90`\n\nوإن لم يُفتح الملف يعرض `Cannot open staff file`.'),
    task(all(ran, has('ifstream'), has('is_open'), has('while'), onDisk(gradeReaderSolution,
      { files: staff(STAFF) }, { files: staff('Mona 66\nAdam 99') }, { files: {} },
    )), [
      'افتح `staff.txt` للقراءة، ثم تحقق، ثم اقرأ بحلقة.',
      'الشكل: الاسم، ثم `": "`، ثم الدرجة، ثم `"\\n"`.',
    ]),
    say('بنيت الدورة كاملة وحدك: **إدخال، ثم حفظ، ثم انتهاء التشغيل، ثم استرجاع**. 🌟', 'proud'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    learned('file-project'),
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, goal, steps], index): Scene => ({ id, title, goal, steps, next: plan[index + 1]?.[0] ?? project.id })),
  project,
];

export const savingChallenge: Challenge = {
  id: 'saving',
  number: 12,
  title: 'كيف يحتفظ البرنامج ببياناته؟',
  shortTitle: 'الملفات',
  description: 'مبيعات ومخزون ومصروفات يجب ألا تضيع عند إغلاق البرنامج.',
  learn: 'تحفظ النتائج في ملف، وتسترجعها في تشغيل آخر، وتقرأ عدة قيم، وتتحقق من فتح الملف.',
  duration: '٥٠–٦٥ دقيقة',
  icon: 'box',
  starterCode: salesMemory,
  scenes,
};
