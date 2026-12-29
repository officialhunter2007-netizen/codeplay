import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const program = (body: string, text = false) => `#include <iostream>\n${text ? '#include <string>\n' : ''}using namespace std;\n\nint main() {\n${body.split('\n').map((l) => (l ? `    ${l}` : '')).join('\n')}\n    return 0;\n}\n`;
const lines = (...l: string[]) => `${l.join('\n')}\n`;
const seq = (from: number, to: number, label: string, step = 1) => lines(...Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => `${label}${from + i * step}`));
const whileCode = (start: number, cond: string, body: string, v = 'page') => program(`int ${v} = ${start};\n\nwhile (${cond}) {\n    ${body}\n    ${v} = ${v} + 1;\n}`);
const forCode = (head: string, body: string) => program(`for (${head}) {\n    ${body}\n}`);
const printed = 'cout << "Page printed" << endl;';
const pageNo = 'cout << "Page: " << page << endl;';
const inspect = 'cout << "Inspection day: " << day << endl;';
const receipt = 'cout << "Receipt: " << receipt << endl;';
const copyFor = forCode('int copy = 1; copy <= 3; copy = copy + 1', 'cout << "Copy: " << copy << endl;');
const quantity = (min: number, prompt: string) => program(`int quantity;\n\ncout << "${prompt}" << endl;\ncin >> quantity;\n\nwhile (quantity <= ${min}) {\n    cout << "Invalid quantity. Try again:" << endl;\n    cin >> quantity;\n}\n\ncout << "Accepted quantity: " << quantity << endl;`);
const accessCode = program(`string code;\n\ncout << "Enter access code:" << endl;\ncin >> code;\n\nwhile (code != "OPEN") {\n    cout << "Incorrect code. Try again:" << endl;\n    cin >> code;\n}\n\ncout << "Access accepted" << endl;`, true);
const expenses = program(`int expense;\nint total = 0;\n\nfor (int day = 1; day <= 4; day = day + 1) {\n    cout << "Enter expense for day " << day << ":" << endl;\n    cin >> expense;\n    total = total + expense;\n}\n\ncout << "Total expenses: " << total << endl;`);
const wrongTotal = program(`int expense;\nint total;\n\nfor (int day = 1; day <= 4; day = day + 1) {\n    total = 0;\n    cin >> expense;\n    total = total + expense;\n}\n\ncout << total << endl;`);
const stockStart = program(`int quantity;\nint lowStockCount = 0;\n\n// اكتب الحلقة هنا\n`);

const ran: CheckCondition = { type: 'ran_without_error' };
const uses = (rule: 'for' | 'while' | 'cin-in-loop' | 'if'): CheckCondition => ({ type: 'code_structure', rule });
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const out = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
const tests = (cases: Array<[string, string]>): CheckCondition => ({ type: 'custom_tests', tests: cases.map(([input, expected], i) => ({ input, expected, hidden: i > 0 })) });

const say = (text: string, emotion: Extract<SceneStep, { say: string }>['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const tell = (text: string, emotion?: Extract<SceneStep, { say: string }>['emotion']): SceneStep[] => [say(text, emotion), next];
const show = (code: string, editable = true): SceneStep[] => [{ clear_highlights: true }, { set_code: { code, mode: 'typewriter' } }, { set_editable: editable }];
const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });
const task = (check: CheckCondition, hints: string[]): SceneStep => ({ wait_for: { event: 'run', check, hints, hint_after_sec: 35 } });
const edit = (check: CheckCondition, hints: string[]): SceneStep => ({ wait_for: { event: 'edit', check, hints } });
const ask = (id: string): SceneStep[] => [{ quick_check: { question_id: id } }, next];

