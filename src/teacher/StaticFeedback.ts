/** رد عمرو على محاولة لم تنجح في درس static: الخطأ الشائع أولاً، ثم تلميح متدرج. لا يعرض أنماط الفحص. */
export function diagnoseStaticMistake(
  sceneId: string,
  source: string,
  hints: readonly string[],
  attempts: number,
  compiled: boolean,
): string | null {
  const code = source.replace(/\/\/.*$/gm, '').replace(/"[^"\n]*"/g, '""');
  const declared = /\bstatic\s+int\s+(\w+)\s*;/.exec(code)?.[1];
  if (declared && !new RegExp(`\\bint\\s+\\w+::${declared}\\b`).test(code)) {
    return `صرّحت عن \`${declared}\` داخل الفئة. بقي تعريفه خارجها باسم الفئة ثم \`::\`.`;
  }
  if (/\bstatic\s+int\s+\w+\s*=/.test(code)) return 'صرّح عن العضو داخل الفئة دون قيمة، وأعطه القيمة في التعريف الخارجي.';
  if (/\b(Device|Employee|Order)\.\w+/.test(code)) return 'مع اسم الفئة استخدم `::` لا النقطة.';
  if (/\bget\w*Count\b(?!\s*\()/.test(code)) return 'استدعاء الدالة يحتاج الأقواس `()`.';
  // أي خطأ ترجمة آخر يبقى له شرح المترجم.
  if (!compiled) return null;
  if (sceneId !== 'st-counter' && /\bint\s+(createdCount|totalOrders)\b/.test(code) && !declared) {
    return 'العداد ما زال عضواً عادياً. أضف `static` قبل نوعه داخل الفئة.';
  }
  return hints[Math.min(Math.max(attempts, 1), hints.length) - 1] ?? 'راجع المطلوب، ثم قارنه بالكود.';
}
