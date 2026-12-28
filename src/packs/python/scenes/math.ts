import type { Challenge, Scene } from '../../../types/scene';
import {
  behavior,
  checkedRun,
  closingScene,
  successScene,
  taskScene,
} from './helpers';

const starterCode = 'print("2 + 3")\nprint(2 + 3)\n';
const priceUpdateStarter = `sandwich = 12
juice = 5
total = sandwich + juice
print("الفاتورة الأولى:", total)
sandwich = 15
# أعد حساب total بعد تغيير السعر هنا
print("الفاتورة بعد التحديث:", total)
`;
const priceUpdateCode = priceUpdateStarter.replace(
  '# أعد حساب total بعد تغيير السعر هنا',
  'total = sandwich + juice',
);
const cupsStarter = `cup = 6
cups = 4
total = cup + cups
print("مجموع الأكواب:", total)
`;
const cupsCode = cupsStarter.replace('total = cup + cups', 'total = cup * cups');
const discountStarter = `total = 40
discount = 7
final_total = total
print("بعد الخصم:", final_total)
`;
const discountCode = discountStarter.replace('final_total = total', 'final_total = total - discount');
const stringRepeatCode = `count = input("كم كوباً؟ ")
total = count * 12
print("الإجمالي:", total)
`;
const intInputCode = `count = int(input("كم كوباً؟ "))
total = count * 12
print("الإجمالي:", total)
`;
const splitBillStarter = `bill = float(input("قيمة الفاتورة: "))
friends = int(input("عدد الأصدقاء: "))
share = bill
print("نصيب كل شخص:", share)
`;
const splitBillCode = splitBillStarter.replace('share = bill', 'share = bill / friends');
const shiftStarter = `sandwich_price = 12
juice_price = 5
first_sandwiches = int(input("الزبون 1 - عدد الساندويتشات: "))
first_juices = int(input("الزبون 1 - عدد العصائر: "))
first_discount = int(input("الزبون 1 - الخصم: "))
first_total = sandwich_price * first_sandwiches + juice_price * first_juices - first_discount
second_sandwiches = int(input("الزبون 2 - عدد الساندويتشات: "))
second_juices = int(input("الزبون 2 - عدد العصائر: "))
second_discount = int(input("الزبون 2 - الخصم: "))
second_total = 0
shift_total = first_total
print("الزبون 1:", first_total)
print("الزبون 2:", second_total)
print("إجمالي الوردية:", shift_total)
`;
const shiftCode = shiftStarter
  .replace(
    'second_total = 0',
    'second_total = sandwich_price * second_sandwiches + juice_price * second_juices - second_discount',
  )
  .replace('shift_total = first_total', 'shift_total = first_total + second_total');
const shiftExampleInput = '1\n1\n2\n2\n1\n3\n';

