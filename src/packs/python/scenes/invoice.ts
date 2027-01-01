import type { Challenge, CheckCondition, HighlightAnchor, Scene, SceneStep } from '../../../types/scene';
import { ENGLISH_NAME } from '../mistakes';

const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const out = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
/** المفهوم هو عرض القيمة بجانب كلام؛ والكلام نفسه من اختيار الطالب. */
const labelled = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value, freeLabels: true });
const ran = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions: [{ type: 'ran_without_error' }, ...conditions] });

const say = (text: string): SceneStep => ({ say: text, emotion: 'encouraging' });
const next: SceneStep = { wait_for: { event: 'next' } };
const code = (source: string): SceneStep => ({ set_code: { code: source, mode: 'typewriter' } });
const run = (check: CheckCondition, ...hints: string[]): SceneStep => ({ wait_for: { event: 'run', check, hints, hint_after_sec: 40 } });
/** كل ما يذكره عمرو من الكود يُضاء في المحرر مع جملته. */
const at = (anchor: string, line?: number, occurrence?: number, style?: HighlightAnchor['style']): HighlightAnchor => ({ anchor, line, occurrence, style });
const mark = (...anchors: HighlightAnchor[]): SceneStep => ({ highlight_texts: { anchors } });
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
    say("أهلاً بك، أنا المعلم عمرو. يسعدني أن تبدأ معي.\n\n**الكود** هو أوامر نكتبها للكمبيوتر، والكمبيوتر ينفذها.\n\nسنكتب الأوامر بلغة اسمها **Python**. لا يُطلب منك أي معرفة سابقة."),
    next,
    { spotlight: 'editor' },
    say("المستطيل الكبير في الوسط اسمه **المحرر**. فيه نكتب الأوامر.\n\nالرقم الصغير بجانبه هو **رقم السطر**."),
    next,
    code('print("Welcome")\n'),
    mark(at('print("Welcome")', 1)),
    say("كتبتُ لك أمراً واحداً في السطر `1`.\n\nهذا الأمر يطلب من الكمبيوتر أن يعرض كلمة `Welcome`، ومعناها: أهلاً بك."),
    next,
    { spotlight: 'output' },
    say("هذه المساحة اسمها **النتيجة**. فيها يظهر ما يعرضه الكمبيوتر.\n\nهي فارغة الآن، لأننا لم نشغّل الأمر بعد."),
    next,
    { spotlight: 'run_button' },
    say("**تشغيل** معناه: نفّذ الأمر الآن.\n\nاضغط زر **تشغيل** الأخضر الموجود فوق المحرر."),
    run(ran(out('Welcome')), 'اضغط زر «تشغيل» الأخضر أعلى المحرر.'),
    { clear_spotlight: true },
    mark(at('print("Welcome")', 1)),
    say("أحسنت! ظهرت كلمة `Welcome` في مساحة النتيجة. هذا أول برنامج تشغّله.\n\nالآن أشرح لك أجزاء السطر، جزءاً جزءاً."),
    next,
    mark(at('print', 1)),
    say("الجزء الأول: `print`.\n\nمعناه: **اعرض على الشاشة**. ونكتبه كله بحروف إنجليزية صغيرة."),
    next,
    mark(at('(', 1), at(')', 1)),
    say("الجزء الثاني: القوسان `()`.\n\nما نكتبه بينهما هو الشيء الذي سيعرضه `print`."),
    next,
    mark(at('"', 1, 1), at('"', 1, 2)),
    say("الجزء الثالث: علامتا التنصيص `\"\"`.\n\nنضع واحدة قبل الكلام وواحدة بعده، فيعرض الكمبيوتر الكلام كما كتبناه."),
    next,
    { set_editable: true },
    mark(at('Welcome', 1)),
    say("الآن دورك، وخذ وقتك.\n\n**امسح** كلمة `Welcome` فقط، واكتب مكانها **اسمك بالحروف الإنجليزية**.\n\nمثلاً، من اسمه أحمد يكتب:\n\n`Ahmed`\n\nلا تمسح علامتي التنصيص ولا القوسين. ثم اضغط **تشغيل**."),
    run(ran({ type: 'output_matches_regex', pattern: ENGLISH_NAME, flags: 'i' }), 'اكتب اسمك بالإنجليزية بين علامتي التنصيص، ولا تمسح العلامتين.', 'مثال لمن اسمه أحمد: `print("Ahmed")`. اكتب اسمك أنت.'),
    ...ask('pyi-first', '`print` يعرض على الشاشة ما بين القوسين.'),
  ]],
  ['py-order', 'تجهيز لوحة القائمة', 'أن يفهم أن التعليمات تُنفذ من الأعلى إلى الأسفل.', [
    code(menu),
    mark(at('Coffee', 1), at('Cake', 2), at('MENU', 3)),
    say("أمامك `3` أسطر. كل سطر يعرض كلاماً.\n\n`Coffee` معناها قهوة، و`Cake` معناها كيك، و`MENU` معناها قائمة الطعام."),
    next,
    mark(at('print("MENU")', 3)),
    say("الكمبيوتر ينفذ السطر `1`، ثم السطر `2`، ثم السطر `3`.\n\nاضغط **تشغيل**، ولاحظ ترتيب ما يظهر."),
    ...runAsIs(ran(out('Coffee: 5\nCake: 8\nMENU')), 'اضغط زر «تشغيل» فقط.'),
    mark(at('print("MENU")', 3)),
    say("ظهرت الأسطر بترتيب كتابتها.\n\n`MENU` ظهرت في الآخر، لأنها في السطر الأخير."),
    next,
    ...ask('pyi-order', 'تُنفذ بعد كل الأسطر التي قبلها.'),
  ]],
  ['py-math', 'الحساب', 'أن يجعل الكمبيوتر يضرب عددين ويعرض الناتج.', [
    code(''),
    say("`print` يستطيع أن يحسب أيضاً. وعلامة الضرب هي النجمة `*`.\n\nمسحتُ لك المحرر، فهو الآن فارغ.\n\n**المهمة:** اضغط داخل المحرر، واكتب سطراً واحداً فيه `print` يعرض ناتج `4 * 2`، بدون علامتي تنصيص.\n\nثم اضغط **تشغيل**."),
    run(ran(has('print\\(\\s*(?:4\\s*\\*\\s*2|2\\s*\\*\\s*4)\\s*\\)'), out('8')), 'اكتب `print` ثم قوسين، وضع الضرب بينهما.', '`print(4 * 2)`'),
  ]],
  ['py-variable', 'احفظ السعر باسم', 'أن يحفظ رقماً باسم ويستعمل الاسم بدل الرقم.', [
    { set_editable: false },
    code('price = 5\nprint(price)\n'),
    mark(at('price = 5', 1), at('print(price)', 2)),
    say("سعر كوب القهوة `5`.\n\nالسطر `1` يخزن الرقم `5` في الكمبيوتر، ويعطيه اسماً: `price`، ومعناه: السعر.\n\nالسطر `2` يعرض الرقم المخزن.\n\nاضغط **تشغيل**."),
    ...runAsIs(ran(out('5')), 'اضغط زر «تشغيل» دون تغيير أي شيء.'),
    mark(at('price', 2)),
    say("ظهر الرقم `5`، ولم تظهر كلمة `price`.\n\nالسبب: كتبنا `price` بدون علامتي تنصيص، فعرض الكمبيوتر الرقم المخزن فيها."),
    next,
    { set_editable: false },
    code('price = 5\nprint(price)\nprint(price * 2)\n'),
    mark(at('price * 2', 3)),
    say("أضفتُ سطراً ثالثاً.\n\nفي هذا السطر **سنضرب الرقم المخزن في `price` بالعدد `2`**، ثم نعرض الناتج.\n\nاضغط **تشغيل**."),
    ...runAsIs(ran(out('5\n10')), 'اضغط زر «تشغيل» دون تغيير أي شيء.'),
    mark(at('5', 1)),
    say("ظهر `5`، ثم `10`.\n\n**المهمة:** اذهب إلى السطر `1`، وامسح الرقم `5`، واكتب مكانه `6`. لا تغيّر السطرين الآخرين. ثم اضغط **تشغيل**."),
    run(ran(has('price\\s*=\\s*6'), has('print\\(\\s*price\\s*\\)'), has('print\\(\\s*price\\s*\\*\\s*2\\s*\\)'), out('6\n12')), 'غيّر السطر الأول فقط.', 'السطر الأول يصبح: `price = 6`'),
    mark(at('price', 1)),
    say("ممتاز! غيّرت رقماً واحداً، فظهر `6` ثم `12`.\n\nالاسم الذي نخزن فيه رقماً، ونستطيع تغيير هذا الرقم، اسمه **متغير**."),
    ...ask('pyi-variable', 'يعرض `9`: الرقم المحفوظ، وليس كلمة `price`.'),
  ]],
  ['py-cups', 'كم كوباً طلب الزبون؟', 'أن يخزن بيانات مختلفة ويحفظ ناتج حسابها.', [
    code(`${order}\nprint(total)\n`),
    mark(at('price = 5', 1), at('cups = 2', 2)),
    say("سنخزن رقمين:\n\nالسطر `price = 5` يخزن سعر الكوب.\n\nالسطر `cups = 2` يخزن عدد الأكواب، لأن `cups` معناها أكواب."),
    next,
    mark(at('total = price * cups', 4)),
    say("السطر `total = price * cups` يضرب الرقم المخزن في `price` بالرقم المخزن في `cups`.\n\nثم يخزن الناتج في `total`، ومعناها: المجموع.\n\nاضغط **تشغيل**."),
    ...runAsIs(ran(out('10')), 'شغّل الكود دون تعديل.'),
    mark(at('2', 2)),
    say("الزبون يريد `4` أكواب.\n\n**المهمة:** في السطر `cups = 2`، امسح `2` واكتب `4`. ثم اضغط **تشغيل**."),
    run(ran(has('cups\\s*=\\s*4'), has('total\\s*=\\s*price\\s*\\*\\s*cups'), out('20')), 'غيّر قيمة `cups` فقط.', '`cups = 4`'),
    ...ask('pyi-cups', 'في المتغير `total`.'),
  ]],
  ['py-trap', 'لماذا لم تتغير الفاتورة؟', 'أن يفهم متى يُنفذ الحساب وتُخزن نتيجته.', [
    code(trap),
    mark(at('total = price * cups', 4), at('cups = 4', 6)),
    say("بعد سطر `total` كتبنا `cups = 4`.\n\nهل سيعرض البرنامج `10` أم `20`؟ خمّن، ثم اضغط **تشغيل**."),
    ...runAsIs(ran(out('10')), 'شغّل الكود دون تعديل.'),
    mark(at('cups = 2', 2), at('total', 4), at('cups = 4', 6)),
    say("ظهر `10`. إن توقعت `20` فلا تقلق، كثيرون يتوقعون ذلك.\n\nالكمبيوتر ضرب عندما كان في `cups` الرقم `2`، وخزن `10` في `total`. تغيير `cups` بعد ذلك لا يغيّر `total`."),
    next,
    mark(at('4', 6)),
    say("**المهمة:** اجعل الكمبيوتر يضرب من جديد، لعدد `6` أكواب.\n\n1. في السطر `cups = 4` غيّر `4` إلى `6`.\n\n2. اضغط بعد الرقم `6` مباشرة، ثم اضغط زر **Enter**، فينفتح سطر فارغ.\n\n3. اكتب في السطر الفارغ: `total = price * cups`\n\nلا تمسح أي سطر. ثم اضغط **تشغيل**."),
    run(ran(has('cups\\s*=\\s*6[\\s\\S]*total\\s*=\\s*price\\s*\\*\\s*cups[\\s\\S]*print\\(\\s*total'), out('30')), 'غيّر `cups = 4` إلى 6.', 'أضف تحته: `total = price * cups`'),
    ...ask('pyi-trap', '`total` تحتفظ بالناتج القديم حتى تحسبها من جديد.'),
  ]],
  ['py-label', 'اعرض الفاتورة بوضوح', 'أن يعرض نصاً وقيمة متغير في سطر واحد.', [
    code('total = 20\n\nprint("Total:", total)\n'),
    mark(at('Total:', 3)),
    say("لو رأى الزبون الرقم `20` وحده فلن يعرف معناه.\n\nلذلك سنكتب قبله كلمة `Total`، ومعناها: المجموع."),
    next,
    mark(at('(', 3), at('"Total:"', 3), at(',', 3), at('total', 3), at(')', 3)),
    say("بين قوسي `print` شيئان، وبينهما فاصلة `,`:\n\nالأول كلام بين علامتي تنصيص، فيظهر كما هو.\n\nالثاني `total` بدون علامتين، فيظهر الرقم المخزن فيه.\n\nاضغط **تشغيل**."),
    ...runAsIs(ran(out('Total: 20')), 'شغّل الكود دون تعديل.'),
    code(''),
    say("ظهر `Total: 20`. الآن دورك.\n\n**مسحتُ لك المحرر**، فهو فارغ. لا تحتاج إلى مسح أي شيء.\n\n**المهمة:** اكتب سطرين:\n\n1. اضغط داخل المحرر، واكتب في السطر `1` أمراً يخزن الرقم `5` باسم `price`.\n\n2. اضغط زر **Enter** لتنزل إلى السطر `2`.\n\n3. اكتب في السطر `2` أمر `print` يعرض كلاماً يدل على سعر القهوة، وبعده الرقم المخزن في `price`.\n\n**الكلام من اختيارك**، مثل `Coffee price:`.\n\nالسطر `2` يشبه السطر الذي كان أمامك، وهو:\n\n`print(\"Total:\", total)`\n\nلكن بكلامك أنت، وبالاسم `price`. ثم اضغط **تشغيل**."),
    run(ran(has('price\\s*=\\s*5'), {
      type: 'any',
      conditions: [
        has('print\\(\\s*(?:"[^"\\n]*"|\'[^\'\\n]*\')\\s*,\\s*price\\s*\\)'),
        has('print\\(\\s*f["\'][^\\n]*\\{price\\}'),
      ],
    }, labelled('Coffee price: 5')), 'تحتاج إلى كلام بين علامتي تنصيص، ثم فاصلة، ثم `price`.', 'السطر الأول `price = 5`، والثاني يبدأ بـ `print`.', '`print("Coffee price:", price)`'),
    ...ask('pyi-label', 'بالتنصيص تظهر الكلمة، وبدونه تظهر القيمة.'),
  ]],
  ['py-error', 'خطأ أوقف البرنامج', 'أن يقرأ رسالة الخطأ ويصلحه.', [
    code('price = 5\ncups = 3\n\ntotal = price * Cups\n\nprint("Total:", total)\n'),
    say("ستظهر الآن رسالة خطأ، وهذا **مقصود**. لم يتلف شيء.\n\nكل من يبرمج تظهر له أخطاء. اضغط **تشغيل**."),
    ...runAsIs({ type: 'not', condition: { type: 'ran_without_error' } }, 'اضغط تشغيل قبل الإصلاح.'),
    mark(at('cups', 2), at('Cups', 4, 1, 'error')),
    say("أحسنت، لا تخف من الرسالة. انظر إلى لوحة **النتيجة**. السطر الذي يبدأ بـ `NameError` يقول:\n\n`NameError: name 'Cups' is not defined`\n\nمعناه: لا أعرف شيئاً اسمه `Cups`. نحن خزنّا الرقم في `cups` بحرف `c` صغير.\n\n**المهمة:** في السطر `4`، الذي يبدأ بـ `total =`، امسح الحرف الكبير `C` من كلمة `Cups`، واكتب مكانه `c` صغيراً.\n\nلا تغيّر شيئاً آخر. ثم اضغط **تشغيل**."),
    run(ran(has('total\\s*=\\s*price\\s*\\*\\s*[cC]ups'), out('Total: 15')), 'قارن الاسم في الضرب بالاسم عند إنشائه.', 'اجعل `Cups` بحرف صغير: `cups`.'),
    ...ask('pyi-error', 'لا. الحرف الكبير يختلف عن الصغير.'),
  ]],
  ['py-invoice', 'الفاتورة النهائية', 'دمج المفاهيم السابقة في برنامج حقيقي.', [
    code(invoice),
    mark(at('coffee = 5'), at('cake = 8'), at('coffees = 3'), at('cakes = 2'), at('paid = 50')),
    say("وصلت إلى المهمة الأخيرة، وأنت مستعد لها.\n\nالزبون طلب `3` أكواب قهوة، سعر الكوب `5`.\n\nوطلب `2` من الكيك، سعر الواحدة `8`.\n\nودفع `50`."),
    next,
    mark(at('coffee', 1), at('cake', 2), at('coffees', 4), at('cakes', 5), at('paid', 7)),
    say("الأرقام مخزنة لك:\n\n`coffee` سعر القهوة، و`coffees` عدد الأكواب.\n\n`cake` سعر الكيك، و`cakes` عدد القطع.\n\n`paid` المبلغ الذي دفعه الزبون."),
    next,
    say("ثلاث علامات تحتاجها: `*` للضرب، و`+` للجمع، و`-` للطرح.\n\nستكتب أسطرك تحت السطر `# اكتب الحل هنا`."),
    next,
    say("**المهمة:**\n\n1. خزّن في `total` مجموع ثمن القهوة وثمن الكيك.\n\n2. خزّن في `change` المبلغ المدفوع ناقص `total`.\n\n3. اعرضهما بسطرين، في كل سطر كلام ثم الرقم. الكلام من اختيارك، مثل:\n\n```\nTotal: 31\nChange: 19\n```\n\n**أين تكتب؟** لا تمسح أي شيء. اضغط على السطر الفارغ رقم `10`، تحت `# اكتب الحل هنا`، واكتب أسطرك هناك. اضغط **Enter** بعد كل سطر. وفي النهاية اضغط **تشغيل**."),
    run(ran(...invoiceFormulas, labelled('Total: 31\nChange: 19')),
      'اضرب سعر كل منتج في كميته.',
      'اجمع تكلفة المنتجين لتحصل على الإجمالي.',
      '`total = coffee * coffees + cake * cakes`',
      '`change = paid - total`',
      `${block('total = coffee * coffees + cake * cakes', 'change = paid - total', '', 'print("Total:", total)', 'print("Change:", change)')}`),
    mark(at('coffees = 3'), at('cakes = 2'), at('paid = 50')),
    say("برنامجك صحيح، أحسنت!\n\nالآن جاء طلب جديد. **المهمة:** غيّر ثلاثة أرقام فقط في أعلى الكود:\n\n1. في السطر `coffees = 3` امسح `3` واكتب `2`.\n\n2. في السطر `cakes = 2` امسح `2` واكتب `1`.\n\n3. في السطر `paid = 50` امسح `50` واكتب `20`.\n\nلا تمسح الأسطر التي كتبتها. ثم اضغط **تشغيل**."),
    run(ran(has('coffees\\s*=\\s*2'), has('cakes\\s*=\\s*1'), has('paid\\s*=\\s*20'), ...invoiceFormulas, labelled('Total: 18\nChange: 2')), 'اترك أسطر الحساب والعرض كما هي.', 'غيّر القيم الثلاث في أعلى الكود.'),
    say("رائع! غيّرت الأرقام فقط، والبرنامج حسب الفاتورة الجديدة وحده.\n\nبدأت هذا الدرس من الصفر، والآن كتبت برنامجاً يعمل. أنا فخور بك."),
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
