/** رد عمرو على محاولة لم تنجح في تحدي الشروط: سبب الخطأ أولاً، ثم تلميح متدرج. لا يعرض أنماط الفحص. */
export function diagnoseConditionMistake(
  source: string,
  hints: readonly string[],
  attempts: number,
  compiled: boolean,
): string | null {
  const code = source.replace(/\/\/.*$/gm, '');
  if (/\bif\s*\([^()]*\)\s*;/.test(code)) return 'توجد `;` بعد قوس الشرط مباشرة، فينتهي الشرط قبل الأمر. احذفها.';
  if (/\bif\s*\(\s*[A-Za-z_]\w*\s*=(?!=)/.test(code)) return 'داخل `if` علامة واحدة `=`، وهي تغيّر القيمة. للمقارنة استعمل `==`.';
  if (/\belse\s*\(/.test(code)) return '`else` لا تأخذ شرطاً. اكتب بعدها `{` مباشرة.';
  if (/!\s+=/.test(code)) return 'اكتب `!=` متصلة دون مسافة.';
  if (/==\s*"-?\d+"/.test(code)) return 'المتغير عدد، فاكتب الرقم دون علامتي تنصيص.';
  if (/\bif\s*\([^"\n]*[^|]\|(?!\|)/.test(code)) return 'كتبت خطاً واحداً. عامل «أو» خطّان: `||`.';
  // خطأ الترجمة الآخر يبقى له شرح المترجم.
  if (!compiled) return null;
  return hints[Math.min(Math.max(attempts, 1), hints.length) - 1] ?? 'راجع القاعدة، ثم قارنها بالشرط في الكود.';
}
