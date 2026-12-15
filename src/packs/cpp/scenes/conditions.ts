import type { Challenge, Scene } from '../../../types/scene';

const runSuccessfully = { type: 'ran_without_error' } as const;

const gateCode = `#include <iostream>
using namespace std;

int main() {
    int age = 8;
    if (age >= 10) {
        cout << "تفضل بالدخول" << endl;
    } else {
        cout << "عذراً، لم يحن وقتك بعد" << endl;
    }
    return 0;
}
`;

const batteryStarter = `#include <iostream>
using namespace std;

int main() {
    int battery = 15;
    // اطبع "اشحن هاتفك" فقط إذا كانت battery أقل من 20
    return 0;
}
`;

const evenStarter = `#include <iostream>
using namespace std;

int main() {
    int number;
    cin >> number;
    if (number % 2 == 0) {
        cout << "زوجي" << endl;
    }
    // أضف الطريق الآخر ليطبع "فردي"
    return 0;
}
`;

const evenReference = `#include <iostream>
using namespace std;
int main() {
    int number;
    cin >> number;
    if (number % 2 == 0) cout << "زوجي" << endl;
    else cout << "فردي" << endl;
    return 0;
}
`;

const orderCode = `#include <iostream>
using namespace std;

int main() {
    int score = 95;
    if (score >= 60) {
        cout << "ناجح" << endl;
    } else if (score >= 90) {
        cout << "ممتاز" << endl;
    }
    return 0;
}
`;

const medalStarter = `#include <iostream>
using namespace std;

int main() {
    int points;
    cin >> points;
    // 100 فأكثر: ذهبية، 50 فأكثر: فضية، وإلا: برونزية
    return 0;
}
`;

const medalReference = `#include <iostream>
using namespace std;
int main() {
    int points;
    cin >> points;
    if (points >= 100) cout << "ذهبية" << endl;
    else if (points >= 50) cout << "فضية" << endl;
    else cout << "برونزية" << endl;
    return 0;
}
`;

const passwordStarter = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string word;
    cin >> word;
    if (word == "moon") {
        cout << "تفضل" << endl;
    } else {
        cout << "كلمة خاطئة" << endl;
    }
    return 0;
}
`;

const cashierStarter = `#include <iostream>
using namespace std;

int main() {
    double coffeePrice = 2.75;
    double cakePrice = 4.5;
    int cups;
    int cakes;
    double paid;
    cin >> cups >> cakes >> paid;

    double coffeeTotal = coffeePrice * cups;
    double cakeTotal = cakePrice * cakes;
    double total = coffeeTotal + cakeTotal;
    // إذا كان total بقيمة 20 أو أكثر، اجعله total * 0.9
    double change = paid - total;

    cout << "المجموع: " << total << endl;
    // إن كان paid أقل من total اطبع "المبلغ ناقص: " ثم -change
    // وإلا إذا كان change صفراً اطبع "الحساب مضبوط"
    // وإلا اطبع "الباقي: " ثم change
    return 0;
}
`;

const cashierReference = `#include <iostream>
using namespace std;
int main() {
    double coffeePrice = 2.75;
    double cakePrice = 4.5;
    int cups;
    int cakes;
    double paid;
    cin >> cups >> cakes >> paid;
    double coffeeTotal = coffeePrice * cups;
    double cakeTotal = cakePrice * cakes;
    double total = coffeeTotal + cakeTotal;
    if (total >= 20) total = total * 0.9;
    double change = paid - total;
    cout << "المجموع: " << total << endl;
    if (paid < total) cout << "المبلغ ناقص: " << -change << endl;
    else if (change == 0) cout << "الحساب مضبوط" << endl;
    else cout << "الباقي: " << change << endl;
    return 0;
}
`;

const sortStarter = `#include <iostream>
using namespace std;

int main() {
    int a;
    int b;
    cin >> a >> b;
    // إذا كان a أكبر من b بدّل قيمتيهما بصندوق مؤقت
    cout << a << endl;
    cout << b << endl;
    return 0;
}
`;

const sortReference = `#include <iostream>
using namespace std;
int main() {
    int a;
    int b;
    cin >> a >> b;
    if (a > b) {
        int temp = a;
        a = b;
        b = temp;
    }
    cout << a << endl;
    cout << b << endl;
    return 0;
}
`;

const loopReward = `#include <iostream>
using namespace std;