// السؤال: [المعرّف، النص، الإجابة الصحيحة، إجابة خاطئة، سبب الخطأ]
const rawQuestions: Array<[string, string, string, string, string]> = [
  ['lp-save', 'برنامج يرسل رسالة تأكيد بعد كل عملية حفظ، وعمليات الحفظ 100. ما المشكلة في كتابة `cout` مئة مرة؟', 'تكرار التعليمة يدوياً يطيل الكود ويصعّب تعديله', 'أمر `cout` لا يعمل أكثر من عشر مرات', '`cout` يعمل أي عدد من المرات؛ المشكلة في تكرار كتابته.'],
  ['lp-stop', 'وصلت قيمة `page` إلى 4 والشرط `page <= 3`. هل ينفّذ الطباعة مرة أخرى؟', 'لا، لأن الشرط لم يعد صحيحاً', 'نعم، لأن الأمر ما زال داخل الأقواس', 'يفحص الكمبيوتر الشرط قبل كل دورة.'],
  ['lp-frozen', 'عداد قيمته 1 والشرط `n <= 5` ولا يتغير `n` داخل الحلقة. ماذا يحدث؟', 'لن تتوقف لأن الشرط يبقى صحيحاً', 'تتوقف بعد خمس دورات', 'العداد لا يزيد وحده.'],
  ['lp-same', 'هل تنفّذ `for` التعليمات مرة واحدة فقط؟', 'لا، تكررها ما دام شرطها صحيحاً', 'نعم، مرة واحدة', '`for` حلقة مثل `while`.'],
  ['lp-range', 'كم مرة تنفَّذ: `for (int i = 2; i <= 6; i = i + 1)`؟', '5 مرات', '4 مرات', 'القيم 2 و3 و4 و5 و6.'],
  ['lp-step', 'ما القيم في: `for (int d = 5; d <= 15; d = d + 5)`؟', '5 و10 و15', '5 و6 و7', 'العداد يزيد 5 بعد كل دورة.'],
  ['lp-seven', 'تريد قراءة 7 قياسات. أي حلقة أوضح؟', '`for` لأن العدد معروف', '`while` لأن `for` لا تقرأ المدخلات', 'كلتاهما تقرأ المدخلات؛ الاختيار للوضوح.'],
  ['lp-word', 'تريد إعادة طلب كلمة حتى تكون صحيحة. أي حلقة أوضح؟', '`while` لأن عدد المحاولات مجهول', '`for` من 1 إلى 3', 'لا نعرف أن المستخدم سينجح خلال ثلاث.'],
  ['lp-zero', 'لماذا نعرّف `total = 0` قبل الحلقة؟', 'ليبدأ المجموع من صفر مرة واحدة', 'ليتصفّر في كل دورة', 'لو تصفّر كل دورة لضاعت القيم السابقة.'],
  ['lp-ten', 'ما قيمة `total` بعد إضافة 3 ثم 7 فقط؟', '10', '7', '`total` يحتفظ بالمجموع السابق.'],
  ['lp-why', 'لماذا استخدمنا `for` بدلاً من أربعة أوامر إدخال وأربعة شروط؟', 'الخطوات نفسها لكل منتج وعددها معروف', 'لأن `if` لا يعمل دون حلقة', '`if` يعمل وحده؛ الحلقة تمنع التكرار.'],
];
export const loopsQuestions = rawQuestions.map(([id, prompt, right, wrong, explanation], i) => {
  const options = [
    { id: 'right', label: right, correct: true },
    { id: 'wrong', label: wrong, correct: false, misconception_id: id, explanation },
  ];
  return { id, concept: 'loops', type: 'multiple', prompt, options: i % 2 ? options : options.reverse() };
});

const stockRun = (values: number[]): [string, string] => [
  `${values.join('\n')}\n`,
  lines(...values.flatMap((v, i) => [`Enter quantity for product ${i + 1}:`, ...(v < 5 ? ['Restock needed'] : [])]), `Products needing restock: ${values.filter((v) => v < 5).length}`),
];
const sumRun = (values: number[]): [string, string] => [`${values.join('\n')}\n`, lines(...values.map((_, i) => `Enter expense for day ${i + 1}:`), `Total expenses: ${values.reduce((a, b) => a + b, 0)}`)];
const retryRun = (values: number[]): [string, string] => [`${values.join('\n')}\n`, lines('Enter a number greater than 10:', ...values.slice(1).map(() => 'Invalid quantity. Try again:'), `Accepted quantity: ${values.at(-1)}`)];

