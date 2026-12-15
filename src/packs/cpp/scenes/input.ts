import type { Challenge, Scene } from '../../../types/scene';

const starterCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string name = "سارة";
    cout << "أهلاً يا " << name << "!" << endl;
    return 0;
}
`;

const cinCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string name;
    cout << "ما اسمك؟" << endl;
    cin >> name;
    cout << "أهلاً يا " << name << "!" << endl;
    return 0;
}
`;

const cinStarter = cinCode.replace(
  '    cin >> name;\n',
  '    // اكتب أمر القراءة هنا\n',
);

const wrongOrderCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string name;
    cout << "أهلاً يا " << name << "!" << endl;
    cout << "ما اسمك؟" << endl;
    cin >> name;
    return 0;
}
`;

const twoBoxesCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string name;
    int age;
    cout << "ما اسمك؟" << endl;
    cin >> name;
    cout << "كم عمرك؟" << endl;
    cin >> age;
    cout << "أهلاً يا " << name << "، عمرك " << age << " سنة!" << endl;
    return 0;
}
`;

const fullNameStarter = twoBoxesCode.replace('ما اسمك؟', 'ما اسمك الكامل؟');

const projectStarter = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string name;
    int age;
    // اسأل عن الاسم واقرأه
    // اسأل عن العمر واقرأه
    // اطبع البطاقة هنا
    return 0;
}
`;

const swapStarter = `#include <iostream>
#include <string>
#include <utility>
using namespace std;

int main() {
    string first;
    string second;
    cout << "الاسم الأول؟" << endl;
    cin >> first;
    cout << "الاسم الثاني؟" << endl;
    cin >> second;
    // بدّل القيمتين هنا
    cout << "الأول: " << first << endl;
    cout << "الثاني: " << second << endl;
    return 0;
}
`;

const sumStarter = `#include <iostream>
#include <string>
using namespace std;

