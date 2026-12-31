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
    say('مرحباً، أنا المعلم عمرو.\n\n**الكود** هو أوامر نكتبها للكمبيوتر لينفذها.\n\nسنكتبها بلغة اسمها **Python**.'),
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
    say('ظهرت كلمة `Welcome` في لوحة النتيجة.\n\nالآن سأشرح أجزاء السطر.'),
    next,
    { highlight_text: { anchor: 'print', line: 1 } },
    say('`print` معناها: **اعرض على الشاشة**. اكتبها بحروف صغيرة.'),
    next,
    { highlight_text: { anchor: '(', line: 1 } },
    say('نكتب بين القوسين `( )` الشيء الذي نريد عرضه.'),
    next,
    { highlight_text: { anchor: '"Welcome"', line: 1 } },
    say('نضع علامتي التنصيص `" "` حول **الكلام**، ليعرضه الكمبيوتر كما هو.'),
    next,
    { clear_highlights: true },
    { set_editable: true },
    say('غيّر الكلام الذي بين علامتي التنصيص إلى:\n\n`Welcome to our cafe`\n\nثم اضغط **تشغيل**.'),
    run(ran(out('Welcome to our cafe')), 'غيّر ما بين علامتي التنصيص فقط، ولا تمسح العلامتين.', 'السطر المطلوب: `print("Welcome to our cafe")`'),
    ...ask('pyi-first', '`print` يعرض على الشاشة ما بين القوسين. لا علاقة له بالطابعة.'),
  ]],
  ['py-order', 'تجهيز لوحة القائمة', 'أن يفهم أن التعليمات تُنفذ من الأعلى إلى الأسفل.', [
    code(menu),
    say('كل سطر هنا أمر يعرض كلاماً.\n\n`Coffee` قهوة، و`Cake` كيك، و`MENU` قائمة الطعام.'),
    next,
    say('ينفذ الكمبيوتر السطر الأول، ثم الثاني، ثم الثالث.\n\n**المهمة:** انقل سطر `MENU` ليصير **السطر الأول**، ثم اضغط **تشغيل**.'),
    run(ran(out('MENU\nCoffee: 5\nCake: 8')), 'لا تحتاج إلى تعليمة جديدة.', 'انقل سطر `MENU` إلى أعلى الكود.'),
    ...ask('pyi-order', 'تُنفذ بعد كل الأسطر التي قبلها.'),
  ]],
  ['py-math', 'عرض السعر أم حسابه؟', 'أن يميز بين النص والعملية الحسابية.', [
    code('print("5 * 3")\nprint(5 * 3)\n'),
    say('سنجعل الكمبيوتر يضرب العدد `5` بالعدد `3`.\n\nرمز الضرب هو `*`.'),
    next,
    say('السطر الأول فيه علامتا تنصيص، والسطر الثاني بدونهما.\n\nماذا سيعرض كل سطر؟ خمّن، ثم اضغط **تشغيل**.'),
    ...runAsIs(ran(out('5 * 3\n15')), 'شغّل الكود دون تعديل.'),
    say('السطر الأول عرض `5 * 3` كما كتبناه، لأنه بين علامتي تنصيص.\n\nالسطر الثاني ضرب `5` بالعدد `3`، فعرض `15`.'),
    next,
    say('سعر الكوب `5`، ونريد سعر `4` أكواب.\n\n**المهمة:** اكتب سطراً جديداً يضرب `4` بالعدد `5` ويعرض الناتج. لا تستعمل علامتي تنصيص.'),
    run(ran(has('print\\(\\s*(?:4\\s*\\*\\s*5|5\\s*\\*\\s*4)\\s*\\)'), { type: 'output_matches_regex', pattern: '\\b20\\b' }), 'استخدم `print` دون علامتي تنصيص.', '`print(4 * 5)`'),
    ...ask('pyi-math', 'يعرض `5 + 3` لأنه نص بين علامتي تنصيص.'),
  ]],
  ['py-variable', 'احفظ السعر باسم', 'أن يحفظ رقماً باسم ويستعمل الاسم بدل الرقم.', [
    { set_editable: false },
    code('price = 5\nprint(price)\n'),
    say('سعر كوب القهوة `5`.\n\nالسطر الأول يحفظ الرقم `5` في الكمبيوتر، ويعطيه اسماً: `price`، ومعناه بالعربية: السعر.\n\nالسطر الثاني يعرض الرقم المحفوظ.\n\nاضغط **تشغيل**.'),
    ...runAsIs(ran(out('5')), 'اضغط زر «تشغيل» دون تغيير أي شيء.'),
    say('ظهر الرقم `5`، ولم تظهر كلمة `price`.\n\nلأنك عندما تكتب `price` بلا علامتي تنصيص، يضع الكمبيوتر مكانها الرقم المحفوظ.'),
    next,
    { set_editable: false },
    code('price = 5\nprint(price)\nprint(price * 2)\n'),
    say('أضفتُ سطراً ثالثاً.\n\n**سنضرب الرقم المخزن في `price` بالعدد `2`**، ثم نعرض الناتج.\n\nاضغط **تشغيل**.'),
    ...runAsIs(ran(out('5\n10')), 'اضغط زر «تشغيل» دون تغيير أي شيء.'),
    say('ظهر الرقم المخزن `5`، ثم ناتج ضربه بالعدد `2` وهو `10`.\n\n**المهمة:** في السطر الأول فقط، غيّر `5` إلى `6`، ثم اضغط **تشغيل**.'),
    run(ran(has('price\\s*=\\s*6'), has('print\\(\\s*price\\s*\\)'), has('print\\(\\s*price\\s*\\*\\s*2\\s*\\)'), out('6\n12')), 'غيّر السطر الأول فقط.', 'السطر الأول يصبح: `price = 6`'),
    say('صار الرقم المخزن `6`، وصار ناتج ضربه بالعدد `2` هو `12`.\n\nالاسم الذي نخزن فيه رقماً، ونستطيع تغيير رقمه، اسمه **متغير**.'),
    ...ask('pyi-variable', 'يعرض `9`: الرقم المحفوظ، وليس كلمة `price`.'),
  ]],
  ['py-cups', 'كم كوباً طلب الزبون؟', 'أن يخزن بيانات مختلفة ويحفظ ناتج حسابها.', [
    code(`${order}\nprint(total)\n`),
    say('سنخزن رقمين:\n\nفي `price` الرقم `5`: سعر الكوب.\n\nوفي `cups` الرقم `2`: عدد الأكواب.'),
    next,
    say('السطر `total = price * cups` يضرب الرقم المخزن في `price` بالرقم المخزن في `cups`، ثم يخزن الناتج في `total`.\n\nاضغط **تشغيل**.'),
    ...runAsIs(ran(out('10')), 'شغّل الكود دون تعديل.'),
    say('**المهمة:** غيّر الرقم المخزن في `cups` من `2` إلى `4`، ثم اضغط **تشغيل**.'),
    run(ran(has('cups\\s*=\\s*4'), has('total\\s*=\\s*price\\s*\\*\\s*cups'), out('20')), 'غيّر قيمة `cups` فقط.', '`cups = 4`'),
    ...ask('pyi-cups', 'في المتغير `total`.'),
  ]],
  ['py-trap', 'لماذا لم تتغير الفاتورة؟', 'أن يفهم متى يُنفذ الحساب وتُخزن نتيجته.', [
    code(trap),
    say('في السطر الرابع غيّرنا الرقم المخزن في `cups` إلى `4`.\n\nهل سيعرض البرنامج `10` أم `20`؟ خمّن، ثم اضغط **تشغيل**.'),
    ...runAsIs(ran(out('10')), 'شغّل الكود دون تعديل.'),
    say('عرض `10`، لأن الضرب تمّ عندما كان في `cups` الرقم `2`.\n\nتغيير `cups` بعد ذلك **لا يغيّر** الرقم المخزن في `total`.'),
    next,
    say(`لاستخدام العدد الجديد نحسب مرة أخرى بعد تغييره:\n\n${block('cups = 4', 'total = price * cups')}\n\n**المهمة:** اجعل البرنامج يحسب تكلفة **6 أكواب**، دون كتابة \`30\`.`),
    run(ran(has('cups\\s*=\\s*6[\\s\\S]*total\\s*=\\s*price\\s*\\*\\s*cups[\\s\\S]*print\\(\\s*total'), out('30')), 'غيّر `cups = 4` إلى 6.', 'أضف تحته: `total = price * cups`'),
    ...ask('pyi-trap', '`total` تحتفظ بالناتج القديم حتى تحسبها من جديد.'),
  ]],
  ['py-label', 'اعرض الفاتورة بوضوح', 'أن يعرض نصاً وقيمة متغير في سطر واحد.', [
    code('total = 20\n\nprint("Total:", total)\n'),
    say('الرقم `20` وحده لا يوضّح معناه.\n\nسنعرض قبله كلمة `Total`، ومعناها: المجموع.'),
    next,
    say('السطر يعرض شيئين بينهما فاصلة `,`:\n\nالكلام `Total:` كما هو، ثم **الرقم المخزن** في `total`.\n\nاضغط **تشغيل**.'),
    ...runAsIs(ran(out('Total: 20')), 'شغّل الكود دون تعديل.'),
    say('**المهمة:** خزّن الرقم `5` في `price`، ثم اعرض الكلام `Coffee price:` وبعده الرقم المخزن.'),
    run(ran(has('price\\s*=\\s*5'), has('print\\(\\s*["\']Coffee price:["\']\\s*,\\s*price\\s*\\)'), out('Coffee price: 5')), 'تحتاج إلى نص ثم فاصلة ثم المتغير.', 'لا تضع مسافة بعد النقطتين داخل النص؛ الفاصلة تضيفها.', '`print("Coffee price:", price)`'),
    ...ask('pyi-label', 'بالتنصيص تظهر الكلمة، وبدونه تظهر القيمة.'),
  ]],
  ['py-error', 'خطأ أوقف البرنامج', 'أن يقرأ رسالة الخطأ ويصلحه.', [
    code('price = 5\ncups = 3\n\ntotal = price * Cups\n\nprint("Total:", total)\n'),
    say('في السطر `total = price * Cups` خطأ.\n\nاضغط **تشغيل**، وسيكتب الكمبيوتر رسالة تخبرنا بالخطأ.'),
    ...runAsIs({ type: 'not', condition: { type: 'ran_without_error' } }, 'اضغط تشغيل قبل الإصلاح.'),
    say('لا تعد كتابة الكود. اقرأ آخر سطر:\n\n`NameError: name \'Cups\' is not defined`\n\nأي أن Python لا تعرف هذا الاسم.\n\n**المهمة:** أصلح الخطأ بتغيير حرف واحد.'),
    run(ran(has('total\\s*=\\s*price\\s*\\*\\s*[cC]ups'), out('Total: 15')), 'قارن الاسم في الضرب بالاسم عند إنشائه.', 'اجعل `Cups` بحرف صغير: `cups`.'),
    ...ask('pyi-error', 'لا. الحرف الكبير يختلف عن الصغير.'),
  ]],
  ['py-invoice', 'الفاتورة النهائية', 'دمج المفاهيم السابقة في برنامج حقيقي.', [
    code(invoice),
    say('طلب الزبون `3` أكواب قهوة، سعر الكوب `5`.\n\nوطلب `2` من الكيك، سعر الواحدة `8`.\n\nودفع `50`.'),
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