const plan: Array<[id: string, title: string, steps: SceneStep[]]> = [
  ['lp-01', 'عندما تتكرر المهمة', [
    ...show(program([printed, printed, printed].join('\n'))),
    say('التقرير خمس صفحات، وأمر الطباعة مكتوب ثلاث مرات فقط.\n\nأكمل البرنامج حتى تظهر الرسالة خمس مرات، بما تعرفه فقط، ثم شغّل.'),
    task(all(ran, out(lines(...Array<string>(5).fill('Page printed')))), ['قارن عدد الصفحات بعدد أوامر الطباعة.', 'كل أمر طباعة يؤدي المهمة نفسها، وينقصنا أمران.', 'أبقِ `endl` في كل سطر لتظهر كل رسالة وحدها.']),
    ...tell('صحيح. لكننا كتبنا الأمر نفسه خمس مرات.\n\nتخيّل 500 صفحة! نحتاج أن يعيد الكمبيوتر تنفيذ الأمر دون أن نعيد كتابته. هذا عمل **الحلقات التكرارية**.', 'thinking'),
    ...ask('lp-save'),
  ]],
  ['lp-02', 'دع الكمبيوتر يكرر الطباعة', [
    ...show(whileCode(1, 'page <= 3', printed)),
    mark('while (page <= 3)'),
    say('`while` تنفّذ ما بين `{ }` ما دام الشرط صحيحاً، ثم تعود لتفحصه.\n\n`page` يبدأ من 1 ويزيد واحداً بعد كل طباعة.\n\nتوقّع عدد الرسائل، ثم شغّل.'),
    task(all(ran, uses('while'), out(lines(...Array<string>(3).fill('Page printed')))), ['اضغط تشغيل دون تغيير الكود.']),
    say('أمر طباعة واحد نُفّذ ثلاث مرات.\n\nالآن اجعلها **أربع** صفحات دون إضافة أوامر طباعة.', 'happy'),
    task(all(ran, uses('while'), out(lines(...Array<string>(4).fill('Page printed')))), ['ابحث عن السطر الذي يبدأ بـ `while`.', 'الشرط داخل `()` والتكرار داخل `{ }`.', 'غيّر الحد 3 إلى 4 فقط.']),
    ...tell('ممتاز. غيّرت رقماً واحداً فتغيّر عدد مرات التنفيذ.', 'proud'),
  ]],
  ['lp-03', 'متى تتوقف while؟', [
    ...show(whileCode(1, 'page <= 3', 'cout << "Page number: " << page << endl;'), false),
    mark('int page = 1;'),
    ...tell('لنتتبّع الحلقة خطوة خطوة.\n\n**البداية:** `page = 1`'),
    mark('page <= 3'),
    ...tell('**الفحص:** 1 <= 3 صحيح، فيطبع 1، ثم تصبح `page = 2`.'),
    ...tell('**الفحص:** 2 <= 3 صحيح، فيطبع 2، ثم تصبح `page = 3`.'),
    ...tell('**الفحص:** 3 <= 3 صحيح، لأن `<=` يشمل 3. يطبع 3، ثم تصبح `page = 4`.'),
    ...tell('**الفحص الأخير:** 4 <= 3 غير صحيح، فتتوقف الحلقة.', 'surprised'),
    ...ask('lp-stop'),
  ]],
  ['lp-04', 'لماذا ظهرت أربع صفحات فقط؟', [
    ...show(whileCode(1, 'page < 5', pageNo)),
    mark('page < 5'),
    say('المطلوب خمس صفحات من 1 إلى 5. شغّل وعدّ، ثم أصلح الشرط وشغّل من جديد.', 'thinking'),
    task(all(ran, uses('while'), out(seq(1, 5, 'Page: '))), ['آخر صفحة لم تظهر.', 'هل يسمح الشرط بالقيمة 5؟', 'استخدم `<=` لتشمل 5.']),
    ...tell('صحيح. `<` لا يشمل العدد نفسه، و`<=` يشمله.', 'proud'),
    say('موقف جديد: اطبع الأرقام من **3 إلى 7** بالصيغة نفسها.'),
    task(all(ran, uses('while'), out(seq(3, 7, 'Page: '))), ['غيّر بداية العداد.', 'ثم غيّر حد النهاية.', 'ابدأ بـ 3 واستخدم `page <= 7`.']),
    ...tell('حددت البداية والنهاية بنفسك.', 'happy'),
  ]],
  ['lp-05', 'لماذا لا تتوقف الحلقة؟', [
    ...show(program(`int page = 1;\n\nwhile (page <= 3) {\n    ${pageNo}\n\n}`)),
    say('هذا البرنامج فيه مشكلة. شغّله وراقب.\n\nإن استمر الرقم نفسه فأوقفه، أو سيوقفه النظام عند حد الأمان. هذا التوقف **ليس** لأن الشرط صار خاطئاً.\n\nثم أضف السطر الناقص داخل الحلقة وشغّل.', 'surprised'),
    task(all(ran, uses('while'), out(seq(1, 3, 'Page: '))), ['راقب قيمة `page` بعد كل دورة.', 'يجب أن تزيد حتى تصبح أكبر من 3.', 'أضف `page = page + 1;` داخل `{ }` بعد الطباعة.']),
    ...tell('صحيح. كان `page` لا يتغير فيبقى الشرط صحيحاً دائماً.', 'proud'),
    ...ask('lp-frozen'),
  ]],
  ['lp-06', 'ابدأ الترقيم من الرقم المطلوب', [
    ...show(whileCode(6, 'page <= 8', pageNo)),
    mark('int page = 6;'),
    say('ليست كل حلقة تبدأ من 1. قيمة المتغير عند تعريفه هي البداية.\n\nاجعل البرنامج يطبع الصفحات **10 و11 و12**.'),
    task(all(ran, uses('while'), out(seq(10, 12, 'Page: '))), ['البداية في تعريف المتغير.', 'والنهاية في شرط الحلقة.', '`int page = 10;` و`page <= 12`.']),
    ...tell('ممتاز. غيّرت نقطة البداية والنهاية معاً.', 'happy'),
  ]],
  ['lp-07', 'أعد طلب القيمة حتى تصبح مقبولة', [
    ...show(quantity(0, 'Enter a positive quantity:')),
    mark('while (quantity <= 0)'),
    say('لا نعرف كم مرة سيخطئ المستخدم. لذلك تستمر الحلقة **ما دامت القيمة مرفوضة**.\n\nشغّل وأدخل `-2` ثم `0` ثم `5`.'),
    task(all(ran, uses('cin-in-loop'), tests([['-2\n0\n5\n', lines('Enter a positive quantity:', 'Invalid quantity. Try again:', 'Invalid quantity. Try again:', 'Accepted quantity: 5')]])), ['أدخل قيمة ثم اضغط Enter، وكرر حتى يقبلها البرنامج.']),
    say('الآن اقبل القيم **الأكبر من 10** فقط.\n\nغيّر الشرط، واجعل رسالة الطلب `Enter a number greater than 10:`، ثم جرّب 8 و10 و12.'),
    task(all(ran, uses('while'), uses('cin-in-loop'), tests([retryRun([8, 10, 12]), retryRun([25]), retryRun([3, 11])])), ['ما القيم التي يجب أن ترفضها الحلقة؟', 'نكرر عندما تكون القيمة 10 أو أقل.', 'استخدم `quantity <= 10` وغيّر نص الرسالة الأولى.']),
    ...tell('صحيح. توقفت الحلقة عند أول قيمة صحيحة، مهما كان عدد المحاولات.', 'proud'),
  ]],
  ['lp-08', 'طريقة أخرى لكتابة الحلقة', [
    ...show(whileCode(1, 'copy <= 3', 'cout << "Copy: " << copy << endl;', 'copy'), false),
    ...tell('عدد النسخ معروف: ثلاث. هنا كتبنا البداية والشرط والتحديث في أسطر منفصلة.'),
    ...show(copyFor),
    mark('for (int copy = 1; copy <= 3; copy = copy + 1)'),
    say('حلقة `for` تجمع **البداية والشرط والتحديث** في سطر واحد.\n\nشغّلها وقارن الناتج.'),
    task(all(ran, uses('for'), out(seq(1, 3, 'Copy: '))), ['اضغط تشغيل.']),
    ...tell('الناتج نفسه بتنظيم مختلف.', 'happy'),
    ...ask('lp-same'),
  ]],
  ['lp-09', 'أين تبدأ for؟', [
    ...show(forCode('int page = 4; page <= 6; page = page + 1', pageNo)),
    mark('int page = 4'),
    say('الجزء الأول `int page = 4` ينشئ العداد ويحدد بدايته.\n\nاجعل البرنامج يطبع **7 و8 و9**.'),
    task(all(ran, uses('for'), out(seq(7, 9, 'Page: '))), ['ابحث عن الجزء الأول بعد القوس.', 'غيّر البداية 4 إلى 7.', 'وعدّل النهاية إلى 9.']),
    ...tell('صحيح. أول قيمة تظهر هي قيمة البداية.', 'proud'),
  ]],
  ['lp-10', 'متى تتوقف for؟', [
    ...show(forCode('int receipt = 1; receipt < 5; receipt = receipt + 1', receipt)),
    mark('receipt < 5'),
    say('الجزء الثاني شرط الاستمرار، ويُفحص قبل كل دورة.\n\nنريد خمسة إيصالات. شغّل وعدّ، ثم أصلح.', 'thinking'),
    task(all(ran, uses('for'), out(seq(1, 5, 'Receipt: '))), ['آخر إيصال لم يظهر.', 'هل يسمح الشرط بالقيمة 5؟', 'استبدل `<` بـ `<=`.']),
    ...tell('صحيح. ظهرت الإيصالات الخمسة.', 'happy'),
    ...ask('lp-range'),
  ]],
  ['lp-11', 'اجعل العداد يتقدم بمقدار مختلف', [
    ...show(forCode('int day = 2; day <= 8; day = day + 2', inspect)),
    mark('day = day + 2'),
    say('الجزء الثالث يحدد كيف يتغير العداد. هنا: 2 ثم 4 ثم 6 ثم 8.\n\nاجعل الفحص **كل ثلاثة أيام من 3 إلى 12**.'),
    task(all(ran, uses('for'), out(seq(3, 12, 'Inspection day: ', 3))), ['ابدأ من اليوم 3.', 'أضف 3 بعد كل دورة.', '`day = 3` و`day <= 12` و`day = day + 3`.']),
    ...tell('ممتاز. تحكمت في أجزاء `for` الثلاثة.', 'proud'),
    ...ask('lp-step'),
  ]],
  ['lp-12', 'اختر الحلقة المناسبة', [
    ...show(forCode('int page = 1; page <= 10; page = page + 1', printed), false),
    ...tell('**طباعة 10 صفحات:** العدد معروف، لذلك `for` أوضح.'),
    ...show(accessCode, false),
    ...tell('**طلب رمز حتى يصح:** عدد المحاولات مجهول، لذلك `while` أوضح.\n\nكلتاهما قادرة على التكرار؛ الفرق في الوضوح. وهذا تمرين فقط، لا نظام حماية.'),
    ...ask('lp-seven'),
    ...ask('lp-word'),
  ]],
  ['lp-13', 'اجمع مصروفات عدة أيام', [
    ...show(expenses),
    mark('total = total + expense;'),
    say('`expense` مصروف اليوم، و`total` مجموع الأيام.\n\nشغّل وأدخل 10 ثم 15 ثم 20 ثم 5.'),
    task(all(ran, uses('for'), uses('cin-in-loop'), tests([sumRun([10, 15, 20, 5]), sumRun([12, 8, 10, 15])])), ['أدخل رقماً ثم Enter، أربع مرات.', 'اجمع داخل الحلقة: `total = total + expense;`.']),
    say('المجموع 50. أعد التشغيل وأدخل 12 و8 و10 و15.', 'happy'),
    task(all(ran, uses('for'), tests([sumRun([12, 8, 10, 15])])), ['أدخل القيم الأربع. الناتج المطلوب 45.']),
    ...ask('lp-zero'),
  ]],
  ['lp-14', 'لماذا ظهر مصروف اليوم الأخير فقط؟', [
    ...show(wrongTotal),
    say('شغّل وأدخل 10 ثم 15 ثم 20 ثم 5. نتوقع 50.\n\nإن ظهر غير ذلك فأصلح الكود وشغّل.', 'thinking'),
    task(all(ran, uses('for'), uses('cin-in-loop'), tests([['10\n15\n20\n5\n', '50\n'], ['3\n7\n11\n9\n', '30\n']])), ['تتبّع قيمة `total` بعد كل دورة.', 'إنه يعود صفراً قبل كل إدخال.', 'اجعل `int total = 0;` قبل `for` واحذف `total = 0;` من داخلها.']),
    ...tell('صحيح. نصفّر مرة واحدة قبل الحلقة، ثم نحتفظ بالمجموع.', 'proud'),
    ...ask('lp-ten'),
  ]],
];

