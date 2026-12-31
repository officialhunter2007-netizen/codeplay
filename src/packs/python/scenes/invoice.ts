import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const out = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const ran = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions: [{ type: 'ran_without_error' }, ...conditions] });

const say = (text: string): SceneStep => ({ say: text, emotion: 'encouraging' });
const next: SceneStep = { wait_for: { event: 'next' } };
const code = (source: string): SceneStep => ({ set_code: { code: source, mode: 'typewriter' } });
const run = (check: CheckCondition, ...hints: string[]): SceneStep => ({ wait_for: { event: 'run', check, hints, hint_after_sec: 40 } });
const block = (...lines: string[]) => `\`\`\`python\n${lines.join('\n')}\n\`\`\``;

/** سؤال التحقق من الفهم ثم توضيح الإجابة. */
const ask = (question: string, options: string[], answer: string): SceneStep[] => [
  next,
  { ask_choice: { question, options: options.map((label, index) => ({ id: `o${index}`, label })) } },
  say(answer),
  next,
];

const menu = 'print("Coffee: 5")\nprint("Cake: 8")\nprint("MENU")\n';
const order = 'price = 5\ncups = 2\n\ntotal = price * cups\n';
const trap = `${order}\ncups = 4\n\nprint(total)\n`;
const invoice = 'coffee = 5\ncake = 8\n\ncoffees = 3\ncakes = 2\n\npaid = 50\n\n# اكتب الحل هنا\n';
/** يقبل أي طريقة حساب صحيحة (ومنها المتغيرات الوسيطة)، ويرفض كتابة الأرقام جاهزة. */
const invoiceFormulas = [
  has('\\btotal\\s*=\\s*(?![\\s\\d])'),
  has('\\bchange\\s*=\\s*(?![\\s\\d])'),
  has('print\\([^\\n]*\\btotal\\b'),
  has('print\\([^\\n]*\\bchange\\b'),
];
/** مشاهد «شغّل دون تعديل»: المحرر مقفل حتى لا يعلق الطالب بتعديل مبكر. */
const runAsIs = (check: CheckCondition, hint: string): SceneStep[] => [
  { set_editable: false },
  run(check, hint),
  { set_editable: true },
];

