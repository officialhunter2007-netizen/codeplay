import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';
import { all, ask, block, has, lacks, mark, next, prints, ran, run, same, say, show, task, tests } from './scriptedSteps';

const indent = (body: string) => body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n');
const program = (body: string, types = '', vector = false) => `#include <iostream>
#include <string>
${vector ? '#include <vector>\n' : ''}using namespace std;

${types ? `${types}\n\n` : ''}int main() {
${indent(body)}

    return 0;
}
`;
const struct = (name: string, ...fields: string[]) => `struct ${name} {\n${fields.map((field) => `    ${field}`).join('\n')}\n};`;

const TICKET = struct('RepairTicket', 'int number;', 'string customer;', 'string device;', 'double estimatedCost;');
const LOAN = struct('LibraryLoan', 'int cardNumber;', 'string borrower;', 'string bookTitle;', 'int loanDays;');

type Ticket = [name: string, number: number, customer: string, device: string, cost: number | string];
const record = ([name, number, customer, device, cost]: Ticket, declare = true) => [
  ...(declare ? [`RepairTicket ${name};`] : []),
  `${name}.number = ${number};`,
  `${name}.customer = "${customer}";`,
  `${name}.device = "${device}";`,
  `${name}.estimatedCost = ${cost};`,
].join('\n');
const records = (...list: Ticket[]) => list.map((entry) => record(entry)).join('\n\n');
const pushAll = (...names: string[]) => names.map((name) => `tickets.push_back(${name});`).join('\n');

// ---------- البرامج ----------
const looseCode = program(`int number1 = 501;
string customer1 = "Maha";
string device1 = "Printer";
double cost1 = 45;

int number2 = 502;
string customer2 = "Omar";
string device2 = "Laptop";
double cost2 = 120;

cout << "Ticket: " << number1 << endl;
cout << "Customer: " << customer1 << endl;
cout << "Device: " << device2 << endl;
cout << "Cost: " << cost2 << endl;`);

const ready = 'cout << "Repair ticket format is ready";';
const formatCode = program(ready, TICKET);
const formatStarter = program(ready, struct('RepairTicket', 'int number;', 'string customer;', '// أكمل الحقول الناقصة'));
const hallStarter = program('cout << "Hall booking format is ready";', struct('HallBooking',
  '// bookingNumber: رقم الحجز', '// ownerName: اسم صاحب الحجز', '// hallName: اسم القاعة', '// deposit: قيمة العربون'));

const created = 'cout << "A repair ticket record has been created";';
const createCode = program(`RepairTicket firstTicket;\n\n${created}`, TICKET);
const createStarter = program(`// أنشئ السجل الأول هنا\n// أنشئ السجل الثاني هنا\n\n${created}`, TICKET);
const EMPLOYEE_RECORD = struct('EmployeeRecord', 'int id;', 'string name;');
const employeesStarter = program(`// أنشئ الموظف الأول هنا\n// أنشئ الموظف الثاني هنا\n\ncout << "Two records are ready";`, EMPLOYEE_RECORD);

const printTicket = (name: string) => [
  `cout << "Ticket: " << ${name}.number << endl;`,
  `cout << "Customer: " << ${name}.customer << endl;`,
  `cout << "Device: " << ${name}.device << endl;`,
  `cout << "Estimated cost: " << ${name}.estimatedCost << endl;`,
].join('\n');
const fieldsCode = program(`RepairTicket firstTicket;\n\n${record(['firstTicket', 501, 'Maha', 'Printer', 45.5], false)}\n\n${printTicket('firstTicket')}`, TICKET);
const salmaStarter = program('// سجّل طلب Salma واطبع المطلوب', TICKET);
const salmaSolution = program(`${record(['firstTicket', 610, 'Salma', 'Scanner', 70])}

cout << "Ticket: " << firstTicket.number << endl;
cout << "Customer: " << firstTicket.customer << endl;`, TICKET);
const STORE = struct('StoreEmployee', 'int id;', 'string name;');
const storeStarter = program(`StoreEmployee employee;
employee.id = 25;

// خزّن الاسم Nora، ثم اطبع رقم الموظف وحده`, STORE);
const storeSolution = program(`StoreEmployee employee;
employee.id = 25;
employee.name = "Nora";
cout << employee.id;`, STORE);

const two: Ticket[] = [['firstTicket', 501, 'Maha', 'Printer', 45], ['secondTicket', 502, 'Omar', 'Laptop', 120]];
const costLines = ['firstTicket', 'secondTicket']
  .map((name) => `cout << ${name}.customer << ": ";\ncout << ${name}.estimatedCost << endl;`).join('\n\n');
const independentCode = program(`${records(...two)}\n\nfirstTicket.estimatedCost = 55;\n\n${costLines}`, TICKET);
const omarStarter = program(`${records(...two)}\n\n// عدّل تكلفة طلب Omar هنا\n\n${costLines}`, TICKET);
const WORKER = struct('Worker', 'string name;', 'int salary;');
const salaryStarter = program(`Worker first;
first.name = "Ali";
first.salary = 1200;

Worker second;
second.name = "Sara";
second.salary = 900;

// ارفع راتب Sara إلى 1000

cout << first.name << ": " << first.salary << endl;
cout << second.name << ": " << second.salary << endl;`, WORKER);

