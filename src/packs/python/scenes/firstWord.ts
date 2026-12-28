import type { Challenge, Scene } from '../../../types/scene';
import {
  behavior,
  checkedRun,
  closingScene,
  successScene,
  taskScene,
} from './helpers';

const starterCode = 'print("مرحبا")\n';
const greetingCode = 'print("مرحبا يا صديقي")\n';
const questionCode = `${greetingCode}print("كيف حالك؟")\nprint("إلى اللقاء")\n`;
const questionStarter = `${greetingCode}print("إلى اللقاء")\n`;
const morningCode = 'print("صباح الخير")\n';

const rocketBodyCode = `print("    *")
print("   ***")
print("  *****")
`;
const rocketTailCode = `${rocketBodyCode}print("   ***")
`;
const rocketTailStarter = `${rocketBodyCode}# أضف سطر الذيل هنا
`;
const rocketWingsCode = 'print("  *   *")\n';
const rocketCode = `${rocketTailCode}${rocketWingsCode}print("انطلق الصاروخ")
`;

const scenes: Scene[] = [
  {
    id: 'welcome',
    title: 'مهمة الصاروخ',
    next: 'tour',
    steps: [
      { set_editable: false },
      { reference_output: { code: rocketCode, label: 'هدفنا: صاروخ نرسمه بأوامر print ثم نطلقه' } },
      { say: 'مرحباً! أنا المعلم عمرو. في رحلتنا الأولى مع Python سنبدأ بكلمة صغيرة، ثم نبني هذا الصاروخ سطراً بعد سطر.', emotion: 'welcome' },
      { wait_for: { event: 'next' } },
      { say: 'لن أطلب منك حفظ شيء. سنجرّب، ونراقب الناتج الحقيقي، ونصلح الأخطاء معاً.', emotion: 'encouraging' },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'tour',
    title: 'جولة الواجهة',
    next: 'first-run',
    steps: [
      { set_code: { code: starterCode, mode: 'typewriter' } },
      { set_editable: false },
      { spotlight: 'editor' },
      { say: 'هذا هو المحرر. السطر `print("مرحبا")` يطلب من Python طباعة النص الذي بين علامتي التنصيص.', emotion: 'happy' },
      { wait_for: { event: 'next' } },
      { spotlight: 'run_button' },
      { say: 'وهذا زر التشغيل. سنضغطه بعد أن تتوقع الناتج؛ المبرمج يفكر أولاً ثم يختبر توقعه.', emotion: 'playful' },
      { wait_for: { event: 'next' } },
      { spotlight: 'output' },
      { say: 'وهنا ستظهر النتيجة التي يعيدها تنفيذ البرنامج فعلاً. وعند الحاجة ستجد خانة الإدخال قربها.', emotion: 'happy' },
      { wait_for: { event: 'next' } },
      { clear_spotlight: true },
    ],
  },
  {
    id: 'first-run',
    title: 'توقّع ثم شغّل',
    steps: [
      { set_code: { code: starterCode, mode: 'instant' } },
      { set_editable: false },
      {
        ask_choice: {
          question: 'ما الذي سيظهر عند تشغيل `print("مرحبا")`؟',
          options: [
            { id: 'word', label: 'مرحبا' },
            { id: 'whole-command', label: 'print("مرحبا")' },
            { id: 'nothing', label: 'لن يظهر شيء' },
          ],
        },
      },
      { say: 'شغّل البرنامج الآن لتختبر توقعك. `print` تطبع محتوى النص، لا اسم الأمر ولا علامتي التنصيص.', emotion: 'encouraging' },
      { spotlight: 'run_button' },
      {
        wait_for: {
          event: 'run',
          check: checkedRun(
            { type: 'output_equals_trim_end', value: 'مرحبا' },
            behavior(starterCode),
          ),
          on_success: 'first-run-success',
          hint_after_sec: 30,
          hints: ['اضغط زر التشغيل مرة واحدة، ثم انظر إلى لوحة الناتج.', 'اترك السطر `print("مرحبا")` كما هو؛ مهمتك الآن هي تشغيله فقط.'],
        },
      },
    ],
  },
  successScene({
    id: 'first-run-success',
    title: 'أول ناتج حقيقي',
    next: 'greeting-task',
    message: 'ظهرت «مرحبا»! أنت الآن تعرف أين تكتب، وكيف تشغّل، وأين تقرأ الناتج.',
    concepts: ['python-first-run'],
  }),
  taskScene({
    id: 'greeting-task',
    title: 'غيّر التحية إلى اسمك',
    code: starterCode,
    intro: 'دورك: اجعل الكمبيوتر يرحب بك أنت. غيّر النص ليصبح مثل «مرحبا يا سارة»، لكن اكتب اسمك أنت.',
    instruction: 'استبدل «مرحبا» بتحية تبدأ بكلمة مرحبا وتتضمن اسمك، مع إبقاء print وعلامتي التنصيص، ثم شغّل.',
    check: checkedRun(
      { type: 'code_changed' },
      { type: 'code_matches_regex', pattern: String.raw`print\s*\([^\n]*مرحبا[^\n]*\)` },
      { type: 'output_matches_regex', pattern: String.raw`^مرحبا(?:\s+يا)?\s+\S[\s\S]*$` },
      { type: 'not', condition: { type: 'output_equals_trim_end', value: 'مرحبا' } },
    ),
    hints: [
      'ضع المؤشر بين علامتي التنصيص، واكتب بعد كلمة مرحبا مسافة ثم اسمك.',
      'يمكن أن يكون السطر `print("مرحبا يا " + "اسمك")` أو نصاً واحداً مثل `print("مرحبا يا اسمك")`.',
      'احتفظ بـ`print` وبعلامة تنصيص قبل النص وبعده. أي اسم عربي أو إنجليزي مناسب مقبول.',
    ],
    onSuccess: 'greeting-success',
    goal: 'يخصص الطالب نصاً مطبوعاً من دون فرض اسم بعينه.',
  }),
  successScene({
    id: 'greeting-success',
    title: 'التحية صارت لك',
    next: 'quote-bug',
    message: 'أحسنت! قبلتُ اسمك كما اخترته؛ المهم أن الناتج تغيّر لأنك غيّرت النص داخل print.',
    concepts: ['python-print-text'],
  }),
  taskScene({
    id: 'quote-bug',
    title: 'أصلح النص غير المغلق',
    code: 'print("مرحبا يا صديقي)\n',
    intro: 'هنا حذفت علامة التنصيص الأخيرة، فصار النص مفتوحاً ولا يعرف Python أين ينتهي. رسالة الخطأ هنا دليل يساعدنا.',
    instruction: 'أضف علامة التنصيص `"` الناقصة بعد كلمة صديقي، ثم شغّل البرنامج.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`print\s*\(\s*"مرحبا يا صديقي"\s*\)` },
      behavior(greetingCode),
    ),
    reference: { code: greetingCode, label: 'الناتج بعد إغلاق النص' },
    hints: [
      'انظر إلى نهاية السطر بعد كلمة صديقي؛ القوس موجود لكن علامة التنصيص الثانية غائبة.',
      'اكتب `"` بين كلمة صديقي والقوس `)`.',
      'السطر الصحيح هو `print("مرحبا يا صديقي")`.',
    ],
    onSuccess: 'quote-success',
    emotion: 'empathetic',
  }),
  successScene({
    id: 'quote-success',
    title: 'نص مغلق وبرنامج يعمل',
    next: 'question-task',
    message: 'أصلحت أول SyntaxError: لكل علامة تنصيص تفتح النص علامة أخرى تغلقه.',
    concepts: ['python-close-string'],
  }),
  taskScene({
    id: 'question-task',
    title: 'سؤال بين جملتين',
    code: questionStarter,
    intro: 'البرنامج ينفّذ الأوامر من الأعلى إلى الأسفل. نريد سؤالاً في المنتصف، لا قبل التحية ولا بعد الوداع.',
    instruction: 'أضف `print("كيف حالك؟")` بين سطر التحية وسطر «إلى اللقاء»، ثم شغّل.',
    check: checkedRun(
      { type: 'code_contains', value: 'كيف حالك؟' },
      {
        type: 'code_matches_regex',
        pattern: String.raw`print\s*\([^\n]*مرحبا يا صديقي[^\n]*\)[\s\S]*print\s*\([^\n]*كيف حالك؟[^\n]*\)[\s\S]*print\s*\([^\n]*إلى اللقاء[^\n]*\)`,
      },
      behavior(questionCode),
    ),
    reference: { code: questionCode, label: 'ترتيب الجمل الثلاث المطلوب' },
    hints: [
      'ضع المؤشر في بداية السطر الذي يطبع «إلى اللقاء»، ثم أنشئ سطراً جديداً قبله.',
      'اكتب في السطر الجديد أمر print مستقلاً وضع السؤال بين علامتي تنصيص.',
      'الترتيب هو: مرحبا يا صديقي، ثم كيف حالك؟، ثم إلى اللقاء.',
    ],
    onSuccess: 'question-success',
  }),
  successScene({
    id: 'question-success',
    title: 'كل أمر في مكانه',
    next: 'print-bug',
    message: 'ممتاز! ترتيب أسطر print في الكود هو نفسه ترتيب ظهور الجمل في الناتج.',
    concepts: ['python-statement-order'],
  }),
  taskScene({
    id: 'print-bug',
    title: 'حرف واحد يغيّر المعنى',
    code: 'Print("صباح الخير")\n',
    intro: 'Python يفرّق بين الحروف الكبيرة والصغيرة. `Print` و`print` ليستا الاسم نفسه.',
    instruction: 'غيّر `Print` إلى `print` بحرف p صغير، ثم شغّل البرنامج.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`^\s*print\s*\(\s*['"]صباح الخير['"]\s*\)`, flags: 'm' },
      { type: 'not', condition: { type: 'code_matches_regex', pattern: String.raw`\bPrint\s*\(` } },
      behavior(morningCode),
    ),
    reference: { code: morningCode, label: 'الناتج بعد تصحيح اسم الدالة' },
    hints: [
      'الخطأ في أول حرف من السطر، وليس في عبارة صباح الخير.',
      'احذف P الكبيرة واكتب p الصغيرة مكانها.',
      'الاسم الصحيح هو `print`، ثم أبقِ `("صباح الخير")` كما هو.',
    ],
    onSuccess: 'print-success',
  }),
  successScene({
    id: 'print-success',
    title: 'اسم الدالة صحيح',
    next: 'rocket-body',
    message: 'عمل البرنامج! تذكّر أن Python دقيق في حالة الحروف كما هو دقيق في علامات التنصيص.',
    concepts: ['python-case-sensitive'],
  }),
  taskScene({
    id: 'rocket-body',
    title: 'الصاروخ ١: الرأس والجسم',
    code: '# اكتب ثلاثة أوامر print لرأس الصاروخ وجسمه هنا\n',
    intro: 'نبدأ مشروع الصاروخ. ارسم الرأس والجسم بثلاثة أوامر print؛ كل أمر ينتج سطراً في الرسم.',
    instruction: 'اكتب أوامر الطباعة التي تجعل الناتج يطابق رأس الصاروخ وجسمه في الهدف، بما في ذلك المسافات.',
    check: checkedRun(
      { type: 'code_contains', value: 'print' },
      behavior(rocketBodyCode),
    ),
    reference: { code: rocketBodyCode, label: 'المرحلة الأولى: رأس الصاروخ وجسمه' },
    hints: [
      'ابدأ بالسطر الأول فقط: أربع مسافات ثم نجمة واحدة داخل نص الطباعة.',
      'في السطر الثاني اكتب ثلاث مسافات ثم ثلاث نجمات، وفي الثالث مسافتان ثم خمس نجمات.',
      'الأسطر هي `print("    *")` ثم `print("   ***")` ثم `print("  *****")`.',
    ],
    onSuccess: 'rocket-body-success',
    checkpoint: true,
  }),
  successScene({
    id: 'rocket-body-success',
    title: 'اكتمل الجسم',
    next: 'rocket-tail',
    message: 'ظهر الرأس والجسم! المسافات داخل النص جزء من الرسم، وكل أمر print أضاف سطراً جديداً.',
    concepts: ['python-output-spaces'],
  }),
  taskScene({
    id: 'rocket-tail',
    title: 'الصاروخ ٢: الذيل',
    code: rocketTailStarter,
    intro: 'الرأس والجسم جاهزان. سنضيف تحتهما ذيلاً من ثلاث نجمات مع الحفاظ على محاذاته.',
    instruction: 'أضف في الموضع المعلّم أمراً يطبع ثلاث مسافات ثم ثلاث نجمات، ثم شغّل وقارن الشكل بالهدف.',
    check: checkedRun(
      { type: 'code_matches_regex', pattern: String.raw`print\s*\(\s*['"] {3}\*{3}['"]\s*\)` },
      behavior(rocketTailCode),
    ),
    reference: { code: rocketTailCode, label: 'المرحلة الثانية: الجسم مع الذيل' },
    hints: [
      'اكتب في خانة «سطرك هنا» أمر print جديد، ولا تحذف أوامر الرأس والجسم الموجودة.',
      'النص المطلوب في السطر الجديد يحتوي ثلاث مسافات ثم ثلاث نجمات.',
      'السطر هو `print("   ***")`، ويبقى بعد أوامر الرأس والجسم مباشرة.',
    ],
    onSuccess: 'rocket-tail-success',
  }),
  successScene({
    id: 'rocket-tail-success',
    title: 'اكتمل الذيل',
    next: 'rocket-wings-launch',
    message: 'أضفت الذيل في المكان الصحيح. بقي الجناحان وجملة الإطلاق.',
    concepts: ['python-rocket-tail'],
  }),
  taskScene({
    id: 'rocket-wings-launch',
    title: 'الصاروخ ٣: الجناحان والانطلاق',
    code: rocketTailCode,
    intro: 'أضف الجناحين بعد الذيل، ثم اكتب جملة الإطلاق تحت الرسم كاملاً. راقب الهدف والمسافات.',
    instruction: 'أضف `print("  *   *")` بعد سطر الذيل، ثم اطبع «انطلق الصاروخ» في النهاية.',
    check: checkedRun(
      { type: 'code_contains', value: 'انطلق الصاروخ' },
      behavior(rocketCode),
    ),
    reference: { code: rocketCode, label: 'الصاروخ الكامل مع جملة الإطلاق' },
    hints: [
      'بعد آخر سطر في الرسم أضف `print("  *   *")`؛ مسافتان، ثم نجمة، ثم ثلاث مسافات، ثم نجمة.',
      'أضف تحته `print("انطلق الصاروخ")` بلا مسافات قبل الجملة.',
      'سيُقارن الناتج كاملاً بتنفيذ برنامج مرجعي حقيقي، بما في ذلك المسافات وترتيب الأسطر.',
    ],
    onSuccess: 'rocket-success',
    checkpoint: true,
  }),
  successScene({
    id: 'rocket-success',
    title: 'الصاروخ جاهز للإطلاق',
    next: 'closing',
    message: 'اكتمل الصاروخ بجسمه وذيله وجناحيه! بنيت ناتجاً دقيقاً من أوامر print حقيقية، بلا ناتج مرسوم مسبقاً.',
    concepts: ['python-rocket-project'],
    level: 'medium',
  }),
  closingScene({
    concepts: ['python-print', 'python-first-word-complete'],
    messages: [
      'مبروك! شغّلت أول برنامج، وخصّصت التحية، وأصلحت النص واسم print، ثم رسمت صاروخاً كاملاً.',
      'في التحدي القادم سنعود إلى الصاروخ ونعطيه صناديق تتذكّر اسمه ووقوده بدل تكرار الكلمات.',
    ],
  }),
];

export const firstWordChallenge: Challenge = {
  id: 'python-first-word',
  number: 1,
  title: 'أول كلمة تقولها للكمبيوتر',
  shortTitle: 'أول كلمة',
  description: 'من أول أمر print إلى صاروخ كامل، مع توقع الناتج وإصلاح أخطاء Python الأولى.',
  learn: 'ستستخدم print وترتيب الأوامر والنصوص والمسافات، وتصلح علامات التنصيص وحالة الحروف.',
  duration: '١٢ دقيقة تقريباً',
  icon: 'message',
  starterCode,
  scenes,
};
