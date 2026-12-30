/** ردود عمرو على الأخطاء الشائعة في درس قائمة التهيئة؛ تظهر في فقاعة المعلم نفسها. */
export function diagnoseInitListMistake(_sceneId: string, source: string): string | null {
  const bare = source.replace(/\/\/.*$/gm, '').replace(/"(?:\\.|[^"\\\n])*"/g, '""');

  const members = [...bare.matchAll(/(?<=(?:^|[;{}:])\s*)(const\s+)?(?:int|double|string)\s+(\w+)\s*;/gm)];
  const names = members.map((match) => match[2]!);
  const list = /\)\s*:\s*((?:\w+\s*(?:\([^()]*\)|\{[^{}]*\})\s*,?\s*)+)\{/.exec(bare)?.[1] ?? '';
  const targets = [...list.matchAll(/(\w+)\s*(?:\([^()]*\)|\{[^{}]*\})/g)].map((match) => match[1]!);
  const constants = members.filter((match) => match[1]).map((match) => match[2]!);

  if (/\)\s*\{\s*:/.test(bare)) return '`:` توضع بعد المعاملات وقبل `{`، لا داخل جسم المُنشئ.';
  if (/\)\s*:\s*\w+\s*\([^()]*\)\s*\w+\s*\(/.test(bare)) return 'افصل بين كل تهيئتين بفاصلة `,`.';
  const assigned = constants.find((name) => new RegExp(`\\b${name}\\s*=(?!=)`).test(bare));
  if (assigned) return `\`${assigned}\` ثابت، فلا يُسند إليه داخل الجسم. هيّئه في قائمة التهيئة.`;
  const stranger = targets.find((target) => names.length > 0 && !names.includes(target));
  if (stranger) return `\`${stranger}\` ليس عضواً في الفئة. اكتب اسم **العضو** ثم المعامل بين قوسين.`;
  const missing = constants.find((name) => !targets.includes(name));
  if (missing && /\b\w+\s*\([^()]*\)\s*(?::[^{};]*)?\{/.test(bare.slice(bare.indexOf('public')))) return `العضو الثابت \`${missing}\` يجب أن يُهيّأ في قائمة التهيئة.`;
  const order = targets.map((target) => names.indexOf(target));
  if (order.some((position, index) => index > 0 && position < order[index - 1]!)) return 'رتّب القائمة كما عُرّفت الأعضاء في الفئة؛ فهذا هو ترتيب التهيئة الفعلي.';
  if (names.some((name) => !targets.includes(name) && new RegExp(`\\b${name}\\s*=(?!=)`).test(bare))) return 'هذا إسناد داخل الجسم. انقله إلى قائمة التهيئة: `العضو(المعامل)`.';
  return null;
}