const ticketSummary = `cout << "\\n--- Ticket details ---" << endl;
cout << "Number: " << ticket.number << endl;
cout << "Customer: " << ticket.customer << endl;
cout << "Device: " << ticket.device << endl;
cout << "Cost: " << ticket.estimatedCost << endl;`;
const inputBody = (device: string, cost: string) => `RepairTicket ticket;

cout << "Ticket number: ";
cin >> ticket.number;

cout << "Customer name: ";
getline(cin >> ws, ticket.customer);

cout << "Device name: ";
${device}

cout << "Estimated cost: ";
${cost}

${ticketSummary}`;
const inputCode = program(inputBody('getline(cin, ticket.device);', 'cin >> ticket.estimatedCost;'), TICKET);
const inputStarter = program(inputBody('// أكمل إدخال اسم الجهاز', '// أكمل إدخال التكلفة'), TICKET);
const entered = (number: number, customer: string, device: string, cost: number): [string, string] => [
  `${number}\n${customer}\n${device}\n${cost}\n`,
  `Ticket number: Customer name: Device name: Estimated cost: \n--- Ticket details ---\nNumber: ${number}\nCustomer: ${customer}\nDevice: ${device}\nCost: ${cost}\n`,
];
const inputCheck = all(ran, has('getline\\s*\\(\\s*cin\\s*(?:>>\\s*ws\\s*)?,\\s*ticket\\s*\\.\\s*device\\s*\\)'), has('cin\\s*>>\\s*ticket\\s*\\.\\s*estimatedCost'),
  tests(entered(520, 'Omar Hassan', 'Laptop', 130.75), entered(7, 'Ali', 'Laser Printer', 85.5)));

const pair: Ticket[] = [['firstTicket', 601, 'Maha', 'Printer', 45], ['secondTicket', 602, 'Omar', 'Laptop', 120]];
const count = 'cout << "Number of tickets: " << tickets.size();';
const listCode = program(`${records(...pair)}\n\nvector<RepairTicket> tickets;\n\n${pushAll('firstTicket', 'secondTicket')}\n\n${count}`, TICKET, true);
const listStarter = program(`${records(...pair)}\n\n// أنشئ القائمة وأضف السجلين واعرض العدد`, TICKET, true);
const salmaTicket: Ticket = ['thirdTicket', 603, 'Salma', 'Scanner', 70];
const listOfThree = program(`${records(...pair, salmaTicket)}\n\nvector<RepairTicket> tickets;\n\n${pushAll('firstTicket', 'secondTicket', 'thirdTicket')}\n\n${count}`, TICKET, true);
/** يطبع كل السجلات بعد كود الطالب، فيُفحص ما دخل القائمة فعلاً. */
const revealTickets: [string, string] = ['return 0;', `cout << "|" << endl;
    for (int i = 0; i < tickets.size(); i = i + 1) {
        cout << tickets[i].number << tickets[i].customer << tickets[i].device << tickets[i].estimatedCost << endl;
    }
    return 0;`];
const employeeListStarter = program(`EmployeeRecord first;
first.id = 1;
first.name = "Ali";

EmployeeRecord second;
second.id = 2;
second.name = "Sara";

// أنشئ قائمة staff وأضف الموظفين، ثم اعرض العدد`, EMPLOYEE_RECORD, true);
const employeeListSolution = employeeListStarter.replace(/\/\/.*$/m,
  'vector<EmployeeRecord> staff;\n    staff.push_back(first);\n    staff.push_back(second);\n    cout << staff.size();');
const revealStaff: [string, string] = ['return 0;', `cout << "|";
    for (int i = 0; i < staff.size(); i = i + 1) {
        cout << staff[i].id << staff[i].name;
    }
    return 0;`];

const three = (maha: number, omar: number, salma: number): Record<'maha' | 'omar' | 'salma', Ticket> => ({
  maha: ['firstTicket', maha, 'Maha', 'Printer', 45],
  omar: ['secondTicket', omar, 'Omar', 'Laptop', 120],
  salma: ['thirdTicket', salma, 'Salma', 'Scanner', 70],
});
const set = three(701, 702, 703);
const listOf = (...list: Ticket[]) => `${records(...list)}\n\nvector<RepairTicket> tickets;\n\n${pushAll(...list.map((entry) => entry[0]))}`;
const elementCode = program(`${listOf(set.maha, set.omar, set.salma)}

cout << "Customer: " << tickets[1].customer << endl;

tickets[1].estimatedCost = 135;

cout << "Updated cost: " << tickets[1].estimatedCost;`, TICKET, true);
const elementStarter = program(`${listOf(set.maha, set.omar, set.salma)}\n\n// نفّذ المطلوب هنا`, TICKET, true);
const shuffledStarter = program(`${listOf(set.omar, set.salma, set.maha)}\n\n// نفّذ المطلوب بالترتيب الجديد`, TICKET, true);
const fourth: Ticket = ['fourthTicket', 704, 'Ali', 'Monitor', 60];
const fourStarter = program(`${listOf(set.salma, fourth, set.maha, set.omar)}\n\n// اعرض صاحب السجل الثالث، ثم عدّل الأول`, TICKET, true);

const access = (index: number, field: string) => `tickets\\s*\\[\\s*${index}\\s*\\]\\s*\\.\\s*${field}`;

const reportSet: Ticket[] = [['first', 801, 'Maha', 'Printer', 45], ['second', 802, 'Omar', 'Laptop', 120], ['third', 803, 'Salma', 'Scanner', 70]];
const reportData = `vector<RepairTicket> tickets;\n\n${records(...reportSet)}\n\n${pushAll('first', 'second', 'third')}`;
const eachTicket = (...lines: string[]) => `for (int i = 0; i < tickets.size(); i = i + 1) {\n${lines.map((line) => `    ${line}`).join('\n')}\n}`;
const line = (label: string, field: string) => `cout << "${label}: " << tickets[i].${field} << endl;`;
const reportCode = program(`${reportData}\n\n${eachTicket(line('Ticket', 'number'), line('Customer', 'customer'), line('Device', 'device'),
  line('Cost', 'estimatedCost'), 'cout << "--------------------" << endl;')}`, TICKET, true);
