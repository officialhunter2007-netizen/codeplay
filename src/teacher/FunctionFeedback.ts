/** تشخيص أخطاء درس الدوال برسالة تشرح السبب دون كشف الحل. */
export function diagnoseFunctionMistake(sceneId: string, source: string, compiled: boolean): string | null {
  if (!sceneId.startsWith('fn-')) return null;
  const code = source.replace(/\/\/.*$/gm, '');
  if (!compiled) {
    if (/\bvoid\s+print\s+\w+/.test(code)) return 'اسم الدالة لا يحتوي مسافات.';
    if (/\b(?:void|double|int)\s+\w+\s*\([^)]*\)\s*;\s*\{/.test(code)) return 'احذف `;` بعد سطر تعريف الدالة؛ جسمها يأتي مباشرة.';
    if (/printOrderInfo\s*\(\s*\d|printBooking\s*\(\s*\d/.test(code)) return 'ترتيب القيم لا يطابق المعاملات: النص أولاً ثم العدد.';
    if (/\bvoid\s+calculate\w*/.test(code)) return 'دالة `void` لا تعيد قيمة. اختر نوع القيمة التي تريد إرجاعها.';
    return null;
  }
  if (/^\s*print\w+\s*;/m.test(code)) return 'كتابة الاسم وحده لا تستدعي الدالة. أضف القوسين.';
  if (/<<\s*"deviceNumber"/.test(code)) return 'علامتا التنصيص تطبعان اسم المتغير نصاً لا قيمته.';
  if (/\b(?:double|int)\s+calculate\w*\s*\([^)]*\)\s*\{(?:(?!return)[^}])*\}/.test(code)) return 'الدالة لا تعيد نتيجتها. العرض بـ `cout` لا يكفي؛ استخدم `return`.';
  if (sceneId === 'fn-09' && /pages\s*>=\s*200/.test(code)) return 'القاعدة تقول **تجاوز** 200، فالعدد 200 نفسه بلا خصم.';
  if (sceneId === 'fn-11') {
    if (/pages\s*>\s*50\b/.test(code)) return 'طلب 50 صفحة يستحق الخصم. راجع علامة المقارنة.';
    if (/calculateFinalCost\s*\([^)]*\)\s*\{\s*return\s+\w+\s*;/.test(code)) return 'لم تطرح الخصم من التكلفة الأساسية.';
  }
  return null;
}