const plan: Array<[id: string, title: string, goal: string, steps: SceneStep[]]> = [
  ['py-first', 'أول أمر برمجي', 'أن يكتب الطالب تعليمة ويشغّلها ويرى نتيجتها.', [
    { set_editable: false },
    code(''),
    say('مرحباً، أنا المعلم عمرو. سنمشي خطوة خطوة، ولا شيء تحتاج إلى حفظه.\n\nسنبني برنامج **فاتورة مقهى** يحسب الإجمالي وما يبقى للزبون.'),
    next,
    { spotlight: 'editor' },
    say('هذا محرر الكود. هنا نكتب التعليمات للكمبيوتر.'),
    next,
    { spotlight: 'run_button' },
    say('بزر التشغيل نطلب منه تنفيذها.'),
    next,
    { spotlight: 'output' },
    say('وهنا يظهر ما فعله.'),
    next,
    { clear_spotlight: true },
    { set_editable: true },
    say(`أنت تجهّز شاشة عند مدخل مقهى. اكتب أول تعليمة:\n\n${block('print("Welcome")')}\n\nكلمة \`print\` تعني: اعرض. و\`"Welcome"\` هو النص المعروض.\n\nاكتبها ثم اضغط **تشغيل**.`),
    run(ran(out('Welcome')), 'اكتب السطر كما هو، بالأقواس وعلامتي التنصيص.', '`print("Welcome")`'),
    say('ظهر الترحيب. الآن غيّره ليصبح: `Welcome to our cafe`'),
    run(ran(out('Welcome to our cafe')), 'غيّر النص بين علامتي التنصيص فقط.', '`print("Welcome to our cafe")`'),
    ...ask('ما وظيفة `print`؟', ['عرض شيء على الشاشة', 'حفظ رقم', 'إجراء عملية حسابية'], '`print` تعرض شيئاً على الشاشة.'),
  ]],
  ['py-order', 'تجهيز لوحة القائمة', 'أن يفهم أن التعليمات تُنفذ من الأعلى إلى الأسفل.', [
    code(menu),
    say('الموظف كتب القائمة بترتيب غير مناسب. اقرأ الأسطر قبل التشغيل.\n\nالكمبيوتر لا يعرف أن `MENU` عنوان؛ هو ينفذ حسب الترتيب المكتوب.\n\n**المهمة:** اجعل القائمة: `MENU` ثم القهوة ثم الكيك.'),
    run(ran(out('MENU\nCoffee: 5\nCake: 8')), 'لا تحتاج إلى تعليمة جديدة.', 'انقل سطر `MENU` إلى أعلى الكود.'),
    ...ask('تعليمة في السطر الأخير، متى تُنفذ؟', ['أولاً', 'بعد كل ما قبلها', 'لا تُنفذ'], 'تُنفذ بعد كل الأسطر التي قبلها.'),
  ]],
  ['py-math', 'عرض السعر أم حسابه؟', 'أن يميز بين النص والعملية الحسابية.', [
    code('print("5 * 3")\nprint(5 * 3)\n'),
    say('زبون طلب 3 أكواب، وسعر الكوب 5.\n\nقبل التشغيل: هل سيعرض السطران الشيء نفسه؟ اضغط **تشغيل**.'),
    ...runAsIs(ran(out('5 * 3\n15')), 'شغّل الكود دون تعديل.'),
    say('ما بين علامتي التنصيص **نص** يُعرض كما هو. وبدونهما تنفذ Python **الحساب**. الرمز `*` يعني الضرب.'),
    next,
    say('زبون طلب **4 أكواب**. اكتب تعليمة واحدة تحسب التكلفة وتعرضها، دون أن تكتب الناتج بنفسك.'),
    run(ran(has('print\\(\\s*(?:4\\s*\\*\\s*5|5\\s*\\*\\s*4)\\s*\\)'), { type: 'output_matches_regex', pattern: '\\b20\\b' }), 'استخدم `print` دون علامتي تنصيص.', '`print(4 * 5)`'),
    ...ask('ماذا يعرض `print("5 + 3")`؟', ['8', '5 + 3', 'خطأ'], 'يعرض `5 + 3` لأنه نص بين علامتي تنصيص.'),
  ]],
  ['py-variable', 'تغيّر سعر القهوة', 'أن ينشئ متغيراً ويستخدمه.', [
    code('print(5 * 2)\nprint(5 * 4)\nprint(5 * 7)\n'),
    say('سعر القهوة أصبح 6. في هذا الكود ستغيّر الرقم في كل عملية، وقد تنسى بعضها.\n\nالحل **متغير**: اسم يحتفظ بقيمة.'),
    next,
    say(`${block('price = 5')}\n\n- \`price\`: اسم المتغير.\n- \`=\`: تُسند القيمة إليه.\n- \`5\`: القيمة المخزنة.\n\nوعندما تصل Python إلى \`price\` تستخدم قيمته.`),
    next,
    say('**المهمة:** أنشئ `price` بقيمة 6 في أول سطر، واستخدمه في العمليات الثلاث.'),
    run(ran(has('price\\s*=\\s*6'), has('print\\(\\s*price\\s*\\*\\s*2\\s*\\)'), has('print\\(\\s*price\\s*\\*\\s*4\\s*\\)'), has('print\\(\\s*price\\s*\\*\\s*7\\s*\\)'), out('12\n24\n42')), 'اكتب `price = 6` قبل أول `print`.', 'بدّل كل `5` بكلمة `price`.'),
    ...ask('بعد `price = 9`، ماذا يعرض `print(price)`؟', ['price', '9', 'خطأ'], 'يعرض `9`: قيمة المتغير.'),
  ]],
  ['py-cups', 'كم كوباً طلب الزبون؟', 'أن يخزن بيانات مختلفة ويحفظ ناتج حسابها.', [
    code(`${order}\nprint(total)\n`),
    say('لدينا معلومتان، ولكل واحدة متغير: `price` لسعر الكوب، و`cups` لعدد الأكواب.\n\nسطر `total` يضرب القيمتين ثم يحفظ الناتج. شغّل البرنامج.'),
    ...runAsIs(ran(out('10')), 'شغّل الكود دون تعديل.'),
    say('وصل طلب فيه **4 أكواب**. غيّر العدد، ودع البرنامج يحسب.'),
    run(ran(has('cups\\s*=\\s*4'), has('total\\s*=\\s*price\\s*\\*\\s*cups'), out('20')), 'غيّر قيمة `cups` فقط.', '`cups = 4`'),
    ...ask('أين حُفظت تكلفة الطلب بعد الضرب؟', ['في price', 'في cups', 'في total'], 'في المتغير `total`.'),
  ]],
  ['py-trap', 'لماذا لم تتغير الفاتورة؟', 'أن يفهم متى يُنفذ الحساب وتُخزن نتيجته.', [
    code(trap),
    say('الموظف يتوقع 20 لأن عدد الأكواب صار 4. توقّع أنت، ثم شغّل.'),
    ...runAsIs(ran(out('10')), 'شغّل الكود دون تعديل.'),
    say('تابع الترتيب:\n\n1. `price` يساوي 5.\n2. `cups` يساوي 2.\n3. Python تحسب `5 * 2`.\n4. تحفظ 10 في `total`.\n5. `cups` تصبح 4.\n6. تعرض `total` المحفوظة.\n\nتغيير `cups` **لا يعيد** الضرب السابق.'),
    next,
    say(`لاستخدام العدد الجديد نحسب مرة أخرى بعد تغييره:\n\n${block('cups = 4', 'total = price * cups')}\n\n**المهمة:** اجعل البرنامج يحسب تكلفة **6 أكواب**، دون كتابة \`30\`.`),
    run(ran(has('cups\\s*=\\s*6[\\s\\S]*total\\s*=\\s*price\\s*\\*\\s*cups[\\s\\S]*print\\(\\s*total'), out('30')), 'غيّر `cups = 4` إلى 6.', 'أضف تحته: `total = price * cups`'),
    ...ask('لماذا كتبنا الحساب مرة أخرى؟', ['لأن total لا تتغير وحدها', 'لأن print تحتاج سطرين', 'لأن price تغيرت'], '`total` تحتفظ بالناتج القديم حتى تحسبها من جديد.'),
  ]],
  ['py-label', 'اعرض الفاتورة بوضوح', 'أن يعرض نصاً وقيمة متغير في سطر واحد.', [
    code('total = 20\n\nprint("Total:", total)\n'),
    say('الرقم `20` وحده لا يخبر الزبون بشيء.\n\n`"Total:"` نص، و`total` متغير، والفاصلة تجمعهما في `print`. شغّل.'),
    ...runAsIs(ran(out('Total: 20')), 'شغّل الكود دون تعديل.'),
    say('**المهمة:** اجعل `price = 5`، واعرض باستخدامه: `Coffee price: 5`'),
    run(ran(has('price\\s*=\\s*5'), has('print\\(\\s*["\']Coffee price:["\']\\s*,\\s*price\\s*\\)'), out('Coffee price: 5')), 'تحتاج إلى نص ثم فاصلة ثم المتغير.', 'لا تضع مسافة بعد النقطتين داخل النص؛ الفاصلة تضيفها.', '`print("Coffee price:", price)`'),
    ...ask('ما الفرق بين `print("total")` و`print(total)`؟', ['لا فرق', 'الأولى تعرض الكلمة، والثانية القيمة', 'الأولى تعرض القيمة، والثانية الكلمة'], 'بالتنصيص تظهر الكلمة، وبدونه تظهر القيمة.'),
  ]],
  ['py-error', 'خطأ أوقف البرنامج', 'أن يقرأ رسالة الخطأ ويصلحه.', [
    code('price = 5\ncups = 3\n\ntotal = price * Cups\n\nprint("Total:", total)\n'),
    say('ارتكب الموظف خطأ بسيطاً. شغّل البرنامج ولاحظ ما يحدث.'),
    ...runAsIs({ type: 'not', condition: { type: 'ran_without_error' } }, 'اضغط تشغيل قبل الإصلاح.'),
    say('لا تعد كتابة الكود. اقرأ آخر سطر:\n\n`NameError: name \'Cups\' is not defined`\n\nأي أن Python لا تعرف هذا الاسم.\n\n**المهمة:** أصلح الخطأ بتغيير حرف واحد.'),
    run(ran(has('total\\s*=\\s*price\\s*\\*\\s*[cC]ups'), out('Total: 15')), 'قارن الاسم في الضرب بالاسم عند إنشائه.', 'اجعل `Cups` بحرف صغير: `cups`.'),
    ...ask('هل `price` و`Price` اسم واحد عند Python؟', ['نعم', 'لا'], 'لا. الحرف الكبير يختلف عن الصغير.'),
  ]],
  ['py-invoice', 'الفاتورة النهائية', 'دمج المفاهيم السابقة في برنامج حقيقي.', [
    code(invoice),
    say('أنت مسؤول الفواتير. دفع الزبون 50 عن هذا الطلب:\n\n| المنتج | السعر | الكمية |\n|---|---|---|\n| Coffee | 5 | 3 |\n| Cake | 8 | 2 |\n\n`*` للضرب، و`+` للجمع، و`-` للطرح.'),
    next,
    say(`احفظ الإجمالي في \`total\` والباقي في \`change\`، ثم اعرض:\n\n\`\`\`\nTotal: 31\nChange: 19\n\`\`\``),
    run(ran(...invoiceFormulas, out('Total: 31\nChange: 19')),
      'اضرب سعر كل منتج في كميته.',
      'اجمع تكلفة المنتجين لتحصل على الإجمالي.',
      '`total = coffee * coffees + cake * cakes`',
      '`change = paid - total`',
      `${block('total = coffee * coffees + cake * cakes', 'change = paid - total', '', 'print("Total:", total)', 'print("Change:", change)')}`),
    say('**اختبار الفهم الحقيقي:** وصل طلب مختلف. غيّر هذه القيم فقط:\n\n`coffees = 2`\n\n`cakes = 1`\n\n`paid = 20`'),
    run(ran(has('coffees\\s*=\\s*2'), has('cakes\\s*=\\s*1'), has('paid\\s*=\\s*20'), ...invoiceFormulas, out('Total: 18\nChange: 2')), 'اترك أسطر الحساب والعرض كما هي.', 'غيّر القيم الثلاث في أعلى الكود.'),
    say('ممتاز. برنامجك يعمل مع طلب جديد دون تغيير الحساب.'),
    { set_editable: false },
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'python-invoice' } },
    next,
    { complete_challenge: true },
  ]],
];

const scenes: Scene[] = plan.map(([id, title, goal, steps], index): Scene => ({ id, title, goal, steps, next: plan[index + 1]?.[0] }));

export const invoiceChallenge: Challenge = {
  id: 'python-invoice',
  number: 1,
  title: 'بناء نظام فاتورة لمقهى',
  shortTitle: 'فاتورة المقهى',
  description: 'برنامج يحسب تكلفة طلب المقهى والمبلغ المتبقي للزبون.',
  learn: 'ستستعمل print والمتغيرات والحساب، وتقرأ أول رسالة خطأ وتصلحها.',
  duration: '١٥–٢٠ دقيقة',
  icon: 'calculator',
  starterCode: '',
  scenes,
};
