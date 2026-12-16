import fs from 'node:fs';
const file = new URL('../src/packs/cpp/errors.json', import.meta.url);
const hintsFile = new URL('../src/teacher/hints.ar.json', import.meta.url);
const entries = JSON.parse(fs.readFileSync(file, 'utf8'));
const hints = JSON.parse(fs.readFileSync(hintsFile, 'utf8'));
const definitions = {
  stray_quote_inside_string: { patterns: ['missing terminating', 'expected unqualified-id before'], fix: '"', anchor: 'quote', explanation: 'علامة تنصيص زائدة في منتصف الكلمة تقسم النص إلى جزأين وتترك اسماً غير معرّف.' },
  misspelled_std_name: { patterns: ["'(?:cot|coutt|cuot)' was not declared", "'(?:cott|ciin)' was not declared"], fix: 'cout', anchor: 'word', explanation: 'اسم الأمر القياسي مكتوب بتهجئة قريبة لكنها غير صحيحة؛ قارن الحروف مع الاسم الأصلي.' },
  wrong_stream_direction: { patterns: ['no match for.*operator>>', 'no match for.*operator<<'], fix: '<<', anchor: '>>|<<', explanation: 'اتجاه سهمي الإدخال أو الإخراج لا يناسب نوع العملية التي تستخدمها.' },
  arabic_semicolon: { patterns: ['\\U0000061b', '؛'], fix: ';', anchor: '؛', explanation: 'الفاصلة المنقوطة العربية تشبه الإنجليزية لكن المترجم لا يقبلها.' },
  arabic_comma: { patterns: ['\\U0000060c', '،'], fix: ',', anchor: '،', explanation: 'الفاصلة العربية ليست فاصلة C++ المطلوبة ويجب استبدالها بالإنجليزية.' },
  smart_quote: { patterns: ['extended character.*[”“‘’]', '[”“‘’]'], fix: '"', anchor: 'quote', explanation: 'علامات الاقتباس المنحنية زخرفية ولا تؤدي وظيفة علامة التنصيص المستقيمة.' },
  arabic_digit: { patterns: ['\\U0000066[0-9]', '[٠-٩]'], fix: '0', anchor: 'digit', explanation: 'الأرقام العربية تختلف عن الأرقام الإنجليزية في تمثيلها وقراءتها للمترجم.' },
  invisible_char: { patterns: ['stray.*in program', 'invalid character', 'non-ASCII.*in program'], fix: '', anchor: 'invisible', explanation: 'حرف غير مرئي قد دخل بالنسخ واللصق ويغيّر قراءة المترجم رغم عدم ظهوره.' },
  tatweel: { patterns: ['\\U00000640', 'ـ'], fix: '', anchor: 'ـ', explanation: 'علامة التطويل لا تفيد في صياغة C++ وقد تفسد الاسم أو الرمز.' },
  adjacent_string_literals: { patterns: ['statement has no effect.*string literal', 'expected.*before.*string'], fix: '', anchor: 'quote', explanation: 'وجود نصين متلاصقين قد يكون مقصوداً لكنه يحتاج مراجعة نص الطالب وقصده.' },
  runtime_div_zero: { patterns: ['Floating point exception', 'exit.*136'], fix: '', anchor: '/', explanation: 'القسمة على صفر أثناء التشغيل توقف البرنامج وليست خطأ ترجمة.' },
  runtime_segfault: { patterns: ['Segmentation fault', 'segfault', 'exit.*139'], fix: '', anchor: '*', explanation: 'الوصول إلى مؤشر فارغ أو فهرس خارج الحدود قد يؤدي إلى انهيار البرنامج.' },
  runtime_bad_alloc: { patterns: ['bad_alloc', 'exit.*134'], fix: '', anchor: 'new', explanation: 'طلب ذاكرة أكبر من المتاح يؤدي إلى فشل التخصيص أثناء التشغيل.' },
  runtime_stack_or_memory: { patterns: ['Killed', 'exit.*137'], fix: '', anchor: 'memory', explanation: 'الاستدعاء المتكرر أو التخصيص الكبير قد يستنزف حدود الذاكرة والموارد.' },
  runtime_infinite_loop: { patterns: ['Time limit exceeded', 'timed out'], fix: '', anchor: 'while', explanation: 'البرنامج لم ينتهِ خلال المهلة لأن شرط الحلقة قد لا يتغير.' },
  runtime_waiting_input: { patterns: ['awaiting_input', 'timeout.*input'], fix: '', anchor: 'cin', explanation: 'البرنامج ينتظر إدخال المستخدم ولا يعاني خطأ ترجمة.' },
  runtime_nonzero_exit: { patterns: ['Exited with error status [1-9]'], fix: 'return 0;', anchor: 'return', explanation: 'انتهى البرنامج بكود خروج غير صفري ويجب مراجعة مسار الإنهاء.' },
  runtime_error: { patterns: ['terminate called', 'Aborted'], fix: '', anchor: 'runtime', explanation: 'حدث فشل أثناء التشغيل ونراجع آخر خطوة تنفيذية قبل التوقف.' },
  logic_wrong_output: { patterns: ['output mismatch', 'wrong answer'], fix: '', anchor: 'output', explanation: 'البرنامج يترجم ويعمل لكن الناتج لا يطابق شرط المهمة في أول موضع مختلف.' },
};
const existing = new Set(entries.map((entry) => entry.id));
for (const [id, definition] of Object.entries(definitions)) {
  if (existing.has(id)) continue;
  const levels = hints[id] ?? [`في السطر {line} توجد مشكلة تحتاج مراجعة.`, `في السطر {line}: ${definition.explanation}`, 'عدّل الموضع ثم شغّل.'];
  entries.push({
    id,
    patterns: definition.patterns,
    title: levels[0].replace(/\{line\}/g, 'السطر').slice(0, 80),
    explanation: definition.explanation,
    hints: levels,
    fix: definition.fix,
    anchor: definition.anchor,
    variants: [levels[0], levels[1], levels[2]],
  });
}
fs.writeFileSync(file, `${JSON.stringify(entries, null, 2)}\n`);
console.log(`error dictionary now has ${entries.length} entries`);
