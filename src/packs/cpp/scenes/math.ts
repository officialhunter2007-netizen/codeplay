import type { Challenge, Scene } from '../../../types/scene';

const runSuccessfully = { type: 'ran_without_error' } as const;

const sumStarter = `#include <iostream>
using namespace std;

int main() {
    int coffee = 20;
    int cake = 35;
    int juice = 15;
    int total = coffee;
    cout << total << endl;
    return 0;
}
`;

const snapshotCode = `#include <iostream>
using namespace std;

int main() {
    int coffee = 20;
    int cake = 35;
    int juice = 15;
    int total = coffee + cake + juice;
    coffee = 100;
    cout << total << endl;
    cout << coffee << endl;
    return 0;
}
`;

const multiplicationStarter = `#include <iostream>
using namespace std;

int main() {
    int coffee = 20;
    int cups = 3;
    int total = coffee;
    cout << total << endl;
    return 0;
}
`;

const precedenceStarter = `#include <iostream>
using namespace std;

int main() {
    int coffee = 20;
    int cake = 35;
    int meals = 2;
    int discount = 20;
    int finalTotal = coffee + cake * meals;
    cout << finalTotal << endl;
    return 0;
}
`;

const mysteryStarter = `#include <iostream>
using namespace std;

int main() {
    int x = 0;
    cin >> x;
    cout << x + 1 * 2 << endl;
    return 0;
}
`;

const mysteryReference = `#include <iostream>
using namespace std;

int main() {
    int x = 0;
    cin >> x;
    cout << (x + 1) * 2 << endl;
    return 0;
}
`;

const divisionStarter = `#include <iostream>
using namespace std;

int main() {
    int intResult = 35 / 20;
    double doubleResult = 35 / 20;
    cout << intResult << endl;
    cout << doubleResult << endl;
    return 0;
}
`;

const remainderStarter = `#include <iostream>
using namespace std;

int main() {
    int minutes = 100;
    int hours = minutes / 60;
    int remaining = minutes;
    cout << hours << endl;
    cout << remaining << endl;
    return 0;
}
`;

const cafeStarter = `#include <iostream>
using namespace std;

int main() {
    double coffee = 2.75;
    double cake = 4.5;
    double juice = 1.5;
    int coffeeCount = 0;
    int cakeCount = 0;
    int juiceCount = 0;
    double discount = 0;

    cin >> coffeeCount >> cakeCount >> juiceCount >> discount;
    double total = coffee * coffeeCount + cake * cakeCount + juice * juiceCount;
    cout << "الزبون 1: " << total << endl;

    cin >> coffeeCount >> cakeCount >> juiceCount >> discount;
    total = coffee * coffeeCount + cake * cakeCount + juice * juiceCount;
    cout << "الزبون 2: " << total << endl;
    return 0;
}
`;

const digitsStarter = `#include <iostream>
using namespace std;

int main() {
    int number = 0;
    cin >> number;
    int hundreds = number / 100;
    int tens = 0;
    int ones = 0;
    cout << hundreds << " " << tens << " " << ones << endl;
    return 0;
}
`;

const digitsReference = `#include <iostream>
using namespace std;

int main() {
    int number = 0;
    cin >> number;
    int hundreds = number / 100;
    int tens = (number / 10) % 10;
    int ones = number % 10;
    cout << hundreds << " " << tens << " " << ones << endl;
    return 0;
}
`;

const hiddenIfCode = `#include <iostream>
using namespace std;

int main() {
    double total = 35;
    if (total >= 35) {
        cout << "مكافأة سرية: عصير مجاني!" << endl;
    }
    cout << "الفاتورة: " << total << endl;
    return 0;
}
`;

