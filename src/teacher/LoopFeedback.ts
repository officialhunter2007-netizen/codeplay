/** تشخيص أخطاء درس الحلقات برسالة تشرح السبب دون كشف الحل. */
export function diagnoseLoopMistake(sceneId: string, source: string, compiled: boolean): string | null {
  if (!sceneId.startsWith('lp-')) return null;
  const code = source.replace(/\/\/.*$/gm, '');
  if (/\bwhile\s+[^\s(]/.test(code)) return 'شرط `while` يجب أن يوضع داخل قوسين `()`.';
  if (/\b(\w+)\s*\+\s*1\s*;/.test(code) && !/=\s*\w+\s*\+\s*1\s*;/.test(code)) return 'حسبتَ القيمة الجديدة ولم تحفظها في المتغير. استخدم `=` لتخزينها.';
  if (/(\w+)\s*=\s*\1\s*\+\s*0\b/.test(code)) return 'إضافة صفر لا تغيّر العداد، فيبقى الشرط صحيحاً.';
  if (!compiled) return null;
  if (/\bwhile\s*\([^)]*\)\s*;/.test(code)) return 'الفاصلة المنقوطة بعد قوس `while` تجعل الحلقة فارغة. احذفها.';
  if (/\b(?:for|while)\s*\([^{]*\{[^}]*\b(page|day|receipt)\s*=\s*\d+\s*;/.test(code)) return 'أنت تعيد قيمة العداد داخل الحلقة في كل دورة، فلا يتقدم. حدد البداية مرة واحدة قبل الحلقة أو في رأسها.';
  if (sceneId === 'lp-07') {
    if (/while\s*\(\s*quantity\s*>/.test(code)) return 'هذا الشرط يكرر عندما تكون القيمة مقبولة. نريد التكرار ما دامت **مرفوضة**.';
    if (!/while[^{]*\{[^}]*cin\s*>>/.test(code)) return 'لا تُستقبل قيمة جديدة داخل الحلقة، فلن يتغير المتغير.';
  }
  if (sceneId === 'lp-14' || sceneId === 'lp-13') {
    if (/total\s*=\s*expense\s*;/.test(code)) return 'بهذا تستبدل المجموع بقيمة اليوم. أضف المصروف إلى المجموع السابق.';
    if (/for\s*\([^{]*\{[^}]*total\s*=\s*0\s*;/.test(code)) return 'المجموع يعود صفراً في كل دورة. انقل التصفير إلى ما قبل الحلقة.';
  }
  if (sceneId === 'lp-15') {
    if (/quantity\s*<=\s*5\b/.test(code)) return 'القاعدة **أقل من** 5؛ المنتج الذي كميته 5 لا يحتاج إلى طلب.';
    if (/for\s*\([^{]*\{[^}]*lowStockCount\s*=\s*0\s*;/.test(code)) return 'تصفير العدّاد داخل الحلقة يمسح ما عددته. صفّره قبلها فقط.';
    if (/for\s*\([^{]*\{[^{}]*Products needing restock/.test(code)) return 'العدد النهائي يُطبع قبل اكتمال الفحص. انقل الطباعة إلى ما بعد الحلقة.';
  }
  return null;
}
