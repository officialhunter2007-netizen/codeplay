import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';
import { closingScene, mutate, structure } from './advanced';

const say = (text: string): SceneStep => ({ say: text });
const ask = (id: string): SceneStep => ({ quick_check: { question_id: id } });
const load = (code: string): SceneStep[] => [{ set_code: { code, mode: 'instant' } }, { set_editable: true }];
const task = (text: string, conditions: CheckCondition[], hints: string[]): SceneStep => (
  { give_task: { text, check: { type: 'all', conditions: [{ type: 'ran_without_error' }, ...conditions] }, hints } }
);
const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const byRef = (functionName: string, name: string) => structure('reference-parameter', { functionName, name });
const next = (id: string): SceneStep => ({ goto: { scene_id: id } });

const program = (body: string) => `#include <iostream>\nusing namespace std;\n\n${body}\n`;
const main = (body: string, before = '') => program(`${before}int main() {\n${body.split('\n').map((l) => `    ${l}`).join('\n')}\n    return 0;\n}`);
const money = program(`void addMoney(int balance, int amount) {\n    balance = balance + amount;\n}\n\nint main() {\n    int accountOne = 500;\n    int accountTwo = 900;\n\n    addMoney(accountOne, 100);\n\n    cout << "Account one: " << accountOne << endl;\n    cout << "Account two: " << accountTwo << endl;\n    return 0;\n}`);
const hours = main('int hours = 8;\nint* p = &hours;\n\n// اجعل الساعات 12 باستخدام p\n\ncout << hours;');
const safe = main('int* balancePointer = nullptr;\n\nif (balancePointer != nullptr) {\n    cout << *balancePointer;\n}\nelse {\n    cout << "No valid address";\n}');
const deposit = main('int balance = 500;\ndeposit(balance, 100);\ncout << "Balance: " << balance;', 'void deposit(int balance, int amount) {\n    balance = balance + amount;\n}\n\n');
const work = main('int hours = 8;\n// استدع increaseHours هنا وأضف 3\ncout << hours;', 'void increaseHours(int* hoursPointer, int extraHours) {\n    // Complete the function.\n}\n\n');
const workDone = work.replace('// Complete the function.', 'if (hoursPointer != nullptr) *hoursPointer += extraHours;').replace('// استدع increaseHours هنا وأضف 3', 'increaseHours(&hours, 3);');
const staff = main('int aliHours = 40;\nint saraHours = 35;\n// أضف 5 ساعات لسارة فقط\ncout << "Ali: " << aliHours << endl;\ncout << "Sara: " << saraHours;', '// اكتب الدالة addHours هنا\n\n');
const staffDone = staff.replace('// اكتب الدالة addHours هنا', 'void addHours(int* p, int h) { if (p != nullptr) *p += h; }').replace('// أضف 5 ساعات لسارة فقط', 'addHours(&saraHours, 5);');

const output = (pattern: string): CheckCondition => ({ type: 'output_matches_regex', pattern });
const same = '(0x[0-9a-f]+)\\s+Pointer contains: \\1\\s*$';
const null_ = structure('null-pointer-check');
const deref = structure('pointer-dereference');
const stockOut = (k: number, m: number) => prints(`Keyboard: ${k}\nMouse: ${m}`);