const project: Scene = {
  id: 'lp-15',
  title: 'المشروع: افحص مخزون المنتجات',
  checkpoint: true,
  goal: 'فحص أربعة منتجات وعدّ ما يحتاج إلى إعادة طلب (أقل من 5).',
  steps: [
    ...show(stockStart),
    ...tell('مشروعك: أربعة منتجات، وتنبيه لكل كمية **أقل من 5**، ثم عدد المنتجات التي تحتاج طلباً.\n\n`quantity` كمية المنتج الحالي، و`lowStockCount` يبدأ من صفر.', 'welcome'),
    say('**الخطوة 1:** اكتب حلقة `for` للمنتجات الأربعة بعدّاد اسمه `product`، واطبع داخلها `Enter quantity for product 1:` برقم كل منتج.'),
    edit(all(uses('for'), has('Enter quantity for product ')), ['`for (int product = 1; product <= 4; product = product + 1)`', '`cout << "Enter quantity for product " << product << ":" << endl;`']),
    say('**الخطوة 2:** استقبل الكمية داخل الحلقة.'),
    edit(uses('cin-in-loop'), ['`cin >> quantity;` بعد رسالة الطلب.']),
    say('**الخطوة 3:** داخل الحلقة، إن كانت الكمية أقل من 5 فاطبع `Restock needed` وزد `lowStockCount` واحداً.'),
    edit(all(uses('if'), has('Restock needed'), has('lowStockCount\\s*(=\\s*lowStockCount\\s*\\+|\\+=|\\+\\+)|\\+\\+\\s*lowStockCount')), ['استخدم `if` يفحص `quantity`.', 'داخل `if`: التنبيه ثم `lowStockCount = lowStockCount + 1;`.']),
    say('**الخطوة 4:** بعد الحلقة اطبع `Products needing restock: ` ثم العدد.\n\nشغّل وأدخل 2 و8 و4 و10.'),
    task(all(ran, uses('for'), uses('cin-in-loop'), uses('if'), tests([stockRun([2, 8, 4, 10]), stockRun([5, 6, 7, 8]), stockRun([1, 2, 3, 4]), stockRun([4, 5, 2, 9])])), ['الحلقة تتكرر أربع مرات بالضبط.', 'الشرط `quantity < 5`، والعدّاد يزيد داخل `if` فقط.', 'الطباعة النهائية بعد قوس إغلاق الحلقة.']),
    ...ask('lp-why'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'while' } },
    { mark_concept_learned: { concept_id: 'for' } },
    ...tell('أحسنت! اختبرنا برنامجك بكميات لم ترها، ونجح. أصبحت تعرف متى تكرر، وكيف تبدأ وتتوقف.', 'proud'),
    { complete_challenge: true },
  ],
};

export const loopsLesson: Challenge = {
  id: 'loops',
  number: 6,
  title: 'الحلقات التكرارية',
  shortTitle: 'التكرار',
  description: 'كيف يكرر البرنامج العمل؟',
  learn: 'تكرر العمل بـ while و for، وتتحكم في البداية والتوقف، وتبني برنامج فحص مخزون.',
  duration: '٣٥–٤٥ دقيقة',
  icon: 'repeat',
  starterCode: program([printed, printed, printed].join('\n')),
  scenes: [...plan.map(([id, title, steps], i): Scene => ({ id, title, steps, next: plan[i + 1]?.[0] ?? project.id })), project],
};
