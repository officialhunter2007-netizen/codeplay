import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';

const program = (top: string, body: string) => `#include <iostream>
using namespace std;
${top ? `\n${top}\n` : ''}
int main() {
${body.split('\n').map((line) => (line ? `    ${line}` : '')).join('\n')}
    return 0;
}
`;
const enumOf = (kind: 'enum' | 'enum class', name: string, values: string[]) => `${kind} ${name} {
${values.map((value) => `    ${value}`).join(',\n')}
};`;
const printIf = (test: string, text: string) => `if (${test}) {
    cout << "${text}" << endl;
}`;
const STATES = ['Pending', 'InProgress', 'Completed'];
const LABELS = ['Pending', 'In Progress', 'Completed'];
const chain = (values: string[]) => values.map((value, i) => `${i ? 'else ' : ''}if (status == ${value}) {
    cout << "${LABELS[i]}" << endl;
}`).join('\n');

const numberCode = program('', `int status = 1;\n\n${chain(['0', '1', '2'])}`);
const enumCode = program(enumOf('enum', 'Status', STATES), `Status status = InProgress;\n\n${chain(STATES)}`);
const ticketStarter = program('// اكتب التعداد هنا', '// أنشئ المتغير هنا');
const changeCode = program(enumOf('enum', 'Status', STATES), `Status status = Pending;

${printIf('status == Pending', 'Request is pending.')}

status = InProgress;

${printIf('status == InProgress', 'Technician started the work.')}`);
const changeStarter = program(enumOf('enum', 'TicketStatus', ['New', 'Assigned', 'Closed']), '// اكتب خطوات التذكرة هنا');
const clashCode = program(`${enumOf('enum', 'Priority', ['Low', 'High'])}\n\n${enumOf('enum', 'RiskLevel', ['Low', 'High'])}`, '');
const scopedCode = program(`${enumOf('enum class', 'Priority', ['Low', 'High'])}\n\n${enumOf('enum class', 'RiskLevel', ['Low', 'High'])}`, `Priority taskPriority = Priority::High;
RiskLevel taskRisk = RiskLevel::Low;

${printIf('taskPriority == Priority::High', 'High priority')}

${printIf('taskRisk == RiskLevel::Low', 'Low risk')}`);
const deliveryStarter = program('// اكتب التعدادين هنا', '// أنشئ المتغيرين واطبع الرسالتين');
const requestStarter = program('// 1) التعداد RequestStatus', `// 2) requestId و status
// 3) اعرض رقم الطلب والحالة
// 4) غيّر الحالة واعرضها مرتين`);
const requestCode = program(enumOf('enum class', 'RequestStatus', STATES), `int requestId = 205;

RequestStatus status = RequestStatus::Pending;

cout << "Request ID: " << requestId << endl;

${printIf('status == RequestStatus::Pending', 'Status: Pending')}

status = RequestStatus::InProgress;

${printIf('status == RequestStatus::InProgress', 'Status: In Progress')}

status = RequestStatus::Completed;

${printIf('status == RequestStatus::Completed', 'Status: Completed')}`);

type Say = Extract<SceneStep, { say: string }>;
const say = (text: string, emotion: Say['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
const next: SceneStep = { wait_for: { event: 'next' } };
const show = (code: string, editable: boolean): SceneStep[] => [
  { set_code: { code, mode: 'typewriter' } },
  { set_editable: editable },
];
const ask = (...ids: string[]): SceneStep[] => ids.flatMap((id): SceneStep[] => [{ quick_check: { question_id: id } }, next]);
const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });
const ran: CheckCondition = { type: 'ran_without_error' };
const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
const task = (check: CheckCondition, ...hints: [string, string, string]): SceneStep => ({
  wait_for: { event: 'run', check, hints, hint_after_sec: 40 },
});
/** تعداد يضم كل القيم المطلوبة بأي ترتيب. */
const declares = (kind: string, name: string, values: string[]) =>
  has(`\\b${kind}\\s+${name}\\s*\\{${values.map((value) => `(?=[^}]*\\b${value}\\b)`).join('')}[^}]*\\}\\s*;`);

