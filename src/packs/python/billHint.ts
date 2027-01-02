/**
 * تلميح التحدي الأخير: أول ما ينقص برنامج الكاشير أو يخطئ فيه، خطوة واحدة فقط،
 * قريبة من الحل وبالأسماء نفسها. يُقرأ من كود الطالب ورسالة Python دون نموذج.
 */
const VALUES = [
  ['price', '5', 'ثمن الكوب'],
  ['count', '3', 'عدد الأكواب'],
  ['paid', '20', 'المال المدفوع'],
] as const;

const FORMULAS = [
  { name: 'total', meaning: 'ثمن الأكواب كلها', left: 'price', sign: '*', right: 'count', word: 'الضرب' },
  { name: 'rest', meaning: 'المال الذي نعيده للزبون', left: 'paid', sign: '-', right: 'total', word: 'الطرح' },
] as const;

/** السطر دون النصوص والتعليقات، مع إبقاء ما بين `{}` في نصوص f. */
const bare = (line: string) => line
  .replace(/\b[fF](["'])(.*?)\1/g, (_, quote: string, body: string) => `${quote}${quote} ${(body.match(/\{[^}]*\}/g) ?? []).join(' ')}`)
  .replace(/"[^"]*"|'[^']*'/g, '""')
  .replace(/#.*$/, '');

const at = (index: number) => `في السطر \`${index + 1}\``;

/** خطأ كتابة يوقف البرنامج، في أول سطر يظهر فيه. */
function typo(lines: string[]): string | null {
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]!;
    const code = bare(line);
    if (/[“”«»‘’]/.test(line)) return `${at(index)} علامة تنصيص لا يفهمها الكمبيوتر. حوّل لوحة المفاتيح إلى الإنجليزية واكتب \`"\` من جديد.`;
    const left = code.replace(/""/g, '');
    if (/["']/.test(left)) return `${at(index)} علامة تنصيص واحدة. الكلام يحتاج \`"\` قبله و\`"\` بعده.`;
    if (code.split('(').length !== code.split(')').length) return `${at(index)} قوس ناقص. كل \`print\` يحتاج قوس فتح وقوس إغلاق.`;
    if (/\b(Print|PRINT)\b/.test(code)) return `${at(index)} اكتب \`print\` كلها بحروف صغيرة.`;
    if (/(\d|\bprice\b|\bpaid\b|\btotal\b)\s*[x×X]\s*(\d|count\b)/.test(code)) return `${at(index)} علامة الضرب هي \`*\` وليست حرف \`x\`.`;
    if (/[\u0621-\u064A]/.test(code)) return `${at(index)} حروف عربية خارج علامتي التنصيص. امسحها أو ضعها داخلهما.`;
    if (/^\s+\S/.test(line)) return `${at(index)} مسافة في أول السطر. امسحها حتى يبدأ السطر من البداية.`;
  }
  return null;
}

export function billHint({ code, stderr = '' }: { code: string; stderr?: string }): string | null {
  const lines = code.replace(/\r\n?/g, '\n').split('\n');
  if (!code.trim()) return 'ابدأ بحفظ ثمن الكوب: اكتب `price` ثم `=` ثم `5`.';
  const mistake = typo(lines);
  if (mistake) return mistake;
  const source = lines.map(bare);
  const made = (name: string) => source.findIndex((line) => new RegExp(`^${name}\\s*=(?!=)`).test(line));
  /** الاسم مكتوب بحروف كبيرة، مثل `Price`. */
  const wrongCase = (name: string): string | null => {
    for (let index = 0; index < source.length; index += 1) {
      const found = source[index]!.match(/\b[A-Za-z_]\w*\b/g)?.find((word) => word !== name && word.toLowerCase() === name);
      if (found) return `${at(index)} كتبت \`${found}\`، والصحيح \`${name}\` بحروف صغيرة.`;
    }
    return null;
  };

  for (const [name, value, meaning] of VALUES) {
    const index = made(name);
    if (index < 0) return wrongCase(name) ?? `ينقصك سطر يحفظ ${meaning}: اكتب \`${name}\` ثم \`=\` ثم \`${value}\`.`;
    if (source[index]!.split('=')[1]!.trim() !== value) return `${at(index)} يجب أن تكون قيمة \`${name}\` هي \`${value}\` دون علامتي تنصيص.`;
  }

  for (const { name, meaning, left, sign, right, word } of FORMULAS) {
    const index = made(name);
    const shape = `\`${name} =\` ثم \`${left}\` ثم \`${sign}\` ثم \`${right}\``;
    if (index < 0) return wrongCase(name) ?? `الآن احسب ${meaning}: اكتب ${shape}.`;
    const value = source[index]!.slice(source[index]!.indexOf('=') + 1);
    if (/^\s*\d/.test(value)) return `${at(index)} لا تكتب الناتج بيدك، دع الكمبيوتر يحسبه: ${shape}.`;
    const ok = sign === '*'
      ? new RegExp(`\\b${left}\\b\\s*\\*\\s*\\b${right}\\b|\\b${right}\\b\\s*\\*\\s*\\b${left}\\b`).test(value)
      : new RegExp(`\\b${left}\\b\\s*-\\s*\\b${right}\\b`).test(value);
    if (!ok) return `${at(index)} حساب \`${name}\` هو ${word} بهذا الترتيب: \`${left}\` ثم \`${sign}\` ثم \`${right}\`.`;
  }

  for (const { name } of FORMULAS) {
    const index = source.findIndex((line) => /^print\s*\(/.test(line) && new RegExp(`\\b${name}\\b`).test(line));
    if (index < 0) return wrongCase(name) ?? `بقي أن تعرض \`${name}\`: اكتب \`print\` وبين قوسيه كلاماً بين علامتي تنصيص، ثم فاصلة \`,\`، ثم \`${name}\`.`;
    const other = name === 'total' ? 'rest' : 'total';
    if (new RegExp(`\\b${other}\\b`).test(source[index]!)) return `${at(index)} اعرض \`total\` و\`rest\` في سطرين، لكل واحد \`print\` خاص به.`;
    if (!/["']/.test(lines[index]!)) return `${at(index)} أضف قبل \`${name}\` كلاماً بين علامتي تنصيص، ثم فاصلة \`,\`.`;
    if (index < made(name)) return `${at(index)} تعرض \`${name}\` قبل أن تحسبه. انقل سطر \`print\` تحت سطر \`${name} =\`.`;
  }

  const order = made('total') < Math.max(made('price'), made('count')) || made('rest') < Math.max(made('paid'), made('total'));
  if (order) return 'رتّب الأسطر: الأرقام أولاً، ثم `total`، ثم `rest`.';
  const shown = source.findIndex((line) => /^print\s*\(/.test(line) && /\brest\b/.test(line));
  if (shown < source.findIndex((line) => /^print\s*\(/.test(line) && /\btotal\b/.test(line))) return 'اعرض `total` أولاً، ثم `rest` تحته.';
  const name = /name '([^']+)' is not defined/.exec(stderr)?.[1];
  if (name) return `الكمبيوتر لا يعرف الكلمة \`${name}\`. تأكد من حروفها، أو ضعها بين علامتي تنصيص.`;
  return null;
}
