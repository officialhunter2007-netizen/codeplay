import type { Challenge, CheckCondition, Scene } from '../../../types/scene';

const starterCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    cout << "ليان" << endl;
    cout << "ليان" << endl;
    cout << "ليان" << endl;
    return 0;
}
`;

const levelCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    int level = 7;
    cout << "المستوى: " << level << endl;
    return 0;
}
`;

const quotesCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string name = "سالم";
    cout << "name" << endl;
    cout << name << endl;
    return 0;
}
`;

const assignmentCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    int score = 4;
    score = 10;
    cout << score << endl;
    return 0;
}
`;

const typesCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    int x = 7.9;
    double price = 7.9;
    string unit = "جوهرة";
    cout << "int: " << x << endl;
    cout << "double: " << price << endl;
    cout << "string: " << unit << endl;
    return 0;
}
`;

const outputCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string player = "ليان";
    int level = 9;
    double points = 18.5;
    cout << "اللاعب: " << player << endl;
    cout << "المستوى: " << level << endl;
    // اطبع النقاط هنا
    return 0;
}
`;

const projectCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string player = "ليان";
    int level = 9;
    double points = 18.5;
    string rank = "ذهبي";
    cout << "بطاقة اللاعب" << endl;
    cout << "الاسم: " << player << endl;
    cout << "المستوى: " << level << endl;
    // أكمل سطر النقاط وسطر الرتبة
    return 0;
}
`;

const swapCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    int a = 3;
    int b = 8;
    // أنشئ temp واستخدمه لتبديل القيمتين
    cout << "a = " << a << endl;
    cout << "b = " << b << endl;
    return 0;
}
`;