const plan: Array<[id: string, title: string, goal: string, steps: SceneStep[]]> = [
  ['es-numbers', 'أسماء بدل الأرقام', 'فهم الحاجة إلى enum وإنشاء تعداد.', [
    ...show(numberCode, false),
    say('نظام صيانة يحفظ حالة الطلب رقماً:\n\n- `0`: قيد الانتظار\n- `1`: جارٍ التنفيذ\n- `2`: مكتمل\n\nشغّل البرنامج.', 'welcome'),
    task(all(ran, prints('In Progress\n')), 'اضغط تشغيل.', 'لا حاجة إلى أي تعديل.', 'شغّل الكود كما هو.'),
    mark('int status = 1;'),
    say('إذا قرأت `int status = 1;` وحده، هل تعرف معنى `1`؟\n\nالرقم لا يوضّح معناه بنفسه.', 'thinking'),
    next,
    { clear_highlights: true },
    ...show(enumCode, false),
    mark('enum Status'),
    say('`enum` تنشئ نوعاً جديداً له قيم محددة بأسماء.\n\n`Status` اسم النوع، وداخله ثلاث قيم.\n\n`Status status = InProgress;` متغير من هذا النوع.\n\nشغّل.'),
    task(all(ran, prints('In Progress\n')), 'اضغط تشغيل.', 'لا تغيّر شيئاً.', 'شغّل الكود كما هو.'),
    say('النتيجة نفسها، والكود أصبح واضحاً.\n\nالقيم تبدأ داخلياً من `0`، لكننا نتعامل معها بأسمائها.'),
    next,
    ...show(ticketStarter, true),
    say('في نظام الدعم الفني:\n\n1. أنشئ تعداداً اسمه `TicketStatus`.\n2. قيمه: `New` و`Assigned` و`Closed`.\n3. أنشئ متغيراً `ticket` قيمته `Assigned`.\n\nثم شغّل.'),
    task(all(ran, declares('enum', 'TicketStatus', ['New', 'Assigned', 'Closed']), has('\\bTicketStatus\\s+ticket\\s*(=|\\{)\\s*(TicketStatus::)?Assigned\\b')),
      'ابدأ بكلمة `enum` ثم اسم النوع.', 'ضع القيم الثلاث بين `{ }` وافصل بينها بفواصل.', 'عرّف المتغير باسم النوع الجديد: `TicketStatus ticket = ...`.'),
    say('أنشأت نوعاً جديداً ومتغيراً منه.', 'proud'),
    next,
    ...ask('es-why-enum', 'es-value-or-type', 'es-completed', 'es-current'),
  ]],
  ['es-change', 'تغيير حالة الطلب', 'إسناد قيم التعداد ومقارنتها.', [
    ...show(changeCode, false),
    say('طلب جديد حالته `Pending`، ثم يستلمه الفني.\n\nتوقّع الرسالتين، ثم شغّل.', 'thinking'),
    task(all(ran, prints('Request is pending.\nTechnician started the work.\n')), 'اضغط تشغيل.', 'لا تغيّر شيئاً.', 'شغّل الكود كما هو.'),
    mark('status = InProgress;'),
    say('هنا لم ننشئ متغيراً جديداً، بل غيّرنا قيمته.\n\n`=` تُسند قيمة.\n\n`==` تقارن قيمتين.'),
    next,
    ...show(changeStarter, true),
    say('نفّذ بالترتيب بمتغير من نوع `TicketStatus`:\n\n1. اجعل الحالة `New`.\n2. افحصها واطبع `Ticket received`.\n3. غيّرها إلى `Assigned`.\n4. افحصها واطبع `Ticket assigned`.'),
    task(all(ran, has('\\bTicketStatus\\s+\\w+\\s*(=|\\{)\\s*(TicketStatus::)?New\\b'), has('[\\w]\\s*(?<![=!<>])=(?!=)\\s*(TicketStatus::)?Assigned\\b\\s*;[\\s\\S]*=='), has('==\\s*(TicketStatus::)?New\\b|\\bNew\\s*=='), has('==\\s*(TicketStatus::)?Assigned\\b|\\bAssigned\\s*=='), prints('Ticket received\nTicket assigned\n')),
      'استخدم `TicketStatus` نوعاً للمتغير.', 'استخدم `=` عند تغيير الحالة.', 'استخدم `==` عند التحقق من الحالة.'),
    say('تغيّرت حالة التذكرة، وظهر أثر التغيير.', 'proud'),
    next,
    ...ask('es-assign', 'es-assign-compare', 'es-same-variable', 'es-finished'),
  ]],
  ['es-class', 'enum class', 'منع تعارض أسماء القيم.', [
    ...show(clashCode, false),
    say('للأولوية قيم `Low` و`High`، وللخطورة الأسماء نفسها.\n\nشغّل، واقرأ رسالة المترجم.', 'thinking'),
    task({ type: 'has_compile_error' }, 'اضغط تشغيل.', 'المطلوب أن ترى الخطأ.', 'شغّل الكود كما هو.'),
    say('فشلت الترجمة.\n\n`enum` العادي يضع أسماء القيم في النطاق المحيط، فتعارضت.', 'empathetic'),
    next,
    ...show(scopedCode, false),
    mark('Priority::High'),
    say('مع `enum class` ترتبط كل قيمة باسم تعدادها.\n\nنكتب اسم التعداد، ثم `::`، ثم القيمة.\n\nشغّل.'),
    task(all(ran, prints('High priority\nLow risk\n')), 'اضغط تشغيل.', 'لا تغيّر شيئاً.', 'شغّل الكود كما هو.'),
    say('لم يعد هناك تعارض.', 'happy'),
    next,
    ...show(deliveryStarter, true),
    say('أنشئ بصيغة `enum class`:\n\n- `PaymentStatus`: `Pending` و`Paid`\n- `DeliveryStatus`: `Pending` و`Delivered`\n\nاجعل الدفع `Paid` والتوصيل `Pending`.\n\nافحص كلاً منهما، واطبع أن الدفع مكتمل وأن التوصيل قيد الانتظار.'),
    task(all(ran,
      declares('enum\\s+class', 'PaymentStatus', ['Pending', 'Paid']), declares('enum\\s+class', 'DeliveryStatus', ['Pending', 'Delivered']),
      has('\\bPaymentStatus\\s+\\w+\\s*(=|\\{)\\s*PaymentStatus::Paid\\b'), has('\\bDeliveryStatus\\s+\\w+\\s*(=|\\{)\\s*DeliveryStatus::Pending\\b'),
      has('==\\s*PaymentStatus::Paid\\b|PaymentStatus::Paid\\s*=='), has('==\\s*DeliveryStatus::Pending\\b|DeliveryStatus::Pending\\s*=='),
      { type: 'output_lines_at_least', count: 2 }),
      'اكتب `enum class` قبل اسم كل تعداد.', 'استخدم `PaymentStatus::Paid` لقيمة الدفع.', 'استخدم `DeliveryStatus::Pending` لقيمة التوصيل، ثم اطبع داخل `if`.'),
    say('تعدادان فيهما `Pending` دون أي تعارض.', 'proud'),
    next,
    ...ask('es-why-failed', 'es-qualified', 'es-two-pending', 'es-mix-types'),
  ]],
  ['es-request', 'تطبيق: طلب الصيانة', 'إدارة حالة طلب باستخدام enum class.', [
    ...show(requestStarter, true),
    say('أكمل البرنامج:\n\n1. تعداد `RequestStatus`: `Pending` و`InProgress` و`Completed`.\n2. `requestId` قيمته `205`، و`status` للحالة.\n3. اطبع `Request ID: 205` ثم `Status: Pending`.\n4. غيّر إلى `InProgress` واطبع `Status: In Progress`.\n5. غيّر إلى `Completed` واطبع `Status: Completed`.'),
    task(all(ran, declares('enum\\s+class', 'RequestStatus', STATES), has('\\bint\\s+requestId\\b'), has('\\bRequestStatus\\s+status\\b'),
      has('\\bstatus\\s*=(?!=)\\s*RequestStatus::InProgress\\b'), has('\\bstatus\\s*=(?!=)\\s*RequestStatus::Completed\\b'),
      prints('Request ID: 205\nStatus: Pending\nStatus: In Progress\nStatus: Completed\n')),
      'ابدأ بالتعداد قبل `main`.', 'كل قيمة تُكتب هكذا: `RequestStatus::Pending`.', 'لكل حالة: غيّر بـ`=`، ثم افحص بـ`==`، ثم اطبع.'),
    ...show(requestCode, true),
    say('هذا هو الحل الكامل للمقارنة.\n\nالمتغير لا يخزّن كلمات، بل قيمة من نوع `RequestStatus`.', 'proud'),
    next,
    say('التحدي: أضف `Cancelled` إلى التعداد.\n\nثم أنشئ طلباً جديداً رقمه `206` حالته `Cancelled`، واطبع:\n\n`Request ID: 206`\n`Status: Cancelled`'),
    task(all(ran, declares('enum\\s+class', 'RequestStatus', [...STATES, 'Cancelled']), has('==\\s*RequestStatus::Cancelled\\b|RequestStatus::Cancelled\\s*=='),
      { type: 'output_matches_regex', pattern: 'Request ID: 206\\s*\\nStatus: Cancelled\\s*$' }),
      'أضف `Cancelled` إلى `RequestStatus`.', 'أنشئ متغيراً جديداً أو غيّر قيمة متغير الحالة.', 'أضف شرطاً يفحص `RequestStatus::Cancelled`.'),
    ...ask('es-explain-line', 'es-new-variable'),
  ]],
];

