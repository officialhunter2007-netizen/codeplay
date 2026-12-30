/**
 * التحدي الصامت: المعلم لا يقول شيئاً عند التشغيل، ويجيب فقط حين يُسأل،
 * وجوابه لا يكشف الحل. هنا الحارس والرد الاحتياطي، ويستعملهما الخادم والواجهة.
 */
export const SILENT_FALLBACK = 'سؤالك في مكانه. قارن ما ظهر من برنامجك بالمربع الذهبي، وأخبرني: ما أول شيء تراه مختلفاً؟';

/** أسماء تكشف الحل؛ لا يذكرها المعلم ما لم يكن الطالب قد كتبها بنفسه. */
const REVEALING = ['getline', 'ws', 'ignore', 'cin'];

export function revealsSolution(answer: string, studentCode: string): boolean {
  // لا كتل كود ولا أسطر جاهزة للنسخ.
  if (/```|;\s*(?:`|$)|>>|<</m.test(answer)) return true;
  const written = studentCode.replace(/\/\/.*$/gm, '');
  return REVEALING.some((name) => {
    const word = new RegExp(`(?<![A-Za-z_])${name}(?![A-Za-z_])`, 'i');
    return word.test(answer) && !word.test(written);
  });
}
