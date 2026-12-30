/** ردود عمرو على الأخطاء الشائعة في درس مجموعة الكائنات؛ تظهر في فقاعة المعلم نفسها. */
export function diagnoseObjectListMistake(sceneId: string, source: string): string | null {
  const code = source.replace(/\/\/.*$/gm, '');
  const bare = code.replace(/"(?:\\.|[^"\\\n])*"/g, '""');

  if (/\bvector\s*<\s*(?:int|string|double)\s*>\s*employees\b/.test(bare)) return 'أنت عرّفت مجموعة لغير الموظفين، لكنك تحاول إضافة كائن موظف. نوع المجموعة يجب أن يكون `Employee`.';
  if (/\bemployees\s*\.\s*(?:setSalary|setData|showData|getName|getSalary)\b/.test(bare)) return 'أنت تستدعي دالة موظف على المجموعة كلها، والمجموعة ليست `Employee`. صِل إلى الموظف أولاً بـ `employees[i]` ثم استدعِ دالته.';
  if (/getName\s*\(\s*\)\s*=(?!=)/.test(bare)) return 'استخدمت `=` التي تسند قيمة، ونحن نقارن اسمين. استخدم `==`.';
  if (/\]\s*\.\s*(?:salary|name)\b/.test(bare)) return 'هذا العضو `private`. استخدم دالة عامة مثل `getSalary` أو `setSalary` أو `getName`.';
  if (/\bfor\s*\([^{]*employees[^{]*\)\s*\{\s*employees\s*\[\s*0\s*\]\s*\.\s*showData/.test(bare)) return 'كررت عرض الموظف **الأول** فقط. استخدم `i` داخل الفهرسة حتى يتغير الكائن.';
  if (/<=\s*employees\s*\.\s*size\s*\(\s*\)/.test(bare)) return 'المواقع تنتهي عند `size() - 1`. استخدم `<` لا `<=`.';
  if (sceneId === 'ol-project') {
    if (/getSalary\s*\(\s*\)\s*>=\s*800\b/.test(bare)) return '`>=` تعرض من راتبه 800 أيضاً، والمطلوب **أكبر** من 800.';
    if (/getSalary\s*\(\s*\)\s*<\s*800\b/.test(bare)) return 'علامة المقارنة تعني أصغر من 800، والمطلوب أكبر من 800.';
  }
  return null;
}