const scenes: Scene[] = [
  {
    id: 'welcome',
    title: 'فاتورة مقهى عمرو',
    next: 'm-sum',
    goal: 'يرى الطالب فاتورة الهدف ويحوّل الجمع اليدوي إلى مهمة للكمبيوتر.',
    steps: [
      { set_editable: false },
      { clear_highlights: true },
      { show_target: { label: 'الفاتورة التي ستبنيها', output: 'الزبون 1: 10\nالزبون 2: 13.5\n' } },
      { say: 'أهلاً بك في مقهى عمرو! سنبني آلة تحسب الفواتير بدلاً من إجراء الحساب اليدوي في كل مرة.', emotion: 'welcome' },
      { wait_for: { event: 'next' } },
      { say: 'هدفنا فاتورة لزبونين، لكن نبدأ بمسألة صغيرة: قهوة بـ20 وكيك بـ35 وعصير بـ15. كيف نجعل الكمبيوتر يجمعها بدلاً منا؟', emotion: 'thinking' },
      { quick_check: { question_id: 'm-computer-sum' } },
      { say: 'الجمع اليدوي يعطي 70، والآن سنحفظ هذا الحساب داخل البرنامج. انتقل لتكتب أول عملية بنفسك.', emotion: 'encouraging' },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'm-sum',
    title: 'اجعل الكمبيوتر يجمع',
    goal: 'يكتب الطالب تعبير جمع ويحفظ ناتجه في int.',
    steps: [
      { clear_highlights: true },
      { set_code: { code: sumStarter, mode: 'instant' } },
      { set_editable: true },
      { show_target: { label: 'ناتج الجمع المطلوب', output: '70\n' } },
      { highlight_text: { anchor: 'int total', style: 'glow' } },
      { say: 'المتغيرات تحفظ أسعار الأصناف، وعلامة `+` تجمع قيمها. سنضع الناتج في الصندوق `total` ثم نطبعه.', emotion: 'happy' },
      {
        give_task: {
          text: 'غيّر سطر `total` ليصبح `int total = coffee + cake + juice;` ثم شغّل البرنامج.',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'output_equals_trim_end', value: '70' },
              { type: 'code_matches_regex', pattern: String.raw`\bint\s+total\s*=\s*coffee\s*\+\s*cake\s*\+\s*juice\s*;` },
            ],
          },
          hints: [
            'عدّل ما بعد علامة `=` فقط، واترك تعريف `int total` وبقية الأسطر.',
            'استخدم علامة `+` بين الأسماء الثلاثة: coffee ثم cake ثم juice.',
            'السطر الكامل هو `int total = coffee + cake + juice;` وناتجه 70.',
          ],
          on_success: 'm-box',
          on_fail: 'm-sum',
        },
      },
    ],
  },
  {
    id: 'm-box',
    title: 'الصندوق والضرب',
    goal: 'يفرّق الطالب بين الناتج المحفوظ والمعادلة، ثم يستعمل * لحساب عدة أكواب.',
    steps: [
      { set_editable: false },
      { clear_highlights: true },
      { set_code: { code: snapshotCode, mode: 'instant' } },
      { show_variables: { vars: [{ name: 'total', value: '70' }, { name: 'coffee', value: '100' }] } },
      { show_target: { label: 'القيم بعد تغيير coffee', output: '70\n100\n' } },
      { say: 'الصندوق `total` حفظ ناتج الجمع وقت تنفيذ `=`، ولا يحفظ معادلة حيّة تعيد الحساب. لذلك يبقى 70 حتى بعد تغيير `coffee` إلى 100.', emotion: 'thinking' },
      { quick_check: { question_id: 'm-snapshot' } },
      { wait_for: { event: 'next' } },
      { set_code: { code: multiplicationStarter, mode: 'instant' } },
      { set_editable: true },
      { show_target: { label: 'حساب ثلاثة أكواب', output: '60\n' } },
      { say: 'لشراء ثلاثة أكواب لا نكرر الجمع، بل نستعمل النجمة `*` للضرب. هنا نضرب سعر الكوب في عدد الأكواب.', emotion: 'playful' },
      { quick_check: { question_id: 'm-star' } },
      {
        give_task: {
          text: 'غيّر قيمة `total` إلى حاصل ضرب `coffee * cups` ثم شغّل؛ يجب أن ترى 60.',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'output_equals_trim_end', value: '60' },
              { type: 'code_matches_regex', pattern: String.raw`\bint\s+total\s*=\s*(?:coffee\s*\*\s*cups|cups\s*\*\s*coffee)\s*;` },
            ],
          },
          hints: [
            'استبدل `coffee` وحدها بعد `=` بتعبير يستخدم الاسمين coffee وcups.',
            'علامة الضرب في C++ هي `*` وليست حرف x.',
            'اكتب `int total = coffee * cups;` ثم اضغط تشغيل.',
          ],
          on_success: 'm-precedence',
          on_fail: 'm-box',
        },
      },
    ],
  },
  {
    id: 'm-precedence',
    title: 'الأقواس ثم الخصم',
    goal: 'يستخدم الطالب الأقواس لضبط ترتيب العمليات ويطبق خصماً بالطرح.',
    steps: [
      { clear_highlights: true },
      { set_code: { code: precedenceStarter, mode: 'instant' } },
      { set_editable: true },
      { show_target: { label: 'وجبتان مع خصم 20', output: '90\n' } },
      { say: 'ينفّذ C++ الضرب قبل الجمع، لكن الأقواس تخبره بما يبدأ به. اجمع سعر الوجبة أولاً، ثم اضرب في عددها، وأخيراً اطرح الخصم.', emotion: 'thinking' },
      { quick_check: { question_id: 'm-precedence' } },
      {
        give_task: {
          text: 'عدّل `finalTotal` إلى `(coffee + cake) * meals - discount` مع إبقاء نوعه `int`، ثم شغّل.',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'output_equals_trim_end', value: '90' },
              { type: 'code_matches_regex', pattern: String.raw`\bint\s+finalTotal\s*=\s*\(\s*coffee\s*\+\s*cake\s*\)\s*\*\s*meals\s*-\s*discount\s*;` },
            ],
          },
          hints: [
            'الناتج الحالي 90 لسبب مختلف: البرنامج يضرب cake وحدها في meals.',
            'ضع `coffee + cake` بين قوسين قبل علامة الضرب.',
            'بعد `(coffee + cake) * meals` اكتب `- discount` ليصبح الناتج 90.',
          ],
          on_success: 'm-mystery',
          on_fail: 'm-precedence',
        },
      },
    ],
  },
  {
    id: 'm-mystery',
    title: 'الآلة الغامضة',
    goal: 'يستنتج الطالب القاعدة (x+1)*2 ويتحقق منها على ثلاثة مدخلات.',
    steps: [
      { clear_highlights: true },
      { set_code: { code: mysteryStarter, mode: 'instant' } },
      { set_editable: true },
      { show_target: { label: 'قرائن الآلة', output: '0 ← 2\n7 ← 16\n100 ← 202\n' } },
      { say: 'هذه آلة تضيف 1 إلى المدخل ثم تضاعف الناتج. الكود الحالي يضاعف الواحد فقط بسبب ترتيب العمليات، فهل تصلحه بالأقواس؟', emotion: 'playful' },
      {
        give_task: {
          text: 'غيّر تعبير الطباعة ليطابق القاعدة على المدخلات 0 و7 و100. سأقارن سلوك برنامجك ببرنامج مرجعي، لا بمجرد ناتج واحد.',
          check: {
            type: 'all',
            conditions: [
              { type: 'code_contains', value: '+' },
              { type: 'code_contains', value: '*' },
              {
                type: 'behaves_like',
                referenceCode: mysteryReference,
                tests: [{ input: '0\n' }, { input: '7\n' }, { input: '100\n', hidden: true }],
              },
            ],
          },
          hints: [
            'جرّب المدخل 7: إضافة 1 تعطي 8، ثم مضاعفتها تعطي 16.',
            'الجمع داخل أقواس يحدث قبل الضرب في 2.',
            'استخدم `cout << (x + 1) * 2 << endl;` واختبر المدخلات الثلاثة.',
          ],
          on_success: 'm-division',
          on_fail: 'm-mystery',
        },
      },
    ],
  },
  {
    id: 'm-division',
    title: 'قسمة صحيحة وأخرى عشرية',
    goal: 'يميز الطالب بين int/int والقسمة التي يكون أحد طرفيها double.',
    steps: [
      { clear_highlights: true },
      { set_code: { code: divisionStarter, mode: 'instant' } },
      { set_editable: true },
      { show_target: { label: 'الناتجان الدقيقان', output: '1\n1.75\n' } },
      { say: 'القسمة بين `int` و`int` تهمل الباقي، لذا يعطي `35 / 20` الناتج 1. وضع الناتج في `double` وحده لا يغيّر قسمةً صحيحةً تمت بالفعل.', emotion: 'thinking' },
      { quick_check: { question_id: 'm-int-division' } },
      { quick_check: { question_id: 'm-box-double' } },
      {
        give_task: {
          text: 'في تعريف `doubleResult` فقط، اجعل أحد العددين عشرياً بكتابة `35.0` أو `20.0` ثم شغّل.',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'output_equals_trim_end', value: '1\n1.75' },
              { type: 'code_matches_regex', pattern: String.raw`\bdouble\s+doubleResult\s*=\s*(?:35\.0\s*\/\s*20|35\s*\/\s*20\.0|35\.0\s*\/\s*20\.0)\s*;` },
            ],
          },
          hints: [
            'اترك سطر `intResult` كما هو ليظل ناتجه 1.',
            'الفاصلة العشرية في أحد طرفي القسمة تجعل الحساب من نوع double.',
            'اكتب `double doubleResult = 35.0 / 20;` فتظهر 1.75.',
          ],
          on_success: 'm-remainder',
          on_fail: 'm-division',
        },
      },
    ],
  },
  {
    id: 'm-remainder',
    title: 'الباقي والساعات',
    goal: 'يستعمل الطالب % لاستخراج الدقائق المتبقية بعد تحويلها إلى ساعات.',
    steps: [
      { clear_highlights: true },
      { set_code: { code: remainderStarter, mode: 'instant' } },
      { set_editable: true },
      { show_target: { label: '100 دقيقة', output: '1\n40\n' } },
      { say: 'القسمة الصحيحة تخبرنا أن 100 دقيقة تساوي ساعة كاملة، والباقي `%` يخبرنا بما تبقى. هنا الباقي عن 60 هو 40 دقيقة.', emotion: 'happy' },
      { quick_check: { question_id: 'm-remainder' } },
      {
        give_task: {
          text: 'غيّر قيمة `remaining` إلى باقي قسمة `minutes` على 60 باستعمال `%`، ثم شغّل.',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'output_equals_trim_end', value: '1\n40' },
              { type: 'code_matches_regex', pattern: String.raw`\bint\s+remaining\s*=\s*minutes\s*%\s*60\s*;` },
            ],
          },
          hints: [
            'لا نريد ناتج القسمة، بل الجزء الذي لا يكوّن ساعة كاملة.',
            'ضع علامة `%` بين minutes والعدد 60 في سطر remaining.',
            'السطر هو `int remaining = minutes % 60;` ويعطي 40.',
          ],
          on_success: 'm-bug-hunt',
          on_fail: 'm-remainder',
        },
      },
    ],
  },
  {
    id: 'm-bug-hunt',
    title: 'إصلاح أخطاء حسابية',
    next: 'm-cafe',
    goal: 'يشخّص الطالب خطأين في برامج حسابية ويصلحهما قبل المشروع.',
    steps: [
      { clear_highlights: true },
      { set_editable: true },
      { say: 'قبل الفاتورة الكبيرة، هناك برنامجان يعملان بشكل خاطئ. اقرأ الناتج، وحدد موضع الخلل، ثم أصلحه بيدك.', emotion: 'playful' },
      { start_bug_hunt: { bug_id: 'm-ca1', level: 'easy' } },
      { say: 'أصلحت الخطأ الأول. الخطأ الحسابي قد يعمل بلا رسالة، لذلك نختبر الناتج بدلاً من الاكتفاء بنجاح الترجمة.', emotion: 'proud' },
      { start_bug_hunt: { bug_id: 'm-ca2', level: 'normal' } },
      { say: 'أصبحت جاهزاً للمشروع بعد إصلاح الخطأين. تذكّر أن العملية الصحيحة والنص المطبوع الصحيح يكملان بعضهما.', emotion: 'encouraging' },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'm-cafe',
    title: 'مشروع فاتورة زبونين',
    goal: 'يجمع الطالب الضرب والجمع والخصم في فاتورتين بمدخلات مختلفة.',
    steps: [
      { clear_highlights: true },
      { set_code: { code: cafeStarter, mode: 'instant' } },
      { set_editable: true },
      { show_target: { label: 'مثال الفاتورة النهائية', output: 'الزبون 1: 10\nالزبون 2: 13.5\n' } },
      { say: 'كل زبون يدخل عدد القهوة ثم الكيك ثم العصير ثم قيمة الخصم، والأسعار 2.75 و4.5 و1.5. البرنامج يحسب المجموعين، وبقي أن تطبق الخصم في السطرين.', emotion: 'proud' },
      {
        give_task: {
          text: 'اطبع `total - discount` لكل زبون بدلاً من `total` وحدها. للمثال أدخل `2 1 1 1.5` ثم `1 2 3 2.75` في سطرين، فتكون النتيجتان 10 و13.5.',
          check: {
            type: 'custom_tests',
            tests: [
              {
                input: '2 1 1 1.5\n1 2 3 2.75\n',
                expected: 'الزبون 1: 10\nالزبون 2: 13.5\n',
              },
              {
                input: '0 2 1 1.5\n3 0 2 0\n',
                expected: 'الزبون 1: 9\nالزبون 2: 11.25\n',
                hidden: true,
              },
            ],
          },
          hints: [
            'عدّل سطري الطباعة فقط؛ حساب total قبل الخصم جاهز.',
            'الخصم يُطرح بعلامة `-` من total، ويجب تكرار ذلك للزبون الثاني.',
            'استخدم `total - discount` داخل كل cout؛ القيم العشرية هنا تمثّل نصوصاً نهائية مستقرة مثل 10 و13.5.',
          ],
          on_success: 'm-bonus',
          on_fail: 'm-cafe',
        },
      },
    ],
  },
  {
    id: 'm-bonus',
    title: 'إضافة: تفكيك الرقم',
    next: 'm-reward',
    goal: 'يجمع الطالب بين القسمة الصحيحة والباقي لاستخراج ثلاث خانات.',
    steps: [
      { clear_highlights: true },
      { set_code: { code: digitsStarter, mode: 'instant' } },
      { set_editable: true },
      { add_bonus: { task_id: 'math-digits' } },
      { show_target: { label: 'مثال الإضافة', output: '407 ← 4 0 7\n920 ← 9 2 0\n' } },
      { say: 'إضافة اختيارية لعقل فضولي: فكّك رقماً من ثلاث خانات دون قراءته كنص. القسمة على 100 تعطي المئات، أما `%` فتساعدك على بقية الخانات.', emotion: 'playful' },
      {
        give_task: {
          text: 'احسب `tens` و`ones` من `number` باستعمال `/` و`%`، ثم اختبر 407 و920؛ سيختبر عمرو أيضاً الرقم 105.',
          check: {
            type: 'all',
            conditions: [
              { type: 'code_contains', value: '%' },
              {
                type: 'behaves_like',
                referenceCode: digitsReference,
                tests: [{ input: '407\n' }, { input: '920\n' }, { input: '105\n', hidden: true }],
              },
            ],
          },
          hints: [
            'الآحاد هي باقي قسمة number على 10.',
            'احذف خانة الآحاد أولاً بواسطة `number / 10`، ثم خذ باقي القسمة على 10 للعشرات.',
            'استخدم `int tens = (number / 10) % 10;` و`int ones = number % 10;`.',
          ],
          on_success: 'm-reward',
          on_fail: 'm-bonus',
        },
      },
    ],
  },
  {
    id: 'm-reward',
    title: 'مكافأة: الشرط المخفي',
    goal: 'يرى الطالب مثال if الذي سيقوده إلى التحدي التالي ويُكمل التحدي.',
    steps: [
      { set_editable: false },
      { clear_highlights: true },
      { set_code: { code: hiddenIfCode, mode: 'instant' } },
      { show_target: { label: 'مكافأة if المخفية', output: 'مكافأة سرية: عصير مجاني!\nالفاتورة: 35\n' } },
      { highlight_text: { anchor: 'if', style: 'glow' } },
      { say: 'فتحت لك مكافأة من التحدي القادم: `if` تنفّذ هديتها فقط عندما يكون المجموع 35 أو أكثر. هنا تحقق الشرط، فظهر العصير المجاني!', emotion: 'surprised' },
      { wait_for: { event: 'next' } },
      { clear_highlights: true },
      { celebrate: { level: 'high' } },
      { award_stars: { count: 3 } },
      { mark_concept_learned: { concept_id: 'math-operators' } },
      { mark_concept_learned: { concept_id: 'cafe-invoice' } },
      { say: 'بنيت آلة حاسبة تجمع وتضرب وتخصم، وتفهم ترتيب العمليات والقسمة والباقي. في المرة القادمة ستجعل `if` برنامجك يختار القرار بنفسه.', emotion: 'proud' },
      { wait_for: { event: 'next' } },
      { complete_challenge: true },
    ],
  },
];

export const mathChallenge: Challenge = {
  id: 'math',
  number: 4,
  title: 'الآلة الحاسبة',
  shortTitle: 'العمليات',
  description: 'من جمع أسعار المقهى إلى فاتورة زبونين تُحسب بمدخلات مختلفة.',
  learn: 'ستستعمل + و* والخصم والأقواس والقسمة والباقي لبناء آلة فواتير حقيقية.',
  duration: '٢٢–٣٠ دقيقة',
  icon: 'calculator',
  starterCode: sumStarter,
  scenes,
};
