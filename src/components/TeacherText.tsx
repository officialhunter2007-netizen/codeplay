import { Fragment, type ReactNode } from 'react';

const codeSpeech: Record<string, string> = {
  '<<': 'عامل الإخراج',
  '>>': 'عامل الإدخال',
  '<': 'علامة أصغر',
  '>': 'علامة أكبر',
  '<=': 'أصغر من أو يساوي',
  '>=': 'أكبر من أو يساوي',
  '==': 'يساوي للمقارنة',
  '!=': 'لا يساوي',
  '&&': 'العامل المنطقي و',
  '||': 'العامل المنطقي أو',
  cout: 'سي أوت، أمر الطباعة',
  cin: 'سي إن، أمر القراءة',
  endl: 'إند إل، إنهاء السطر',
  'std::cout': 'سي أوت من النطاق القياسي',
  'std::cin': 'سي إن من النطاق القياسي',
  'std::endl': 'إند إل من النطاق القياسي',
  ';': 'فاصلة منقوطة',
  '::': 'عامل النطاق',
  '{': 'قوس معقوف يفتح',
  '}': 'قوس معقوف يغلق',
  '(': 'قوس يفتح',
  ')': 'قوس يغلق',
  '[': 'قوس مربع يفتح',
  ']': 'قوس مربع يغلق',
  '#': 'علامة المربع',
  '=': 'علامة الإسناد',
  '"': 'علامة تنصيص',
  'C++': 'سي بلس بلس',
  include: 'إنكلود، أمر التضمين',
  iostream: 'آي أوه ستريم، مكتبة الإدخال والإخراج',
  int: 'إنت، النوع الصحيح',
  main: 'مين، الدالة الرئيسية',
  return: 'ريترن، إرجاع القيمة',
  std: 'إس تي دي، النطاق القياسي',
  using: 'يوزينغ، أمر الاستخدام',
  namespace: 'نيم سبيس، نطاق الأسماء',
  void: 'فويد، دون قيمة مرجعة',
  string: 'سترينغ، النوع النصي',
  double: 'دبل، عدد عشري مزدوج الدقة',
  float: 'فلوت، عدد عشري',
  char: 'تشار، المحرف',
  bool: 'بول، القيمة المنطقية',
  auto: 'أوتو، استنتاج النوع',
  const: 'كونست، قيمة ثابتة',
  '#include <iostream>': 'تضمين مكتبة الإدخال والإخراج',
  'using namespace std;': 'استخدام نطاق الأسماء القياسي',
  'return 0;': 'إرجاع صفر، أي نهاية ناجحة',
  'int main()': 'إنت مين، الدالة الرئيسية',
};

const stringLiteralSource = String.raw`"(?:[^"\\\n]|\\.)*"`;
// Arabic prose may contain a raw quote, a semicolon, or a full stop. Never treat
// those as automatic code tokens: only explicit backticks and unambiguous C++
// keywords/operators become chips outside backticks.
const codeTokenSource = String.raw`#include[ \t]*<[ \t]*[A-Za-z][A-Za-z0-9_./-]*[ \t]*>|using[ \t]+namespace[ \t]+std[ \t]*;|return[ \t]+0[ \t]*;|int[ \t]+main[ \t]*\([ \t]*\)|std::(?:cout|cin|endl)|(?<![A-Za-z0-9_])C\+\+|\b(?:cout|cin|endl|include|iostream|int|main|return|std|using|namespace|void|string|double|float|char|bool|auto|const)\b|<<|>>|<=|>=|==|!=|::|&&|\|\||[{}()\[\]#=<>]`;
const speechTokenSource = `${stringLiteralSource}|${codeTokenSource}`;
const completeCodeTokenPattern = new RegExp(`^(?:${codeTokenSource})$`);
const partialTokenCandidates = [
  '#include <iostream>',
  'using namespace std;',
  'return 0;',
  'int main()',
  'std::cout',
  'std::cin',
  'std::endl',
  'C++',
  'cout',
  'cin',
  'endl',
  'include',
  'iostream',
  'namespace',
  'return',
  'string',
  'double',
  'float',
  'using',
  'const',
  'main',
  'void',
  'char',
  'bool',
  'auto',
  'int',
  'std',
  '<<',
  '>>',
  '<=',
  '>=',
  '==',
  '!=',
  '::',
  '&&',
  '||',
];
const deferrableCompleteTokens = new Set(['<', '>', ':', 'C', 'C+']);
const longestTokenLength = Math.max(...partialTokenCandidates.map((token) => token.length));

