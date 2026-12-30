/**
 * تحدي «بطاقة المسافر»: أول خطأ في كود الطالب، في تلميح صريح واحد.
 * لا يذكر الخطأ التالي حتى يُصلح الطالب هذا.
 */
export interface CardRun {
  code: string;
  /** رسائل المترجم للكود الحالي فقط، وإلا فارغة. */
  compileOutput?: string;
}

const STD_NAMES = ['getline', 'string', 'return', 'cout', 'endl', 'cin'];
const PROMPTS = ['Enter your age:', 'Enter your full name:', 'Enter your city:'];
const LABELS = ['Name: ', 'City: ', 'Age: '];

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length]!;
}

export function cardHint({ code, compileOutput = '' }: CardRun): string | null {
  const lines = code.replace(/\/\/.*$/gm, '').split('\n');
  const bare = lines.map((line) => line.replace(/"(?:\\.|[^"\\])*"/g, '""'));
  const source = bare.join('\n');
  const declared = new Map<string, string>();
  for (const match of source.matchAll(/\b(int|string|double|float|long|char)\s+([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)/g)) {
    for (const name of match[2]!.split(',')) declared.set(name.trim(), match[1]!);
  }
  const at = (test: RegExp) => bare.findIndex((line) => test.test(line)) + 1;

  // 1) اسم أمر مكتوب خطأ.
  for (let index = 0; index < bare.length; index += 1) {
    if (bare[index]!.trim().startsWith('#')) continue;
    for (const word of bare[index]!.match(/[A-Za-z_]\w*/g) ?? []) {
      if (word.length < 3 || declared.has(word) || STD_NAMES.includes(word) || ['std', 'int', 'main'].includes(word)) continue;
      const right = STD_NAMES.find((name) => distance(word, name) <= (name.length >= 6 ? 2 : 1));
      if (right) return `لاحظ أنك كتبت \`${word}\` في السطر ${index + 1}، والصحيح هو \`${right}\`.`;
    }
  }

  // 2) ما يقوله المترجم عن الكود الحالي.
  const error = compileOutput.match(/:(\d+):\d+:\s*error:\s*(.*)/);
  if (error) {
    const [, line, message] = error;
    const unknown = message!.match(/[‘'](\w+)[’'] was not declared/)?.[1];
    if (unknown) return `لاحظ أنك استعملت \`${unknown}\` في السطر ${line} دون أن تعرّفه. تأكد من اسم المتغير الذي خزّنت فيه القيمة.`;
    if (/expected [‘']?;/.test(message!)) return `لاحظ أن فاصلة منقوطة \`;\` ناقصة قرب السطر ${line}. انظر إلى آخر السطر الذي قبله.`;
    return `المترجم يقف عند السطر ${line}. افحص الأقواس وعلامات التنصيص والأسهم فيه.`;
  }

  // 3) القراءة.
  for (const match of source.matchAll(/cin\s*>>\s*([A-Za-z_]\w*)/g)) {
    const name = match[1]!;
    if (declared.get(name) === 'string') {
      return `لاحظ أن \`cin >>\` في السطر ${at(new RegExp(`cin\\s*>>\\s*${name}\\b`))} تقرأ كلمة واحدة فقط. اقرأ \`${name}\` باستعمال \`getline\`.`;
    }
  }
  const number = source.search(/cin\s*>>\s*(?!ws\b)\w+/);
  const reading = source.indexOf('getline', number);
  const firstGetlineEnd = reading >= 0 ? source.indexOf(';', reading) : -1;
  // افحص أول getline بعد قراءة الرقم فقط؛ قد يكون ws مستعملاً في getline التالي.
  const firstRead = number >= 0 && reading >= 0
    ? source.slice(number, firstGetlineEnd >= 0 ? firstGetlineEnd + 1 : undefined)
    : '';
  if (number >= 0 && reading >= 0 && !/\bws\b|ignore\s*\(/.test(firstRead)) {
    return 'لاحظ أن Enter يبقى بعد قراءة العمر، فيقرأ `getline` سطراً فارغاً. اكتب `cin >> ws` مكان `cin` داخل أول `getline`.';
  }

  // 4) نصوص الأسئلة والبطاقة.
  const text = lines.join('\n');
  for (const prompt of PROMPTS) {
    if (!text.includes(`"${prompt}"`)) return `لاحظ نص السؤال: المطلوب أن تطبع \`${prompt}\` حرفاً بحرف.`;
    const line = lines.findIndex((item) => item.includes(`"${prompt}"`));
    if (!/endl|\\n/.test(lines[line]!)) return `لاحظ أن السؤال في السطر ${line + 1} ينقصه \`endl\` بعده.`;
  }
  for (const label of LABELS) {
    if (!text.includes(`"${label}`)) return `لاحظ سطر البطاقة: المطلوب أن يبدأ بـ \`${label}\` بحرف أول كبير ومسافة بعد النقطتين.`;
  }
  return null;
}