int main() {
    int rows = 4;
    for (int i = 1; i <= rows; i++) {
        for (int j = 1; j <= i; j++) {
            cout << "*";
        }
        cout << endl;
    }
    return 0;
}
`;

const scenes: Scene[] = [
  {
    id: 'welcome',
    title: 'الحارس عند البوابة',
    next: 'c-gate',
    steps: [
      { show_target: { label: 'هذا ما ستصنعه اليوم', output: 'المجموع: 31.05\nالباقي: 18.95\n' } },
      { say: 'صنعت سابقاً فاتورة تحسب لأي زبون. اليوم سيتعلم برنامجك أن يسأل سؤالاً جوابه نعم أو لا، ثم يختار الطريق بنفسه.', emotion: 'welcome' },
      { wait_for: { event: 'next' } },
      { say: 'لن تحفظ الرموز؛ ستجرب المدخلات وترى أي طريق سلكه البرنامج. في النهاية ستصنع كاشيراً يخصم وينبّه ويحسب الباقي.', emotion: 'encouraging' },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'c-gate',
    title: 'سؤال يفتح طريقين',
    next: 'c-if-task',
    steps: [
      { set_editable: false },
      { set_code: { code: gateCode, mode: 'typewriter' } },
      { highlight_text: { anchor: 'age >= 10', style: 'glow' } },
      { say: 'الحارس يسأل: هل العمر أكبر من عشرة أو يساويها؟ إن كان الجواب نعم ينفّذ طريق `if`، وإلا ينفّذ طريق `else`.', emotion: 'thinking' },
      { run: {} },
      { wait_for: { event: 'program_input_finished', check: { type: 'all', conditions: [runSuccessfully, { type: 'output_equals_trim_end', value: 'عذراً، لم يحن وقتك بعد\n' }] }, hints: ['الكود جاهز؛ شغّله ولاحظ الطريق الذي اختاره للعمر 8.'] } },
      { quick_check: { question_id: 'c-path' } },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'c-if-task',
    title: 'منبّه الشاحن',
    next: 'c-else',
    steps: [
      { set_code: { code: batteryStarter, mode: 'instant' } },
      { set_editable: true },
      { highlight_text: { anchor: 'battery', style: 'glow' } },
      { say: 'أحياناً نريد طريقاً واحداً فقط. اكتب `if` بلا `else` لتظهر رسالة الشحن عند الحاجة فقط.', emotion: 'encouraging' },
      { give_task: {
        text: 'أضف شرطاً يطبع «اشحن هاتفك» إذا كانت `battery < 20`، ثم شغّل.',
        check: { type: 'all', conditions: [
          runSuccessfully,
          { type: 'code_matches_regex', pattern: 'if\\s*\\(\\s*battery\\s*<\\s*20\\s*\\)' },
          { type: 'output_equals_trim_end', value: 'اشحن هاتفك\n' },
        ] },
        hints: ['السؤال بين قوسي if هو `battery < 20`.', 'ضع cout داخل قوسين معقوصين بعد الشرط.', 'اكتب `if (battery < 20) { cout << "اشحن هاتفك" << endl; }`.'],
        on_success: 'c-else',
        on_fail: 'c-if-task',
      } },
    ],
  },
  {
    id: 'c-else',
    title: 'الطريق الآخر',
    next: 'c-order',
    steps: [
      { set_code: { code: evenStarter, mode: 'instant' } },
      { set_editable: true },
      { highlight_text: { anchor: 'number % 2 == 0', style: 'glow' } },
      { say: 'طريق `if` جاهز، لكن الأعداد الفردية بلا جواب. أضف `else` بدل تكرار السؤال المعاكس.', emotion: 'thinking' },
      { quick_check: { question_id: 'c-both-paths' } },
      { give_task: {
        text: 'أضف `else` تطبع «فردي»، وسأجرب أعداداً زوجية وفردية وصفراً.',
        check: { type: 'all', conditions: [
          runSuccessfully,
          { type: 'code_matches_regex', pattern: 'else\\s*\\{' },
          { type: 'behaves_like', referenceCode: evenReference, tests: [{ input: '8\n' }, { input: '7\n' }, { input: '0\n', hidden: true }] },
        ] },
        hints: ['else لا تحتوي شرطاً؛ هي الطريق عندما يكون الجواب لا.', 'أضف بعد قوس if الأخير: `else { cout << "فردي" << endl; }`.'],
        on_success: 'c-order',
        on_fail: 'c-else',
      } },
    ],
  },
  {
    id: 'c-order',
    title: 'أول نعم يوقف البحث',
    next: 'c-medals',
    steps: [
      { set_editable: false },
      { set_code: { code: orderCode, mode: 'instant' } },
      { highlight_text: { anchor: 'score >= 60', style: 'glow' } },
      { say: 'مع `else if` ينتقل الكمبيوتر من سؤال إلى الذي بعده، ويتوقف عند أول جواب نعم. لذلك الترتيب من الأعلى للأدق مهم.', emotion: 'thinking' },
      { run: {} },
      { wait_for: { event: 'program_input_finished', check: { type: 'all', conditions: [runSuccessfully, { type: 'output_equals_trim_end', value: 'ناجح\n' }] }, hints: ['شغّل ولاحظ أن score=95 يحقق الشرط الأول قبل شرط الامتياز.'] } },
      { quick_check: { question_id: 'c-order' } },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'c-medals',
    title: 'ثلاثة طرق مرتبة',
    next: 'c-equality',
    steps: [
      { set_code: { code: medalStarter, mode: 'instant' } },
      { set_editable: true },
      { show_target: { label: 'مثال الميداليات', output: 'ذهبية\nفضية\nبرونزية\n' } },
      { say: 'ابدأ بالشرط الأعلى ثم الأقل. لو قدمت الفضية على الذهبية فلن تصل النقاط الكبيرة إلى سؤال الذهب.', emotion: 'encouraging' },
      { give_task: {
        text: 'اكتب `if / else if / else` للميداليات الثلاث، وسأختبر الحدود أيضاً.',
        check: { type: 'all', conditions: [
          runSuccessfully,
          { type: 'code_matches_regex', pattern: 'else\\s+if\\s*\\(' },
          { type: 'behaves_like', referenceCode: medalReference, tests: [{ input: '120\n' }, { input: '70\n' }, { input: '10\n' }, { input: '100\n', hidden: true }, { input: '50\n', hidden: true }] },
        ] },
        hints: ['ابدأ `if (points >= 100)` ثم `else if (points >= 50)`.', 'الطريق الأخير `else` يطبع برونزية بلا شرط.', 'رتب الذهبية ثم الفضية ثم البرونزية؛ لا تضع الأصغر أولاً.'],
        on_success: 'c-equality',
        on_fail: 'c-medals',
      } },
    ],
  },
  {
    id: 'c-equality',
    title: 'علامتان أم علامة؟',
    next: 'c-detective',
    steps: [
      { set_code: { code: passwordStarter, mode: 'instant' } },
      { set_editable: true },
      { highlight_text: { anchor: '==', style: 'glow' } },
      { say: '`=` تضع قيمة في صندوق، أما `==` فتسأل هل القيمتان متساويتان. ومقارنة النصوص حساسة للأحرف: `Moon` ليست `moon`.', emotion: 'thinking' },
      { quick_check: { question_id: 'c-single-equals' } },
      { quick_check: { question_id: 'c-case' } },
      { give_task: {
        text: 'شغّل بوابة كلمة السر بإدخال `moon`، وجرّب بعدها `Moon` لترى الفرق.',
        check: { type: 'all', conditions: [
          runSuccessfully,
          { type: 'code_contains', value: '==' },
          { type: 'behaves_like', referenceCode: passwordStarter, tests: [{ input: 'moon\n' }, { input: 'sun\n' }, { input: 'Moon\n', hidden: true }] },
        ] },
        hints: ['اكتب moon بحروف صغيرة في المدخل.', 'لا تغيّر علامة == إلى =.', 'الكود جاهز؛ أدخل moon ثم أعد التشغيل بكلمة أخرى.'],
        on_success: 'c-detective',
        on_fail: 'c-equality',
      } },
    ],
  },
  {
    id: 'c-detective',
    title: 'اكتشاف خطأ وإصلاحه',
    next: 'c-cashier',
    steps: [
      { start_bug_hunt: { bug_id: 'c-if2', level: 'easy' } },
      { say: 'أحسنت. الفاصلة المنقوطة مكانها نهاية الأمر، لا مباشرة بعد شرط `if`.', emotion: 'proud' },
    ],
  },
  {
    id: 'c-cashier',
    title: 'مشروع: كاشير المقهى الذكي',
    next: 'c-bonus',
    goal: 'مشروع فاتورة يختار الخصم وحالة الدفع بمدخلات تغطي كل الفروع.',
    steps: [
      { set_code: { code: cashierStarter, mode: 'instant' } },
      { set_editable: true },
      { show_target: { label: 'مثال كاشير ذكي', output: 'المجموع: 31.05\nالباقي: 18.95\n' } },
      { highlight_text: { anchor: 'total', style: 'soft' } },
      { say: 'الحساب جاهز. أضف قرار الخصم ثم قرار الدفع: نقص، أو حساب مضبوط، أو باقٍ.', emotion: 'encouraging' },
      { give_task: {
        text: 'أكمل التعليمات الثلاث: خصم 10% عند total>=20، ثم اطبع حالة الدفع المناسبة.',
        check: { type: 'all', conditions: [
          runSuccessfully,
          { type: 'code_matches_regex', pattern: 'if\\s*\\(\\s*total\\s*>=\\s*20\\s*\\)' },
          { type: 'code_matches_regex', pattern: 'total\\s*=\\s*total\\s*\\*\\s*0\\.9\\s*;' },
          { type: 'code_contains', value: 'else' },
          { type: 'behaves_like', referenceCode: cashierReference, tests: [
            { input: '3\n2\n20\n' },
            { input: '6\n4\n50\n' },
            { input: '2\n1\n5\n' },
            { input: '4\n0\n11\n', hidden: true },
          ] },
        ] },
        hints: ['اكتب أولاً `if (total >= 20) { total = total * 0.9; }`.', 'استخدم `if (paid < total)` ثم `else if (change == 0)` ثم `else`.', 'عند النقص اطبع `-change` لأن change سالب، وعند الباقي اطبع change.'],
        on_success: 'c-bonus',
        on_fail: 'c-cashier',
      } },
    ],
  },
  {
    id: 'c-bonus',
    title: 'إضافة: رتّب الرقمين',
    next: 'c-reward',
    steps: [
      { set_code: { code: sortStarter, mode: 'instant' } },
      { set_editable: true },
      { say: 'إضافة اختيارية: إذا كان `a` أكبر من `b` بدّلهما بصندوق ثالث مؤقت حتى لا تضيع القيمة الأولى.', emotion: 'playful' },
      { give_task: {
        text: 'أضف شرط التبديل ثم اطبع a وb كما هما. سأختبر رقمين مرتبين وغير مرتبين.',
        check: { type: 'all', conditions: [
          runSuccessfully,
          { type: 'code_matches_regex', pattern: 'int\\s+temp\\s*=' },
          { type: 'behaves_like', referenceCode: sortReference, tests: [{ input: '9\n5\n' }, { input: '3\n8\n' }, { input: '20\n35\n', hidden: true }] },
        ] },
        hints: ['داخل `if (a > b)` احفظ a أولاً في `int temp = a;`.', 'ثم `a = b; b = temp;`.'],
        on_success: 'c-reward',
        on_fail: 'c-bonus',
      } },
    ],
  },
  {
    id: 'c-reward',
    title: 'مكافأة: المثلث الذي يرسم نفسه',
    steps: [
      { set_editable: false },
      { set_code: { code: loopReward, mode: 'instant' } },
      { blur: { target: 'editor' } },
      { run: {} },
      { wait_for: { event: 'program_input_finished', check: { type: 'all', conditions: [runSuccessfully, { type: 'output_equals_trim_end', value: '*\n**\n***\n****\n' }] }, hints: ['الكود مكافأة جاهزة؛ شغّله لترى التكرار يرسم المثلث.'] } },
      { unblur: { target: 'editor' } },
      { say: 'رسمت المثلث سابقاً سطراً سطراً، وهذا البرنامج يرسمه بتكرار `for`. هذا موضوع التحدي القادم؛ لا تحتاج فهمه الآن.', emotion: 'surprised' },
      { wait_for: { event: 'next' } },
      { celebrate: { level: 'high' } },
      { award_stars: { count: 3 } },
      { mark_concept_learned: { concept_id: 'if-conditions' } },
      { mark_concept_learned: { concept_id: 'smart-cashier' } },
      { say: 'اليوم جعلت برنامجك يسأل ويقرر ويختار بين عدة طرق، ثم بنيت كاشيراً يتصرف بحسب الزبون. هذا هو الشرط بيدك!', emotion: 'proud' },
      { wait_for: { event: 'next' } },
      { complete_challenge: true },
    ],
  },
];

export const conditionsChallenge: Challenge = {
  id: 'conditions',
  number: 5,
  title: 'البرنامج الذي يقرّر',
  shortTitle: 'if وelse',
  description: 'من سؤال نعم أو لا إلى كاشير يختار الخصم وحالة الدفع.',
  learn: 'ستستعمل if وelse وelse if والمقارنات، ثم تبني كاشيراً يتخذ القرار.',
  duration: '٢٤–٣٢ دقيقة',
  icon: 'split',
  starterCode: gateCode,
  scenes,
};