const scenes: Scene[] = [
  {
    id: 'welcome',
    title: 'افتتاح مقهى عمرو',
    next: 'text-arithmetic',
    steps: [
      { set_editable: false },
      {
        reference_output: {
          code: shiftCode,
          stdin: shiftExampleInput,
          label: 'هدفنا: فاتورتا زبونين ثم إجمالي الوردية من مدخلات حقيقية',
        },
      },
      { say: 'أهلاً بك في مقهى عمرو! اليوم لن نحسب الفواتير بأنفسنا؛ سنبني كاشير Python يجمع ويضرب ويخصم ويقسم.', emotion: 'welcome' },
      { wait_for: { event: 'next' } },
      { say: 'هذه لمحة من الهدف النهائي. سنصل إليه بخطوات صغيرة، ونبدأ بسؤال مهم: هل ما بين التنصيصين نص أم عملية حسابية؟', emotion: 'thinking' },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'text-arithmetic',
    title: 'النص أم الحساب؟',
    steps: [
      { set_code: { code: starterCode, mode: 'instant' } },
      { set_editable: false },
      { highlight_text: { anchor: '"2 + 3"', line: 1 } },
      { say: 'السطر الأول يحتوي `2 + 3` بين علامتي تنصيص، والثاني يحتوي العبارة نفسها بلا تنصيص.', emotion: 'thinking' },
      {
        ask_choice: {
          question: 'ما الناتج المتوقع من السطرين بالترتيب؟',
          options: [
            { id: 'text-then-five', label: '2 + 3 ثم 5' },
            { id: 'five-twice', label: '5 ثم 5' },
            { id: 'text-twice', label: '2 + 3 ثم 2 + 3' },
          ],
        },
      },
      { spotlight: 'run_button' },
      {
        wait_for: {
          event: 'run',
          check: checkedRun(
            { type: 'output_equals_trim_end', value: '2 + 3\n5' },
            behavior(starterCode),
          ),
          on_success: 'arithmetic-success',
          hint_after_sec: 30,
          hints: ['شغّل البرنامج وقارن السطرين: النص يُطبع كما هو، أما العبارة غير المنصوصة فتُحسب.'],
        },
      },
    ],
  },
  successScene({
    id: 'arithmetic-success',
    title: 'علامتا التنصيص غيّرتا المعنى',
    next: 'price-update',
    message: 'ظهر `2 + 3` كنص أولاً، ثم ظهر 5 لأن Python نفّذ الجمع في السطر الثاني. سنستخدم العمليات بلا تنصيص حولها.',
    concepts: ['python-text-vs-arithmetic'],
  }),
  taskScene({
    id: 'price-update',
    title: 'سعر الساندويتش والعصير وتحديثهما',
    code: priceUpdateStarter,
    intro: 'حسبنا الفاتورة الأولى من ساندويتش بـ12 وعصير بـ5. ثم تغيّر سعر الساندويتش إلى 15، لكن total لا يعيد حساب نفسه تلقائياً.',
    instruction: 'بعد `sandwich = 15` أعد إسناد `total = sandwich + juice` ليصبح المجموع الجديد 20، ثم شغّل.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`sandwich\s*=\s*15[\s\S]*total\s*=\s*sandwich\s*\+\s*juice` },
      { type: 'code_matches_regex', pattern: String.raw`(?:total\s*=\s*sandwich\s*\+\s*juice[\s\S]*){2}` },
      behavior(priceUpdateCode),
    ),
    reference: { code: priceUpdateCode, label: 'الفاتورة 17 أولاً ثم 20 بعد تحديث السعر وإعادة الحساب' },
    hints: [
      'لا تغيّر الفاتورة الأولى؛ أضف سطراً في خانة «سطرك هنا» التي تأتي بعد تغيير السعر.',
      'المتغير total يحفظ ناتج لحظة تنفيذ الإسناد، لذلك نعيد `total = sandwich + juice`.',
      'ضع السطر قبل print الأخير، فتكون النتيجتان 17 ثم 20.',
    ],
    onSuccess: 'price-success',
  }),
  successScene({
    id: 'price-success',
    title: 'الفاتورة لحقت السعر الجديد',
    next: 'cups-multiplication',
    message: 'ظهرت 17 ثم 20. تغيير sandwich وحده لا يغيّر total المحفوظ؛ أعدنا الحساب بعد تحديث السعر.',
    concepts: ['python-price-update'],
  }),
  taskScene({
    id: 'cups-multiplication',
    title: 'أربعة أكواب ليست جمعاً لمرة واحدة',
    code: cupsStarter,
    intro: 'الكود الحالي يجمع سعر الكوب 6 مع عدد الأكواب 4، فيعطي 10. نريد سعر أربعة أكواب: 6 مكررة أربع مرات.',
    instruction: 'غيّر `total = cup + cups` إلى عملية ضرب `cup * cups`، ثم شغّل ليظهر 24.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`total\s*=\s*(?:cup\s*\*\s*cups|cups\s*\*\s*cup)` },
      { type: 'not', condition: { type: 'code_matches_regex', pattern: String.raw`total\s*=\s*cup\s*\+\s*cups` } },
      behavior(cupsCode),
    ),
    reference: { code: cupsCode, label: 'سعر الكوب مضروباً في عدد الأكواب' },
    hints: [
      'التعديل في العلامة بين cup وcups فقط.',
      'علامة الضرب في Python هي النجمة `*` وليست حرف x.',
      'اكتب `total = cup * cups`؛ الحساب 6 × 4 يعطي 24.',
    ],
    onSuccess: 'cups-success',
  }),
  successScene({
    id: 'cups-success',
    title: 'الضرب صحح الفاتورة',
    next: 'discount',
    message: 'صار المجموع 24 لأننا ضربنا سعر الكوب في العدد، بدلاً من جمع السعر والعدد كقيمتين منفصلتين.',
    concepts: ['python-multiplication'],
  }),
  taskScene({
    id: 'discount',
    title: 'طبّق الخصم',
    code: discountStarter,
    intro: 'الفاتورة 40 والخصم 7. الخصم قيمة تُطرح من المجموع، لا تُضاف إليه.',
    instruction: 'غيّر final_total إلى `total - discount`، ثم شغّل ليظهر 33.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`final_total\s*=\s*total\s*-\s*discount` },
      behavior(discountCode),
    ),
    reference: { code: discountCode, label: 'المجموع بعد طرح الخصم' },
    hints: [
      'ابحث عن السطر `final_total = total` وعدّل ما بعد علامة =.',
      'اكتب اسم المجموع ثم علامة الطرح `-` ثم اسم الخصم.',
      'السطر الكامل `final_total = total - discount` والناتج 40 - 7 = 33.',
    ],
    onSuccess: 'discount-success',
  }),
  successScene({
    id: 'discount-success',
    title: 'خصم محسوب لا مكتوب',
    next: 'string-repeat',
    message: 'أصبح الكاشير يطرح قيمة الخصم من المجموع. إذا تغيّرت القيمتان سيعيد الحساب عند تشغيل هذا الإسناد.',
    concepts: ['python-discount'],
  }),
  {
    id: 'string-repeat',
    title: 'مفاجأة: العدد المتكرر',
    steps: [
      { set_code: { code: stringRepeatCode, mode: 'instant' } },
      { set_editable: false },
      { say: 'تعيد input نصاً دائماً. قبل أن نصلح ذلك، سنشغّل الكود بالإجابة 3 ونرى أثر ضرب نص في 12.', emotion: 'surprised' },
      {
        ask_choice: {
          question: 'إذا كانت count هي النص `"3"`، فما ناتج `count * 12`؟',
          options: [
            { id: 'thirty-six', label: '36' },
            { id: 'repeated', label: '333333333333' },
            { id: 'error', label: 'خطأ دائماً بلا ناتج' },
          ],
        },
      },
      { run: { auto_input: '3\n' } },
      {
        wait_for: {
          event: 'program_input_finished',
          check: checkedRun(
            { type: 'output_contains', value: '333333333333' },
            behavior(stringRepeatCode, [{ input: '3\n' }]),
          ),
          on_success: 'string-repeat-success',
          hints: ['راقب الناتج بعد سؤال عدد الأكواب؛ ضرب النص يكرره ولا يحوّله إلى عدد.'],
        },
      },
    ],
  },
  successScene({
    id: 'string-repeat-success',
    title: 'هذا تكرار نص وليس ضرباً حسابياً',
    next: 'int-fix',
    message: 'ظهر الرقم 3 اثنتي عشرة مرة! ضرب النص في عدد يكرره. لن نترك هذا الناتج المضحك في الكاشير؛ سنحوّل الإجابة إلى int.',
    concepts: ['python-string-repetition'],
  }),
  taskScene({
    id: 'int-fix',
    title: 'حوّل الإجابة إلى عدد صحيح',
    code: stringRepeatCode,
    intro: 'نضع `input(...)` داخل `int(...)` لتحويل النص المكتوب إلى عدد صحيح قبل حفظه في count.',
    instruction: 'غيّر أول سطر إلى `count = int(input("كم كوباً؟ "))`، وأبقِ `total = count * 12`. جرّب 3 ثم أعد التجربة بعدد آخر.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*count\s*=\s*int\s*\(\s*input\s*\(\s*['"]كم كوباً؟\s*['"]\s*\)\s*\)\s*$`, flags: 'm' },
      { type: 'code_matches_regex', pattern: String.raw`total\s*=\s*count\s*\*\s*12` },
      behavior(intInputCode, [
        { input: '3\n' },
        { input: '4\n' },
        { input: '10\n', hidden: true },
      ]),
    ),
    reference: { code: intInputCode, stdin: '3\n', label: 'بعد int: ثلاثة أكواب يصبح إجماليها 36' },
    hints: [
      'أضف `int(` قبل input، ولا تنسَ قوس int الإغلاقي بعد قوس input.',
      'ابنِ السطر من الداخل إلى الخارج: `input("كم كوباً؟ ")` ثم `int(...)` ثم `count = ...`.',
      'السطر هو `count = int(input("كم كوباً؟ "))`؛ سيختبر عمرو 3 و4 و10 للتأكد أن الناتج 36 و48 و120.',
    ],
    onSuccess: 'int-success',
  }),
  successScene({
    id: 'int-success',
    title: 'الضرب صار حسابياً',
    next: 'split-bill',
    message: 'بعد int صارت count عدداً؛ لذلك 3 × 12 تعطي 36 بدل تكرار النص. واختُبر الحساب بعدة أعداد.',
    concepts: ['python-int-input'],
  }),
  taskScene({
    id: 'split-bill',
    title: 'قسمة الفاتورة بين الأصدقاء',
    code: splitBillStarter,
    intro: 'حين يدفع أصدقاء فاتورة واحدة نقسم المجموع على عددهم. علامة `/` تعطي ناتج القسمة حتى لو احتوى كسراً.',
    instruction: 'غيّر `share = bill` إلى `share = bill / friends`. جرّب فاتورة 90 مع 4 أصدقاء ليظهر نصيب كل شخص 22.5.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`share\s*=\s*bill\s*\/\s*friends` },
      behavior(splitBillCode, [
        { input: '90\n4\n' },
        { input: '100\n5\n' },
        { input: '75\n3\n', hidden: true },
      ]),
    ),
    reference: { code: splitBillCode, stdin: '90\n4\n', label: 'فاتورة 90 مقسمة على 4 أصدقاء' },
    hints: [
      'التعديل في السطر الذي يبدأ بـ`share =` فقط.',
      'اكتب قيمة الفاتورة ثم `/` ثم عدد الأصدقاء: `bill / friends`.',
      'لا تستخدم `//` هنا؛ القسمة `/` تظهر 22.5 عند تقسيم 90 على 4.',
    ],
    onSuccess: 'split-success',
  }),
  successScene({
    id: 'split-success',
    title: 'نصيب عادل ومحسوب',
    next: 'two-customer-shift',
    message: 'نجحت القسمة مع أرقام صحيحة وكسرية في الناتج. صار الكاشير جاهزاً لحساب وردية كاملة.',
    concepts: ['python-division'],
  }),
  taskScene({
    id: 'two-customer-shift',
    title: 'مشروع: زبونان وإجمالي الوردية',
    code: shiftStarter,
    intro: 'حساب الزبون الأول جاهز. لكل زبون عدد ساندويتشات وعدد عصائر وخصم. أكمل الزبون الثاني ثم اجمع الفاتورتين.',
    instruction: 'احسب second_total بسعر الساندويتشات والعصائر ناقص second_discount، ثم اجعل shift_total = first_total + second_total. أدخل ست إجابات: ثلاث لكل زبون.',
    check: checkedRun(
      {
        type: 'code_matches_regex',
        pattern: String.raw`second_total\s*=\s*sandwich_price\s*\*\s*second_sandwiches\s*\+\s*juice_price\s*\*\s*second_juices\s*-\s*second_discount`,
      },
      { type: 'code_matches_regex', pattern: String.raw`shift_total\s*=\s*first_total\s*\+\s*second_total|shift_total\s*=\s*second_total\s*\+\s*first_total` },
      behavior(shiftCode, [
        { input: shiftExampleInput },
        { input: '0\n2\n1\n1\n1\n0\n' },
        { input: '3\n0\n4\n2\n2\n5\n', hidden: true },
      ]),
    ),
    reference: { code: shiftCode, stdin: shiftExampleInput, label: 'مثال وردية كاملة: مدخلان لكل زبون ثم خصمه' },
    hints: [
      'انسخ بنية first_total، لكن استخدم second_sandwiches وsecond_juices وsecond_discount.',
      'السطر الثاني المطلوب هو `second_total = sandwich_price * second_sandwiches + juice_price * second_juices - second_discount`.',
      'بعده اكتب `shift_total = first_total + second_total`؛ للمثال أدخل `1 1 2` للزبون الأول و`2 1 3` للثاني، كل إجابة في سطر.',
    ],
    onSuccess: 'shift-success',
    checkpoint: true,
    goal: 'يحسب الطالب فاتورتين مستقلتين ويجمعهما، وتُختبر الحسابات بثلاث ورديات مختلفة.',
  }),
  successScene({
    id: 'shift-success',
    title: 'أغلقنا الوردية بنجاح',
    next: 'closing',
    message: 'حسب الكاشير كل زبون على حدة ثم جمع الفاتورتين. ونجح مع ثلاث مجموعات مدخلات، لا مع المثال وحده.',
    concepts: ['python-cafe-shift'],
    level: 'medium',
  }),
  closingScene({
    concepts: ['python-math', 'python-math-complete'],
    messages: [
      'مبروك! فرّقت بين النص والحساب، وحدّثت الأسعار، واستخدمت الجمع والضرب والخصم والقسمة، وأصلحت input باستخدام int.',
      'ثم بنيت كاشير مقهى يحسب زبونين وإجمالي الوردية من إجابات حقيقية. أصبحت أوامر Python أدوات تصنع بها برامج مفيدة.',
    ],
  }),
];

export const mathChallenge: Challenge = {
  id: 'python-math',
  number: 4,
  title: 'كاشير المقهى',
  shortTitle: 'كاشير المقهى',
  description: 'ابنِ كاشيراً يحدّث الفاتورة ويحسب الأكواب والخصم والقسمة وإجمالي وردية زبونين.',
  learn: 'ستفرّق النص عن العدد، وتستخدم + و* و- و/ وint(input(...)) في مشروع كاشير حقيقي.',
  duration: '١٨ دقيقة تقريباً',
  icon: 'calculator',
  starterCode,
  scenes,
};