const shortLoop = eachTicket(line('Ticket', 'number'), line('Customer', 'customer'), line('Cost', 'estimatedCost'));
const reportStarter = program(`${reportData}\n\n// اكتب حلقة التقرير`, TICKET, true);
const reportSolution = program(`${reportData}\n\n${shortLoop}`, TICKET, true);
const loopBound = has('<\\s*tickets\\s*\\.\\s*size\\s*\\(\\s*\\)');
/** سجل واحد، وثلاثة، وأربعة، وترتيب مختلف: الحلقة نفسها يجب أن تعمل. */
const reportCheck = all(ran, has('\\bfor\\s*\\('), loopBound, same(reportSolution, [],
  [['tickets.push_back(second);', ''], ['tickets.push_back(third);', '']],
  [['tickets.push_back(third);', 'tickets.push_back(third);\n    tickets.push_back(first);']],
  [['tickets.push_back(first);', 'tickets.push_back(third);'], ['tickets.push_back(third);', 'tickets.push_back(first);']]));

// ---------- المشروع ----------
const loanFields = [['cardNumber', 'Card number'], ['borrower', 'Borrower'], ['bookTitle', 'Book'], ['loanDays', 'Loan days']] as const;
const loanHead = `vector<LibraryLoan> loans;

int numberOfLoans;

cout << "Number of loans: ";
cin >> numberOfLoans;`;
const readNumber = `cout << "\\nCard number: ";
    cin >> currentLoan.cardNumber;`;
const readDays = `cout << "Loan days: ";
    cin >> currentLoan.loanDays;`;
const inputLoop = (swapped = false) => `for (int i = 0; i < numberOfLoans; i = i + 1) {
    LibraryLoan currentLoan;

    ${readNumber}

    ${swapped ? `cout << "Book title: ";
    getline(cin >> ws, currentLoan.bookTitle);

    cout << "Borrower name: ";
    getline(cin, currentLoan.borrower);` : `cout << "Borrower name: ";
    getline(cin >> ws, currentLoan.borrower);

    cout << "Book title: ";
    getline(cin, currentLoan.bookTitle);`}

    ${readDays}

    loans.push_back(currentLoan);
}`;
const loanReport = `cout << "\\n--- Library Loans Report ---" << endl;

for (int i = 0; i < loans.size(); i = i + 1) {
${loanFields.map(([field, label]) => `    cout << "${label}: ";\n    cout << loans[i].${field} << endl;`).join('\n\n')}

    cout << "----------------------" << endl;
}`;
const loanStarter = program('// أنشئ قائمة سجلات الاستعارة هنا', LOAN, true);
const loanList = program('vector<LibraryLoan> loans;', LOAN, true);
const loanReading = program(`${loanHead}\n\n${inputLoop()}`, LOAN, true);

type Loan = [card: number, borrower: string, title: string, days: number];
const loanCases: Loan[][] = [
  [[1001, 'Layla Hassan', 'Clean Code', 14], [1002, 'Omar Ali', 'C++ Basics', 7]],
  [[5, 'Nora', 'Introduction to C++ Programming', 30]],
  [[1, 'Ali', 'Dune', 3], [2, 'Sara Omar', 'The Little Prince', 10], [3, 'Huda', 'Emma', 21]],
];
const loanInput = (loans: Loan[], swapped = false) => `${loans.length}\n${loans
  .map(([card, borrower, title, days]) => [card, ...(swapped ? [title, borrower] : [borrower, title]), days].join('\n')).join('\n')}\n`;
const loanOutput = (loans: Loan[], swapped = false) => `Number of loans: ${loans.map(() => `\nCard number: ${swapped
  ? 'Book title: Borrower name: ' : 'Borrower name: Book title: '}Loan days: `).join('')}\n--- Library Loans Report ---\n${loans
  .map((loan) => `${loanFields.map(([, label], index) => `${label}: ${loan[index]}`).join('\n')}\n----------------------\n`).join('')}`;
const loanTests = (swapped = false): CheckCondition => tests(...loanCases.map((loans): [string, string] => [loanInput(loans, swapped), loanOutput(loans, swapped)]));
/** مرحلة الإدخال: تُفحص القائمة بطباعة خفية لكل حقولها. */
const readingCheck: CheckCondition = {
  type: 'mutate_and_run',
  referenceCode: loanReading,
  tests: loanCases.map((loans, index) => ({
    input: loanInput(loans), hidden: index > 0,
    replacements: [{ from: 'return 0;', to: `cout << "|" << endl;
    for (int i = 0; i < loans.size(); i = i + 1) {
        cout << loans[i].cardNumber << loans[i].borrower << loans[i].bookTitle << loans[i].loanDays << endl;
    }
    return 0;` }],
  })),
};

// ---------- مهمة النقل: استلام البضائع ----------
type Receipt = [number: number, supplier: string, item: string, quantity: number];
const receiptCases: Receipt[][] = [
  [[1, 'Al Noor Trading', 'Blue Pens', 200], [2, 'Sami', 'Paper', 50]],
  [[9, 'Gulf Foods', 'Olive Oil', 12]],
  [[3, 'Huda', 'Desks', 4], [4, 'City Supplies', 'Office Chairs', 6], [5, 'Omar', 'Lamps', 15]],
];
const receiptTests = tests(...receiptCases.map((list): [string, string] => [
  `${list.length}\n${list.map((entry) => entry.join('\n')).join('\n')}\n`,
  list.map(([number, supplier, item, quantity]) => `Receipt: ${number}\nSupplier: ${supplier}\nItem: ${item}\nQuantity: ${quantity}\n`).join(''),
]));
const receiptStarter = program('// اكتب برنامجك هنا', '// عرّف نوع سجل الاستلام هنا', true);

