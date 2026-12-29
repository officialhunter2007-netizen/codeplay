/** تشخيص أخطاء درس المصفوفات، مع التفريق بين خطأ الكتابة وخطأ الفهم. */
export function diagnoseArrayMistake(sceneId: string, source: string, compiled: boolean): string | null {
  if (!sceneId.startsWith('ar-')) return null;
  const code = source.replace(/\/\/.*$/gm, '');
  // خطأ كتابة
  if (/\b(prices|temperatures|employeeIDs|stock|grades|codes)\s*\(\s*\d+\s*\)/.test(code)) return 'المصفوفات تستخدم الأقواس المربعة `[]` لا الدائرية.';
  if (/\{[^}]*"\d/.test(code)) return 'علامات التنصيص تحوّل الرقم إلى نص. اكتب الأرقام دونها.';
  if (/cin\s*>>\s*(quantities|grades|stock|deliveryFees)\s*;/.test(code)) return 'حدد موقع التخزين داخل `[]`.';
  if (/^\s*prices\s*\[\s*\d\s*\]\s*==/m.test(code)) return '`==` للمقارنة. لإسناد قيمة جديدة استخدم `=`.';
  // خطأ فهم
  if (/prices\s*\[\s*(35|20|80|140)\s*\]/.test(code)) return 'وضعت **قيمة** السعر مكان **الموقع**. الأقواس تطلب موقع العنصر.';
  if (/<<\s*(prices|employeeIDs|codes)\s*(;|<<)/.test(code)) return 'اسم المصفوفة وحده لا يعرض عنصراً. حدد الموقع داخل `[]`.';
  if (/employeeIDs\s*\[\s*5\s*\]|codes\s*\[\s*7\s*\]/.test(code)) return 'المواقع تبدأ من صفر، فآخر موقع هو الحجم ناقص واحد.';
  if (/i\s*<=\s*\d/.test(code)) return 'استخدام `<=` بحجم المصفوفة يطلب موقعاً لا وجود له. توقّف قبل الحجم.';
  if (/\b(total|count|low)\s*=\s*\w+\s*\[\s*i\s*\]\s*;/.test(code)) return 'بهذا تستبدل القيمة السابقة بالعنصر الحالي. أضف إليها.';
  if (/for\s*\([^{]*\{[^}]*\b(total|count|low)\s*=\s*0\s*;/.test(code)) return 'التصفير داخل الحلقة يمسح ما جمعته. ضعه قبلها.';
  if (/\b(count|low)\s*=\s*\1\s*\+\s*\w+\s*\[/.test(code)) return 'المطلوب **عدد** العناصر لا مجموعها. زد العداد بواحد.';
  if (/if\s*\([^)=<>!]*\]\s*=\s*\w+\s*\)/.test(code)) return 'في الشرط استخدم `==` للمقارنة، فـ `=` تغيّر العنصر.';
  if (/\bfound\s*=\s*true\s*;[\s\S]*\bfor\b/.test(code)) return 'ابدأ بـ `false`: لم نجد شيئاً قبل الفحص.';
  if (compiled && sceneId === 'ar-11' && /stock\s*\[[^\]]*\]\s*<=\s*10/.test(code)) return 'القاعدة **أقل من** 10؛ القيمة 10 لا تحتاج تزويداً.';
  return null;
}