int main() {
    int first;
    int second;
    cout << "الرقم الأول؟" << endl;
    cin >> first;
    cout << "الرقم الثاني؟" << endl;
    cin >> second;
    // اطبع المجموع هنا
    return 0;
}
`;

const runSuccessfully = { type: 'ran_without_error' } as const;
const nameOutput = 'ما اسمك؟\nأهلاً يا سارة!\n';
const cardOutput = 'ما اسمك؟\nكم عمرك؟\nأهلاً يا سارة، عمرك 14 سنة!\n';
const nameOrderPattern = 'cout\\s*<<\\s*"ما اسمك؟"[\\s\\S]*?cin\\s*>>\\s*name\\s*;[\\s\\S]*?cout\\s*<<\\s*"أهلاً يا "\\s*<<\\s*name';
const nameThenAgePattern = 'cin\\s*>>\\s*name\\s*;[\\s\\S]*?cin\\s*>>\\s*age\\s*;';

const scenes: Scene[] = [
  {
    id: 'welcome',
    title: 'بطاقة لكل شخص',
    next: 'i-arrow',
    steps: [
      { set_code: { code: starterCode, mode: 'instant' } },
      { set_editable: false },
      { highlight_text: { anchor: '"سارة"' } },
      { say: 'هذه البطاقة تنادي «سارة» مهما كان مستخدمها. سنحوّلها إلى برنامج يسأل ويستمع، ثم نختبره مع شخصين مختلفين ليعمل لأي شخص.', emotion: 'welcome' },
      { quick_check: { question_id: 'i-origin' } },
      { wait_for: { event: 'next' } },
      { clear_highlights: true },
      { set_editable: true },
    ],
  },
  {
    id: 'i-arrow',
    title: 'السهم الذي يملأ الصندوق',
    next: 'i-cin-task',
    steps: [
      { set_code: { code: cinCode, mode: 'instant' } },
      { set_editable: false },
      { highlight_text: { anchor: 'cin >> name' } },
      { say: '`cin` أداة القراءة، و`name` الصندوق الذي سيحفظ الكلمة. مع `cout` تدفع `<<` القيمة إلى الشاشة، أما `>>` هنا فتنقل المدخل من `cin` إلى `name`.', emotion: 'thinking' },
      { quick_check: { question_id: 'i-arrow' } },
      { wait_for: { event: 'next' } },
      { set_editable: true },
    ],
  },
  {
    id: 'i-cin-task',
    title: 'اكتب أمر الاستماع',
    next: 'i-order',
    steps: [
      { set_code: { code: cinStarter, mode: 'instant' } },
      { set_editable: true },
      { highlight_text: { anchor: 'اكتب أمر القراءة هنا' } },
      { say: 'احذف التعليق المضاء واكتب `cin >> name;` مكانه، ثم شغّل وأدخل «سارة». تذكّر أن السهمين يتجهان من `cin` إلى `name`.', emotion: 'encouraging' },
      { clear_highlights: true },
      {
        wait_for: {
          event: 'run',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'code_matches_regex', pattern: '\\bcin\\s*>>\\s*name\\s*;' },
              { type: 'output_equals_trim_end', value: nameOutput },
            ],
          },
          on_success: 'i-order',
          hint_after_sec: 35,
          hints: [
            'اكتب الأمر بين سؤال الاسم وسطر الترحيب.',
            'الصيغة المطلوبة هي `cin >> name;` مع فاصلة منقوطة في النهاية.',
          ],
        },
      },
    ],
  },
  {
    id: 'i-order',
    title: 'اسأل ثم استمع ثم استخدم',
    next: 'i-two-boxes',
    steps: [
      { set_code: { code: wrongOrderCode, mode: 'instant' } },
      { set_editable: false },
      { say: 'هذا البرنامج يطبع البطاقة قبل أن يقرأ الاسم. سنرى الناتج، ثم نضع السؤال والاستماع والاستخدام بترتيبه.', emotion: 'thinking' },
      { wait_for: { event: 'next' } },
      { run: { auto_input: 'سارة\n' } },
      {
        wait_for: {
          event: 'program_input_finished',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'output_equals_trim_end', value: 'أهلاً يا !\nما اسمك؟\n' },
            ],
          },
          hints: ['انتظر نتيجة التجربة؛ البرنامج يستخدم الاسم قبل قراءته.'],
        },
      },
      { say: 'ظهر الاسم فارغاً لأن `name` استُخدم قبل أن يصله المدخل. رتّب الأسطر الآن: اسأل، ثم `cin >> name;`، ثم اطبع البطاقة.', emotion: 'encouraging' },
      { quick_check: { question_id: 'i-order' } },
      { set_editable: true },
      {
        wait_for: {
          event: 'run',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'code_matches_regex', pattern: nameOrderPattern },
              { type: 'output_equals_trim_end', value: nameOutput },
            ],
          },
          on_success: 'i-two-boxes',
          hint_after_sec: 40,
          hints: [
            'ابدأ بسطر `cout` الذي يسأل عن الاسم.',
            'ضع `cin >> name;` بعد السؤال مباشرة، واجعل سطر الترحيب بعده.',
            'الترتيب المطلوب: `ما اسمك؟` ثم قراءة `name` ثم طباعة `أهلاً يا ...`.',
          ],
        },
      },
    ],
  },
  {
    id: 'i-two-boxes',
    title: 'صندوقان وإدخالان',
    next: 'i-double',
    steps: [
      { set_code: { code: twoBoxesCode, mode: 'instant' } },
      { set_editable: false },
      { highlight_text: { anchor: 'int age' } },
      { say: '`string` يحفظ الاسم و`int` يحفظ العمر الصحيح، ولكل صندوق أمر `cin` خاص به. سنرسل «سارة» ثم «14» لنرى الإدخالين معاً.', emotion: 'happy' },
      { quick_check: { question_id: 'i-age-type' } },
      { wait_for: { event: 'next' } },
      { run: { auto_input: 'سارة\n14\n' } },
      {
        wait_for: {
          event: 'program_input_finished',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'code_matches_regex', pattern: nameThenAgePattern },
              { type: 'output_equals_trim_end', value: cardOutput },
            ],
          },
          hints: ['سيصل الاسم أولاً ثم العمر؛ راقب أمرَي `cin` والناتج.'],
        },
      },
      { say: 'سأل البرنامج واستمع مرتين، ثم استخدم القيمتين في بطاقة واحدة. ترتيب المدخلات يطابق ترتيب أوامر القراءة.', emotion: 'proud' },
      { quick_check: { question_id: 'i-ask-listen-use' } },
      { wait_for: { event: 'next' } },
      { set_editable: true },
    ],
  },
  {
    id: 'i-double',
    title: 'مفاجأة الرقم الكسري',
    next: 'i-getline',
    steps: [
      { set_code: { code: twoBoxesCode, mode: 'instant' } },
      { set_editable: false },
      { say: 'سنرسل `7.9` إلى صندوق العمر `int` ونراقب ما يحتفظ به. لا نحتاج إلى تخمين الناتج؛ التجربة ستخبرنا.', emotion: 'surprised' },
      { wait_for: { event: 'next' } },
      { run: { auto_input: 'سارة\n7.9\n' } },
      {
        wait_for: {
          event: 'program_input_finished',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'output_equals_trim_end', value: 'ما اسمك؟\nكم عمرك؟\nأهلاً يا سارة، عمرك 7 سنة!\n' },
            ],
          },
          hints: ['راقب الرقم الذي ظهر بعد عبارة «عمرك».'],
        },
      },
      { say: 'احتفظ `int` بالجزء الصحيح `7`، لذلك سنغيّر نوع الصندوق إلى `double` ليحفظ الكسر. غيّر `int age;` إلى `double age;` ثم شغّل بالمدخلين نفسيهما.', emotion: 'encouraging' },
      { set_editable: true },
      { highlight_text: { anchor: 'int age' } },
      {
        wait_for: {
          event: 'run',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'code_matches_regex', pattern: '\\bdouble\\s+age\\s*;' },
              { type: 'output_equals_trim_end', value: 'ما اسمك؟\nكم عمرك؟\nأهلاً يا سارة، عمرك 7.9 سنة!\n' },
            ],
          },
          on_success: 'i-getline',
          hint_after_sec: 35,
          hints: [
            'التغيير الوحيد المطلوب في سطر تعريف `age`.',
            'استبدل `int age;` بـ `double age;` وأدخل `سارة` ثم `7.9`.',
          ],
        },
      },
    ],
  },
  {
    id: 'i-getline',
    title: 'الاسم الكامل بمسافاته',
    next: 'i-bug-hunt',
    steps: [
      { set_code: { code: fullNameStarter, mode: 'instant' } },
      { set_editable: false },
      {
        ask_choice: {
          question: 'هل نجعل البطاقة تقرأ الاسم الكامل بمسافاته؟ يمكنك تجاوز هذه الجولة.',
          options: [
            { id: 'try', label: 'لنجرّب getline' },
            { id: 'skip', label: 'أكمل الآن', next: 'i-bug-hunt' },
          ],
        },
      },
      { say: 'يتوقف `cin >> name` عند أول مسافة؛ استبدله بـ `getline(cin, name);` ثم أدخل «سارة أحمد» و«14».', emotion: 'encouraging' },
      { quick_check: { question_id: 'i-getline' } },
      { set_editable: true },
      { highlight_text: { anchor: 'cin >> name' } },
      {
        wait_for: {
          event: 'run',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'code_matches_regex', pattern: '\\bgetline\\s*\\(\\s*cin\\s*,\\s*name\\s*\\)\\s*;' },
              { type: 'output_equals_trim_end', value: 'ما اسمك الكامل؟\nكم عمرك؟\nأهلاً يا سارة أحمد، عمرك 14 سنة!\n' },
            ],
          },
          on_success: 'i-bug-hunt',
          hint_after_sec: 40,
          hints: [
            'غيّر سطر قراءة الاسم فقط، واترك قراءة العمر كما هي.',
            'اكتب `getline(cin, name);` لأنها تقرأ السطر كاملاً بما فيه المسافات.',
          ],
        },
      },
    ],
  },
  {
    id: 'i-bug-hunt',
    title: 'إصلاح خطأ في الإدخال',
    next: 'i-card-project',
    steps: [
      { start_bug_hunt: { bug_id: 'i-cb1', level: 'normal' } },
      { celebrate: { level: 'small' } },
      { say: 'وجدت الخلل وجعلت البرنامج يستمع كما ينبغي. قراءة الكود وتتبّع اتجاه القيمة يكشفان كثيراً من الأخطاء.', emotion: 'proud' },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'i-card-project',
    title: 'مشروع: بطاقة تعمل لأي شخص',
    next: 'i-swap',
    checkpoint: true,
    goal: 'يبني الطالب بطاقة تسأل عن الاسم والعمر وتجتاز مدخلين مختلفين من دون نتائج ثابتة.',
    steps: [
      { snapshot: { id: 'i-before-card' } },
      { set_code: { code: projectStarter, mode: 'instant' } },
      { set_editable: true },
      { clear_highlights: true },
      { say: 'اكتب السؤالين `ما اسمك؟` و`كم عمرك؟` مع `endl`، واقرأ الاسم ثم العمر. اطبع أخيراً `أهلاً يا ` ثم الاسم ثم `، عمرك ` ثم العمر ثم ` سنة!`؛ سأختبر البطاقة بشخصين.', emotion: 'encouraging' },
      {
        wait_for: {
          event: 'run',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              {
                type: 'code_matches_regex',
                pattern: 'cout\\s*<<\\s*"ما اسمك؟"[\\s\\S]*?cin\\s*>>\\s*name\\s*;[\\s\\S]*?cout\\s*<<\\s*"كم عمرك؟"[\\s\\S]*?cin\\s*>>\\s*age\\s*;[\\s\\S]*?cout\\s*<<\\s*"أهلاً يا "\\s*<<\\s*name',
              },
              {
                type: 'behaves_like',
                referenceCode: twoBoxesCode,
                inputRules: { minTokens: 2, positiveTokens: [1] },
                tests: [
                  { input: 'سارة\n14\n' },
                  { input: 'ليان\n10\n', hidden: true },
                ],
              },
            ],
          },
          on_success: 'i-swap',
          hint_after_sec: 45,
          hints: [
            'استبدل التعليقات بثلاث مجموعات مرتبة: سؤال وقراءة الاسم، ثم سؤال وقراءة العمر، ثم الطباعة.',
            'استخدم `cin >> name;` و`cin >> age;`، واجعل لكل سؤال `cout` مستقلاً مع `endl`.',
            'سطر البطاقة هو `cout << "أهلاً يا " << name << "، عمرك " << age << " سنة!" << endl;`.',
          ],
        },
      },
    ],
  },
  {
    id: 'i-swap',
    title: 'مكافأة: تبديل الاسمين',
    next: 'i-sum',
    steps: [
      { set_code: { code: swapStarter, mode: 'instant' } },
      { set_editable: true },
      { say: 'مكافأة: استخدم `swap(first, second);` بعد قراءة الاسمين وقبل طباعتهما. سأجرّب زوجين مختلفين لأتأكد أن التبديل يعمل فعلاً.', emotion: 'playful' },
      {
        wait_for: {
          event: 'run',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              {
                type: 'code_matches_regex',
                pattern: 'cin\\s*>>\\s*second\\s*;[\\s\\S]*?swap\\s*\\(\\s*first\\s*,\\s*second\\s*\\)\\s*;[\\s\\S]*?cout\\s*<<\\s*"الأول: "',
              },
              {
                type: 'custom_tests',
                tests: [
                  {
                    input: 'سارة\nليان\n',
                    expected: 'الاسم الأول؟\nالاسم الثاني؟\nالأول: ليان\nالثاني: سارة\n',
                  },
                  {
                    input: 'عمر\nآدم\n',
                    expected: 'الاسم الأول؟\nالاسم الثاني؟\nالأول: آدم\nالثاني: عمر\n',
                    hidden: true,
                  },
                ],
              },
            ],
          },
          on_success: 'i-sum',
          hint_after_sec: 40,
          hints: [
            'ضع أمر التبديل مكان التعليق، قبل أول سطر يطبع «الأول».',
            'اكتب `swap(first, second);` ثم شغّل وأدخل اسمين مختلفين.',
          ],
        },
      },
    ],
  },
  {
    id: 'i-sum',
    title: 'مكافأة أخيرة: جمع رقمين',
    steps: [
      { set_code: { code: sumStarter, mode: 'instant' } },
      { set_editable: true },
      { say: 'المكافأة الأخيرة: اطبع `المجموع: ` ثم `first + second` مع `endl`. اجعل السطر بعد قراءة الرقمين، وسأختبر مجموعين مختلفين.', emotion: 'playful' },
      {
        wait_for: {
          event: 'run',
          check: {
            type: 'all',
            conditions: [
              runSuccessfully,
              { type: 'code_matches_regex', pattern: 'cout\\s*<<\\s*"المجموع: "[^;]*\\+[^;]*<<\\s*endl\\s*;' },
              {
                type: 'custom_tests',
                tests: [
                  {
                    input: '2\n3\n',
                    expected: 'الرقم الأول؟\nالرقم الثاني؟\nالمجموع: 5\n',
                  },
                  {
                    input: '10\n7\n',
                    expected: 'الرقم الأول؟\nالرقم الثاني؟\nالمجموع: 17\n',
                    hidden: true,
                  },
                ],
              },
            ],
          },
          hint_after_sec: 40,
          hints: [
            'ابدأ سطر الطباعة بـ `cout << "المجموع: "`.',
            'اكتب `cout << "المجموع: " << first + second << endl;` مكان التعليق.',
          ],
        },
      },
      { clear_highlights: true },
      { celebrate: { level: 'high' } },
      { award_stars: { count: 3 } },
      { mark_concept_learned: { concept_id: 'cin-input' } },
      { mark_concept_learned: { concept_id: 'input-project' } },
      { say: 'صنعت برنامجاً يسأل ويستمع ويستخدم الإجابات، واختبرته بأكثر من شخص ومجموع. صار الصندوق يسمع فعلاً!', emotion: 'proud' },
      { wait_for: { event: 'next' } },
      { complete_challenge: true },
    ],
  },
];

export const inputChallenge: Challenge = {
  id: 'input',
  number: 3,
  title: 'الصندوق الذي يسمع',
  shortTitle: 'الإدخال',
  description: 'حوّل بطاقة باسم ثابت إلى برنامج يسأل ويستمع ويعمل لأي شخص.',
  learn: 'ستستخدم cin وgetline وأنواع البيانات، ثم تبني بطاقة وتختبرها بمدخلات مختلفة.',
  duration: '٢٠–٢٨ دقيقة',
  icon: 'messages',
  starterCode,
  scenes,
};
