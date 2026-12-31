import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const out = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const ran = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions: [{ type: 'ran_without_error' }, ...conditions] });

const say = (text: string): SceneStep => ({ say: text, emotion: 'encouraging' });
const next: SceneStep = { wait_for: { event: 'next' } };
const code = (source: string): SceneStep => ({ set_code: { code: source, mode: 'typewriter' } });
const run = (check: CheckCondition, ...hints: string[]): SceneStep => ({ wait_for: { event: 'run', check, hints, hint_after_sec: 40 } });
const block = (...lines: string[]) => `\`\`\`python\n${lines.join('\n')}\n\`\`\``;

/** سؤال التحقق من الفهم في بطاقة عمرو، ثم توضيح الإجابة. */
const ask = (questionId: string, answer: string): SceneStep[] => [
  next,
  { quick_check: { question_id: questionId } },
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
  ['py-first', 'ما هو الكود؟', 'أن يعرف ما البرمجة، ويشغّل أول سطر ثم يكتب مثله.', [
    { set_editable: false },
    code(''),
    say('مرحباً، أنا المعلم عمرو.\n\nلا تحتاج إلى أي خبرة سابقة. سنبدأ من الصفر، خطوة خطوة.'),
    next,
    say('الكمبيوتر لا يفعل شيئاً من نفسه؛ ينتظر منا **أوامر** نكتبها له.\n\nالأمر المكتوب للكمبيوتر اسمه **كود**.'),
    next,
    say('والكمبيوتر يفهم أوامر مكتوبة بلغة خاصة. لغتنا هنا اسمها **Python** (بايثون).\n\nومعنى **البرمجة**: أن تكتب هذه الأوامر.'),
    next,
    say('في هذا الدرس ستبني برنامجاً لمقهى: يحسب ثمن طلب الزبون، وكم نُعيد إليه من المال.\n\nونبدأ بأمر واحد صغير.'),
    next,
    { spotlight: 'editor' },
    say('هذه المساحة اسمها **المحرر**: هنا تُكتب الأوامر. والرقم على الجانب هو رقم السطر.'),
    next,
    code('print("Welcome")\n'),
    say('كتبتُ لك أول أمر. ومعناه: **اعرض كلمة Welcome على الشاشة**.\n\n`Welcome` كلمة إنجليزية تعني: أهلاً بك.'),
    next,
    { spotlight: 'output' },
    say('وهذه لوحة **النتيجة**: فيها يظهر ما يفعله الكمبيوتر. هي فارغة الآن لأننا لم نطلب منه التنفيذ بعد.'),
    next,
    { spotlight: 'run_button' },
    say('**تشغيل** يعني: نفّذ أوامري الآن.\n\nاضغط الزر الأخضر، ثم انظر إلى لوحة النتيجة.'),
    run(ran(out('Welcome')), 'اضغط زر «تشغيل» الأخضر أعلى المحرر.'),
    { clear_spotlight: true },
    say('رأيت؟ ظهرت كلمة `Welcome`. لقد شغّلت أول برنامج.\n\nالآن نفهم السطر قطعة قطعة.'),
    next,
    { highlight_text: { anchor: 'print', line: 1 } },
    say('`print` هو اسم الأمر، ومعناه هنا: **اعرض**. نكتبه بحروف صغيرة.'),
    next,
    { highlight_text: { anchor: '(', line: 1 } },
    say('بعده **قوسان** `( )`: نضع بينهما الشيء الذي نريد عرضه.'),
    next,
    { highlight_text: { anchor: '"Welcome"', line: 1 } },
    say('وعلامتا **التنصيص** `" "` تقولان للكمبيوتر: هذا كلام، اعرضه كما هو.'),
    next,
    { clear_highlights: true },
    { set_editable: true },
    say('دورك. غيّر الكلام ليصبح:\n\n`Welcome to our cafe`\n\nومعناه: أهلاً بكم في مقهانا.\n\nانقر داخل علامتي التنصيص، وغيّر الكلمة فقط، ثم اضغط **تشغيل**.'),
    run(ran(out('Welcome to our cafe')), 'غيّر ما بين علامتي التنصيص فقط، ولا تمسح العلامتين.', 'السطر المطلوب: `print("Welcome to our cafe")`'),
    say('ممتاز. والآن اكتب أمراً كاملاً بنفسك.\n\nضع المؤشر في **آخر السطر**، واضغط **Enter** لتحصل على سطر جديد، ثم اكتب:\n\n' + block('print("Hello")') + '\n\nحوّل لوحة المفاتيح إلى **الإنجليزية** أولاً.'),
    run(ran(out('Welcome to our cafe\nHello')), 'اكتب الأمر في سطر جديد تحت السطر الأول.', 'انتبه: `print` بحروف صغيرة، ثم قوسان، وبينهما `"Hello"`.'),
    ...ask('pyi-first', '`print` يعرض على الشاشة ما بين القوسين. لا علاقة له بالطابعة.'),
  ]],
  ['py-order', 'تجهيز لوحة القائمة', 'أن يفهم أن التعليمات تُنفذ من الأعلى إلى الأسفل.', [
    code(menu),
    say('البرنامج قد يحتوي على **عدة أسطر**، وكل سطر أمر.\n\nالموظف كتب قائمة المقهى: `Coffee` قهوة، و`Cake` كيك، و`MENU` قائمة الطعام.'),
    next,
    say('الكمبيوتر ينفذ الأسطر **من الأعلى إلى الأسفل**، ولا يعرف أن `MENU` عنوان.\n\n**المهمة:** اجعل العنوان `MENU` يظهر أولاً، ثم القهوة، ثم الكيك.'),
    run(ran(out('MENU\nCoffee: 5\nCake: 8')), 'لا تحتاج إلى تعليمة جديدة.', 'انقل سطر `MENU` إلى أعلى الكود.'),
    ...ask('pyi-order', 'تُنفذ بعد كل الأسطر التي قبلها.'),
  ]],
  ['py-math', 'عرض السعر أم حسابه؟', 'أن يميز بين النص والعملية الحسابية.', [
    code('print("5 * 3")\nprint(5 * 3)\n'),
    say('الكمبيوتر يستطيع أن **يحسب** أيضاً. ورمز الضرب هو `*` (النجمة).\n\nزبون طلب 3 أكواب، وسعر الكوب 5.'),
    next,
    say('انظر إلى السطرين: الأول فيه علامتا تنصيص، والثاني بدونهما.\n\nهل سيعرضان الشيء نفسه؟ خمّن، ثم اضغط **تشغيل**.'),
    ...runAsIs(ran(out('5 * 3\n15')), 'شغّل الكود دون تعديل.'),
    say('ما بين علامتي التنصيص **نص** يُعرض كما هو. وبدونهما تنفذ Python **الحساب**. الرمز `*` يعني الضرب.'),
    next,
    say('زبون طلب **4 أكواب**. اكتب تعليمة واحدة تحسب التكلفة وتعرضها، دون أن تكتب الناتج بنفسك.'),
    run(ran(has('print\\(\\s*(?:4\\s*\\*\\s*5|5\\s*\\*\\s*4)\\s*\\)'), { type: 'output_matches_regex', pattern: '\\b20\\b' }), 'استخدم `print` دون علامتي تنصيص.', '`print(4 * 5)`'),
    ...ask('pyi-math', 'يعرض `5 + 3` لأنه نص بين علامتي تنصيص.'),
  ]],
  ['py-variable', 'سعر واحد في مكان واحد', 'أن يحفظ قيمة باسم ويستعملها، فيغيّرها من مكان واحد.', [
    { set_editable: false },
    code('print(5 * 2)\nprint(5 * 4)\nprint(5 * 7)\n'),
    say('في المقهى ثلاثة زبائن، وكوب القهوة سعره `5`.\n\nالأول طلب كوبين، والثاني 4، والثالث 7.\n\nكل سطر يحسب ثمن طلب واحد: السعر `*` عدد الأكواب.'),
    ...runAsIs(ran(out('10\n20\n35')), 'اضغط «تشغيل» دون تعديل.'),
    say('ظهر ثمن كل طلب: 10 ثم 20 ثم 35.\n\nوالآن **ارتفع سعر الكوب إلى 6**.\n\n**المهمة:** غيّر السعر في الأسطر الثلاثة، ثم شغّل. لا تغيّر أعداد الأكواب.'),
    run(ran(has('6\\s*\\*\\s*2'), has('6\\s*\\*\\s*4'), has('6\\s*\\*\\s*7'), out('12\n24\n42')), 'السعر هو الرقم الأول في كل سطر.', 'استبدل كل `5` بالرقم `6`.'),
    say('غيّرت السعر **ثلاث مرات**.\n\nلو كان في المقهى 100 طلب، لغيّرته 100 مرة، ولو نسيت واحداً صار الحساب خاطئاً.'),
    next,
    say('الحل: نكتب السعر **مرة واحدة**، ونعطيه **اسماً**. ثم نكتب الاسم بدل الرقم.'),
    next,
    { set_editable: false },
    code('price = 6\n\nprint(price * 2)\nprint(6 * 4)\nprint(6 * 7)\n'),
    { highlight_text: { anchor: 'price = 6', line: 1 } },
    say('هذا السطر يقول للكمبيوتر: **احفظ الرقم 6، وسمِّه `price`**.\n\n`price` كلمة إنجليزية معناها: السعر.'),
    next,
    say('`price` هو **الاسم**.\n\n`6` هي **القيمة** المحفوظة.\n\nو`=` تعني هنا: احفظ ما على يمينها في الاسم الذي على يسارها.'),
    next,
    say('الاسم الذي يحفظ قيمة نسميه **متغيراً**، لأننا نستطيع تغيير قيمته.'),
    next,
    { clear_highlights: true },
    { highlight_text: { anchor: 'price', line: 3 } },
    say('هنا كتبتُ `price` بدل `6` في الطلب الأول. عندما يقرأ الكمبيوتر الاسم يضع مكانه قيمته:\n\n`price * 2` تصبح `6 * 2`.\n\nشغّل وتأكد.'),
    ...runAsIs(ran(out('12\n24\n42')), 'اضغط «تشغيل» دون تعديل.'),
    { clear_highlights: true },
    say('النتيجة نفسها.\n\n**دورك:** في السطرين الباقيين، امسح `6` واكتب `price`.\n\nبلا علامتي تنصيص، لأنك تريد القيمة لا الكلمة.'),
    run(ran(has('print\\(\\s*price\\s*\\*\\s*4\\s*\\)'), has('print\\(\\s*price\\s*\\*\\s*7\\s*\\)'), out('12\n24\n42')), 'غيّر السطرين الأخيرين فقط.', 'السطر يصبح: `print(price * 4)`'),
    say('الآن جاءت لحظة الفائدة.\n\n**ارتفع السعر إلى 7.** غيّر **رقماً واحداً فقط**، ثم شغّل.'),
    run(ran(has('price\\s*=\\s*7'), has('print\\(\\s*price\\s*\\*\\s*2\\s*\\)'), has('print\\(\\s*price\\s*\\*\\s*4\\s*\\)'), has('print\\(\\s*price\\s*\\*\\s*7\\s*\\)'), out('14\n28\n49')), 'أين كُتب السعر؟ غيّره هناك فقط.', 'السطر الأول يصبح: `price = 7`'),
    say('رقم واحد تغيّر، فتغيّرت **الحسابات الثلاثة**.\n\nهذه فائدة المتغير.'),
    ...ask('pyi-variable', 'يعرض `9`: قيمة المتغير، لا اسمه.'),
  ]],
  ['py-cups', 'كم كوباً طلب الزبون؟', 'أن يخزن بيانات مختلفة ويحفظ ناتج حسابها.', [
    code(`${order}\nprint(total)\n`),
    say('الآن متغيران:\n\n`price` سعر الكوب الواحد.\n\n`cups` عدد الأكواب (cups تعني أكواب).'),
    next,
    say('السطر `total = price * cups` يعني: اضرب السعر في العدد، واحفظ الناتج باسم `total`، أي المجموع.\n\nشغّل البرنامج.'),
    ...runAsIs(ran(out('10')), 'شغّل الكود دون تعديل.'),
    say('وصل طلب فيه **4 أكواب**. غيّر العدد، ودع البرنامج يحسب.'),
    run(ran(has('cups\\s*=\\s*4'), has('total\\s*=\\s*price\\s*\\*\\s*cups'), out('20')), 'غيّر قيمة `cups` فقط.', '`cups = 4`'),
    ...ask('pyi-cups', 'في المتغير `total`.'),
  ]],
  ['py-trap', 'لماذا لم تتغير الفاتورة؟', 'أن يفهم متى يُنفذ الحساب وتُخزن نتيجته.', [
    code(trap),
    say('الموظف يتوقع 20 لأن عدد الأكواب صار 4. توقّع أنت، ثم شغّل.'),
    ...runAsIs(ran(out('10')), 'شغّل الكود دون تعديل.'),
    say('تابع الترتيب:\n\n1. `price` يساوي 5.\n2. `cups` يساوي 2.\n3. Python تحسب `5 * 2`.\n4. تحفظ 10 في `total`.\n5. `cups` تصبح 4.\n6. تعرض `total` المحفوظة.\n\nتغيير `cups` **لا يعيد** الضرب السابق.'),
    next,
    say(`لاستخدام العدد الجديد نحسب مرة أخرى بعد تغييره:\n\n${block('cups = 4', 'total = price * cups')}\n\n**المهمة:** اجعل البرنامج يحسب تكلفة **6 أكواب**، دون كتابة \`30\`.`),
    run(ran(has('cups\\s*=\\s*6[\\s\\S]*total\\s*=\\s*price\\s*\\*\\s*cups[\\s\\S]*print\\(\\s*total'), out('30')), 'غيّر `cups = 4` إلى 6.', 'أضف تحته: `total = price * cups`'),
    ...ask('pyi-trap', '`total` تحتفظ بالناتج القديم حتى تحسبها من جديد.'),
  ]],
  ['py-label', 'اعرض الفاتورة بوضوح', 'أن يعرض نصاً وقيمة متغير في سطر واحد.', [
    code('total = 20\n\nprint("Total:", total)\n'),
    say('إذا رأى الزبون الرقم `20` وحده فلن يعرف ما هو.\n\nنكتب قبله كلاماً يشرحه: `Total` تعني المجموع.'),
    next,
    say('الكلام بين علامتي التنصيص يظهر كما هو، و`total` بدونهما تظهر **قيمته**.\n\nوالفاصلة `,` تجمعهما في سطر واحد. شغّل.'),
    ...runAsIs(ran(out('Total: 20')), 'شغّل الكود دون تعديل.'),
    say('**المهمة:** اجعل `price = 5`، واعرض باستخدامه: `Coffee price: 5`'),
    run(ran(has('price\\s*=\\s*5'), has('print\\(\\s*["\']Coffee price:["\']\\s*,\\s*price\\s*\\)'), out('Coffee price: 5')), 'تحتاج إلى نص ثم فاصلة ثم المتغير.', 'لا تضع مسافة بعد النقطتين داخل النص؛ الفاصلة تضيفها.', '`print("Coffee price:", price)`'),
    ...ask('pyi-label', 'بالتنصيص تظهر الكلمة، وبدونه تظهر القيمة.'),
  ]],
  ['py-error', 'خطأ أوقف البرنامج', 'أن يقرأ رسالة الخطأ ويصلحه.', [
    code('price = 5\ncups = 3\n\ntotal = price * Cups\n\nprint("Total:", total)\n'),
    say('كل من يبرمج يخطئ. وعند الخطأ يتوقف الكمبيوتر، ويكتب **رسالة** تساعدك على إصلاحه.\n\nفي هذا الكود خطأ. شغّله ولا تقلق.'),
    ...runAsIs({ type: 'not', condition: { type: 'ran_without_error' } }, 'اضغط تشغيل قبل الإصلاح.'),
    say('لا تعد كتابة الكود. اقرأ آخر سطر:\n\n`NameError: name \'Cups\' is not defined`\n\nأي أن Python لا تعرف هذا الاسم.\n\n**المهمة:** أصلح الخطأ بتغيير حرف واحد.'),
    run(ran(has('total\\s*=\\s*price\\s*\\*\\s*[cC]ups'), out('Total: 15')), 'قارن الاسم في الضرب بالاسم عند إنشائه.', 'اجعل `Cups` بحرف صغير: `cups`.'),
    ...ask('pyi-error', 'لا. الحرف الكبير يختلف عن الصغير.'),
  ]],
  ['py-invoice', 'الفاتورة النهائية', 'دمج المفاهيم السابقة في برنامج حقيقي.', [
    code(invoice),
    say('آخر مهمة: فاتورة حقيقية.\n\nطلب الزبون 3 أكواب قهوة، سعر الواحد 5، وقطعتي كيك، سعر الواحدة 8، ودفع 50.'),
    next,
    say('المعلومات محفوظة لك في متغيرات:\n\n`coffee` و`cake`: السعران.\n\n`coffees` و`cakes`: العددان.\n\n`paid`: المبلغ المدفوع.'),
    next,
    say('`*` للضرب، و`+` للجمع، و`-` للطرح.\n\nاكتب أسطرك تحت السطر المميز «اكتب سطرك هنا».'),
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
