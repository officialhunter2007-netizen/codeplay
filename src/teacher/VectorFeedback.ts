/** ردود عمرو على الأخطاء الشائعة في درس vector؛ تظهر في فقاعة المعلم نفسها. */
export function diagnoseVectorMistake(sceneId: string, source: string, stdin: string, compiled: boolean): string | null {
  const code = source.replace(/\/\/.*$/gm, '');
  // نحذف النصوص حتى لا تُقرأ كأنها كود.
  const bare = code.replace(/"(?:\\.|[^"\\\n])*"/g, '""');

  if (/\bvector\s*</.test(bare) && !/#include\s*<vector>/.test(bare)) return 'أضف `#include <vector>` مع المكتبات في أعلى البرنامج.';
  if (/\bvector\s+[A-Za-z_]\w*\s*[;[]/.test(bare)) return 'لم تحدد نوع القيم. يجب أن يعرف البرنامج هل القائمة ستخزن أعداداً صحيحة أم عشرية أم نصوصاً.';
  if (/\bvector\s*<[^>]+>\s*\w+\s*\[/.test(bare)) return 'بهذه الصيغة تنشئ مصفوفة من عدة قوائم. المطلوب قائمة واحدة، دون أقواس مربعة.';
  if (sceneId === 'vx-project' && /\bvector\s*<[^>]+>\s*quantities\s*\(/.test(bare)) return 'لا نحدد حجماً مسبقاً. اترك القائمة دون عدد في تعريفها، وأضف العناصر عند استقبالها.';
  if (/\bpush_back\s*=/.test(bare)) return '`push_back` عملية تستدعيها بالأقواس الدائرية، وتضع القيمة داخلها.';
  if (/\bpush_back\s*\(\s*""/.test(bare)) return 'القيمة هنا رقم، وليست نصاً. اكتبها دون علامتي اقتباس.';
  if (/\.\s*size\b(?!\s*\()/.test(bare)) return 'اكتب `size()`؛ فهي عملية تُستدعى بالأقواس.';
  if (/\bpop_back\s*\(\s*[^\s)]/.test(bare)) return 'هذه العملية لا تستقبل رقماً. هي تحذف آخر عنصر تلقائياً.';

  if (sceneId === 'vx-push' && /\bexpenses\s*\[\s*\d+\s*\]\s*=(?!=)/.test(bare)) return 'لم تضف أي عنصر بعد، فلا يوجد عنصر في ذلك الموقع. استخدم `push_back`.';
  if (sceneId === 'vx-size' && /<<\s*expenses\s*\[/.test(bare)) return 'القوسان المربعان للوصول إلى عنصر في موقع. أما العدد فتعطيه `size()`.';
  if (sceneId === 'vx-index') {
    if (/\b(?:orderNumbers|visits|requests)\s*\(\s*\d/.test(bare)) return 'الوصول إلى عنصر في القائمة يكون بالأقواس المربعة.';
    if (/\borderNumbers\s*\[\s*4\s*\]/.test(bare)) return 'هذا الموقع هو العنصر **الخامس**. أول عنصر يبدأ من الموقع صفر.';
    if (/\borderNumbers\s*\[\s*5\s*\]|\bvisits\s*\[\s*3\s*\]|\brequests\s*\[\s*4\s*\]/.test(bare)) return 'هذا الموقع خارج القائمة. آخر موقع أقل من عدد العناصر بواحد.';
  }
  if (sceneId === 'vx-update' || sceneId === 'vx-project') {
    const name = /\b(quantities|stock)\b/.exec(bare)?.[1];
    if (name && new RegExp(`\\b${name}\\s*\\[\\s*\\d+\\s*\\]\\s*==\\s*\\d+\\s*;`).test(bare)) return 'علامة `==` تقارن قيمتين. لتغيير القيمة استخدم `=`.';
  }
  if (sceneId === 'vx-update') {
    if (/\bquantities\s*\.\s*push_back\s*\(\s*18\s*\)|\bstock\s*\.\s*push_back\s*\(\s*7\s*\)/.test(bare)) return 'بهذا **أضفت** منتجاً جديداً. المطلوب تغيير قيمة منتج موجود بموقعه.';
    if (/\bquantities\s*\[\s*3\s*\]\s*=\s*18/.test(bare)) return 'الموقع 3 هو العنصر الرابع. المنتج الثالث موقعه 2.';
  }
  if (/<=\s*\w+\s*\.\s*size\s*\(\s*\)/.test(bare)) return 'عندما تساوي `i` عدد العناصر ستصل الحلقة إلى موقع غير موجود. اجعل الشرط أصغر من العدد.';
  if (/<<\s*(?:scores|orders|bookings|quantities)\s*(?=;|<<)/.test(bare)) return 'نعرض عنصراً واحداً في كل دورة. استخدم `i` بين قوسين مربعين بعد اسم القائمة.';

  if (sceneId === 'vx-project') {
    if (/numberOfShipments\s*;[^)]*\)\s*\{[^}]*\bcout\b/.test(bare)) return 'لا تطبع شيئاً داخل حلقة الاستقبال؛ اقرأ الكمية وأضفها فقط.';
    if (/\bcin\s*>>\s*quantity\b/.test(bare) && !/\bpush_back\s*\(/.test(bare)) return 'قراءة القيمة لا تجعلها جزءاً من القائمة. بعد قراءتها أضفها بـ `push_back`.';
    if (/\bpush_back\s*\(\s*25\s*\)/.test(bare)) return 'أنت أضفت شحنة جديدة، ولم تصحح الثانية. استخدم موقع العنصر الموجود.';
    if (/\bquantities\s*\[[^\]]+\]\s*=\s*0\s*;/.test(bare)) return 'بهذا بقيت الشحنة في القائمة بكمية صفر. المطلوب حذف السجل نفسه.';
    const removal = bare.search(/\bpop_back\s*\(/);
    const sum = bare.search(/\btotal\s*(?:=\s*total\s*\+|\+=)/);
    if (removal >= 0 && sum >= 0 && sum < removal) return 'الإجمالي يجب أن يعكس السجلات الموجودة الآن. احسبه بعد الحذف.';
    if (compiled && /<\s*\d+\s*;[^)]*\)\s*\{?\s*cout\s*<<\s*quantities/.test(bare)) return 'بهذا ربطت الحلقة بعدد واحد فقط. استخدم `size()`.';
    if (stdin.split('\n').some((line) => line.trim() && !/^\s*-?\d+(\s+-?\d+)*\s*$/.test(line))) return 'البرنامج ينتظر أعداداً صحيحة. أدخل رقماً مثل 15.';
  }
  return null;
}
