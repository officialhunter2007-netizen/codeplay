const MEMBERS = 'number|customer|device|problem|status|technician|receivedDate';

/** هل ينتهي تعريف الفئة بفاصلة منقوطة؟ نتتبع القوس المقابل لقوس الفئة. */
function missingClassSemicolon(bare: string): boolean {
  const head = /\bclass\s+\w+\s*\{/.exec(bare);
  if (!head) return false;
  let depth = 0;
  for (let index = head.index + head[0].length - 1; index < bare.length; index += 1) {
    if (bare[index] === '{') depth += 1;
    else if (bare[index] === '}' && (depth -= 1) === 0) return !/^\s*;/.test(bare.slice(index + 1));
  }
  return false;
}

/** ردود عمرو على الأخطاء الشائعة في درس الفئات؛ تظهر في فقاعة المعلم نفسها. */
export function diagnoseClassMistake(sceneId: string, source: string): string | null {
  const code = source.replace(/\/\/.*$/gm, '');
  const bare = code.replace(/"(?:\\.|[^"\\\n])*"/g, '""');

  if (missingClassSemicolon(bare)) return 'تعريف الفئة ينتهي بـ `};`. الفاصلة المنقوطة بعد القوس ناقصة.';
  const misspelled = bare.match(/\b(?!ServiceRequest\b)[Ss]ervice_?[Rr]eq\w*\b/)?.[0];
  if (misspelled) return `كتبت \`${misspelled}\`، واسم النوع \`ServiceRequest\`. الحروف الكبيرة والصغيرة مهمة.`;
  if (/\bServiceRequest\s*\.\s*\w/.test(bare)) return '`ServiceRequest` اسم **النوع**. الأعضاء نصل إليها من اسم **الكائن**.';

  const objects = new Set([...bare.matchAll(/\bServiceRequest\s+([\w\s,]+);/g)].flatMap((match) => match[1]!.split(',').map((name) => name.trim())));
  const main = bare.slice(Math.max(0, bare.search(/\bint\s+main\b/)));
  const undeclared = [...main.matchAll(new RegExp(`\\b(\\w+)\\s*\\.\\s*(?:${MEMBERS}|print\\w+|changeStatus|setDetails|assignTechnician)\\b`, 'g'))]
    .find((match) => !objects.has(match[1]!) && match[1] !== 'request')?.[1];
  if (undeclared) return `لم تُنشئ كائناً باسم \`${undeclared}\`. أنشئه أولاً: \`ServiceRequest ${undeclared};\`.`;
  if (/\.\s*(?:printDetails|printNumber)\s*;/.test(bare)) return 'نسيت القوسين `()`. دونهما لا تُستدعى الدالة.';
  if (/(?:^|[;{}])\s*(?:printDetails|printNumber)\s*\(\s*\)\s*;/.test(main)) return 'أي طلب تقصد؟ استدعِ الدالة من خلال الكائن: `request1.printDetails();`.';

  if (sceneId === 'cl-private' || sceneId === 'cl-project') {
    const hidden = bare.match(/private\s*:((?:(?!public\s*:)[\s\S])*)/)?.[1] ?? '';
    if (/\bvoid\s+(?:changeStatus|setDetails|printDetails|assignTechnician)\b/.test(hidden)) return 'الدالة تحت `private`، فلا يستطيع `main` استدعاءها. ضعها تحت `public`.';
    const open = bare.match(/public\s*:((?:(?!private\s*:)[\s\S])*)/)?.[1] ?? '';
    if (/\bstring\s+status\s*;/.test(open.split(/\{/)[0] ?? '')) return '`status` تحت `public`، فيستطيع البرنامج تجاوز دالة التحقق. ضعها تحت `private`.';
  }
  return null;
}