const plan: Array<[id: string, title: string, steps: SceneStep[]]> = [
  // المشهد 1: المشكلة
  ['rc-mix', 'خطأ في تقرير الصيانة', [
    ...show(looseCode, false),
    say('موظف في مركز صيانة يعدّ تقرير الطلب الأول **501**:\n\nالعميلة `Maha`، وجهازها `Printer`، وتكلفته `45`.\n\nسأشغّل برنامجه.', 'welcome'),
    next,
    run,
    say('اقرأ التقرير.\n\nهل طلبت Maha إصلاح `Laptop` بتكلفة `120`؟\n\nلا. هذه بيانات الطلب **الثاني**.', 'surprised'),
    next,
    say('لم يظهر خطأ ترجمة؛ فالأسماء والأنواع صحيحة.\n\nلكن كل معلومة في متغير منفصل، وعلينا أن نتذكر بأنفسنا ما يخص كل طلب.', 'thinking'),
    next,
    { set_editable: true },
    say('أصلح التقرير: حدّد السطرين الخاطئين وعدّلهما، ثم اضغط «تشغيل».'),
    task(all(ran, has('<<\\s*device1\\b'), has('<<\\s*cost1\\b'), prints('Ticket: 501\nCustomer: Maha\nDevice: Printer\nCost: 45')), [
      'راجع الأرقام في أسماء المتغيرات التي استخدمها التقرير.',
      'التقرير يخص الطلب الأول، لكن سطري الجهاز والتكلفة يستخدمان متغيرات الثاني.',
      'استخدم `device1` و`cost1`.',
    ]),
    say('الآن ظهرت بيانات Maha الصحيحة.', 'proud'),
    next,
    say('تخيل طلباً ثالثاً، ثم **30** طلباً بالأسلوب نفسه.\n\nلكل طلب أربعة متغيرات، أي **120** متغيراً عليك ألا تخلط بينها.'),
    next,
    ...ask('rc-compiler'),
    ...ask('rc-organize'),
    ...ask('rc-thirty'),
    say('تحقق على تقرير آخر: فاتورة طبعت رقم الفاتورة الأولى، واسم عميل الثانية، ومبلغ الأولى.', 'thinking'),
    next,
    ...ask('rc-invoice'),
  ]],
  // المشهد 2: struct
  ['rc-define', 'شكل سجل الصيانة', [
    ...show(formatCode, false),
    mark('struct RepairTicket {'),
    say('قرر المركز اعتماد نموذج موحد: رقم، وعميل، وجهاز، وتكلفة تقديرية.\n\nفي C++ نعرّف **نوعاً جديداً** يجمع هذه الحقول، بالكلمة `struct`.'),
    next,
    mark('double estimatedCost;'),
    say('`RepairTicket` اسم النوع، وداخل القوسين حقوله، ولكل حقل نوع واسم.\n\nولاحظ `;` بعد القوس الأخير `}`، فهي ضرورية.'),
    next,
    say('انتبه: لم نسجل أي طلب بعد.\n\nكتبنا فقط **شكل** الطلب.'),
    next,
    run,
    next,
    ...show(formatStarter, true),
    say('دورك. أضف الحقلين الناقصين:\n\n- `device` لنوع الجهاز.\n- `estimatedCost` للتكلفة، وقد تكون عشرية.\n\nثم اضغط «تشغيل».'),
    task(all(ran, has('\\bstring\\s+device\\s*;'), has('\\bdouble\\s+estimatedCost\\s*;'), prints('Repair ticket format is ready')), [
      'كل معلومة داخل القوسين تحتاج إلى نوع ثم اسم ثم `;`.',
      'الجهاز نص، والتكلفة قيمة قد تكون عشرية.',
      'ابدأ بحقل الجهاز: ما نوع النصوص؟',
    ]),
    say('صحيح.', 'proud'),
    next,
    ...ask('rc-name'),
    ...ask('rc-int'),
    ...ask('rc-created'),
    ...show(hallStarter, true),
    say('تحقق على سياق آخر: سجل **حجز قاعة**.\n\nاكتب في كل خانة النوع المناسب ثم اسم الحقل ثم `;`.'),
    task(all(ran, has('struct\\s+HallBooking\\s*\\{[^}]*\\bint\\s+bookingNumber\\s*;'), has('\\bstring\\s+ownerName\\s*;'),
      has('\\bstring\\s+hallName\\s*;'), has('\\bdouble\\s+deposit\\s*;')), [
      'اسأل عن كل حقل: أهو عدد صحيح، أم نص، أم مبلغ قد يكون عشرياً؟',
      'رقم الحجز عدد صحيح، والاسمان نصان.',
      'العربون مبلغ مالي، فقد يكون فيه كسر.',
    ]),
    say('ممتاز. اخترت الأنواع بحسب القيم، لا بنسخ المثال.', 'proud'),
    { mark_concept_learned: { concept_id: 'record-define' } },
    next,
  ]],
  // المشهد 3: إنشاء سجل
  ['rc-create', 'أنشئ سجلاً فعلياً', [
    ...show(createCode, false),
    mark('RepairTicket firstTicket;'),
    say('وصلت أول معاملة.\n\nكما تنشئ `int age;` تنشئ سجلاً من نوعك:\n\n' + block('RepairTicket firstTicket;') + '\n\nالنوع أولاً، ثم اسم المتغير، ثم `;`.'),
    next,
    say('تنبيه: إنشاء السجل لا يعني أن حقوله فيها بيانات صالحة.\n\nلن نقرأ حقلاً قبل أن نعطيه قيمة.'),
    next,
    run,
    next,
    ...show(createStarter, true),
    say('دورك. أنشئ سجلين، كلٌّ بتعليمة مستقلة:\n\n- `firstTicket`\n- `secondTicket`'),
    task(all(ran, has('\\bRepairTicket\\s+firstTicket\\s*;'), has('\\bRepairTicket\\s+secondTicket\\s*;')), [
      '`RepairTicket` هو اسم النوع.',
      'كل سجل يحتاج إلى اسم خاص به.',
      'الصيغة: النوع، ثم اسم المتغير، ثم `;`.',
    ]),
    say('صحيح: سجلان من نوع واحد.', 'proud'),
    next,
    ...ask('rc-type-vs-variable'),
    ...ask('rc-is-variable'),
    ...ask('rc-has-data'),
    ...show(employeesStarter, true),
    say('هنا نوع آخر اسمه `EmployeeRecord`.\n\nأنشئ منه متغيرين باسمين تختارهما.'),
    task(all(ran, has('\\bEmployeeRecord\\s+(\\w+)\\s*;[\\s\\S]*?\\bEmployeeRecord\\s+(?!\\1\\b)\\w+\\s*;')), [
      'النوع هو `EmployeeRecord`.',
      'تعليمتان، وباسمين مختلفين.',
    ]),
    say('أحسنت.', 'proud'),
    next,
    ...ask('rc-define-once'),
    { mark_concept_learned: { concept_id: 'record-variable' } },
  ]],
  // المشهد 4: النقطة
  ['rc-fields', 'سجّل البيانات في الحقول', [
    ...show(fieldsCode, false),
    mark('firstTicket.customer = "Maha";'),
    say('لنملأ السجل.\n\nنكتب اسم السجل، ثم **نقطة**، ثم اسم الحقل:\n\n' + block('firstTicket.customer = "Maha";') + '\n\nالنقطة `.` تعني: ادخل إلى حقل داخل هذا السجل.'),
    next,
    run,
    say('وبالطريقة نفسها نقرأ: `cout << firstTicket.customer` تعرض ما في الحقل، ولا تغيّره.'),
    next,
    ...show(salmaStarter, true),
    say('دورك. الطلب: الرقم `610`، العميلة `Salma`، الجهاز `Scanner`، التكلفة `70`.\n\n1. أنشئ سجلاً باسم `firstTicket`.\n2. خزّن القيم الأربع.\n3. اطبع سطرين فقط:\n\n```\nTicket: 610\nCustomer: Salma\n```'),
    task(all(ran, same(salmaSolution, [['return 0;', 'cout << "|" << firstTicket.number << firstTicket.customer << firstTicket.device << firstTicket.estimatedCost;\n    return 0;']])), [
      'حدّد أولاً اسم السجل، ثم أنشئه.',
      'بعد اسم السجل ضع النقطة، ثم اسم الحقل.',
      'أنهِ كل سطر مطبوع بـ `endl`، وانتبه إلى المسافة بعد النقطتين.',
    ]),
    say('ممتاز.', 'proud'),
    next,
    ...ask('rc-dot'),
    ...ask('rc-store-or-show'),
    ...ask('rc-whole'),
    ...show(storeStarter, true),
    say('سياق جديد: موظف متجر، والسجل هذه المرة اسمه `employee`.\n\nخزّن الاسم `Nora` في حقله، ثم اطبع **رقم** الموظف وحده.'),
    task(all(ran, has('\\bemployee\\s*\\.\\s*name\\s*=\\s*"Nora"\\s*;'), prints('25'),
      same(storeSolution, [['return 0;', 'cout << "|" << employee.name;\n    return 0;']])), [
      'ما اسم السجل هنا؟ وما اسم الحقل؟',
      'اسم السجل قبل النقطة، واسم الحقل بعدها.',
    ]),
    say('أحسنت. فرّقت بين اسم السجل واسم الحقل.', 'proud'),
    { mark_concept_learned: { concept_id: 'record-field' } },
    next,
  ]],
  // المشهد 5: الاستقلال
  ['rc-independent', 'صحّح سجلاً دون غيره', [
    ...show(independentCode, false),
    mark('firstTicket.estimatedCost = 55;'),
    say('طلبان من النوع نفسه، لكن **لكلٍّ قيمه**.\n\nتكلفة الطلب الأول يجب أن تصير `55`. نحدد السجل، ثم الحقل.'),
    next,
    run,
    say('تغيّرت تكلفة Maha وحدها.\n\nأسماء الحقول متطابقة، لكن السجل قبل النقطة مختلف.'),
    next,
    ...show(omarStarter, true),
    say('دورك. عدّل تكلفة طلب **Omar** فقط إلى `135`، ثم شغّل.'),
    task(all(ran, has('\\bsecondTicket\\s*\\.\\s*estimatedCost\\s*=\\s*135\\s*;'), lacks('\\bfirstTicket\\s*\\.\\s*estimatedCost\\s*=\\s*135'), prints('Maha: 45\nOmar: 135')), [
      'أي سجل يخص Omar؟',
      'اسمه `secondTicket`.',
      'غيّر حقل التكلفة فيه وحده.',
    ]),
    say('صحيح.', 'proud'),
    next,
    ...ask('rc-unchanged'),
    ...ask('rc-two-costs'),
    ...ask('rc-redefine'),
    ...show(salaryStarter, true),
    say('تحقق: موظفان. ارفع راتب `Sara` وحدها إلى `1000`.'),
    task(all(ran, has('\\bsecond\\s*\\.\\s*salary\\s*=\\s*1000\\s*;'), prints('Ali: 1200\nSara: 1000')), [
      'أي متغير يحمل اسم Sara؟',
      'عدّل حقل الراتب في ذلك السجل فقط.',
    ]),
    say('أحسنت.', 'proud'),
    next,
    ...ask('rc-salary-kept'),
    { mark_concept_learned: { concept_id: 'record-independent' } },
  ]],
  // المشهد 6: الإدخال
  ['rc-input', 'سجّل الطلب من لوحة المفاتيح', [
    ...show(inputCode, false),
    mark('cin >> ticket.number;'),
    say('موظف الاستقبال لا يفتح الكود مع كل طلب.\n\n`cin` كما تعرفها، لكن القيمة تذهب إلى **حقل**:\n\n' + block('cin >> ticket.number;')),
    next,
    mark('getline(cin >> ws, ticket.customer);'),
    say('الاسم قد يكون كلمتين، فنقرؤه بـ `getline`.\n\nو`ws` تتخطى نهاية السطر الباقية بعد قراءة الرقم.\n\nضغطك «التالي» يبدأ تشغيلي للبرنامج؛ اكتب القيم في الطرفية، مثل `512` ثم `Maha Ali` ثم `Laser Printer` ثم `85.5`.'),
    next,
    run,
    say('كل قيمة ذهبت إلى الحقل الذي يخصها.'),
    next,
    ...show(inputStarter, true),
    say('دورك. أكمل السطرين الناقصين، ثم شغّل وأدخل:\n\n`520` ثم `Omar Hassan` ثم `Laptop` ثم `130.75`.'),
    task(inputCheck, [
      'انظر إلى اسم الحقل الذي تريد تخزين القيمة داخله.',
      'اسم الجهاز قد يحتوي على مسافة، فنقرأ السطر كاملاً.',
      'للجهاز `getline`، وللتكلفة `cin >>`.',
    ]),
    say('صحيح.\n\nشغّل مرة أخرى، واكتب اسم جهاز من **كلمتين**.', 'proud'),
    task(all(inputCheck, { type: 'output_matches_regex', pattern: 'Device: \\S+[ \\t]+\\S' }), [
      'مثلاً: `Laser Printer`.',
      'إن ظهرت كلمة واحدة، راجع طريقة قراءة الجهاز.',
    ]),
    say('الاسم كامل.', 'proud'),
    next,
    ...ask('rc-ticket-number'),
    ...ask('rc-why-getline'),
    ...ask('rc-cin-name'),
    ...ask('rc-input-order'),
    { mark_concept_learned: { concept_id: 'record-input' } },
  ]],
  // المشهد 7: vector من السجلات
  ['rc-list', 'قائمة من السجلات', [
    ...show(listCode, false),
    mark('vector<RepairTicket> tickets;'),
    say('المركز لا يستقبل طلباً واحداً.\n\nتعرف `vector<int>` للأعداد. ضع نوعك بين `< >` فتصبح عناصر القائمة **سجلات كاملة**:\n\n' + block('vector<RepairTicket> tickets;')),
    next,
    mark('tickets.push_back(firstTicket);'),
    say('`push_back` هنا تضيف السجل كله بوصفه عنصراً واحداً: الرقم والعميل والجهاز والتكلفة.'),
    next,
    run,
    next,
    ...show(listStarter, true),
    say('دورك:\n\n1. أنشئ قائمة `tickets`.\n2. أضف السجلين بالترتيب.\n3. اعرض العدد بهذا الشكل: `Number of tickets: 2`، واستخدم `size()`.'),
    task(all(ran, has('vector\\s*<\\s*RepairTicket\\s*>\\s*tickets\\s*;'), has('tickets\\s*\\.\\s*size\\s*\\(\\s*\\)'),
      prints('Number of tickets: 2'), same(listCode, [revealTickets])), [
      'ما نوع الأشياء التي ستحتويها القائمة؟',
      'هي سجلات من النوع `RepairTicket`.',
      'بعد تعريف القائمة أضف كل سجل بـ `push_back`.',
    ]),
    say('صحيح.\n\nالآن أضف سجلاً ثالثاً `thirdTicket`: الرقم `603`، العميلة `Salma`، الجهاز `Scanner`، التكلفة `70`. ثم أضفه إلى القائمة قبل سطر العرض.', 'proud'),
    task(all(ran, has('tickets\\s*\\.\\s*size\\s*\\(\\s*\\)'), prints('Number of tickets: 3'), same(listOfThree, [revealTickets])), [
      'أنشئ السجل واملأ حقوله الأربعة.',
      'ثم أضف السجل كله إلى القائمة، لا أحد حقوله.',
    ]),
    say('ثلاثة سجلات في قائمة واحدة.', 'proud'),
    next,
    ...ask('rc-element-type'),
    ...ask('rc-push-what'),
    ...ask('rc-int-vs-record'),
    ...show(employeeListStarter, true),
    say('تحقق على نوع آخر: أنشئ قائمة `staff` للموظفين، وأضف الموظفين، ثم اطبع العدد وحده.'),
    task(all(ran, has('vector\\s*<\\s*EmployeeRecord\\s*>\\s*staff\\s*;'), prints('2'), same(employeeListSolution, [revealStaff])), [
      'ما نوع سجل الموظف هنا؟',
      'ضع اسم النوع بين `<` و`>`.',
    ]),
    say('أحسنت. نوع عنصر القائمة هو نوع السجل.', 'proud'),
    { mark_concept_learned: { concept_id: 'record-list' } },
    next,
  ]],
  // المشهد 8: الوصول داخل القائمة
  ['rc-element', 'طلب محدد داخل القائمة', [
    ...show(elementCode, false),
    mark('tickets[1].estimatedCost = 135;'),
    say('اتصل Omar، وطلبه **الثاني** في القائمة.\n\nخطوتان: `tickets[1]` تختار السجل، ثم `.estimatedCost` تختار الحقل.'),
    next,
    run,
    next,
    ...show(elementStarter, true),
    say('دورك، كلٌّ في سطر:\n\n1. اعرض اسم العميل في الطلب **الأول**.\n2. اعرض جهاز الطلب **الثالث**.\n3. عدّل تكلفة الطلب **الثاني** إلى `150`.\n4. اعرض التكلفة بعد التعديل.'),
    task(all(ran, has(access(0, 'customer')), has(access(2, 'device')), has(`${access(1, 'estimatedCost')}\\s*=\\s*150\\s*;`), prints('Maha\nScanner\n150')), [
      'العدّ يبدأ من صفر.',
      'بعد اختيار السجل اختر الحقل بالنقطة.',
      'الثالث موقعه 2، وأنهِ كل سطر بـ `endl`.',
    ]),
    say('صحيح.\n\nسأغيّر الآن ترتيب السجلات في القائمة.', 'proud'),
    next,
    ...show(shuffledStarter, true),
    say('اقرأ أسطر `push_back` جيداً، ثم:\n\n1. اعرض اسم `Maha`.\n2. اعرض جهاز `Salma`.\n3. عدّل تكلفة `Omar` إلى `150` واعرضها.'),
    task(all(ran, has(access(2, 'customer')), has(access(1, 'device')), has(`${access(0, 'estimatedCost')}\\s*=\\s*150\\s*;`), prints('Maha\nScanner\n150')), [
      'من أضيف أولاً صار في الموقع 0.',
      'رتّبهم من أسطر `push_back`، لا من ترتيب تعريفهم.',
    ]),
    say('أحسنت. اعتمدت على الموقع الحالي، لا على رقم حفظته.', 'proud'),
    next,
    ...ask('rc-index-part'),
    ...ask('rc-field-part'),
    ...ask('rc-third-index'),
    ...show(fourStarter, true),
    say('قائمة من أربعة سجلات:\n\n1. اعرض اسم صاحب السجل **الثالث**.\n2. ثم عدّل تكلفة السجل **الأول** إلى `80` واعرضها.'),
    task(all(ran, has(access(2, 'customer')), has(`${access(0, 'estimatedCost')}\\s*=\\s*80\\s*;`), prints('Maha\n80')), [
      'انظر إلى ترتيب أسطر `push_back`.',
      'الثالث موقعه 2، والأول موقعه 0.',
    ]),
    say('صحيح.\n\nوالآن سؤال قبل أي تشغيل.', 'proud'),
    next,
    ...ask('rc-out-of-range'),
    { mark_concept_learned: { concept_id: 'record-element' } },
  ]],
  // المشهد 9: التقرير
  ['rc-report', 'تقرير بكل السجلات', [
    ...show(reportCode, false),
    mark('i < tickets.size()'),
    say('قد يكون عدد الطلبات 3 أو 100، فلا نكتب أمراً لكل طلب.\n\nفي كل دورة تتغير `i`، فيتغير السجل `tickets[i]`، ثم نصل إلى حقوله بالنقطة.'),
    next,
    run,
    next,
    ...ask('rc-first-i'),
    ...ask('rc-second-turn'),
    ...ask('rc-why-size'),
    ...show(reportStarter, true),
    say('دورك. اكتب حلقة تعرض لكل طلب ثلاثة أسطر فقط:\n\n```\nTicket: 801\nCustomer: Maha\nCost: 45\n```'),
    task(reportCheck, [
      'راقب كيف تتغير `i` في كل دورة.',
      'استخدم `tickets[i]` ثم النقطة ثم اسم الحقل.',
      'الشرط `i < tickets.size()`، وأنهِ كل سطر بـ `endl`.',
    ]),
    say('تقريرك يعمل.\n\nالآن سنضيف طلباً رابعاً دون أن نغيّر الحلقة. هل سيظهر في التقرير؟ فكّر قبل أن تشغّل.', 'proud'),
    next,
    ...ask('rc-fourth-shows'),
    say('تحقق بنفسك: **قبل الحلقة** أنشئ سجلاً باسم `fourth`:\n\nالرقم `804`، العميل `Ali`، الجهاز `Monitor`، التكلفة `60`.\n\nأضفه إلى القائمة، ثم شغّل دون تعديل الحلقة.'),
    task(all(ran, has('push_back\\s*\\(\\s*fourth\\s*\\)'), loopBound, { type: 'output_matches_regex', pattern: 'Ticket: 803[\\s\\S]*Ticket: 804\\s+Customer: Ali\\s+Cost: 60\\s*$' }), [
      'أنشئ السجل واملأ حقوله ثم `push_back`.',
      'ضع هذه الأسطر فوق سطر `for`.',
    ]),
    say('ظهر الطلب الرابع، ولم تكتب له أمر طباعة واحداً.', 'proud'),
    { mark_concept_learned: { concept_id: 'record-report' } },
    next,
  ]],
];