const mastery: Scene = {
  id: 'es-mastery',
  title: 'اختبر فهمك',
  goal: 'أربعة أسئلة على enum و enum class.',
  checkpoint: true,
  steps: [
    { clear_highlights: true },
    say('اختبر فهمك: أربعة أسئلة.'),
    next,
    ...ask('es-q1', 'es-q2', 'es-q3', 'es-q4'),
    say('أتقنت تمثيل الحالات بأسماء واضحة.', 'proud'),
    { celebrate: { level: 'high' } },
    { award_stars: { count: 3 } },
    { mark_concept_learned: { concept_id: 'enum-states' } },
    next,
    { complete_challenge: true },
  ],
};

const scenes: Scene[] = [
  ...plan.map(([id, title, goal, steps], i): Scene => ({ id, title, goal, steps, next: plan[i + 1]?.[0] ?? mastery.id })),
  mastery,
];

export const enumStatesChallenge: Challenge = {
  id: 'enum-states',
  number: 23,
  title: 'enum: حالات محددة بأسماء',
  shortTitle: 'enum',
  description: 'كيف نمثّل حالات الطلب بأسماء بدل أرقام مبهمة؟',
  learn: 'تنشئ تعداداً وتغيّر قيمته وتفحصها، وتعرف متى تستخدم enum class.',
  duration: '٢٥–٣٥ دقيقة',
  icon: 'box',
  starterCode: numberCode,
  scenes,
};