const inputCode = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string player = "ضيف";
    cout << "اكتب اسمك: ";
    // اقرأ الاسم في player باستخدام cin
    cout << "أهلاً يا " << player << "!" << endl;
    return 0;
}
`;

const runSuccessfully = { type: 'ran_without_error' } as const;
const checkedRun = (...conditions: CheckCondition[]): CheckCondition => ({
  type: 'all',
  conditions: [runSuccessfully, ...conditions],
});

const scenes: Scene[] = [
  {
    id: 'welcome',
    title: 'الصناديق التي تتذكّر',
    next: 'v-name',
    steps: [
      { set_editable: false },
      { show_target: { output: 'ليان\nليان\nليان', label: 'الهدف: اسم واحد في ثلاثة أسطر' } },
      { set_code: { code: starterCode, mode: 'instant' } },
      { say: 'اليوم سنصنع صناديق تتذكّر القيم، ونسمّيها المتغيرات.', emotion: 'welcome' },
      { say: 'سنحوّل هذا الاسم المكرر إلى صندوق واحد، ثم نبني بطاقة لاعب كاملة.', emotion: 'happy' },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'v-name',
    title: 'صندوق واحد بدل التكرار',
    goal: 'يستبدل الطالب النصوص المكررة بمتغير string واحد.',
    misconceptions: ['repeated_literals', 'variable_without_declaration'],
    steps: [
      { clear_highlights: true },
      { highlight_text: { anchor: 'ليان', line: 6 } },
      { say: 'تغيير الاسم هنا يتطلب تعديل ثلاثة مواضع، وقد ننسى أحدها.', emotion: 'thinking' },
      { say: 'الحل أن نحفظ الاسم في `string name` ثم نطبع `name` بلا تنصيص.', emotion: 'happy' },
      { annotate: { range: { line: 6, from: 5, to: 25 }, label: 'أضف string name قبل هذا السطر' } },
      { set_editable: true },
      {
        give_task: {
          text: 'أنشئ `string name = "ليان";` واستبدل النص في أوامر الطباعة الثلاثة بالمتغير `name`.',
          check: checkedRun(
            { type: 'code_matches_regex', pattern: '\\bstring\\s+name\\s*=\\s*"ليان"\\s*;' },
            { type: 'code_matches_regex', pattern: '(?:cout\\s*<<\\s*name\\s*<<\\s*endl\\s*;[\\s\\S]*){3}' },
            { type: 'code_not_contains', value: 'cout << "ليان"' },
            { type: 'output_equals_trim_end', value: 'ليان\nليان\nليان' },
          ),
          hints: [
            'اكتب قبل أول `cout` السطر `string name = "ليان";`.',
            'في كل سطر طباعة، احذف `"ليان"` واكتب `name` مكانها.',
            'يجب أن تجد ثلاثة أسطر بهذا الشكل: `cout << name << endl;`.',
          ],
          on_success: 'v-parts',
          on_fail: 'v-name',
        },
      },
    ],
  },
  {
    id: 'v-parts',
    title: 'تشريح متغير وتغيير قيمته',
    goal: 'يميز الطالب أجزاء التصريح ثم يغيّر قيمة level.',
    checkpoint: true,
    steps: [
      { celebrate: { level: 'small' } },
      { mark_concept_learned: { concept_id: 'variables-declaration' } },
      { clear_highlights: true },
      { set_code: { code: levelCode, mode: 'instant' } },
      { set_editable: false },
      { show_variables: { vars: [{ name: 'level', value: '7' }] } },
      { highlight_text: { anchor: 'int', line: 6 } },
      { say: 'في `int level = 7;` النوع `int` يعني عدداً صحيحاً.', emotion: 'happy' },
      { wait_for: { event: 'next' } },
      { highlight_text: { anchor: 'level', line: 6 } },
      { say: 'و`level` هو اسم الصندوق الذي سنستخدمه لاسترجاع القيمة.' },
      { wait_for: { event: 'next' } },
      { highlight_text: { anchor: '=', line: 6 } },
      { say: 'العلامة `=` تضع القيمة في الصندوق، وليست سؤالاً عن التساوي.' },
      { wait_for: { event: 'next' } },
      { highlight_text: { anchor: '7', line: 6 } },
      { say: 'والعدد `7` هو القيمة الأولى، أما `;` فتنهي أمر التصريح.' },
      { wait_for: { event: 'next' } },
      { clear_highlights: true },
      { quick_check: { question_id: 'v-parts' } },
      { quick_check: { question_id: 'v-where-name' } },
      { show_target: { output: 'المستوى: 9', label: 'الهدف بعد تغيير القيمة' } },
      { set_editable: true },
      {
        give_task: {
          text: 'غيّر قيمة `level` من `7` إلى `9` مع إبقاء نوعها واسمها، ثم شغّل.',
          check: checkedRun(
            { type: 'code_matches_regex', pattern: '\\bint\\s+level\\s*=\\s*9\\s*;' },
            { type: 'output_equals_trim_end', value: 'المستوى: 9' },
          ),
          hints: [
            'ابحث عن السطر `int level = 7;`.',
            'غيّر الرقم فقط ليصير `int level = 9;`.',
            'أبقِ `<< level` في سطر الطباعة، ثم اضغط تشغيل.',
          ],
          on_success: 'v-quotes',
          on_fail: 'v-parts',
        },
      },
    ],
  },
  {
    id: 'v-quotes',
    title: 'الاسم أم كلمة name؟',
    next: 'v-types',
    goal: 'يفرق الطالب بين النص والمتغير، ويكتشف أن الإسناد يستبدل القيمة.',
    steps: [
      { clear_highlights: true },
      { set_code: { code: quotesCode, mode: 'instant' } },
      { set_editable: false },
      { unblur: { target: 'output' } },
      { highlight_text: { anchor: '"name"', line: 7 } },
      { say: 'النص `"name"` يطبع حروف كلمة name، أما `name` بلا تنصيص فيطبع القيمة المحفوظة.', emotion: 'thinking' },
      { show_variables: { vars: [{ name: 'name', value: 'سالم' }] } },
      { quick_check: { question_id: 'v-quotes' } },
      {
        ask_choice: {
          question: 'ما الناتج المتوقع من سطري الطباعة؟',
          options: [
            { id: 'both-literal', label: 'name ثم name' },
            { id: 'literal-value', label: 'name ثم سالم' },
            { id: 'both-value', label: 'سالم ثم سالم' },
          ],
        },
      },
      {
        wait_for: {
          event: 'run',
          check: checkedRun(
            { type: 'code_contains', value: 'cout << "name" << endl;' },
            { type: 'code_contains', value: 'cout << name << endl;' },
            { type: 'output_equals_trim_end', value: 'name\nسالم' },
          ),
          on_fail: 'v-quotes',
          hint_after_sec: 30,
          hints: ['شغّل الكود كما هو، وقارن السطرين في الناتج.'],
        },
      },
      { highlight_output: true },
      { say: 'علامتا التنصيص تصنعان نصاً ثابتاً، وإزالتهما تطلب قيمة المتغير.', emotion: 'proud' },
      { wait_for: { event: 'next' } },
      { clear_highlights: true },
      { set_code: { code: assignmentCode, mode: 'instant' } },
      { highlight_text: { anchor: 'score = 10;', line: 7 } },
      { say: 'الأمر `score = 10;` يستبدل القيمة القديمة، ولا يجمع 10 مع 4.', emotion: 'surprised' },
      { show_variables: { vars: [{ name: 'score', value: '4 ← 10' }] } },
      {
        ask_choice: {
          question: 'بعد الإسنادين، ما قيمة score؟',
          options: [
            { id: 'four', label: '4' },
            { id: 'fourteen', label: '14' },
            { id: 'ten', label: '10' },
          ],
        },
      },
      {
        wait_for: {
          event: 'run',
          check: checkedRun(
            { type: 'code_matches_regex', pattern: '\\bscore\\s*=\\s*10\\s*;' },
            { type: 'output_equals_trim_end', value: '10' },
          ),
          on_fail: 'v-quotes',
          hint_after_sec: 30,
          hints: ['شغّل البرنامج، وسترى القيمة الأخيرة فقط.'],
        },
      },
      { quick_check: { question_id: 'v-assign' } },
      { mark_concept_learned: { concept_id: 'variables-assignment' } },
      { say: 'الصندوق يحتفظ بقيمة واحدة الآن؛ الإسناد الجديد يمحو سابقه.', emotion: 'proud' },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'v-types',
    title: 'لكل قيمة نوع يناسبها',
    goal: 'يميز الطالب int وdouble وstring ويلاحظ تحويل 7.9 إلى 7.',
    steps: [
      { clear_highlights: true },
      { set_code: { code: typesCode, mode: 'instant' } },
      { set_editable: false },
      { unblur: { target: 'output' } },
      { say: 'استخدم `int` للصحيح و`double` للعشري و`string` للنص.', emotion: 'happy' },
      { highlight_text: { anchor: 'int x = 7.9;', line: 6 } },
      { say: 'الصندوق `int` لا يحفظ جزءاً عشرياً، لذلك يحتفظ `x` بالعدد 7 فقط.', emotion: 'surprised' },
      { quick_check: { question_id: 'v-type-price' } },
      {
        ask_choice: {
          question: 'ماذا سيطبع `cout << x`؟',
          options: [
            { id: 'seven', label: '7' },
            { id: 'decimal', label: '7.9' },
            { id: 'eight', label: '8' },
          ],
        },
      },
      {
        wait_for: {
          event: 'run',
          check: checkedRun(
            { type: 'code_matches_regex', pattern: '\\bint\\s+x\\s*=\\s*7\\.9\\s*;' },
            { type: 'code_contains', value: 'double price = 7.9;' },
            { type: 'code_contains', value: 'string unit = "جوهرة";' },
            { type: 'output_contains_all', values: ['int: 7', 'double: 7.9', 'string: جوهرة'] },
          ),
          on_success: 'v-output',
          on_fail: 'v-types',
          hint_after_sec: 30,
          hints: ['شغّل الكود وقارن قيمة x مع price.'],
        },
      },
    ],
  },
  {
    id: 'v-output',
    title: 'وصّل النص بالصناديق',
    goal: 'يطبع الطالب نصاً ومتغيراً في أمر cout واحد.',
    steps: [
      { celebrate: { level: 'small' } },
      { mark_concept_learned: { concept_id: 'variables-types' } },
      { clear_highlights: true },
      { set_code: { code: outputCode, mode: 'instant' } },
      { unblur: { target: 'output' } },
      { highlight_text: { anchor: '<<', line: 9 } },
      { say: 'تصل `<<` بين أجزاء الجملة: نص ثم متغير ثم `endl`.', emotion: 'happy' },
      { quick_check: { question_id: 'v-name-rules' } },
      { quick_check: { question_id: 'v-case' } },
      { show_target: { output: 'اللاعب: ليان\nالمستوى: 9\nالنقاط: 18.5', label: 'هدف جمع النص والمتغيرات' } },
      { set_editable: true },
      {
        give_task: {
          text: 'أضف سطراً يطبع `النقاط: 18.5` باستخدام النص والمتغير `points` معاً.',
          check: checkedRun(
            { type: 'code_matches_regex', pattern: 'cout\\s*<<\\s*"النقاط: "\\s*<<\\s*points\\s*<<\\s*endl\\s*;' },
            { type: 'output_equals_trim_end', value: 'اللاعب: ليان\nالمستوى: 9\nالنقاط: 18.5' },
          ),
          hints: [
            'ابدأ سطراً جديداً بـ`cout` مكان تعليق النقاط.',
            'اكتب النص أولاً ثم المتغير: `cout << "النقاط: " << points`.',
            'أكمل السطر بـ`<< endl;` ليطابق الشكل `cout << "النقاط: " << points << endl;`.',
          ],
          on_success: 'v-bugs',
          on_fail: 'v-output',
        },
      },
    ],
  },
  {
    id: 'v-bugs',
    title: 'إصلاح خطأ في المتغيرات',
    next: 'v-project',
    goal: 'يشخّص الطالب خطأ متعلقاً بالمتغيرات ويصلحه.',
    steps: [
      { clear_highlights: true },
      { set_editable: false },
      { say: 'سنتدرب على خطأ صغير؛ اكتب رقم السطر الذي يحتاج إصلاحاً ثم أصلحه.', emotion: 'playful' },
      { start_bug_hunt: { bug_id: 'v-bh1', level: 'easy' } },
      { celebrate: { level: 'small' } },
      { mark_concept_learned: { concept_id: 'variables-debugging' } },
      { say: 'أحسنت؛ قرأت الكود وتتبّعت القيمة بدل تخمين الإصلاح.', emotion: 'proud' },
      { wait_for: { event: 'next' } },
    ],
  },
  {
    id: 'v-project',
    title: 'مشروع: بطاقة اللاعب',
    checkpoint: true,
    goal: 'يستخدم الطالب أربعة متغيرات لبناء بطاقة لاعب مطابقة للهدف.',
    allowed_tools: ['say', 'show_target', 'highlight_text'],
    steps: [
      { clear_highlights: true },
      { set_code: { code: projectCode, mode: 'instant' } },
      { unblur: { target: 'output' } },
      { show_variables: { vars: [
        { name: 'player', value: 'ليان' },
        { name: 'level', value: '9' },
        { name: 'points', value: '18.5' },
        { name: 'rank', value: 'ذهبي' },
      ] } },
      { show_target: {
        output: 'بطاقة اللاعب\nالاسم: ليان\nالمستوى: 9\nالنقاط: 18.5\nالرتبة: ذهبي',
        label: 'بطاقة اللاعب المطلوبة',
      } },
      { say: 'عندك أربعة صناديق: `player` و`level` و`points` و`rank`.', emotion: 'happy' },
      { set_editable: true },
      {
        give_task: {
          text: 'أكمل سطر النقاط وسطر الرتبة باستخدام المتغيرات، واجعل البطاقة تطابق الهدف.',
          check: checkedRun(
            { type: 'code_matches_regex', pattern: '\\bstring\\s+player\\s*=\\s*"ليان"\\s*;' },
            { type: 'code_matches_regex', pattern: '\\bint\\s+level\\s*=\\s*9\\s*;' },
            { type: 'code_matches_regex', pattern: '\\bdouble\\s+points\\s*=\\s*18\\.5\\s*;' },
            { type: 'code_matches_regex', pattern: '\\bstring\\s+rank\\s*=\\s*"ذهبي"\\s*;' },
            { type: 'code_matches_regex', pattern: 'cout\\s*<<\\s*"النقاط: "\\s*<<\\s*points\\s*<<\\s*endl\\s*;' },
            { type: 'code_matches_regex', pattern: 'cout\\s*<<\\s*"الرتبة: "\\s*<<\\s*rank\\s*<<\\s*endl\\s*;' },
            { type: 'output_equals_trim_end', value: 'بطاقة اللاعب\nالاسم: ليان\nالمستوى: 9\nالنقاط: 18.5\nالرتبة: ذهبي' },
          ),
          hints: [
            'أبقِ المتغيرات الأربعة، وأضف أمرين فقط بعد سطر المستوى.',
            'استخدم `points` في سطر النقاط و`rank` في سطر الرتبة بلا تنصيص حولهما.',
            'السطران هما `cout << "النقاط: " << points << endl;` ثم `cout << "الرتبة: " << rank << endl;`.',
          ],
          on_success: 'v-swap',
          on_fail: 'v-project',
        },
      },
    ],
  },
  {
    id: 'v-swap',
    title: 'مكافأة: تبديل الصندوقين',
    next: 'v-input',
    goal: 'يبدّل الطالب قيمتي متغيرين باستخدام temp دون فقدان قيمة.',
    steps: [
      { celebrate: { level: 'medium' } },
      { mark_concept_learned: { concept_id: 'variables-player-card' } },
      { mark_concept_learned: { concept_id: 'variables-output' } },
      { clear_highlights: true },
      { say: 'اكتملت بطاقتك بأربعة متغيرات؛ بقيت مكافأة قصيرة للمحترفين.', emotion: 'proud' },
      { wait_for: { event: 'next' } },
      { set_code: { code: swapCode, mode: 'instant' } },
      { show_variables: { vars: [{ name: 'a', value: '3' }, { name: 'b', value: '8' }, { name: 'temp', value: 'فارغ' }] } },
      { say: 'إذا كتبت `a = b` أولاً ضاعت قيمة `a`، لذلك سنحفظها مؤقتاً في `temp`.', emotion: 'thinking' },
      { show_target: { output: 'a = 8\nb = 3', label: 'الهدف بعد التبديل' } },
      { set_editable: true },
      {
        give_task: {
          text: 'أنشئ `temp` واستخدمه لتصير `a = 8` و`b = 3` دون كتابة القيم مباشرة في الإسناد.',
          check: checkedRun(
            { type: 'code_matches_regex', pattern: '\\bint\\s+temp\\s*=\\s*a\\s*;[\\s\\S]*?\\ba\\s*=\\s*b\\s*;[\\s\\S]*?\\bb\\s*=\\s*temp\\s*;' },
            { type: 'not', condition: { type: 'code_matches_regex', pattern: '^\\s*(?:a|b)\\s*=\\s*\\d+\\s*;', flags: 'm' } },
            { type: 'output_equals_trim_end', value: 'a = 8\nb = 3' },
          ),
          hints: [
            'احفظ قيمة `a` أولاً بالسطر `int temp = a;`.',
            'بعد الحفظ اكتب `a = b;`، ولا تقلق على القيمة القديمة.',
            'أخيراً أعد القيمة المحفوظة بالسطر `b = temp;` ثم شغّل.',
          ],
          on_success: 'v-input',
          on_fail: 'v-swap',
        },
      },
    ],
  },
  {
    id: 'v-input',
    title: 'مكافأة مخفية: صندوق يقرأ',
    goal: 'يستخدم الطالب cin لملء متغير من الإدخال.',
    steps: [
      { celebrate: { level: 'small' } },
      { mark_concept_learned: { concept_id: 'variables-swap' } },
      { clear_highlights: true },
      { set_code: { code: inputCode, mode: 'instant' } },
      { blur: { target: 'output' } },
      { say: 'المكافأة الأخيرة مخفية: `cin >> player;` تملأ الصندوق من لوحة المفاتيح.', emotion: 'playful' },
      { say: 'اكتب اسماً في خانة الإدخال قبل التشغيل، وسنكشف الناتج بعد نجاحك.', emotion: 'encouraging' },
      { set_editable: true },
      { spotlight: 'input_field' },
      {
        give_task: {
          text: 'ضع `cin >> player;` مكان التعليق، وأدخل اسماً واحداً ثم شغّل.',
          check: checkedRun(
            { type: 'code_matches_regex', pattern: '\\bcin\\s*>>\\s*player\\s*;' },
            { type: 'input_count', count: 1 },
            { type: 'output_matches_regex', pattern: 'أهلاً يا [^\\s]+!' },
            { type: 'not', condition: { type: 'output_contains', value: 'أهلاً يا ضيف!' } },
          ),
          hints: [
            'ستجد خانة الإدخال قرب لوحة الناتج؛ اكتب فيها اسماً بلا مسافات.',
            'استبدل التعليق بالسطر `cin >> player;` وأبقِ علامتي `>>` بهذا الاتجاه.',
            'الشكل الكامل هو `cin >> player;` ثم أدخل اسماً مثل `سارة` واضغط تشغيل.',
          ],
          on_success: 'v-complete',
          on_fail: 'v-input',
        },
      },
    ],
  },
  {
    id: 'v-complete',
    title: 'صناديقك صارت تتذكّر',
    steps: [
      { clear_spotlight: true },
      { clear_highlights: true },
      { set_editable: false },
      { unblur: { target: 'output' } },
      { highlight_output: true },
      { celebrate: { level: 'high' } },
      { award_stars: { count: 3 } },
      { mark_concept_learned: { concept_id: 'variables-cin' } },
      { mark_concept_learned: { concept_id: 'variables' } },
      { say: 'مبروك! صنعت المتغيرات وغيّرتها وبدّلتها، ثم قرأت قيمة جديدة بـ`cin`.', emotion: 'proud' },
      { say: 'لم تعد القيم حبيسة النصوص؛ صارت في صناديق تستطيع استخدامها متى شئت.', emotion: 'happy' },
      { wait_for: { event: 'next' } },
      { complete_challenge: true },
    ],
  },
];

export const variablesChallenge: Challenge = {
  id: 'variables',
  number: 2,
  title: 'الصناديق التي تتذكّر',
  shortTitle: 'المتغيرات',
  description: 'حوّل القيم المكررة إلى متغيرات، ثم ابنِ بطاقة لاعب تتذكّر بياناته.',
  learn: 'ستصرّح عن متغيرات int وdouble وstring، وتسند القيم وتطبعها وتبدّلها وتقرأها بـcin.',
  duration: '٢٠–٢٨ دقيقة',
  icon: 'box',
  starterCode,
  scenes,
};
