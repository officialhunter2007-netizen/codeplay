import type { Challenge, Scene } from '../../../types/scene';
import {
  behavior,
  checkedRun,
  closingScene,
  successScene,
  taskScene,
} from './helpers';

const starterCode = `print("الصاروخ نور جاهز")
print("نور ينتظر الإشارة")
print("انطلق نور!")
`;
const welcomeRocketCode = `print("عاد صاروخنا!")
print("انطلق نور!")
`;
const firstVariableCode = `rocket_name = "نور"
print(rocket_name)
`;
const combinedCode = `rocket_name = "نور"
print("الصاروخ " + rocket_name + " جاهز")
`;
const singleChangeStarter = `rocket_name = "نور"
print("الصاروخ " + rocket_name + " جاهز")
print(rocket_name + " ينتظر الإشارة")
print("انطلق " + rocket_name + "!")
`;
const singleChangeCode = singleChangeStarter.replace('rocket_name = "نور"', 'rocket_name = "نجمة"');
const reassignmentCode = `level = 4
level = 10
print(level)
`;
const numericFuelCode = `fuel = 250
print("الوقود:", fuel)
print("بعد إضافة 50:", fuel + 50)
`;
const numericFuelStarter = numericFuelCode.replace('fuel = 250', 'fuel = "250"');
const captainOrderCode = `captain = "عمر"
print("القائد:", captain)
`;
const captainOrderStarter = `print("القائد:", captain)
captain = "عمر"
`;
const captainCardStarter = `captain = "اكتب اسمك هنا"
rocket_name = "نجمة"
fuel = 250
print("بطاقة القبطان")
# اطبع سطر الاسم باستخدام captain هنا
print("الصاروخ:", rocket_name)
print("الوقود:", fuel)
print("انطلق!")
`;
const captainCardExample = captainCardStarter
  .replace('captain = "اكتب اسمك هنا"', 'captain = "عمر"')
  .replace('# اطبع سطر الاسم باستخدام captain هنا', 'print("الاسم:", captain)');