const scenes: Scene[] = [
  { id: 'welcome', title: 'أي حساب يجب أن نعدّله؟', steps: [
    ...load(money),
    say('لدينا حسابان، ونريد تحديث الرصيد المسجَّل لا حساب رقم جديد فقط. شغّل المحاولة الأولى.'),
    task('شغّل البرنامج وراقب الرصيدين.', [prints('Account one: 500\nAccount two: 900')], ['شغّل دون تعديل.']),
    task('اطبع داخل addMoney بعد الجمع: cout << "Inside function: " << balance << endl;', [prints('Inside function: 600\nAccount one: 500\nAccount two: 900')],
      ['هل balance هو نفسه accountOne؟', 'الدالة استلمت قيمة الحساب لا المتغير.', 'ضع سطر الطباعة بعد الجمع داخل الدالة.']),
    ask('pt-temp'),
    say('لا تكفينا قيمة الرصيد؛ نحتاج إلى تحديد المتغير الذي يحتويه، حسب اختيار المستخدم.'),
    next('ptr-address'),
  ] },
  { id: 'ptr-address', title: 'أين يوجد المتغير؟', steps: [
    ...load(main('int accountOne = 500;\n\ncout << accountOne << endl;')),
    say('لكل متغير قيمة، وله أيضاً عنوان في الذاكرة يحدد موقعه. العنوان ليس هو الرصيد.'),
    task('أضف سطراً يطبع عنوان accountOne ثم شغّل.', [output('^500\\s+0x[0-9a-f]+\\s*$')], ['سطر يعرض المحتوى، ونريد آخر يعرض الموقع.', 'العنوان يحدد مكان المتغير.', 'اكتب cout << &accountOne << endl;']),
    task('أضف accountTwo قيمته 900 واطبع عنوانه فقط.', [output('^500\\s+(0x[0-9a-f]+)\\s+(?!\\1\\b)0x[0-9a-f]+\\s*$')], ['استخدم & قبل اسم المتغير الثاني.']),
    task('غيّر accountOne إلى 700 وشغّل.', [has('accountOne\\s*=\\s*700'), output('^700\\s+0x')], ['غيّر القيمة في سطر التعريف.']),
    ask('pt-addr'), ask('pt-fixed'),
    ...load(main('int price = 250;\n// اطبع القيمة ثم العنوان')),
    task('اطبع قيمة price في سطر، وعنوانه في سطر.', [has('&\\s*price'), output('^250\\s+0x[0-9a-f]+\\s*$')], ['القيمة باسمه، والعنوان بـ& قبل اسمه.']),
    ...load(main('int quantity = 40;\n// اطبع القيمة ثم العنوان')),
    task('الآن المتغير quantity: اطبع قيمته ثم عنوانه.', [has('&\\s*quantity'), output('^40\\s+0x[0-9a-f]+\\s*$')], ['الفكرة نفسها باسم جديد.']),
    next('ptr-store'),
  ] },
  { id: 'ptr-store', title: 'احتفظ بعنوان المتغير', steps: [
    ...load(main('int accountOne = 500;\nint* accountPointer;\n\n// accountPointer = __________;\n\ncout << "Account address: " << &accountOne << endl;\ncout << "Pointer contains: " << accountPointer << endl;')),
    say('يمكن حفظ العنوان في متغير يسمى المؤشر Pointer. النوع int* يعني: مؤشر يخزن عنوان متغير int.'),
    task('أكمل السطر الناقص ليحتفظ accountPointer بعنوان accountOne.', [output(same)], ['نريد تخزين عنوان لا قيمة.', '&accountOne تعطينا عنوان المتغير.', 'accountPointer = &accountOne;']),
    ask('pt-holds'), ask('pt-type'),
    ...load(main('int price = 250;\n// أنشئ مؤشراً وخزّن فيه عنوان price، ثم اطبع العنوان وما في المؤشر')),
    task('أنشئ مؤشراً إلى price، واطبع &price ثم المؤشر، كلاً في سطر.', [structure('pointer-declaration'), has('&\\s*price'), output('^(0x[0-9a-f]+)\\s+\\1\\s*$')], ['نوع المؤشر من نوع المتغير مع *.', 'int* p = &price;']),
    ...load(main('double temperature = 36.5;\n// أنشئ المؤشر، ثم اطبع قيمة المؤشر وعنوان المتغير')),
    task('أنشئ مؤشراً مناسباً لـtemperature، واطبع المؤشر ثم &temperature.', [has('double\\s*\\*'), has('&\\s*temperature'), output('^(0x[0-9a-f]+)\\s+\\1\\s*$')], ['المتغير double، فما نوع مؤشره؟', 'double* p = &temperature;']),
    task('غيّر نوع temperature إلى int وقيمته 36، وعدّل نوع المؤشر.', [has('int\\s+temperature'), has('int\\s*\\*'), output('^(0x[0-9a-f]+)\\s+\\1\\s*$')], ['نوع المؤشر يتبع نوع المتغير.']),
    { mark_concept_learned: { concept_id: 'pointer-declaration' } },
    next('ptr-read'),
  ] },
  { id: 'ptr-read', title: 'اقرأ القيمة من خلال المؤشر', steps: [
    ...load(main('int price = 250;\nint* pricePointer = &price;\n\n// ثلاثة أسطر: Price ثم Pointer ثم Value through pointer')),
    say('طباعة المؤشر تعرض العنوان. أما * قبل اسمه فتصل إلى القيمة الموجودة في ذلك العنوان.'),
    task('اطبع ثلاثة أسطر تبدأ بـ Price: و Pointer: و Value through pointer:', [deref, output('^Price: 250\\s+Pointer: 0x[0-9a-f]+\\s+Value through pointer: 250\\s*$')],
      ['ما الذي خزّنته داخل المؤشر؟', 'المؤشر يحتفظ بالعنوان لا بالقيمة.', 'السطر الثالث يستخدم *pricePointer.']),
    task('غيّر السعر إلى 400 وشغّل.', [has('price\\s*=\\s*400'), output('^Price: 400\\s+Pointer: 0x[0-9a-f]+\\s+Value through pointer: 400\\s*$')], ['غيّر تعريف price فقط.']),
    ask('pt-mean'),
    ...load(main('int quantity = 18;\nint* p = &quantity;\n')),
    task('اطبع قيمة quantity من خلال المؤشر فقط.', [has('<<\\s*\\*\\s*p\\b'), prints('18')], ['استخدم *p لا اسم المتغير.']),
    next('ptr-write'),
  ] },
  { id: 'ptr-write', title: 'عدّل الحساب من خلال المؤشر', steps: [
    ...load(main('int balance = 500;\nint* balancePointer = &balance;\n\ncout << "Before deposit: " << balance << endl;\n\n// Add 150 using the pointer.\n\ncout << "After deposit: " << balance << endl;')),
    say('المؤشر لا يقرأ فقط: الكتابة في *balancePointer تغيّر المتغير الأصلي نفسه.'),
    task('أضف 150 باستخدام المؤشر، دون كتابة اسم balance في سطر التعديل.', [has('\\*\\s*balancePointer\\s*(\\+=|=\\s*\\*\\s*balancePointer\\s*\\+)\\s*150'), prints('Before deposit: 500\nAfter deposit: 650')],
      ['المؤشر يحتفظ بعنوان balance.', '*balancePointer تصل إلى القيمة هناك.', '*balancePointer = *balancePointer + 150;']),
    task('حوّلها إلى سحب: الرصيد 1000 والسحب 275، وغيّر deposit إلى withdrawal في النصين.', [has('\\*\\s*balancePointer\\s*(-=|=\\s*\\*\\s*balancePointer\\s*-)\\s*275'), prints('Before withdrawal: 1000\nAfter withdrawal: 725')], ['استبدل + بـ- مع إبقاء *.']),
    ask('pt-why'),
    ...load(hours),
    task('اجعل عدد الساعات 12 باستخدام المؤشر.', [has('\\*\\s*p\\s*(=\\s*12|\\+=\\s*4|=\\s*\\*\\s*p\\s*\\+\\s*4)'), prints('12')], ['لا تغيّر p، بل ما يشير إليه.', '*p = 12;']),
    ask('pt-hours'),
    { mark_concept_learned: { concept_id: 'pointer-dereference-write' } },
    next('ptr-safe'),
  ] },
  { id: 'ptr-safe', title: 'مؤشر لا يشير إلى متغير صالح', steps: [
    { set_code: { code: main('int* balancePointer;\n\ncout << *balancePointer;'), mode: 'instant' } },
    { set_editable: false },
    say('هذا البرنامج غير صحيح، فلا تشغّله. المؤشر لم يُعطَ عنواناً، ومع ذلك نقرأ من خلاله؛ قد ينهار أو يعطي أي نتيجة.'),
    ask('pt-danger'),
    say('nullptr قيمة خاصة تعني أن المؤشر لا يشير حالياً إلى متغير. وغير المهيأ ليس nullptr: قيمته غير معروفة.'),
    ...load(safe),
    task('هذه نسخة آمنة تفحص قبل القراءة. شغّلها.', [null_, prints('No valid address')], ['لا تعدّل شيئاً.']),
    task('أضف int balance = 500; واربط المؤشر به قبل الشرط.', [null_, has('balancePointer\\s*=\\s*&\\s*balance'), prints('500')], ['هل أعطينا المؤشر عنوان متغير؟', 'اربطه قبل if.', 'balancePointer = &balance;']),
    ask('pt-print'), ask('pt-write'), ask('pt-valid'),
    { mark_concept_learned: { concept_id: 'nullptr-guard' } },
    next('ptr-func'),
  ] },
  { id: 'ptr-func', title: 'دالة تستقبل مؤشراً', steps: [
    ...load(deposit),
    ask('pt-isptr'),
    say('لتعدّل الدالة الأصل، اجعلها تستقبل مؤشراً، وأرسل إليها عنواناً.'),
    task('اجعل المعامل الأول int* balancePointer، وأضف المبلغ بعد فحص nullptr، واستدعِ الدالة بعنوان balance.', [null_, deref, has('deposit\\s*\\(\\s*&\\s*balance'), prints('Balance: 600')],
      ['ابدأ بنوع المعامل في التعريف.', 'المعامل مؤشر، فيحتاج عنواناً عند الاستدعاء.', 'داخل if استخدم *balancePointer.']),
    task('الرصيد 1000 والمبلغ 250، واجعل الدالة تخصم.', [null_, deref, prints('Balance: 750')], ['غيّر + إلى - داخل الدالة.']),
    task('أرسل nullptr بدل &balance وشغّل.', [null_, has('deposit\\s*\\(\\s*nullptr'), prints('Balance: 1000')], ['غيّر الوسيط الأول في الاستدعاء.']),
    ask('pt-amp'),
    ...load(work),
    task('أكمل increaseHours مع فحص nullptr، وأضف 3 ساعات إلى hours.', [null_, has('increaseHours\\s*\\(\\s*&\\s*hours'), mutate(workDone, [{}, { hidden: true, replacements: [{ from: 'hours = 8', to: 'hours = 21' }] }])],
      ['افحص المؤشر أولاً.', 'استخدم *hoursPointer.', 'أرسل &hours.']),
    task('اختبر الحماية: أرسل nullptr بدل &hours.', [null_, has('increaseHours\\s*\\(\\s*nullptr'), prints('8')], ['لن تتغير الساعات.']),
    next('ptr-stock'),
  ] },
  { id: 'ptr-stock', title: 'تحديث مخزون المنتجات', steps: [
    ...load(main('int keyboardStock = 20;\nint mouseStock = 35;\n')),
    say('متغيران مستقلان ودالة واحدة: العنوان الذي نرسله يحدد أيهما يتغير. لنبنِ البرنامج على مراحل.'),
    task('اطبع الكميتين بصيغة Keyboard: ثم Mouse:', [stockOut(20, 35)], ['سطران مع endl.']),
    task('اكتب sellProduct(int* stockPointer, int soldAmount) بفحص nullptr، وبِع 3 لوحات وفأرتين قبل الطباعة.', [null_, structure('function', { name: 'sellProduct' }), stockOut(17, 33)],
      ['انظر إلى المعامل الأول.', 'الدالة تستقبل عنوان المخزون لا اسم المنتج.', 'sellProduct(&keyboardStock, 3);']),
    task('بِع 5 لوحات بدل 3.', [null_, stockOut(15, 33)], ['غيّر الرقم في الاستدعاء.']),
    task('بدّل ترتيب الاستدعاءين.', [has('sellProduct\\s*\\(\\s*&\\s*mouseStock[\\s\\S]*sellProduct\\s*\\(\\s*&\\s*keyboardStock'), stockOut(15, 33)], ['اجعل بيع الفأرة أولاً.']),
    task('أرسل nullptr بدل &keyboardStock مع الكمية 3.', [null_, has('sellProduct\\s*\\(\\s*nullptr'), stockOut(20, 33)], ['غيّر الوسيط الأول فقط.']),
    task('أعد &keyboardStock، ثم احذف * من طرفي سطر الخصم داخل الدالة وشغّل.', [has('stockPointer\\s*=\\s*stockPointer\\s*-'), stockOut(20, 35)], ['السطر يصير stockPointer = stockPointer - soldAmount;']),
    ask('pt-star'),
    task('أصلح الخطأ.', [null_, deref, stockOut(17, 33)], ['أعد * في الطرفين.']),
    ask('pt-mouse'), ask('pt-one'),
    ...load(staff),
    task('مهمة جديدة: دالة واحدة addHours بمؤشر، وأضف 5 ساعات لسارة وحدها.', [null_, deref, mutate(staffDone, [{}, { hidden: true, replacements: [{ from: 'aliHours = 40', to: 'aliHours = 12' }, { from: 'saraHours = 35', to: 'saraHours = 50' }] }])],
      ['أي عنوان سترسل؟', 'الدالة تعدّل ما أُرسل عنوانه فقط.', 'addHours(&saraHours, 5);']),
    next('ptr-final'),
  ] },
  { id: 'ptr-final', title: 'اختبر فهمك', steps: [say('خمسة أسئلة أخيرة، مع تفسير لكل إجابة.'), ask('pt-q1'), ask('pt-q2'), ask('pt-q3'), ask('pt-q4'), ask('pt-q5'), next('ptr-done')] },
  closingScene('ptr-done', ['pointer-declaration', 'pointer-dereference-write', 'nullptr-guard']),
];

export const pointerBasicsChallenge: Challenge = {
  id: 'ptr-basics', number: 14,
  title: 'المؤشرات: كيف يصل البرنامج إلى المتغير نفسه؟', shortTitle: 'المؤشرات',
  description: 'احفظ عنوان المتغير، واقرأه وعدّله من خلال المؤشر بأمان.',
  learn: 'احفظ عنوان المتغير، واقرأه وعدّله من خلال المؤشر بأمان.',
  duration: '٤٥–٦٠ دقيقة', icon: 'key', starterCode: money, scenes,
};