// المشهد 10: المشروع
const project: Scene = {
  id: 'rc-project',
  title: 'المشروع الختامي: استعارة الكتب',
  checkpoint: true,
  goal: 'برنامج يعرّف سجل استعارة، ويستقبل عدة سجلات في vector، ثم يطبعها بحلقة.',
  steps: [
    ...show(loanStarter, true),
    say('مكتبة صغيرة تنظم الاستعارة: رقم البطاقة، واسم المستعير، وعنوان الكتاب، ومدة الاستعارة.\n\nبيانات جديدة، والمشكلة نفسها.\n\n**المرحلة 1:** اقرأ تعريف `LibraryLoan` في الأعلى.'),
    next,
    ...ask('lb-card-type'),
    ...ask('lb-title-type'),
    ...ask('lb-define-once'),
    say('**المرحلة 2:** داخل `main` أنشئ قائمة اسمها `loans` تستقبل سجلات `LibraryLoan`، ثم شغّل.'),
    task(all(ran, has('vector\\s*<\\s*LibraryLoan\\s*>\\s*loans\\s*;')), ['ما نوع العنصر الذي ستخزنه القائمة؟', 'ضعه بين `<` و`>`.']),
    say('صحيح.', 'proud'),
    next,
    ...ask('lb-whole-record'),
    say('**المرحلة 3:** اسأل المستخدم عن العدد بـ `"Number of loans: "` واقرأه في `numberOfLoans`.\n\nثم في حلقة: أنشئ `currentLoan`، واقرأ حقوله بهذه الرسائل حرفياً، ثم أضفه إلى `loans`:\n\n```\n"\\nCard number: "\n"Borrower name: "\n"Book title: "\n"Loan days: "\n```\n\nلا تضع `endl` بعد الرسائل.'),
    task(all(ran, has('push_back\\s*\\('), readingCheck), [
      'أنشئ السجل داخل الحلقة، لا خارجها.',
      'اسم المستعير وعنوان الكتاب نصوص قد تحتوي على مسافات.',
      'بعد `cin >>` استخدم `ws` مع أول `getline`، وأضف السجل في آخر الدورة.',
    ]),
    say('السجلات كلها وصلت إلى القائمة.', 'proud'),
    next,
    say('**المرحلة 4:** بعد حلقة الإدخال اطبع العنوان `"\\n--- Library Loans Report ---"` ثم `endl`.\n\nثم بحلقة ثانية، لكل سجل:\n\n```\nCard number: 1001\nBorrower: Layla Hassan\nBook: Clean Code\nLoan days: 14\n----------------------\n```\n\n(22 شرطة في السطر الأخير.)'),
    task(all(ran, has('<\\s*loans\\s*\\.\\s*size\\s*\\(\\s*\\)'), loanTests()), [
      'استخدم حلقة ثانية حتى `loans.size()`.',
      'اكتب `loans[i]` ثم النقطة ثم اسم الحقل.',
      'هل عرضت كل الحقول التي قرأتها؟ راجع العناوين حرفياً.',
    ]),
    say('برنامج المكتبة يعمل: بسجل واحد، وبثلاثة، وبعناوين من عدة كلمات. 🎉', 'proud'),
    next,
    say('**اختبار أخير للترتيب:** في حلقة الإدخال، اقرأ **عنوان الكتاب قبل اسم المستعير**.\n\nانتبه: `ws` يجب أن تبقى مع أول `getline`. والتقرير لا يتغير.\n\nثم شغّل، وأدخل العنوان أولاً.'),
    task(all(ran, has('Book title[\\s\\S]*Borrower name'), loanTests(true)), [
      'انقل سطري العنوان فوق سطري الاسم.',
      '`getline` الأولى تأخذ `cin >> ws`، والثانية `cin` وحدها.',
    ]),
    say('صحيح: تغيّر ترتيب الإدخال، وبقي كل حقل في مكانه.', 'proud'),
    next,
    ...ask('lb-why-struct'),
    ...ask('lb-same-record'),
    ...ask('lb-why-vector'),
    ...ask('lb-why-all'),
    ...show(receiptStarter, true),
    say('مهمة جديدة من الصفر: **استلام البضائع** في متجر. لكل عملية: رقم استلام، واسم مورد، واسم صنف، وكمية.\n\nاختر الأسماء والأنواع بنفسك.'),
    next,
    say('البرنامج:\n\n1. يقرأ عدد العمليات.\n2. لكل عملية يقرأ: الرقم، ثم المورد، ثم الصنف، ثم الكمية. **دون طباعة أي رسائل.**\n3. يخزن السجلات في `vector`.\n4. يطبع لكل سجل:\n\n```\nReceipt: 1\nSupplier: Sami\nItem: Paper\nQuantity: 50\n```'),
    task(all(ran, has('\\bstruct\\s+\\w+\\s*\\{'), has('\\bvector\\s*<\\s*\\w+\\s*>'), has('push_back\\s*\\('), has('\\bfor\\s*\\([\\s\\S]*\\bfor\\s*\\('), receiptTests), [
      'ابدأ بالبيانات التي تخص عملية واحدة، وعرّف نوعاً يضمها.',
      'أنشئ قائمة من نوعك، وفي حلقة الإدخال أضف كل سجل.',
      'المورد والصنف قد يكونان من كلمتين: `getline(cin >> ws, ...)`.',
      'حلقة ثانية للتقرير، وأنهِ كل سطر بـ `endl`.',
    ]),
    say('هذا هو المطلوب من الدرس: أخذت مشكلة جديدة، ونظمت سجلها، ثم قائمة سجلاتها، دون أن تخلط بين بياناتها.', 'proud'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'records-project' } },
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, steps], index): Scene => ({ id, title, steps, next: plan[index + 1]?.[0] ?? project.id })),
  project,
];

export const recordsChallenge: Challenge = {
  id: 'records',
  number: 10,
  title: 'تنظيم السجلات بـ struct',
  shortTitle: 'struct',
  description: 'بيانات مترابطة تبقى معاً في سجل واحد.',
  learn: 'تنظم بيانات السجل الواحد بـ struct، ثم تجمع السجلات في vector وتعرضها بحلقة.',
  duration: '٤٥–٦٠ دقيقة',
  icon: 'struct',
  starterCode: looseCode,
  scenes,
};