const scenes: Scene[] = [
  {
    id: 'welcome',
    title: 'عودة إلى الصاروخ',
    next: 'repeated-problem',
    steps: [
      { set_editable: false },
      { reference_output: { code: welcomeRocketCode, label: 'صاروخنا يعود من تنفيذ Python حقيقي' } },
      { say: 'أهلاً بك مجدداً! أنا المعلم عمرو. صاروخنا جاهز، لكن اسمه مكتوب في مواضع كثيرة. اليوم سنجعل صندوقاً واحداً يتذكّره.', emotion: 'welcome' },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'repeated-problem',
    title: 'مشكلة الاسم المكرر',
    next: 'first-variable',
    steps: [
      { set_code: { code: starterCode, mode: 'instant' } },
      { set_editable: false },
      { reference_output: { code: starterCode, label: 'ثلاث جمل تعتمد على اسم الصاروخ نفسه' } },
      { say: 'لو أردنا تغيير اسم الصاروخ من «نور» إلى «نجمة»، فسنبحث عن كل نسخة ونعدّلها، وقد ننسى واحدة.', emotion: 'thinking' },
      {
        ask_choice: {
          question: 'كم موضعاً يحتوي اسم «نور» في هذا البرنامج؟',
          options: [
            { id: 'one', label: 'موضع واحد' },
            { id: 'three', label: 'ثلاثة مواضع' },
            { id: 'six', label: 'ستة مواضع' },
          ],
        },
      },
      { say: 'الاسم مكرر ثلاث مرات. المتغير سيحفظه مرة واحدة، ثم تستخدمه الأسطر الثلاثة.', emotion: 'happy' },
      { wait_for: { event: 'next' } },
    ],
  },
  taskScene({
    id: 'first-variable',
    title: 'أول صندوق يتذكّر',
    code: '# أنشئ المتغير rocket_name هنا\nprint(rocket_name)\n',
    intro: 'نكتب اسم المتغير ثم `=` ثم القيمة. لا نضع اسم المتغير بين تنصيصين عندما نريد القيمة المحفوظة فيه.',
    instruction: 'أنشئ `rocket_name = "نور"` في خانة «سطرك هنا»، وأبقِ `print(rocket_name)` ليطبع القيمة.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*rocket_name\s*=\s*['"]نور['"]\s*$`, flags: 'm' },
      { type: 'code_matches_regex', pattern: String.raw`print\s*\(\s*rocket_name\s*\)` },
      behavior(firstVariableCode),
    ),
    reference: { code: firstVariableCode, label: 'قيمة المتغير بعد حفظها وطباعتها' },
    hints: [
      'اكتب في خانة «سطرك هنا» سطراً يبدأ باسم المتغير `rocket_name`.',
      'بعد اسم المتغير اكتب ` = "نور"`؛ علامتا التنصيص حول القيمة النصية فقط.',
      'السطران هما `rocket_name = "نور"` ثم `print(rocket_name)` بلا تنصيص حول اسم المتغير.',
    ],
    onSuccess: 'first-variable-success',
  }),
  successScene({
    id: 'first-variable-success',
    title: 'الصندوق يتذكّر',
    next: 'combine-text-variable',
    message: 'حفظت «نور» في rocket_name ثم استرجعتها بكتابة اسمه بلا تنصيص. هذا هو أول متغير لك.',
    concepts: ['python-variable-assignment'],
  }),
  taskScene({
    id: 'combine-text-variable',
    title: 'نص ومتغير في جملة',
    code: 'rocket_name = "نور"\n# اطبع الجملة هنا\n',
    intro: 'يمكن أن تجمع `+` نصاً وقيمة متغير نصي. سنصنع جملة كاملة بدل طباعة الاسم وحده.',
    instruction: 'اطبع «الصاروخ نور جاهز» باستخدام نصين والمتغير rocket_name، لا بكتابة نور داخل نص الطباعة.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`print\s*\([^\n]*rocket_name` },
      behavior(combinedCode),
    ),
    reference: { code: combinedCode, label: 'جملة تجمع نصاً ثابتاً وقيمة المتغير' },
    hints: [
      'ابدأ بـ`print("الصاروخ " + rocket_name`، ولاحظ المسافة في نهاية النص الأول.',
      'أضف بعد المتغير ` + " جاهز"` مع مسافة في بداية النص الثاني.',
      'السطر الكامل هو `print("الصاروخ " + rocket_name + " جاهز")`.',
    ],
    onSuccess: 'combine-success',
  }),
  successScene({
    id: 'combine-success',
    title: 'الجملة تستخدم الصندوق',
    next: 'single-change',
    message: 'النص الظاهر يتكوّن الآن من جزء ثابت وقيمة محفوظة. إذا تغيّر المتغير تتغيّر الجملة.',
    concepts: ['python-combine-text-variable'],
  }),
  taskScene({
    id: 'single-change',
    title: 'تغيير واحد يصل إلى ثلاث جمل',
    code: singleChangeStarter,
    intro: 'هنا ثلاث جمل تستخدم المتغير نفسه. لن نعدّل الجمل؛ سنغيّر القيمة في مكانها الوحيد.',
    instruction: 'غيّر قيمة rocket_name في سطر الإسناد فقط من «نور» إلى «نجمة»، ثم شغّل وراقب الجمل الثلاث.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*rocket_name\s*=\s*['"]نجمة['"]\s*$`, flags: 'm' },
      { type: 'code_matches_regex', pattern: String.raw`(?:print\s*\([^\n]*rocket_name[^\n]*\)\s*){3}` },
      behavior(singleChangeCode),
    ),
    reference: { code: singleChangeCode, label: 'الجمل الثلاث بعد تغيير قيمة واحدة' },
    hints: [
      'عدّل السطر الأول فقط؛ أسطر print الثلاثة جاهزة.',
      'استبدل نور بين علامتي التنصيص بكلمة نجمة.',
      'يجب أن يبقى السطر `rocket_name = "نجمة"`، ولا تكتب نجمة داخل أوامر print.',
    ],
    onSuccess: 'single-change-success',
  }),
  successScene({
    id: 'single-change-success',
    title: 'انتهت مشكلة التكرار',
    next: 'create-name',
    message: 'تعديل واحد غيّر ثلاث جمل! هذه فائدة المتغير: مصدر واحد للقيمة بدل نسخ قد تختلف.',
    concepts: ['python-single-source-of-truth'],
  }),
  taskScene({
    id: 'create-name',
    title: 'صندوق يحمل اسمك',
    code: 'name = "اكتب اسمك هنا"\n# اطبع التحية باستخدام name هنا\n',
    intro: 'الآن اختر أنت القيمة. ضع اسمك في المتغير، ثم استخدمه في التحية بدل كتابة الاسم مرة أخرى داخل print.',
    instruction: 'غيّر قيمة name إلى اسمك، وأضف أمراً يطبع «أهلاً يا» متبوعة بقيمة name. أي اسم تختاره مقبول.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*name\s*=\s*['"][^'"]+['"]\s*$`, flags: 'm' },
      { type: 'code_matches_regex', pattern: String.raw`print\s*\([^\n]*\bname\b` },
      { type: 'output_matches_regex', pattern: String.raw`^أهلاً(?:\s+يا)?\s+\S[^\n]*\s*$` },
      { type: 'not', condition: { type: 'output_contains', value: 'اكتب اسمك هنا' } },
    ),
    reference: { code: 'name = "ليان"\nprint("أهلاً يا " + name)\n', label: 'مثال باسم ليان؛ في برنامجك استخدم اسمك أنت' },
    hints: [
      'استبدل عبارة «اكتب اسمك هنا» فقط باسمك، وأبقِ علامتي التنصيص.',
      'أضف `print("أهلاً يا " + name)` في خانة «سطرك هنا»؛ name هنا قيمة متغير وليست نصاً.',
      'يمكنك أيضاً استخدام `print(f"أهلاً يا {name}")`، وسيقبل التحقق أي اسم غير فارغ.',
    ],
    onSuccess: 'create-name-success',
  }),
  successScene({
    id: 'create-name-success',
    title: 'المتغير يحمل اختيارك',
    next: 'reassignment',
    message: 'استخدمت اسمك كما كتبته، ولم يفترض التحقق اسماً محدداً. المتغير صار يحمل قيمة من اختيارك.',
    concepts: ['python-personal-variable'],
  }),
  {
    id: 'reassignment',
    title: 'ماذا يبقى في الصندوق؟',
    steps: [
      { set_code: { code: reassignmentCode, mode: 'instant' } },
      { set_editable: false },
      { say: 'نفّذ الإسناد الأول فوضع 4 في level، ثم جاء إسناد جديد. هل يجمع القيمتين أم يستبدل القديمة؟', emotion: 'thinking' },
      {
        ask_choice: {
          question: 'ما الناتج المتوقع بعد `level = 4` ثم `level = 10`؟',
          options: [
            { id: 'four', label: '4' },
            { id: 'fourteen', label: '14' },
            { id: 'ten', label: '10' },
          ],
        },
      },
      { spotlight: 'run_button' },
      {
        wait_for: {
          event: 'run',
          check: checkedRun(
            { type: 'output_equals_trim_end', value: '10' },
            behavior(reassignmentCode),
          ),
          on_success: 'reassignment-success',
          hint_after_sec: 30,
          hints: ['شغّل الكود كما هو؛ آخر إسناد قبل print هو الذي يحدد القيمة الحالية.'],
        },
      },
    ],
  },
  successScene({
    id: 'reassignment-success',
    title: 'الإسناد الجديد يستبدل القديم',
    next: 'numeric-fuel',
    message: 'الناتج 10 لأن المتغير يحتفظ بقيمة واحدة الآن؛ الإسناد الجديد يستبدل القيمة السابقة ولا يجمعها معها.',
    concepts: ['python-reassignment'],
  }),
  taskScene({
    id: 'numeric-fuel',
    title: 'الوقود رقم لا نص',
    code: numericFuelStarter,
    intro: 'القيمة `"250"` نص حتى لو كانت أرقاماً. نريد العدد 250 ليتمكن Python من إضافة 50 إليه.',
    instruction: 'احذف علامتي التنصيص حول 250 ليصبح `fuel = 250`، ثم شغّل لترى الوقود الحالي وبعد الإضافة.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*fuel\s*=\s*250\s*$`, flags: 'm' },
      { type: 'code_matches_regex', pattern: String.raw`fuel\s*\+\s*50` },
      behavior(numericFuelCode),
    ),
    reference: { code: numericFuelCode, label: 'الوقود 250 وناتج إضافة 50 إليه' },
    hints: [
      'التعديل في سطر تعريف fuel فقط، وليس في سطري print.',
      'النص `"250"` يصلح للكتابة، أما العدد `250` فيصلح للحساب.',
      'اكتب `fuel = 250` بلا أي علامات تنصيص، فيصبح الناتج الثاني 300.',
    ],
    onSuccess: 'numeric-fuel-success',
  }),
  successScene({
    id: 'numeric-fuel-success',
    title: 'صندوق رقمي',
    next: 'use-before-assignment',
    message: 'الآن fuel عدد قيمته 250، لذلك نجح حساب 250 + 50 وظهر 300.',
    concepts: ['python-numeric-variable'],
  }),
  taskScene({
    id: 'use-before-assignment',
    title: 'احفظ القيمة قبل استخدامها',
    code: captainOrderStarter,
    intro: 'ينفّذ Python الأسطر بالترتيب. هنا يطلب السطر الأول قيمة captain قبل أن يصل إلى السطر الذي ينشئه.',
    instruction: 'انقل `captain = "عمر"` قبل سطر الطباعة، ثم شغّل. لا تحتاج إلى تغيير الاسم أو الجملة.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*captain\s*=\s*['"]عمر['"]\s*$[\s\S]*print\s*\([^\n]*captain`, flags: 'm' },
      behavior(captainOrderCode),
    ),
    reference: { code: captainOrderCode, label: 'الناتج بعد إنشاء المتغير قبل استخدامه' },
    hints: [
      'قصّ سطر الإسناد الثاني، ثم ضعه في أول البرنامج.',
      'يجب أن يأتي `captain = "عمر"` أولاً، وبعده `print("القائد:", captain)`.',
      'لا تضع captain داخل print بين تنصيصين؛ نريد قيمته لا حروف اسمه.',
    ],
    onSuccess: 'order-success',
  }),
  successScene({
    id: 'order-success',
    title: 'القيمة وصلت قبل موعدها',
    next: 'captain-card',
    message: 'اختفى NameError لأن captain أصبح موجوداً قبل استخدامه. ترتيب الإسناد والاستخدام مهم.',
    concepts: ['python-assign-before-use'],
  }),
  taskScene({
    id: 'captain-card',
    title: 'مشروع: بطاقة القبطان',
    code: captainCardStarter,
    intro: 'اجمع ما تعلمته: متغير لاسمك، ومتغير للصاروخ، ورقم للوقود. الهدف مثال باسم عمرو فقط؛ اكتب اسمك أنت.',
    instruction: 'ضع اسمك في captain، وأضف سطراً يطبع `الاسم:` ثم قيمته بين عنوان البطاقة وسطر الصاروخ، ثم شغّل.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*captain\s*=\s*['"][^'"]+['"]\s*$`, flags: 'm' },
      { type: 'code_matches_regex', pattern: String.raw`print\s*\([^\n]*\bcaptain\b` },
      {
        type: 'output_matches_regex',
        pattern: String.raw`^بطاقة القبطان\s*\nالاسم:\s*\S[^\n]*\nالصاروخ:\s*نجمة\s*\nالوقود:\s*250\s*\nانطلق!\s*$`,
      },
      { type: 'not', condition: { type: 'output_contains', value: 'اكتب اسمك هنا' } },
    ),
    reference: { code: captainCardExample, label: 'مثال لبطاقة مكتملة؛ غيّر اسم عمرو إلى اسمك' },
    hints: [
      'خصّص قيمة captain أولاً، ثم اكتب في خانة «سطرك هنا» سطر print للاسم.',
      'اكتب `print("الاسم:", captain)`؛ الفاصلة تضع مسافة بين النص والقيمة.',
      'يجب أن يكون ترتيب الناتج: بطاقة القبطان، الاسم، الصاروخ، الوقود، انطلق! ويقبل التحقق أي اسم تختاره.',
    ],
    onSuccess: 'captain-card-success',
    checkpoint: true,
  }),
  successScene({
    id: 'captain-card-success',
    title: 'بطاقة قبطان مكتملة',
    next: 'closing',
    message: 'بنيت بطاقة باسمك أنت، وجمعت متغيرات نصية ورقمية في ناتج واحد منظم.',
    concepts: ['python-captain-card'],
    level: 'medium',
  }),
  closingScene({
    concepts: ['python-variables', 'python-variables-complete'],
    messages: [
      'مبروك! أنشأت المتغيرات وحدّثتها وجمعتها مع النصوص، وعرفت متى تحتاج القيمة إلى رقم ومتى يجب إنشاؤها قبل استخدامها.',
      'في التحدي القادم لن تكون القيم ثابتة داخل الكود؛ سنستخدم input ليملأ المستخدم الصناديق بإجاباته.',
    ],
  }),
];

export const variablesChallenge: Challenge = {
  id: 'python-variables',
  number: 2,
  title: 'الصناديق التي تتذكر',
  shortTitle: 'المتغيرات',
  description: 'حوّل اسم الصاروخ المكرر إلى متغير واحد، ثم ابنِ بطاقة قبطان باسمك وقيمك.',
  learn: 'ستنشئ متغيرات نصية ورقمية، وتسند وتعيد الإسناد، وتجمع النصوص وتتقن ترتيب الاستخدام.',
  duration: '١٧ دقيقة تقريباً',
  icon: 'box',
  starterCode,
  scenes,
};