interface TeacherTextPart {
  kind: 'text' | 'code';
  text: string;
  start: number;
  end: number;
  pending: boolean;
}

function directCodeSpeech(token: string): string | undefined {
  const normalized = token.trim()
    .replace(/\s+/g, ' ')
    .replace(/\s+([();])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/<\s+/g, '<')
    .replace(/\s+>/g, '>');
  const direct = codeSpeech[normalized];
  if (direct) return direct;
  const include = normalized.match(/^#include\s*<\s*([A-Za-z][A-Za-z0-9_./-]*)\s*>$/);
  if (include) {
    const header = include[1] === 'iostream' ? 'مكتبة الإدخال والإخراج' : `مكتبة ${include[1]}`;
    return `تضمين ${header}`;
  }
  if (/^"(?:[^"\\\n]|\\.)*"$/.test(normalized)) {
    const content = normalized.slice(1, -1).replace(/\\(["\\])/g, '$1');
    return content ? `النص ${content}` : 'نص فارغ';
  }
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(normalized)) return `المعرّف ${normalized}`;
  if (/^\d+(?:\.\d+)?$/.test(normalized)) return `الرقم ${normalized}`;
  return undefined;
}

export function codeSpeechLabel(token: string): string {
  const visibleToken = token.replace(/`/g, '');
  const direct = directCodeSpeech(visibleToken);
  if (direct) return direct;
  return visibleToken.replace(new RegExp(speechTokenSource, 'g'), (match) =>
    ` ${directCodeSpeech(match) ?? match} `,
  ).replace(/\s+/g, ' ').trim();
}

function isCompleteCodeToken(token: string): boolean {
  return completeCodeTokenPattern.test(token);
}

/**
 * Claude often quotes a short code fragment with Arabic guillemets, e.g.
 * `«";»`, `«"»`, or `«"Good"»`. Those are code, not Arabic prose: render the
 * content as an LTR chip and drop the prose quotes around it. Mixed fragments
 * are accepted only when their non-string part is ASCII, so ordinary Arabic
 * words inside «...» stay prose.
 */
function isGuillemetQuotedCode(content: string): boolean {
  const trimmed = content.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) return false;
  const outsideStringLiterals = trimmed.replace(/"(?:[^"\\\n]|\\.)*"/g, '""');
  if (/[\u0600-\u06FF]/.test(outsideStringLiterals)) return false;
  if (!/^[\x20-\x7E]+$/.test(outsideStringLiterals)) return false;
  return /[A-Za-z0-9_<>={}\[\]();"'`:,.!?+\-*/%&|#]/.test(trimmed);
}

function trailingPartialStart(text: string): number | null {
  const firstPossibleStart = Math.max(0, text.length - longestTokenLength);
  const completeTokens = Array.from(text.matchAll(new RegExp(codeTokenSource, 'g')));
  for (let start = firstPossibleStart; start < text.length; start += 1) {
    const candidate = text.slice(start);
    const partial = candidate.trimEnd();
    if (!partial || partial !== partial.trimStart()) continue;
    // Colons are prose punctuation until a second colon completes the C++ scope operator.
    if (partial === ':') continue;
    if (start > 0 && /^[A-Za-z0-9_]/.test(partial) && /[A-Za-z0-9_]/.test(text[start - 1])) continue;
    if (isCompleteCodeToken(partial) && !deferrableCompleteTokens.has(partial)) continue;
    const belongsToCompleteToken = completeTokens.some((match) =>
      match.index < start && match.index + match[0].length === text.length,
    );
    if (belongsToCompleteToken) continue;
    const hasTrailingWhitespace = partial.length !== candidate.length;
    const isPartial = partialTokenCandidates.some((token) => {
      if (partial.length >= token.length || !token.startsWith(partial)) return false;
      return !hasTrailingWhitespace || /[ \t]/.test(token[partial.length]);
    });
    if (isPartial) return start;
  }
  return null;
}

function parseTeacherText(text: string, deferPartial: boolean): TeacherTextPart[] {
  const parts: TeacherTextPart[] = [];
  let source = text;
  let trailingPartial: { text: string; start: number } | null = null;
  const hasUnclosedBacktick = ((text.match(/`/g) ?? []).length % 2) === 1;
  if (deferPartial && !hasUnclosedBacktick) {
    const partialStart = trailingPartialStart(text);
    if (partialStart !== null) {
      trailingPartial = { text: text.slice(partialStart), start: partialStart };
      source = text.slice(0, partialStart);
    }
  }

  const pushPart = (
    kind: TeacherTextPart['kind'],
    value: string,
    start: number,
    pending = false,
    end = start + value.length,
  ) => {
    if (!value) return;
    const previous = parts[parts.length - 1];
    const hasVisibleBoundary = previous ? previous.end === previous.start + previous.text.length : false;
    if (previous && previous.kind === kind && previous.pending === pending
      && previous.end === start && hasVisibleBoundary) {
      previous.text += value;
      previous.end = end;
      return;
    }
    parts.push({ kind, text: value, start, end, pending });
  };

  const pushPlain = (value: string, start: number) => {
    const tokens: Array<{ index: number; text: string; start: number; end: number }> = [];
    const quotedRanges: Array<{ from: number; to: number }> = [];
    for (const match of value.matchAll(/«([^«»\n]{1,120})»/g)) {
      const content = match[1] ?? '';
      if (!isGuillemetQuotedCode(content)) continue;
      const from = match.index;
      const to = from + match[0].length;
      quotedRanges.push({ from, to });
      tokens.push({ index: from, text: content, start: from + 1, end: to });
    }
    for (const match of value.matchAll(new RegExp(codeTokenSource, 'g'))) {
      const from = match.index;
      const to = from + match[0].length;
      if (quotedRanges.some((range) => from >= range.from && from < range.to)) continue;
      tokens.push({ index: from, text: match[0], start: from, end: to });
    }
    tokens.sort((left, right) => left.index - right.index);
    let plainCursor = 0;
    for (const token of tokens) {
      if (token.index < plainCursor) continue;
      if (token.index > plainCursor) pushPart('text', value.slice(plainCursor, token.index), start + plainCursor);
      pushPart('code', token.text, start + token.start, false, start + token.end);
      plainCursor = token.end;
    }
    if (plainCursor < value.length) pushPart('text', value.slice(plainCursor), start + plainCursor);
  };

  let cursor = 0;
  for (const match of source.matchAll(/`([^`]*)`|`([^`]*)$/g)) {
    const index = match.index;
    if (index > cursor) pushPlain(source.slice(cursor, index), cursor);
    const content = match[1] ?? match[2] ?? '';
    const closed = match[1] !== undefined;
    if (content) {
      pushPart('code', content, index + 1, closed ? false : deferPartial, index + match[0].length);
    }
    cursor = index + match[0].length;
  }
  if (cursor < source.length) pushPlain(source.slice(cursor), cursor);
  if (trailingPartial) pushPart('code', trailingPartial.text, trailingPartial.start, true);
  return parts;
}

export function spokenTeacherText(text: string): string {
  const parts = parseTeacherText(text, false);
  return parts.map((part, index) => {
    if (part.kind === 'code') return ` ${codeSpeechLabel(part.text)} `;
    const previous = parts[index - 1];
    const punctuation = part.text.match(/^[.,!?;:،؛؟…]/)?.[0];
    if (previous?.kind === 'code' && punctuation && codeSpeechLabel(previous.text).includes(punctuation)) {
      return part.text.slice(punctuation.length);
    }
    return part.text;
  }).join('')
    .replace(/[`«»]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const adjacentPunctuationPattern = /^[.,!?;:،؛؟…]+/;
const phraseWhitespacePattern = /^[ \t]+$/;

const codeSyntaxPattern = /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<string>"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(?<keyword>#include\b|\b(?:alignas|auto|break|case|catch|class|const|constexpr|continue|default|delete|do|else|enum|explicit|extern|false|for|friend|goto|if|inline|mutable|namespace|new|nullptr|operator|private|protected|public|register|requires|return|signed|sizeof|static|struct|switch|template|this|throw|true|try|typedef|typename|union|unsigned|using|virtual|volatile|while)\b)|(?<type><[A-Za-z][A-Za-z0-9_./-]*>|\b(?:bool|char|double|float|int|long|short|size_t|string|void|wchar_t)\b)|(?<number>\b\d+(?:\.\d+)?\b)|(?<function>\b[A-Za-z_][A-Za-z0-9_]*(?=\s*\()|\b(?:cin|cout|endl|std)\b)|(?<operator><<|>>|<=|>=|==|!=|&&|\|\||::|[+\-*/%=<>!&|{}()\[\];,.#])/g;

/** تلوين خفيف لـ C++ يصلح للمقتطفات والكلمات المضمنة دون تغيير النص. */
export function HighlightedCode({ text }: { text: string }): ReactNode {
  const rendered: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(codeSyntaxPattern)) {
    if (match.index > cursor) rendered.push(<Fragment key={`plain-${cursor}`}>{text.slice(cursor, match.index)}</Fragment>);
    const kind = Object.entries(match.groups ?? {}).find(([, value]) => value !== undefined)?.[0] ?? 'identifier';
    rendered.push(<span className={`code-syntax-${kind}`} key={`syntax-${match.index}`}>{match[0]}</span>);
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) rendered.push(<Fragment key={`plain-${cursor}`}>{text.slice(cursor)}</Fragment>);
  return rendered;
}

function renderCodeToken(part: TeacherTextPart): ReactNode {
  const speech = part.pending ? '' : codeSpeechLabel(part.text);
  return (
    <span
      className="teacher-code-token"
      dir="ltr"
      aria-hidden={part.pending || undefined}
      data-teacher-code-pending={part.pending ? 'true' : undefined}
      key={`code-${part.start}`}
    >
      <code className="teacher-inline-code" aria-hidden="true" dir="ltr"><HighlightedCode text={part.text} /></code>
      {speech && <span className="sr-only">{speech}</span>}
    </span>
  );
}

export function TeacherInlineText({ text, deferPartial = true }: { text: string; deferPartial?: boolean }): ReactNode {
  const parts = parseTeacherText(text, deferPartial);
  const rendered: ReactNode[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    if (part.kind === 'text') {
      rendered.push(<Fragment key={`text-${part.start}`}>{part.text}</Fragment>);
      continue;
    }

    const phraseParts: TeacherTextPart[] = [part];
    let lastIndex = index;
    while (lastIndex + 1 < parts.length) {
      const previousPart = phraseParts[phraseParts.length - 1];
      const nextPart = parts[lastIndex + 1];
      const isAdjacent = nextPart.start === previousPart.end;
      if (nextPart.kind === 'code' && isAdjacent) {
        phraseParts.push(nextPart);
        lastIndex += 1;
        continue;
      }
      const followingPart = parts[lastIndex + 2];
      if (nextPart.kind === 'text' && phraseWhitespacePattern.test(nextPart.text) && isAdjacent
        && followingPart?.kind === 'code'
        && followingPart.start === nextPart.end) {
        phraseParts.push(nextPart, followingPart);
        lastIndex += 2;
        continue;
      }
      break;
    }

    const lastPart = phraseParts[phraseParts.length - 1];
    const next = parts[lastIndex + 1];
    const punctuation = next?.kind === 'text' && next.start === lastPart.end
      ? next.text.match(adjacentPunctuationPattern)?.[0] ?? ''
      : '';
    let remainingText = '';
    let remainingTextStart = -1;
    if (punctuation && next?.kind === 'text') {
      remainingText = next.text.slice(punctuation.length);
      remainingTextStart = next.start + punctuation.length;
      lastIndex += 1;
    }

    rendered.push(
      <span className="teacher-code-phrase" dir="rtl" key={`phrase-${part.start}`}>
        <bdi dir="ltr">
          {phraseParts.map((phrasePart) => phrasePart.kind === 'code'
            ? renderCodeToken(phrasePart)
            : <Fragment key={`space-${phrasePart.start}`}>{phrasePart.text}</Fragment>)}
        </bdi>
        {punctuation}
      </span>,
    );
    if (remainingText) {
      rendered.push(<Fragment key={`text-${remainingTextStart}`}>{remainingText}</Fragment>);
    }
    index = lastIndex;
  }
  return rendered;
}
