/**
 * مدير مشاهد الدرس الثاني (variables): 20 مشهداً في 10 مراحل، بنمط firstWordLesson.
 * النظام يقرر الانتقال والتحقق؛ لا يضيف أي عنصر واجهة: محرر، تشغيل، التالي، وبطاقة سؤال.
 */
import type { LessonAction, LessonEvent, LessonQuestion, LessonTurn } from './firstWordLesson';

export const VARIABLES_STAGE_COUNT = 10;
const STAGES = ['اكتشف المشكلة', 'كيف يعمل المتغير', 'استخدم المتغيرات', 'ليست كلها نصوصاً', 'متغيرات رقمية',
  'تغيّر القيمة', 'تحكم في التغير', 'أعداد عشرية', 'اجمع المهارات', 'المحقق والمشروع'];

export interface VariablesProgress {
  v: 1; lesson: 'variables'; scene: number; phase: number; passed: boolean;
  fails: number; nudges: number; mistakes: number; baseCode: string; guess?: string;
}
export type VariablesTurn = Omit<LessonTurn, 'lesson'> & {
  lesson: Omit<LessonTurn['lesson'], 'progress'> & { progress: VariablesProgress };
};

const main = (...body: string[]) => ['#include <iostream>', '#include <string>', 'using namespace std;', '', 'int main() {',
  ...body.map((l) => (l ? `    ${l}` : '')), '    return 0;', '}', ''].join('\n');
const block = (t: string) => `\`\`\`\n${t}\n\`\`\``;
const EMPTY = main('', '// اكتب هنا', '');

interface Q { prompt: string; options: string[]; correct: number; why: string }
interface Phase {
  say: string; task: string; code?: string;
  /** سؤال يجب أن يُجاب صواباً. */
  ask?: Q;
  /** سؤال توقّع: يُقبل أي جواب، والتشغيل يبيّن النتيجة. */
  guess?: Q;
  /** خطوة تشغيل دون تعديل، فلا مجال لاجتهاد في قبول غيرها. */
  observe?: boolean;
  /** null = نجاح، وإلا رسالة تحدد الخطأ الفعلي. */
  check?: (lines: string[], code: string) => string | null;
  success?: string; help?: string[];
}
interface Scene { stage: number; phases: Phase[] }

// ---------- أدوات الفحص ----------
const clean = (c: string) => c.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
const noStr = (c: string) => c.replace(/"(?:\\.|[^"\\\n])*"/g, '""');
const has = (c: string, re: RegExp) => re.test(clean(c));
/* المقصود هو الفكرة لا النص الحرفي: حالة الأحرف والمسافات وعلامة الترقيم الأخيرة لا تهم. */
const loose = (line: string) => line.toLowerCase().replace(/\s+/g, '').replace(/[.!]+$/, '');
const same = (lines: string[], ...want: string[]) => lines.length === want.length
  && want.every((w, i) => loose(lines[i]) === loose(w));
/** ثلاثة أسطر متطابقة باسم جديد غير Ali، أياً كان. */
const renamed = (l: string[]) => need(
  [!l.some((line) => loose(line) === 'ali'), 'ما زال `Ali` يظهر في النتيجة. غيّره في كل موضع.'],
  [l.length === 3, 'نحتاج ثلاثة أسطر في النتيجة، كما كان البرنامج.'],
  [new Set(l.map(loose)).size === 1, 'الأسماء الثلاثة ليست متطابقة. انظر أيها يختلف.']);
const decl = (c: string, type: string, name: string) => has(c, new RegExp(`\\b${type}\\s+${name}\\s*=`));
const prints = (c: string, name: string) => new RegExp(`<<\\s*${name}\\b`).test(noStr(clean(c)));
const times = (c: string, re: RegExp) => (noStr(clean(c)).match(re) ?? []).length;
const need = (...rules: Array<[boolean, string]>) => rules.find(([ok]) => !ok)?.[1] ?? null;

const SCENES: Scene[] = [
  // 1
  { stage: 1, phases: [{
    code: main('cout << "Ali" << endl;', 'cout << "Ali" << endl;', 'cout << "Ali" << endl;'),
    say: 'البرنامج يكتب الاسم `Ali` ثلاث مرات.\n\nغيّر `Ali` إلى `Mona` في السطر 6 و7 و8.\n\nثم اضغط «تشغيل».',
    task: 'غيّر الاسم إلى Mona ثم شغّل.',
    check: renamed,
    success: 'تم التعديل. ثلاثة تعديلات من أجل اسم واحد.\n\nثلاثة أسطر أمرها سهل. لكن ماذا لو كبر البرنامج؟ اضغط «التالي» وجرّب بنفسك.',
    help: ['في البرنامج ثلاثة أسطر طباعة.', 'غيّر ما بين علامتي الاقتباس في كل سطر.', '`cout << "Mona" << endl;` ثلاث مرات.'],
  }, {
    code: main(...Array<string>(6).fill('cout << "Mona" << endl;')),
    say: 'الآن الاسم `Mona` مكتوب **ستة** مرات.\n\nغيّره إلى `Sara` من السطر 6 إلى السطر 11.\n\nثم اضغط «تشغيل».',
    task: 'غيّر Mona إلى Sara في الأسطر الستة ثم شغّل.',
    check: (l) => {
      const left = l.filter((line) => loose(line) === 'mona').length;
      return need(
        [left === 0, left === 1 ? 'فاتك سطر واحد ما زال فيه `Mona`. ابحث عنه.' : `ما زال \`Mona\` في ${left} من الأسطر. أكملها.`],
        [l.length === 6, 'نحتاج ستة أسطر في النتيجة، كما كان البرنامج.'],
        [new Set(l.map(loose)).size === 1, 'الأسماء ليست متطابقة. انظر أيها يختلف.']);
    },
    success: 'أخيراً! **ستة** تعديلات من أجل اسم **واحد**. مزعج، أليس كذلك؟\n\nوالتطبيقات الحقيقية تذكر اسمك في مئات الأماكن. فهل ستعدّلها واحداً واحداً كلما تغيّر الاسم؟\n\nلا. يوجد حل يجعلك تعدّل **مرة واحدة** فقط.',
    help: ['كل سطر من الستة فيه الاسم.', 'غيّر ما بين علامتي الاقتباس في كل سطر.', '`cout << "Sara" << endl;` ست مرات.'],
  }] },
  // 2
  { stage: 1, phases: [{
    code: main('string name = "Sara";', '', ...Array<string>(6).fill('cout << name << endl;')),
    say: 'انظر إلى السطر 6: حفظنا فيه `Sara` باسم `name`.\n\nالأسطر من 8 إلى 13 تكتب ما داخل `name`.\n\nلو غيّرنا `Sara` في السطر 6 فقط إلى `Omar`، ماذا سيظهر؟',
    task: 'سجّل توقعك.',
    guess: { prompt: 'بعد تغيير السطر الأول فقط، ماذا سيظهر؟', correct: 1, why: '', options: ['Sara ست مرات', 'Omar ست مرات', 'Omar مرة ثم Sara خمس مرات'] },
  }, {
    say: 'غيّر `Sara` إلى `Omar` في السطر 6 فقط.\n\nثم اضغط «تشغيل».', task: 'غيّر السطر الأول فقط ثم شغّل.',
    check: (l, c) => need(
      [times(c, /<<\s*name\b/g) === 6, 'لا تلمس أسطر الطباعة: يجب أن تبقى تستخدم `name`.'],
      [has(c, /string\s+name\s*=\s*"/), 'غيّر الاسم بين علامتي الاقتباس في السطر الأول.'],
      [!l.some((line) => loose(line) === 'sara'), 'ما زال `Sara` يظهر. غيّره في السطر الأول.'],
      [l.length === 6 && new Set(l.map(loose)).size === 1, 'المطلوب ستة أسطر باسم واحد.']),
    success: 'تعديل **واحد** بدل ستة، وتغيّرت الأسطر كلها.\n\nولو كانت ألف سطر، لبقي تعديلاً واحداً.\n\nهذا هو **المتغير**: قيمة نحفظها مرة واحدة تحت اسم، ثم نستخدم الاسم أينما احتجنا إليها.',
    help: ['السطر الأول هو `string name = "Sara";`.', 'غيّر الكلمة التي بين علامتي الاقتباس فيه.', '`string name = "Omar";`'],
  }] },
  // 3
  { stage: 2, phases: [
    { code: main('string name = "Mona";'), task: 'ما نوع البيانات؟',
      say: 'لنفهم السطر 6 قطعة قطعة:\n\n- `string`: يعني أننا سنحفظ نصاً.\n- `name`: الاسم الذي اخترناه للمكان.\n- `=`: ضع القيمة داخل هذا المكان.\n- `"Mona"`: القيمة التي نحفظها.\n- `;`: انتهى الأمر.',
      ask: { prompt: 'ما نوع البيانات في هذا السطر؟', options: ['name', 'string', '"Mona"'], correct: 1, why: 'النوع هو أول كلمة، وهو يحدد ما يحفظه المتغير.' } },
    { say: 'انظر إلى السطر 6 مرة أخرى.\n\nما اسم المتغير؟', task: 'ما اسم المتغير؟',
      ask: { prompt: 'ما اسم المتغير؟', options: ['name', 'string', 'Mona'], correct: 0, why: 'الاسم هو ما نكتبه لاحقاً للوصول إلى القيمة.' } },
    { say: 'انظر إلى السطر 6 مرة أخرى.\n\nما القيمة المحفوظة داخل `name`؟', task: 'ما القيمة المخزنة؟',
      ask: { prompt: 'ما القيمة المخزنة؟', options: ['name', '=', 'Mona'], correct: 2, why: 'القيمة هي ما وُضع بين علامتي الاقتباس بعد `=`.' },
      success: 'الآن تستطيع قراءة تعريف متغير وفهم مكوّناته، وليس مجرد نسخ شكله.' },
  ] },
  // 4
  { stage: 2, phases: [
    { code: main('string name = "Mona";', '', 'cout << name << endl;', 'cout << "name" << endl;'), task: 'توقّع النتيجة.',
      say: 'قارن السطر 8 بالسطر 9.\n\nالسطر 8 يكتب `name` بلا علامتي اقتباس.\n\nالسطر 9 يكتب `"name"` بعلامتي اقتباس.\n\nماذا سيظهر؟',
      guess: { prompt: 'ماذا سيظهر؟', options: ['Mona ثم Mona', 'Mona ثم name', 'name ثم name'], correct: 1, why: '' } },
    { say: 'اضغط «تشغيل»، ولا تغيّر شيئاً.', task: 'شغّل البرنامج.', observe: true,
      check: (l) => need([same(l, 'Mona', 'name'), 'لا تغيّر البرنامج في هذه الخطوة، شغّله كما هو.']),
      success: 'الفرق هو علامات الاقتباس.\n\nعندما تكتب `name` دون علامات اقتباس، تأخذ القيمة الموجودة داخل المتغير. أما `"name"` فتطلب عرض كلمة name نفسها.\n\nأتقن هذه النقطة؛ الخلط بينهما من الأخطاء الشائعة.' },
  ] },
  // 5
  { stage: 3, phases: [{
    code: main('string city = "Aden";', '', 'cout << _____ << endl;'),
    say: 'السطر 8 ناقص، ففيه فراغ `_____`.\n\nنريد أن تظهر القيمة المحفوظة في `city`.\n\nاكتب مكان الفراغ، ثم اضغط «تشغيل».',
    task: 'أكمل السطر الناقص ثم شغّل.',
    check: (l, c) => need(
      [!has(c, /<<\s*"city"/), 'بين علامتي اقتباس تظهر كلمة `city` نفسها لا قيمة المتغير.'],
      [prints(c, 'city'), 'ظهر نص كتبته أنت. استخدم المتغير `city` نفسه.'],
      [same(l, 'Aden'), 'المطلوب `Aden` وحدها.']),
    success: 'صحيح. استخدمت المتغير، فظهرت قيمته.',
    help: ['نريد استخدام المتغير، لا كتابة نص جديد.', 'تذكر ما تعلمته عن علامات الاقتباس.', 'اكتب اسم المتغير دون علامتي اقتباس.'],
  }] },
  // 6
  { stage: 3, phases: [{
    code: EMPTY,
    say: 'اكتب سطرين في خانة «اكتب سطرك هنا»:\n\n1. سطر يحفظ النص `C++` في متغير اسمه `language`.\n\n2. سطر يطبع `language`.\n\nثم اضغط «تشغيل».',
    task: 'أنشئ language واطبعه.',
    check: (l, c) => need(
      [decl(c, 'string', 'language'), 'لم أجد متغيراً نصياً اسمه `language`. انتبه إلى النوع والاسم.'],
      [prints(c, 'language'), 'أنشأت المتغير، لكن اطبع قيمته باسمه، لا بكتابة `C++` مباشرة.'],
      [same(l, 'C++'), 'المطلوب أن تظهر `C++` تماماً.']),
    success: 'ممتاز. أنشأت متغيرك الأول من الصفر واستخدمته.',
    help: ['ابدأ بنوع البيانات الذي يحفظ النصوص.', 'بعد النوع اكتب اسم المتغير، ثم `=` ثم القيمة بين علامتي اقتباس ثم `;`.', 'أضف أمر الطباعة باستخدام اسم المتغير:\n\n```cpp\nstring language = "C++";\ncout << language << endl;\n```'],
  }] },
  // 7
  { stage: 4, phases: [
    { code: main('string textNumber = "12";', 'int number = 12;', '', 'cout << textNumber << endl;', 'cout << number + 3 << endl;'),
      say: 'في السطر 6: `12` بين علامتي اقتباس.\n\nفي السطر 7: `12` بلا علامتي اقتباس.\n\nماذا سيطبع السطر 9 والسطر 10؟', task: 'توقّع السطرين.',
      guess: { prompt: 'ماذا سيطبع السطران؟', options: ['12 ثم 15', '15 ثم 15', '12 ثم 12', 'رسالة خطأ ثم 15'], correct: 0, why: '' } },
    { say: 'اضغط «تشغيل»، ولا تغيّر شيئاً.', task: 'شغّل البرنامج.', observe: true,
      check: (l) => need([same(l, '12', '15'), 'شغّل البرنامج كما هو دون تعديل.']),
      success: 'القيمتان تبدوان متشابهتين، لكن نوع البيانات مختلف. الأولى نص، والثانية عدد يمكن استخدامه مباشرة في العمليات الحسابية.\n\nوهذا يقودنا إلى نوع بيانات جديد.' },
  ] },
  // 8
  { stage: 4, phases: [
    { code: main('_____ age = 14;'), task: 'اختر النوع.',
      say: 'نريد أن نحفظ العمر `14`، ثم نزيد عليه 1.\n\nما النوع المناسب لرقم نحسب به؟',
      ask: { prompt: 'ما النوع المناسب للعمر؟', options: ['string', 'int', 'double'], correct: 1, why: 'العمر عدد صحيح سنحسب به.' } },
    { code: main('int age = 14;'), say: '`int` يحفظ الأعداد الصحيحة، مثل 3 و14 و100.\n\n`string` يحفظ النصوص.\n\nأي قيمة تناسب `int`؟', task: 'اختر القيمة المناسبة.',
      ask: { prompt: 'أي القيم تناسب متغيراً من نوع int؟', options: ['15', '15.7', '"Fifteen"'], correct: 0, why: '`int` لا يحفظ الكسور ولا النصوص.' }, success: 'صحيح.' },
  ] },
  // 9
  { stage: 5, phases: [{
    code: main('_____ level = 3;', '', 'cout << level << endl;'), task: 'اختر الكلمة الناقصة.',
    say: 'في السطر 6 فراغ `_____`.\n\nنريد متغيراً اسمه `level` يحفظ العدد 3.\n\nما الكلمة التي نكتبها مكان الفراغ؟',
    ask: { prompt: 'ما الكلمة الناقصة؟', options: ['string', 'int', 'double'], correct: 1, why: 'القيمة 3 عدد صحيح.' },
    success: 'صحيح. العدد 3 عدد صحيح، ولذلك استخدمنا `int`.',
  }] },
  // 10
  { stage: 5, phases: [{
    code: EMPTY, task: 'أنشئ attempts واطبعه.',
    say: 'اكتب سطرين في خانة «اكتب سطرك هنا»:\n\n1. سطر يحفظ العدد 5 في متغير اسمه `attempts`.\n\n2. سطر يطبع `attempts`.\n\nثم اضغط «تشغيل».',
    check: (l, c) => need(
      [decl(c, 'int', 'attempts'), 'لم أجد متغيراً من النوع `int` اسمه `attempts`.'],
      [prints(c, 'attempts'), 'اطبع المتغير `attempts` نفسه، لا الرقم مباشرة، ودون علامتي اقتباس.'],
      [same(l, '5'), 'المطلوب أن يظهر `5`.']),
    success: 'أحسنت. كتبت متغيراً رقمياً كاملاً بنفسك.',
    help: ['النوع المطلوب هو `int`.', 'اكتب اسم المتغير ثم القيمة.', 'اطبع اسم المتغير دون علامات اقتباس:\n\n```cpp\nint attempts = 5;\ncout << attempts << endl;\n```'],
  }] },
  // 11
  { stage: 6, phases: [
    { code: main('int score = 4;', '', 'score = 10;', '', 'cout << score << endl;'), task: 'توقّع القيمة.',
      say: 'السطر 6 يضع `4` في `score`.\n\nالسطر 8 يضع `10` في `score` نفسه.\n\nماذا سيطبع السطر 10؟',
      guess: { prompt: 'ما القيمة التي ستظهر؟', options: ['4', '10', '14'], correct: 1, why: '' } },
    { say: 'اضغط «تشغيل»، ولا تغيّر شيئاً.', task: 'شغّل البرنامج.', observe: true,
      check: (l) => need([same(l, '10'), 'شغّل البرنامج كما هو.']),
      success: 'القيمة الأولى: 4\n\nبعد السطر 8: 10\n\nالقيمة الجديدة حلّت محل القديمة. علامة `=` هنا لا تجمع القيمتين، بل تضع قيمة جديدة داخل المتغير.' },
  ] },
  // 12
  { stage: 6, phases: [
    { code: main('int score = 10;', '', 'score = score + 4;', '', 'cout << score << endl;'), task: 'توقّع القيمة.',
      say: 'قيمة `score` في السطر 6 هي `10`.\n\nالسطر 8 يقول: خذ قيمة `score`، وأضف 4، واحفظ الناتج في `score`.\n\nماذا سيظهر؟',
      guess: { prompt: 'ماذا سيظهر؟', options: ['4', '10', '14', '104'], correct: 2, why: '' } },
    { say: 'اضغط «تشغيل»، ولا تغيّر شيئاً.', task: 'شغّل البرنامج.', observe: true,
      check: (l) => need([same(l, '14'), 'شغّل البرنامج كما هو.']),
      success: 'القيمة الحالية: 10\n\nالحساب: 10 + 4 = 14\n\nالقيمة الجديدة المحفوظة: 14\n\nيحسب الكمبيوتر ما بعد `=` أولاً، ثم نحفظ الناتج في `score`.' },
  ] },
  // 13
  { stage: 7, phases: [{
    code: main('int points = 10;', '', '// اكتب سطرك هنا', '', 'cout << points << endl;'), task: 'اجعل points تصبح 13.',
    say: 'قيمة `points` الآن `10`. نريدها أن تصبح `13`.\n\nاكتب مكان السطر 8 أمراً يضيف 3 إلى `points`.\n\nلا تكتب العدد `13` بنفسك. دع الكمبيوتر يحسبه.\n\nثم اضغط «تشغيل».',
    check: (l, c) => need(
      [!has(c, /\b13\b/), 'النتيجة صحيحة، لكنك كتبت الناتج مباشرة. المطلوب أن ينفذ الكمبيوتر عملية الجمع بنفسه.'],
      [has(c, /int\s+points\s*=\s*10\s*;/), 'أبقِ قيمة البداية 10 كما هي.'],
      [has(c, /points\s*=\s*points\s*\+\s*3\s*;|points\s*\+=\s*3\s*;/), 'يجب أن يأخذ السطر قيمة `points` الحالية وتضيف 3 ثم تحفظ الناتج فيه.'],
      [same(l, '13'), 'تأكد أن سطر الجمع قبل أمر الطباعة.']),
    success: 'صحيح. الكمبيوتر أخذ القيمة الحالية وأضاف إليها 3.',
    help: ['استخدم المتغير نفسه في العملية.', 'يجب أن يكون اسم المتغير على جانبي علامة `=`.', '`points = points + 3;`'],
  }] },
  // 14
  { stage: 7, phases: [
    { code: main('int score = 10;', '', 'cout << score << endl;', '', 'score = score + 3;', '', 'cout << score << endl;'), task: 'اختر الناتج.',
      say: 'الكمبيوتر يقرأ الأسطر من الأعلى إلى الأسفل.\n\nالسطر 8 يطبع، والسطر 10 يضيف 3، والسطر 12 يطبع.\n\nماذا سيظهر؟',
      guess: { prompt: 'ماذا سيظهر؟', options: ['10 ثم 13', '13 ثم 10', '13 ثم 13', '10 ثم 10'], correct: 0, why: '' } },
    { say: 'اضغط «تشغيل»، ولا تغيّر شيئاً.', task: 'شغّل البرنامج.', observe: true,
      check: (l) => need([same(l, '10', '13'), 'شغّل البرنامج كما هو أولاً.']),
      success: 'ظهر 10 قبل التحديث، و13 بعده.\n\nاضغط «التالي» لتحدٍّ ثانٍ.' },
    { say: 'ظهر: `10` ثم `13`.\n\nنريد أن يظهر: `13` ثم `13`.\n\nانقل سطراً واحداً إلى مكان آخر.\n\nلا تكتب سطراً جديداً، ولا تحذف شيئاً. ثم اضغط «تشغيل».', task: 'انقل سطراً ليظهر 13 مرتين.',
      check: (l, c) => need(
        [has(c, /int\s+score\s*=\s*10\s*;/) && has(c, /score\s*=\s*score\s*\+\s*3\s*;/), 'أبقِ قيمة البداية وعملية الجمع كما هما.'],
        [times(c, /<<\s*score\b/g) === 2, 'لا تحذف شيئاً: نحتاج سطرَي الطباعة.'],
        [same(l, '13', '13'), 'ما زال سطر طباعة يأتي قبل الجمع. انقل سطر الجمع إلى الأعلى.']),
      success: 'صحيح. صار الجمع قبل الطباعة.\n\nترتيب الأسطر يغيّر النتيجة.',
      help: ['السطر الذي يضيف 3 يجب أن يأتي قبل أول `cout`.', 'انقل سطر الجمع.', 'ضع `score = score + 3;` تحت السطر 6 مباشرة.'] },
  ] },
  // 15
  { stage: 8, phases: [{
    code: main('_____ average = 91.5;'), task: 'اختر النوع.',
    say: 'نريد أن نحفظ العدد `91.5`.\n\nهذا عدد فيه فاصلة عشرية. ما النوع المناسب له؟',
    ask: { prompt: 'أي نوع يحفظ 91.5؟', options: ['string', 'int', 'double'], correct: 2, why: 'نحتاج نوعاً عددياً يحفظ الجزء العشري.' },
    success: 'صحيح. `double` نوع يُستخدم للأعداد ذات الأجزاء العشرية، مثل 91.5 و12.75 و3.14.',
  }] },
  // 16
  { stage: 8, phases: [{
    code: EMPTY, task: 'أنشئ average واطبعه.',
    say: 'اكتب سطرين:\n\n1. سطر يحفظ العدد `91.5` في متغير اسمه `average`.\n\n2. سطر يطبع `average`.\n\nثم اضغط «تشغيل».',
    check: (l, c) => need(
      [!has(c, /\bint\s+average\b/), 'هذا النوع مخصص للأعداد الصحيحة. نحتاج إلى نوع يقبل الجزء العشري.'],
      [!has(c, /"91[.,]5"/), 'وضعت القيمة بين علامتي اقتباس، فأصبحت نصاً لا قيمة عددية عشرية.'],
      [!has(c, /=\s*91,5/), 'استخدم النقطة `.` للفصل العشري في كود C++.'],
      [decl(c, 'double', 'average'), 'لم أجد متغيراً من النوع `double` اسمه `average`.'],
      [prints(c, 'average'), 'اطبع المتغير `average` نفسه.'],
      [same(l, '91.5'), 'المطلوب أن يظهر `91.5`.']),
    success: 'ممتاز. حفظت عدداً عشرياً دون أن يضيع منه شيء.',
    help: ['ما النوع الذي يقبل الجزء العشري؟', 'النوع ثم `average` ثم `=` ثم العدد بنقطة.', '```cpp\ndouble average = 91.5;\ncout << average << endl;\n```'],
  }] },
  // 17
  { stage: 9, phases: [{
    code: main('_____ name = "Mona";', '', '_____ age = 14;', '', '_____ average = 91.5;'), task: 'أكمل الأنواع ثم شغّل.',
    say: 'في الأسطر 6 و8 و10 فراغات `_____`.\n\nاكتب مكان كل فراغ النوع المناسب للقيمة.\n\nثم اضغط «تشغيل».',
    check: (_l, c) => need(
      [decl(c, 'string', 'name'), 'راجع نوع `name`: قيمته نص.'],
      [decl(c, 'int', 'age'), 'راجع نوع `age`: قيمته عدد صحيح.'],
      [decl(c, 'double', 'average'), 'راجع نوع `average`: قيمته فيها جزء عشري.']),
    success: 'ممتاز. لم تعد تختار النوع عشوائياً: نوع المتغير يعتمد على طبيعة القيمة.',
    help: ['انظر إلى شكل كل قيمة.', 'نص، ثم عدد صحيح، ثم عدد عشري.', '`string` ثم `int` ثم `double`.'],
  }] },
  // 18
  { stage: 9, phases: [
    { code: main('string name = "Mona";', 'int age = 14;', 'double average = 91.5;', '', 'cout << "Name: " << _____ << endl;', 'cout << "Age: " << _____ << endl;', 'cout << "Average: " << _____ << endl;'),
      say: 'في الأسطر 10 و11 و12 فراغات `_____`.\n\nاكتب في كل فراغ اسم المتغير المناسب، لا القيمة.\n\nثم اضغط «تشغيل».', task: 'أكمل أسطر الطباعة.',
      check: (l, c) => need(
        [prints(c, 'name') && prints(c, 'age') && prints(c, 'average'), 'استخدم أسماء المتغيرات الثلاثة، لا القيم.'],
        [same(l, 'Name: Mona', 'Age: 14', 'Average: 91.5'), 'راجع أي متغير وضعته في كل سطر.']),
      success: 'صحيح. اضغط «التالي»: سأغيّر القيم في التعريفات فقط.',
      help: ['لكل سطر متغير يناسب عنوانه.', 'بلا علامتي اقتباس.', '`name` ثم `age` ثم `average`.'] },
    { code: main('string name = "Ahmed";', 'int age = 18;', 'double average = 95.5;', '', 'cout << "Name: " << name << endl;', 'cout << "Age: " << age << endl;', 'cout << "Average: " << average << endl;'),
      say: 'غيّرتُ القيم في الأسطر 6 و7 و8 فقط.\n\nاضغط «تشغيل».', task: 'شغّل البرنامج.', observe: true,
      check: (l) => need([same(l, 'Name: Ahmed', 'Age: 18', 'Average: 95.5'), 'شغّل البرنامج كما هو.']),
      success: 'تغيّرت النتيجة كلها. اضغط «التالي».' },
    { say: 'هل غيّرنا شيئاً في أسطر الطباعة؟', task: 'أجب.',
      ask: { prompt: 'هل احتجنا إلى تعديل أوامر الطباعة؟', options: ['نعم', 'لا'], correct: 1, why: 'قارن أسطر `cout` قبل التغيير وبعده.' },
      success: 'صحيح: لا. أوامر الطباعة تستخدم الأسماء، فتأخذ القيم الجديدة وحدها.' },
  ] },
  // 19
  { stage: 10, phases: [{
    code: main('string name = "Mona";', 'int age = 14;', '', 'cout << Name << endl;', 'cout << age << endl'), task: 'أصلح المشكلتين.',
    say: 'في هذا البرنامج خطآن.\n\nاضغط «تشغيل»، واقرأ الخطأ.\n\nأصلح خطأً واحداً، ثم شغّل مرة أخرى. لا تحذف أي سطر.',
    check: (l, c) => need(
      [times(c, /\bcout\b/g) === 2, 'لا تحذف أي سطر. اضغط «إعادة الضبط» وأصلح السطر نفسه.'],
      [same(l, 'Mona', '14'), 'المطلوب `Mona` ثم `14`.']),
    success: 'أصلحت المشكلتين دون حذف أي سطر.\n\nاسم المتغير يُكتب كما عُرّف به، وكل أمر ينتهي بشكل صحيح.',
    help: ['اقرأ السطر المظلَّل.', 'قارنه بسطر التعريف أو بنهاية الأسطر الأخرى.', 'أصلح خطأ السطر المظلَّل ثم شغّل من جديد.'],
  }] },
  // 20
  { stage: 10, phases: [
    { code: EMPTY, task: 'الخطوة 1: أنشئ المتغيرات.',
      say: 'المهمة الأخيرة: **برنامج بيانات بسيط**.\n\nالخطوة 1: أنشئ ثلاثة متغيرات، واختر قيمها:\n\n- `name` للاسم (نص).\n- `age` للعمر (عدد صحيح).\n- `average` للمعدل (عدد عشري).\n\nثم اضغط «تشغيل».',
      check: (_l, c) => need([decl(c, 'string', 'name'), 'ينقص متغير نصي اسمه `name`.'], [decl(c, 'int', 'age'), 'ينقص متغير عددي اسمه `age`.'], [decl(c, 'double', 'average'), 'ينقص متغير عشري اسمه `average`.']),
      success: 'المتغيرات الثلاثة جاهزة.', help: ['ثلاثة أسطر تعريف.', 'النوع ثم الاسم ثم القيمة ثم `;`.', '```cpp\nstring name = "Mona";\nint age = 14;\ndouble average = 91.5;\n```'] },
    { task: 'الخطوة 2: اعرض البيانات.', say: 'الخطوة 2: اطبع القيم الثلاث بهذا الشكل، بقيمك أنت:\n\n' + block('Name: Mona\nAge: 14\nAverage: 91.5'),
      check: (l, c) => need([prints(c, 'name') && prints(c, 'age') && prints(c, 'average'), 'استخدم المتغيرات في أوامر الطباعة.'],
        [l.length === 3 && /^name\s*:\s*\S/i.test(l[0]) && /^age\s*:\s*\d+$/i.test(l[1]) && /^average\s*:\s*[\d.]+$/i.test(l[2]), 'المطلوب ثلاثة أسطر تبدأ بـ `Name: ` و`Age: ` و`Average: `.']),
      success: 'البطاقة ظهرت.', help: ['كل سطر: عنوان نصي ثم المتغير.', 'ضع مسافة بعد النقطتين داخل النص.', '```cpp\ncout << "Name: " << name << endl;\ncout << "Age: " << age << endl;\ncout << "Average: " << average << endl;\n```'] },
    { task: 'الخطوة 3: غيّر القيم.', say: 'الخطوة 3: في أسطر المتغيرات فقط، غيّر:\n\n- الاسم إلى `Ahmed`.\n- العمر إلى `18`.\n- المعدل إلى `95.5`.\n\nثم اضغط «تشغيل».',
      check: (l, c) => need([prints(c, 'name') && prints(c, 'age') && prints(c, 'average'), 'لا تلمس أوامر الطباعة.'],
        [same(l, 'Name: Ahmed', 'Age: 18', 'Average: 95.5'), 'غيّر القيم من أسطر التعريف فقط وراجعها.']),
      success: 'تغيّرت النتائج من التعريفات وحدها.', help: ['التعديل في أسطر التعريف.', 'ثلاث قيم فقط.', '`"Ahmed"` و`18` و`95.5`.'] },
    { task: 'الخطوة 4: أضف سنة.', say: 'الخطوة 4: أضف سطرين في الأسفل:\n\n1. سطر يزيد `age` بمقدار 1.\n\n2. سطر يطبع `age`.\n\nلا تكتب `19` بنفسك. ثم اضغط «تشغيل».',
      check: (l, c) => need([!has(c, /\b19\b/), 'لا تكتب 19 بيدك؛ دع الكمبيوتر يحسبه.'],
        [has(c, /age\s*=\s*age\s*\+\s*1\s*;|age\s*\+=\s*1\s*;|age\s*\+\+|\+\+\s*age/), 'استخدم `age = age + 1;`.'],
        [/(^|\s)19$/.test(l.at(-1) ?? ''), 'اطبع `age` بعد سطر التحديث.']),
      success: 'أحسنت.\n\nلقد أنشأت متغيرات بأنواع مختلفة، واستخدمتها في عرض المعلومات، وغيّرت قيمها، ونفّذت عملية حسابية عليها.\n\nأصبحت تستطيع جعل البرنامج يتعامل مع معلومات قابلة للتغيير.',
      help: ['خذ قيمة `age` وأضف 1 واحفظها فيه.', 'ثم سطر طباعة جديد.', '```cpp\nage = age + 1;\ncout << "Age: " << age << endl;\n```'] },
  ] },
];

// ---------- أخطاء الترجمة ----------
function diagnose(code: string): { line: number; message: string } | null {
  const lines = code.replace(/\/\*[\s\S]*?\*\//g, (b) => b.replace(/[^\n]/g, '')).replace(/\/\/.*$/gm, '').split('\n');
  const declared = [...noStr(lines.join('\n')).matchAll(/\b(?:int|double|string)\s+([A-Za-z_]\w*)/g)].map((m) => m[1]);
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i].trim();
    const bare = noStr(raw);
    const at = (message: string) => ({ line: i + 1, message });
    if (/_{3,}/.test(bare)) return at('ما زال الفراغ `_____` موجوداً. احذفه واكتب مكانه.');
    if (/؛/.test(bare)) return at('هذه فاصلة منقوطة عربية `؛`. اكتب `;` بلوحة المفاتيح الإنجليزية.');
    if (/[“”«»]/.test(bare)) return at('استخدم علامة الاقتباس المستقيمة `"`.');
    if (/^(?!cout\b)[Cc][Oo][Uu][Tt]\b/.test(raw)) return at('اسم الأمر `cout` بحروف صغيرة.');
    if (/\b(int|double)\s+\w+\s*=\s*"/.test(bare)) return at('وضعت القيمة بين علامتي اقتباس فأصبحت نصاً، والنوع هنا عددي. احذف العلامتين.');
    if (/^(String|Int|Double)\b/.test(raw)) return at('اسم النوع يُكتب بحروف صغيرة: `string` و`int` و`double`.');
    if ((raw.match(/(?<!\\)"/g) ?? []).length % 2) return at('النص يحتاج إلى علامتي اقتباس: في أوله وآخره.');
    // قيمتان متجاورتان دون `<<`، مثل: cout << "name:" age
    if (/\bcout\b/.test(bare)) {
      const tokens = raw.slice(raw.search(/\bcout\b/) + 4).match(/"(?:\\.|[^"\\])*"|<<|[A-Za-z_]\w*|\d+(?:\.\d+)?|\S/g) ?? [];
      const value = /^["\w]/;
      const j = tokens.findIndex((t, k) => value.test(t) && value.test(tokens[k + 1] ?? ''));
      if (j >= 0) return at(`ينقصك \`<<\` بين \`${tokens[j]}\` و\`${tokens[j + 1]}\`.`);
    }
    for (const name of declared) {
      const wrong = bare.match(new RegExp(`\\b${name}\\b`, 'i'))?.[0];
      if (wrong && !declared.includes(wrong)) return at(`كتبت \`${wrong}\` والمتغير اسمه \`${name}\`. حالة الأحرف مهمة.`);
    }
    if (/\bcout\s+(?!<<)\S/.test(bare) || /\bcout\s*<(?!<)/.test(bare)) return at('ينقصك `<<` بعد `cout`.');
    if (/^(cout\b|int\b|string\b|double\b|[A-Za-z_]\w*\s*[+]?=)/.test(raw) && !/[;{)]\s*$/.test(raw)) return at('هذا السطر ينتهي بـ `;`.');
  }
  return null;
}

// ---------- الانتقال ----------
const phaseOf = (p: VariablesProgress) => SCENES[p.scene].phases[p.phase];
const questionOf = (p: VariablesProgress) => phaseOf(p)?.ask ?? phaseOf(p)?.guess;
const qid = (p: VariablesProgress) => `var-${p.scene + 1}-${p.phase}`;
const done = (p: VariablesProgress) => p.scene === SCENES.length - 1 && p.phase === SCENES[p.scene].phases.length - 1 && p.passed;

export const variablesRunAllowed = (p: VariablesProgress) => Boolean(phaseOf(p)?.check) && !p.passed;

/** البرنامج الذي يدور حوله السؤال كاملاً، فيكتمل السؤال داخل البطاقة. */
const programFor = (p: VariablesProgress) => SCENES[p.scene].phases.slice(0, p.phase + 1).reverse()
  .find((ph) => ph.code)!.code!.trimEnd();

const card = (p: VariablesProgress): LessonQuestion => {
  const q = questionOf(p)!;
  return { id: qid(p), prompt: q.prompt, options: q.options.map((label, i) => ({ id: 'abcd'[i], label })), code: programFor(p) };
};

function reply(p: VariablesProgress, message: string, extra: Partial<VariablesTurn['lesson']> = {}, rest: Partial<VariablesTurn> = {}): VariablesTurn {
  const stage = SCENES[p.scene].stage;
  return {
    lesson: {
      progress: p, stage, stageCount: VARIABLES_STAGE_COUNT, stageTitle: STAGES[stage - 1],
      taskLabel: p.passed ? 'اضغط «التالي».' : phaseOf(p).task, runAllowed: variablesRunAllowed(p), pointers: [], ...extra,
    },
    message, emotion: 'encouraging', actions: [], nextReady: p.passed || !phaseOf(p).check, ...rest,
  };
}

function enter(p: VariablesProgress, scene: number, phase: number, code: string): VariablesTurn {
  const target = SCENES[scene].phases[phase];
  const next: VariablesProgress = { ...p, scene, phase, passed: false, fails: 0, nudges: 0, baseCode: target.code ?? code };
  if (scene !== p.scene) delete next.guess;
  return reply(next, target.say, target.code && target.code !== code ? { setCode: target.code } : {});
}

const guessLine = (p: VariablesProgress) => {
  const q = SCENES[p.scene].phases.find((ph) => ph.guess)?.guess;
  if (!q || !p.guess) return null;
  const i = 'abcd'.indexOf(p.guess);
  return { mine: `**توقّعت:** ${q.options[i]}`, real: `**وظهر فعلاً:** ${q.options[q.correct]}`, verdict: i === q.correct ? '**توقّعك صحيح.**' : '**مختلفان.**' };
};

const fresh = (): VariablesProgress => ({ v: 1, lesson: 'variables', scene: 0, phase: 0, passed: false, fails: 0, nudges: 0, mistakes: 0, baseCode: SCENES[0].phases[0].code! });

export function readVariablesProgress(value: unknown): VariablesProgress | null {
  const r = value as Partial<VariablesProgress> | null | undefined;
  if (!r || r.lesson !== 'variables' || !SCENES[r.scene as number]?.phases[r.phase as number]) return null;
  const n = (x: unknown) => (typeof x === 'number' && x > 0 ? Math.min(999, Math.floor(x)) : 0);
  return {
    v: 1, lesson: 'variables', scene: r.scene!, phase: r.phase!, passed: r.passed === true, fails: n(r.fails), nudges: n(r.nudges), mistakes: n(r.mistakes),
    baseCode: typeof r.baseCode === 'string' ? r.baseCode.slice(0, 5000) : fresh().baseCode,
    ...(typeof r.guess === 'string' && /^[abcd]$/.test(r.guess) ? { guess: r.guess } : {}),
  };
}

function answer(p: VariablesProgress, event: LessonEvent): VariablesTurn {
  const phase = phaseOf(p);
  const q = questionOf(p);
  const index = 'abcd'.indexOf(event.answer?.optionId ?? '?');
  if (!q || p.passed || event.answer?.questionId !== qid(p) || index < 0 || index >= q.options.length) return reply(p, phase.say);
  if (phase.guess) {
    const run = enter({ ...p, guess: event.answer!.optionId }, p.scene, p.phase + 1, event.code);
    return { ...run, message: `**توقّعت:** ${q.options[index]}\n\n${run.message}` };
  }
  if (index === q.correct) return reply({ ...p, passed: true }, phase.success ?? 'صحيح.', {}, { emotion: 'proud' });
  const failed = { ...p, fails: p.fails + 1, mistakes: p.mistakes + 1 };
  const message = failed.fails < 3 ? `ليست هذه. ${q.why}` : `الإجابة الصحيحة: «${q.options[q.correct]}». ${q.why}\n\nاخترها لنكمل.`;
  return reply(failed, message, {}, { nextReady: true, emotion: 'empathetic' });
}

function ran(p: VariablesProgress, event: LessonEvent): VariablesTurn {
  const phase = phaseOf(p);
  const x = event.execution;
  if (!x || (x.code !== undefined && x.code !== event.code)) return reply(p, 'تغيّر الكود بعد هذا التشغيل. اضغط «تشغيل» مرة أخرى.');
  if (!phase.check || p.passed) return reply(p, p.passed ? 'اضغط «التالي» عندما تكون جاهزاً.' : phase.say);
  const lines = (x.stdout ?? '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  // `accepted`: رأى النموذج الكود والناتج وحكم بأن فكرة المهمة تحققت.
  const problem = x.ok && !event.accepted ? phase.check(lines, event.code) : null;
  if (x.ok && !problem) {
    const next = { ...p, passed: true };
    const g = SCENES[p.scene].phases[p.phase - 1]?.guess ? guessLine(next) : null;
    // في المشهد الثاني قد يختار الطالب اسماً غير Omar.
    const real = g && p.scene === 1 && lines[0] ? g.real.replace('Omar', lines[0]) : g?.real;
    const message = g ? `${g.mine}\n${real}\n${g.verdict}\n\n${phase.success}` : phase.success!;
    return reply(next, message, done(next) ? { taskLabel: 'أكملت الدرس الثاني.' } : {}, { emotion: 'proud', actions: [{ type: 'highlight_output' }] });
  }
  const failed = { ...p, fails: p.fails + 1, mistakes: p.mistakes + 1 };
  const found = x.ok ? null : diagnose(event.code);
  const why = problem ?? found?.message ?? 'البرنامج لم يعمل.\n\nفي السطر المظلَّل خطأ. راجعه، ثم اضغط «تشغيل».';
  // خطأ نعرفه بدقة: رسالة ثابتة قصيرة، دون سؤال النموذج.
  if (found && !problem) {
    const message = `السطر ${found.line} فيه خطأ.\n\n${found.message}\n\nأصلحه، ثم اضغط «تشغيل».`;
    const to = (event.code.split('\n')[found.line - 1]?.length ?? 0) + 1;
    return reply(failed, message, {}, { emotion: 'empathetic', actions: [
      { type: 'highlight_range', range: { line: found.line, from: 1, to } }, { type: 'annotate_output', message: found.message, line: found.line }] });
  }
  const help = phase.help ?? [];
  const more = failed.fails === 1 ? '' : failed.fails === 2 ? help[1] ?? '' : help.at(-1) ?? '';
  let actions: LessonAction[] = [];
  if (!x.ok) {
    const reported = Number(x.compileOutput?.match(/\.cpp:(\d+):/)?.[1]);
    const line = found?.line ?? (reported > 0 ? reported : 6);
    actions = [{ type: 'highlight_range', range: { line, from: 1, to: (event.code.split('\n')[line - 1]?.length ?? 0) + 1 } }, { type: 'annotate_output', message: why, line }];
  }
  // برنامج يعمل ورفضته القاعدة: النموذج يرى كل شيء ويحكم. لا يشمل ذلك كوداً لم يتغير.
  const judge = x.ok && !phase.observe && event.code.trim() !== p.baseCode.trim();
  return reply(failed, [why, more].filter(Boolean).join('\n\n'), {}, {
    emotion: 'empathetic', actions,
    ...(judge || failed.fails < 3 ? { askModel: { reason: 'error' as const, task: judge ? `${phase.say}\n${phase.task}` : phase.task, ...(judge ? { judge } : {}) } } : {}),
  });
}

function hint(p: VariablesProgress): VariablesTurn {
  const help = phaseOf(p).help;
  if (!help || p.passed) return reply(p, p.passed ? 'أنجزت هذه الخطوة. اضغط «التالي».' : phaseOf(p).say, {}, p.passed ? {} : { askModel: { reason: 'question', task: phaseOf(p).say } });
  return reply({ ...p, nudges: p.nudges + 1 }, help[Math.min(p.nudges, help.length - 1)]);
}

export function advanceVariables(saved: unknown, event: LessonEvent): VariablesTurn {
  const p = readVariablesProgress(saved);
  if (event.trigger === 'watch') return reply(p ?? fresh(), '');
  if (!p) return enter(fresh(), 0, 0, event.code);
  const phase = phaseOf(p);
  if (done(p) && event.trigger === 'next') return reply(p, phase.success!, { complete: true }, { nextReady: false, emotion: 'proud' });
  switch (event.trigger) {
    case 'answer': return answer(p, event);
    case 'run': return ran(p, event);
    case 'next':
      if (questionOf(p) && !p.passed) return reply(p, 'اقرأ السؤال جيداً، ثم اختر.', { question: card(p) });
      if (!p.passed) return reply(p, phase.say);
      return p.phase + 1 < SCENES[p.scene].phases.length ? enter(p, p.scene, p.phase + 1, event.code) : enter(p, p.scene + 1, 0, event.code);
    case 'hint': case 'help': return hint(p);
    case 'question':
      if (/تلميح|ساعدني|مساعدة|لم أفهم|لا أفهم|ما فهمت|مش فاهم/.test(event.text ?? '')) return hint(p);
      return reply(p, `سؤال جيد. مهمتك الحالية: ${phase.task}`, {}, { askModel: { reason: 'question', task: phase.say } });
    default: return reply(p, phase.say);
  }
}

/** مشاهد الدرس كلها لقائمة تخطي المدققين: تقدّم جاهز يبدأ من المشهد المختار. */
export function variablesJumpTargets() {
  let code = fresh().baseCode;
  return SCENES.flatMap((entry, scene) => entry.phases.map((phase, index) => {
    code = phase.code ?? code;
    const progress: VariablesProgress = { ...fresh(), scene, phase: index, baseCode: code };
    return {
      label: `${scene + 1}.${index + 1} ${STAGES[entry.stage - 1]}`,
      progress, stage: entry.stage, message: phase.say, code, nextReady: !phase.check,
    };
  }));
}
