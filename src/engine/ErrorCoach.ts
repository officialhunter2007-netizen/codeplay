import errorEntries from '../packs/cpp/errors.json';
import type { CodeRange, Emotion, ExecutionResult } from '../types/scene';

export interface ErrorEntry {
  id: string;
  patterns: string[];
  title: string;
  explanation: string;
  hints: [string, string, string] | string[];
  fix: string;
  anchor: string;
  variants: string[];
}

export interface StructuredError {
  error_id: string;
  signature: string;
  line: number;
  column: number;
  raw_message: string;
  title: string;
  explanation: string;
  highlight: CodeRange;
  suggested_fix: string;
  /** Exact source-aware wording; generic dictionary text must not override it. */
  guidance?: string;
  fix_instruction?: string;
  fix_label?: string;
}

export interface StaticFinding {
  id: string;
  line: number;
  column: number;
  message: string;
  severity: 'info' | 'warning';
  /** Optional v2 evidence; legacy consumers may ignore these fields. */
  confidence?: 'high' | 'medium' | 'low';
  range?: CodeRange;
  candidateFix?: { range: CodeRange; replacement: string };
  params?: Record<string, string>;
}

export interface CoachFeedback {
  error: StructuredError;
  level: 1 | 2 | 3;
  message: string;
  hint: string;
  offerGhost: boolean;
}

const entries = errorEntries as ErrorEntry[];
export const errorDictionary: ReadonlyMap<string, ErrorEntry> = new Map(entries.map((entry) => [entry.id, entry]));

function safeRegex(pattern: string): RegExp | null {
  try { return new RegExp(pattern, 'ims'); } catch { return null; }
}

function lineText(code: string, line: number): string {
  return code.split('\n')[Math.max(0, line - 1)] ?? '';
}

/** Blanks comments without moving the remaining one-based source columns. */
function codeWithCommentsBlanked(text: string): string {
  let result = '';
  let quote = '';
  let index = 0;
  while (index < text.length) {
    const character = text[index];
    const next = text[index + 1];
    if (quote) {
      result += character;
      if (character === '\\' && next) {
        result += next;
        index += 2;
        continue;
      }
      if (character === quote) quote = '';
      index += 1;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      result += character;
      index += 1;
      continue;
    }
    if (character === '/' && next === '/') break;
    if (character === '/' && next === '*') {
      const closing = text.indexOf('*/', index + 2);
      const end = closing === -1 ? text.length : closing + 2;
      result += ' '.repeat(end - index);
      index = end;
      continue;
    }
    result += character;
    index += 1;
  }
  return result;
}

function codeWithCommentsAndStringsBlanked(text: string): string {
  const source = codeWithCommentsBlanked(text);
  let result = '';
  let quote = '';
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (character === quote && !isEscaped(source, index)) {
        result += character;
        quote = '';
      } else {
        result += ' ';
      }
      continue;
    }
    result += character;
    if (character === '"' || character === "'") quote = character;
  }
  return result;
}

function statementEndColumn(text: string): number {
  return Math.max(1, codeWithCommentsBlanked(text).trimEnd().length + 1);
}

function strayStreamIndex(text: string): number {
  const semicolon = codeWithCommentsBlanked(text).indexOf(';');
  if (semicolon < 0) return -1;
  const source = codeWithCommentsBlanked(text).slice(0, semicolon).trimEnd();
  return source.endsWith('<') && !source.endsWith('<<') ? source.length - 1 : -1;
}

function streamWithoutValueIndex(text: string): number {
  const source = codeWithCommentsBlanked(text);
  const semicolon = source.indexOf(';');
  if (semicolon < 0) return -1;
  const stream = source.lastIndexOf('<<', semicolon);
  return stream >= 0 && /^\s*;/.test(source.slice(stream + 2)) ? stream : -1;
}

function needsSemicolon(text: string): boolean {
  const statement = codeWithCommentsBlanked(text).trim();
  if (!statement || /[;{}:]$/.test(statement) || statement.startsWith('#') || statement.endsWith('\\')) return false;
  if (/^(?:if|for|while|switch|catch|else|do|try)\b/.test(statement)) return false;
  if (/\b(?:int|void|string|double|float|char|bool|auto)\s+[A-Za-z_]\w*\s*\([^;]*\)$/.test(statement)) return false;
  return /\b(?:cout|cin|return|int|string|double|float|char|bool|auto)\b/.test(statement)
    || /\busing\s+namespace\b/.test(statement)
    || statement.includes('=');
}

interface UnterminatedString {
  line: number;
  openColumn: number;
  insertionColumn: number;
  content: string;
  following: string;
  side: 'opening' | 'closing';
  closingQuoteLine?: number;
  replacement?: { from: number; to: number; endLine?: number; text: string };
}

function isEscaped(text: string, index: number): boolean {
  let slashes = 0;
  for (let cursor = index - 1; cursor >= 0 && text[cursor] === '\\'; cursor -= 1) slashes += 1;
  return slashes % 2 === 1;
}

function coutStringReplacementAtLine(text: string, line: number): UnterminatedString | null {
  const source = codeWithCommentsBlanked(text);
  const cout = /\b(?:std::)?\s*cout\s*<</.exec(source);
  if (!cout) return null;
  const valueStart = cout.index + cout[0].length;
  const remainder = source.slice(valueStart);
  const nextStream = remainder.indexOf('<<');
  const semicolon = remainder.indexOf(';');
  const boundaries = [nextStream, semicolon].filter((index) => index >= 0);
  if (!boundaries.length) return null;
  const valueEnd = valueStart + Math.min(...boundaries);
  const raw = source.slice(valueStart, valueEnd);
  const trimmed = raw.trim();
  let quoteCount = 0;
  for (let index = 0; index < trimmed.length; index += 1) {
    if (trimmed[index] === '"' && !isEscaped(trimmed, index)) quoteCount += 1;
  }
  // One quote is an ordinary missing opener/closer handled below. A valid
  // literal is left untouched; two or more malformed quotes need one exact,
  // normalized replacement rather than another speculative insertion.
  if (quoteCount < 2 || /^"(?:[^"\\]|\\.)*"$/.test(trimmed)) return null;
  const leadingQuotes = trimmed.match(/^"+/)?.[0].length ?? 0;
  const trailingQuotes = trimmed.match(/"+$/)?.[0].length ?? 0;
  const allQuotes = /^"+$/.test(trimmed);
  const content = allQuotes ? '' : trimmed.slice(leadingQuotes, trimmed.length - trailingQuotes);
  // Adjacent literals or embedded quotes are ambiguous; never guess a repair.
  if (!allQuotes && (!content || content.includes('"') || content.includes('\\'))) return null;
  const trimmedStart = valueStart + (raw.match(/^\s*/)?.[0].length ?? 0);
  const trimmedEnd = trimmedStart + trimmed.length;
  const replacement = { from: trimmedStart + 1, to: trimmedEnd + 1, text: `"${content}"` };
  return {
    line,
    openColumn: trimmedStart + 1,
    insertionColumn: replacement.from,
    content: (content.trim() || 'النص').slice(0, 40),
    following: source.slice(valueEnd).trimStart(),
    side: 'opening',
    replacement,
  };
}

function unterminatedStringAtLine(text: string, line: number): UnterminatedString | null {
  const source = codeWithCommentsBlanked(text);
  const normalizedCoutString = coutStringReplacementAtLine(text, line);
  if (normalizedCoutString) return normalizedCoutString;

  // Also repair damage from an earlier misplaced fix: name"" means the name
  // belongs inside one pair of quotes, not outside an empty string literal.
  const duplicatedClosing = /<<\s*([^<";]+?)\s*("{2,})\s*(?=<<|;)/.exec(source);
  if (duplicatedClosing) {
    const literal = duplicatedClosing[1].trim();
    if (literal) {
      const literalOffset = duplicatedClosing.index + duplicatedClosing[0].indexOf(literal);
      const quoteOffset = duplicatedClosing.index + duplicatedClosing[0].indexOf(duplicatedClosing[2]);
      const to = quoteOffset + duplicatedClosing[2].length + 1;
      return {
        line,
        openColumn: quoteOffset + 1,
        insertionColumn: literalOffset + 1,
        content: literal.slice(0, 40),
        following: text.slice(to - 1).trimStart(),
        side: 'opening',
        replacement: { from: literalOffset + 1, to, text: `"${literal}"` },
      };
    }
  }

  let openQuote = -1;
  let inCharacter = false;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (openQuote < 0 && character === "'" && !isEscaped(source, index)) inCharacter = !inCharacter;
    if (character !== '"' || inCharacter || isEscaped(source, index)) continue;
    openQuote = openQuote < 0 ? index : -1;
    if (openQuote >= 0) inCharacter = false;
  }
  if (openQuote < 0) return null;

  const remainder = text.slice(openQuote + 1);
  const beforeQuote = text.slice(0, openQuote);
  const previousStream = beforeQuote.lastIndexOf('<<');
  const beforeLiteral = previousStream >= 0 ? beforeQuote.slice(previousStream + 2) : '';
  const literal = beforeLiteral.trim();
  if (previousStream >= 0 && literal && /^\s*(?:<<|;)/.test(remainder)) {
    // A quoted expression before the unmatched quote is ambiguous, not proof
    // that another opener belongs at the start of the whole expression.
    if (literal.includes('"') || literal.includes('\\')) return null;
    const literalOffset = previousStream + 2 + beforeLiteral.indexOf(literal);
    return {
      line,
      openColumn: openQuote + 1,
      insertionColumn: literalOffset + 1,
      content: literal.slice(0, 40),
      following: remainder.trimStart(),
      side: 'opening',
    };
  }

  const stream = /\s*<<\s*(?:endl\b)?/.exec(remainder);
  const semicolon = remainder.indexOf(';');
  const contentEnd = stream?.index ?? (semicolon >= 0 ? semicolon : remainder.trimEnd().length);
  const rawContent = remainder.slice(0, contentEnd);
  const content = rawContent.trim();
  const following = remainder.slice(rawContent.trimEnd().length).trimStart();
  // Close before whitespace that separates the text from << or ;. This keeps
  // the repaired line idiomatic: "text" << endl; rather than "text "<< endl;.
  const insertionColumn = openQuote + rawContent.trimEnd().length + 2;
  return {
    line,
    openColumn: openQuote + 1,
    insertionColumn,
    content: content.slice(0, 40),
    following,
    side: 'closing',
  };
}

function firstUnterminatedString(code: string, preferredLine?: number): UnterminatedString | null {
  const lines = code.split('\n');
  // A closing quote on the next line is misplaced, not missing. Join only the
  // unambiguous two-line form; arbitrary multiline strings remain untouched.
  for (let index = 0; index < lines.length - 1; index += 1) {
    const finding = unterminatedStringAtLine(lines[index] ?? '', index + 1);
    if (finding?.side !== 'closing' || finding.replacement || finding.following.trim() || lines[index].trimEnd().endsWith('\\')) continue;
    const nextLine = lines[index + 1] ?? '';
    const closingQuote = /^\s*"(?=\s*(?:<<|;))/.exec(nextLine);
    if (!closingQuote) continue;
    return {
      ...finding,
      following: nextLine.slice(closingQuote[0].length).trimStart(),
      closingQuoteLine: index + 2,
      replacement: {
        from: finding.insertionColumn,
        endLine: index + 2,
        to: closingQuote[0].length + 1,
        text: '"',
      },
    };
  }
  const candidates = preferredLine
    ? [preferredLine - 1, ...lines.map((_, index) => index).filter((index) => index !== preferredLine - 1)]
    : lines.map((_, index) => index);
  for (const index of candidates) {
    const finding = unterminatedStringAtLine(lines[index] ?? '', index + 1);
    if (finding) return finding;
  }
  return null;
}

function preciseHighlight(code: string, entry: ErrorEntry, line: number, column: number, raw: string): CodeRange {
  const lines = code.split('\n');
  const totalLines = Math.max(1, lines.length);
  const safeLine = Math.max(1, Math.min(line || 1, totalLines));

  if (entry.id === 'unterminated_string') {
    const finding = firstUnterminatedString(code, safeLine);
    if (finding?.replacement) return { line: finding.line, from: finding.replacement.from, to: finding.replacement.to, endLine: finding.replacement.endLine, style: 'error' };
    if (finding) return { line: finding.line, from: finding.insertionColumn, to: finding.insertionColumn, style: 'error' };
  }
  if (entry.id === 'single_stream_operator') {
    const source = codeWithCommentsAndStringsBlanked(lineText(code, safeLine));
    const match = /\b(?:std::\s*)?cout\s*<(?!<)/.exec(source);
    if (match) {
      const column = match.index + match[0].length;
      return { line: safeLine, from: column, to: column + 1, style: 'error' };
    }
  }
  if (entry.id === 'stray_stream_operator') {
    const stray = strayStreamIndex(lineText(code, safeLine));
    if (stray >= 0) return { line: safeLine, from: stray + 1, to: stray + 2, style: 'error' };
  }
  if (entry.id === 'stream_without_value') {
    const stream = streamWithoutValueIndex(lineText(code, safeLine));
    if (stream >= 0) return { line: safeLine, from: stream + 1, to: stream + 3, style: 'error' };
  }
  if (entry.id === 'missing_stream_operator') {
    const source = lineText(code, safeLine);
    const match = /\bendl\b/.exec(source);
    if (match) {
      const beforeEndl = source.slice(0, match.index);
      const semicolon = beforeEndl.trimEnd().endsWith(';') ? beforeEndl.trimEnd().length - 1 : -1;
      return semicolon >= 0
        ? { line: safeLine, from: semicolon + 1, to: semicolon + 2, style: 'error' }
        : { line: safeLine, from: match.index + 1, to: match.index + 1, style: 'error' };
    }
  }
  if (/^missing_(?:closing|opening)_(?:brace|paren)$/.test(entry.id)) {
    const finding = inspectCode(code).find((candidate) => candidate.id === entry.id);
    if (finding) return { line: finding.line, from: finding.column, to: finding.column + 1, style: 'error' };
  }
  if (entry.id === 'missing_semicolon') {
    let targetLine = safeLine;
    // Prefer an incomplete statement on the reported line itself. Only look
    // backwards when that line cannot be the statement missing its semicolon.
    if (!needsSemicolon(lineText(code, safeLine))) {
      for (let candidate = safeLine - 1; candidate >= Math.max(1, safeLine - 2); candidate -= 1) {
        const text = lineText(code, candidate);
        if (!codeWithCommentsBlanked(text).trim()) continue;
        if (needsSemicolon(text)) targetLine = candidate;
        break;
      }
    }
    const insertion = statementEndColumn(lineText(code, targetLine));
    return { line: targetLine, from: insertion, to: insertion, style: 'error' };
  }
  if (entry.anchor === 'line_end_previous') {
    const insertion = statementEndColumn(lineText(code, safeLine));
    return { line: safeLine, from: insertion, to: insertion, style: 'error' };
  }
  const text = lineText(code, safeLine);
  const anchor = entry.anchor === 'Cout|cout' || entry.anchor === 'Endl|endl' || entry.anchor === 'Cin|cin'
    ? entry.anchor
    : entry.anchor === 'include' ? '#include|iostream'
      : entry.anchor === 'main' ? 'main'
        : entry.anchor === 'return|brace' ? 'return|}'
          : entry.anchor === 'quote' ? '"'
            : entry.anchor === 'brace' ? '[{}]'
              : entry.anchor === 'paren' ? '[()]'
                : entry.anchor === '=' ? '='
                  : null;
  if (anchor) {
    const matchText = misspelledIdentifiers[entry.id] ? codeWithCommentsAndStringsBlanked(text) : text;
    const matches = safeRegex(anchor) ? Array.from(matchText.matchAll(new RegExp(anchor, 'g'))) : [];
    const match = matches.sort((left, right) =>
      Math.abs((left.index ?? 0) + 1 - column) - Math.abs((right.index ?? 0) + 1 - column))[0];
    if (match?.index !== undefined) {
      return { line: safeLine, from: match.index + 1, to: match.index + match[0].length + 1, style: 'error' };
    }
    const first = safeRegex(anchor)?.exec(matchText);
    if (first?.index !== undefined) {
      return { line: safeLine, from: first.index + 1, to: first.index + first[0].length + 1, style: 'error' };
    }
  }
  const rawWord = raw.match(/‘([^’]+)’|'([^']+)'|`([^`]+)`/)?.slice(1).find(Boolean);
  if (rawWord && text.includes(rawWord)) {
    const positions: number[] = [];
    let cursor = 0;
    while (cursor <= text.length) {
      const index = text.indexOf(rawWord, cursor);
      if (index < 0) break;
      positions.push(index);
      cursor = index + rawWord.length;
    }
    const index = positions.sort((left, right) => Math.abs(left + 1 - column) - Math.abs(right + 1 - column))[0];
    if (index !== undefined) {
      const from = index + 1;
      return { line: safeLine, from, to: from + rawWord.length, style: 'error' };
    }
  }
  const from = Math.max(1, Math.min(column || 1, text.length + 1));
  const to = Math.min(text.length + 1, Math.max(from + 1, (column || 1) + 8));
  return { line: safeLine, from, to: Math.max(from, to), style: 'error' };
}

const compilerLocationPattern = /(?:<stdin>|main(?:\.cpp)+|[^\s:]+\.(?:cpp|cc|cxx)):(\d+)(?::(\d+))?/;

export function classifyCompilerMessage(rawMessage: string, code = ''): ErrorEntry | undefined {
  const namespaceHint = /note:.*std::(?:cout|cin|endl)|‘std::(?:cout|cin|endl)’/.test(rawMessage);
  const candidates = namespaceHint
    ? [...entries].sort((a, b) => Number(b.id === 'missing_namespace_std') - Number(a.id === 'missing_namespace_std'))
    : entries;
  const direct = candidates.find((entry) => {
    // A generic expected-quote diagnostic is not evidence of an open string.
    if (entry.id === 'unterminated_string' && !/missing terminating|unterminated[^\n]*string/i.test(rawMessage)) return false;
    return entry.patterns.some((pattern) => safeRegex(pattern)?.test(rawMessage));
  });
  const findings = inspectCode(code);
  const line = Number(rawMessage.match(compilerLocationPattern)?.[1] ?? 0);
  const localFindings = line ? findings.filter((finding) => finding.line === line) : findings;
  const primary = (localFindings[0] ?? findings[0])
    ? errorDictionary.get((localFindings[0] ?? findings[0])!.id)
    : undefined;
  const unterminated = findings.find((finding) => finding.id === 'unterminated_string' && (!line || finding.line === line));
  const stream = localFindings.find((finding) => ['stray_stream_operator', 'stream_without_value', 'missing_stream_operator'].includes(finding.id));
  const source = line ? lineText(code, line) : '';

  if (stream && /primary-expression|statement cannot resolve|expected\s*['‘];['’]\s*before\s*['‘]endl['’]/i.test(rawMessage)) {
    return errorDictionary.get(stream.id) ?? direct;
  }
  if (direct?.id === 'missing_semicolon' && /primary-expression/i.test(rawMessage) && source.includes(';')) {
    return errorDictionary.get('expected_primary_expression') ?? direct;
  }
  // A malformed quoted name can surface as an undeclared identifier or stray
  // UTF-8 bytes. Prefer the demonstrable quote repair unless Cout/Endl/Cin is
  // actually present and is the confirmed spelling mistake.
  if (unterminated && direct && ['cout_not_declared', 'endl_not_declared', 'cin_not_declared', 'undeclared_variable', 'stray_character'].includes(direct.id)
    && !misspelledIdentifierInCode(direct.id, code)) {
    return errorDictionary.get('unterminated_string') ?? primary;
  }
  // Identifier and delimiter diagnostics are more specific than a string or
  // semicolon error elsewhere in the same malformed program.
  if (direct && !['missing_semicolon', 'expected_primary_expression', 'expected_unqualified_id'].includes(direct.id)) return direct;
  // A missing quote makes the compiler emit semicolon/expression errors next.
  if (unterminated && direct?.id !== 'unterminated_string') return errorDictionary.get('unterminated_string') ?? primary;
  if (direct) return direct;
  return primary;
}

function codeFromCompilerExcerpt(block: string, line: number): string {
  if (!line) return '';
  const prefix = new RegExp(`^\\s*${line}\\s*\\|\\s?`);
  const excerpt = block.split('\n').find((candidate) => prefix.test(candidate) && !/error:/i.test(candidate));
  if (!excerpt) return '';
  const source = excerpt.replace(prefix, '');
  return source ? `${'\n'.repeat(Math.max(0, line - 1))}${source}` : '';
}

const misspelledIdentifiers: Record<string, string> = {
  cout_not_declared: '(?:Cout)',
  endl_not_declared: '(?:Endl)',
  cin_not_declared: '(?:Cin)',
  misspelled_std_name: '(?:cot|coutt|cuot)',
};

function misspelledIdentifierInCode(errorId: string, code: string): string | null {
  const identifier = misspelledIdentifiers[errorId];
  if (!identifier) return null;
  const pattern = new RegExp(`\\b${identifier}\\b`);
  return code.split('\n').some((line) => pattern.test(codeWithCommentsAndStringsBlanked(line))) ? identifier : null;
}

interface SourceRepair {
  id: string;
  fix: string;
  highlight: CodeRange;
  message: string;
  instruction: string;
  label: string;
}

interface CoutColonRepair extends SourceRepair {
  id: 'missing_semicolon';
  fix: ';';
}

function coutColonRepair(code: string, preferredLine?: number): CoutColonRepair | null {
  const lines = code.split('\n');
  const candidates = preferredLine
    ? [preferredLine - 1, ...lines.map((_, index) => index).filter((index) => index !== preferredLine - 1)]
    : lines.map((_, index) => index);
  for (const index of candidates) {
    const source = codeWithCommentsBlanked(lines[index] ?? '');
    const match = /^(\s*(?:std::)?\s*cout\s*<<\s*"(?:[^"\\]|\\.)*"\s*):\s*$/.exec(source);
    if (!match) continue;
    const line = index + 1;
    const colonColumn = match[1].length + 1;
    const nextLine = lines[index + 1] ?? '';
    const hasStrayEmptyLiteral = /^\s*""\s*$/.test(nextLine);
    const strayLine = hasStrayEmptyLiteral ? index + 2 : undefined;
    const highlight: CodeRange = {
      line,
      from: colonColumn,
      to: hasStrayEmptyLiteral ? nextLine.length + 1 : colonColumn + 1,
      endLine: strayLine,
      style: 'error',
    };
    return {
      id: 'missing_semicolon',
      fix: ';',
      highlight,
      message: hasStrayEmptyLiteral
        ? `المشكلة ليست في إضافة «;» فقط: السطر ${line} ينتهي بنقطتين «:»، والسطر ${strayLine} يحتوي نصاً فارغاً مستقلاً «""». استبدل النقطتين والسطر الزائد بفاصلة منقوطة واحدة «;»، ثم شغّل.`
        : `السطر ${line} ينتهي بنقطتين «:» بدلاً من فاصلة منقوطة. استبدل «:» نفسها بـ «;»؛ لا تضف «;» بعد النقطتين، ثم شغّل.`,
      instruction: hasStrayEmptyLiteral
        ? `استبدال النقطتين في نهاية السطر ${line} والنص الفارغ المستقل في السطر ${strayLine} بفاصلة منقوطة واحدة «;».`
        : `استبدال النقطتين «:» في نهاية السطر ${line} بفاصلة منقوطة «;» دون ترك النقطتين في مكانهما.`,
      label: hasStrayEmptyLiteral ? 'استبدلت النقطتين بالفاصلة المنقوطة وأزلت النص الفارغ الزائد' : 'استبدلت النقطتين بالفاصلة المنقوطة',
    };
  }
  return null;
}

function strayStringLiteralAtLine(lines: string[], index: number): SourceRepair | null {
  if (index < 1 || index >= lines.length) return null;
  const source = codeWithCommentsBlanked(lines[index] ?? '');
  const match = /^\s*((?:"(?:[^"\\]|\\.)*"\s*)+)(?:([:;])\s*)?$/.exec(source);
  if (!match) return null;
  const previous = codeWithCommentsBlanked(lines[index - 1] ?? '').trim();
  if (!/\b(?:std::\s*)?cout\b.*;\s*$/.test(previous)) return null;

  const line = index + 1;
  const nextLine = index + 1 < lines.length ? index + 2 : undefined;
  const highlight: CodeRange = {
    line,
    from: 1,
    to: nextLine ? 1 : (lines[index] ?? '').length + 1,
    endLine: nextLine,
    style: 'error',
  };
  const literal = (match[1].trim() || 'النص المستقل').slice(0, 60);
  const punctuation = match[2] === ':' ? ' وبعده نقطتين «:»' : match[2] === ';' ? ' وبعده فاصلة منقوطة «;»' : '';
  return {
    id: 'stray_string_literal',
    fix: '',
    highlight,
    message: `السطر ${line} يحتوي ${literal} مستقلاً${punctuation} بعد اكتمال أمر cout في السطر ${index}. السطر السابق مكتمل؛ احذف السطر ${line} كاملاً ولا تضف «;»، ثم شغّل.`,
    instruction: `حذف السطر ${line} كاملاً، بما فيه النص المستقل وأي رمز «;» أو «:» زائد، دون تغيير أمر cout في السطر السابق.`,
    label: 'أزلت النص المستقل الزائد دون تغيير أمر الطباعة',
  };
}

function strayStringLiteralRepair(code: string, preferredLine?: number): SourceRepair | null {
  const lines = code.split('\n');
  const candidates = preferredLine
    ? [preferredLine - 1, ...lines.map((_, index) => index).filter((index) => index !== preferredLine - 1)]
    : lines.map((_, index) => index);
  for (const index of candidates) {
    const repair = strayStringLiteralAtLine(lines, index);
    if (repair) return repair;
  }
  return null;
}

function suggestedFix(code: string, entry: ErrorEntry, highlight: CodeRange): string {
  if (/^missing_(?:closing|opening)_(?:brace|paren)$/.test(entry.id)) return '';
  if (entry.id === 'unterminated_string') {
    const replacement = firstUnterminatedString(code, highlight.line)?.replacement;
    if (replacement) return replacement.text;
  }
  if (misspelledIdentifiers[entry.id] && !misspelledIdentifierInCode(entry.id, code)) return '';
  if (entry.id === 'missing_stream_operator') {
    const source = lineText(code, highlight.line);
    if (source[highlight.from - 1] === ';' && highlight.to === highlight.from + 1) return '<<';
  }
  return entry.fix;
}

function sameCodeRange(a: CodeRange, b: CodeRange): boolean {
  return a.line === b.line
    && a.from === b.from
    && a.to === b.to
    && (a.endLine ?? a.line) === (b.endLine ?? b.line);
}

/**
 * Certifies only a fix whose exact source, range and replacement agree. A
 * clean static inspection alone is not proof that a generic dictionary fix is
 * safe, so unverified fixes deliberately receive no instruction.
 */
export function confirmedFixInstruction(code: string, error: StructuredError): string | null {
  if (error.error_id === 'missing_semicolon' || error.error_id === 'stray_string_literal') {
    const repair = strayStringLiteralRepair(code, error.highlight.line)
      ?? (error.error_id === 'missing_semicolon' ? coutColonRepair(code, error.highlight.line) : null);
    if (repair && repair.id === error.error_id
      && sameCodeRange(error.highlight, repair.highlight)
      && error.suggested_fix === repair.fix) return repair.instruction;
  }

  if (error.error_id === 'unterminated_string') {
    const finding = firstUnterminatedString(code, error.highlight.line);
    if (!finding) return null;
    const highlight: CodeRange = finding.replacement
      ? { line: finding.line, from: finding.replacement.from, to: finding.replacement.to, endLine: finding.replacement.endLine, style: 'error' }
      : { line: finding.line, from: finding.insertionColumn, to: finding.insertionColumn, style: 'error' };
    const fix = finding.replacement?.text ?? '"';
    return sameCodeRange(error.highlight, highlight) && error.suggested_fix === fix
      ? unterminatedInstruction(finding)
      : null;
  }

  if (misspelledIdentifiers[error.error_id]) {
    const identifier = misspelledIdentifiers[error.error_id];
    const source = codeWithCommentsAndStringsBlanked(lineText(code, error.highlight.line));
    const match = new RegExp(`\\b${identifier}\\b`).exec(source);
    if (!match) return null;
    const highlight: CodeRange = {
      line: error.highlight.line,
      from: match.index + 1,
      to: match.index + identifier.length + 1,
      style: 'error',
    };
    const fix = identifier.toLowerCase();
    return sameCodeRange(error.highlight, highlight) && error.suggested_fix === fix
      ? `استبدال «${identifier}» بـ «${fix}» في الموضع المضاء فقط، دون تغيير بقية السطر.`
      : null;
  }

  if (error.error_id === 'single_stream_operator') {
    const source = codeWithCommentsAndStringsBlanked(lineText(code, error.highlight.line));
    const match = /\b(?:std::\s*)?cout\s*<(?!<)/.exec(source);
    if (!match) return null;
    const column = match.index + match[0].length;
    const highlight: CodeRange = { line: error.highlight.line, from: column, to: column + 1, style: 'error' };
    return sameCodeRange(error.highlight, highlight) && error.suggested_fix === '<<'
      ? `استبدال علامة «<» المنفردة بعد cout في السطر ${error.highlight.line} بسهمين متلاصقين «<<»، دون تغيير بقية السطر.`
      : null;
  }

  if (error.error_id === 'stray_stream_operator') {
    const stray = strayStreamIndex(lineText(code, error.highlight.line));
    if (stray < 0) return null;
    const highlight: CodeRange = { line: error.highlight.line, from: stray + 1, to: stray + 2, style: 'error' };
    return sameCodeRange(error.highlight, highlight) && error.suggested_fix === ''
      ? `حذف علامة «<» الزائدة قبل الفاصلة المنقوطة في السطر ${error.highlight.line} فقط، مع إبقاء بقية السطر كما هو.`
      : null;
  }

  if (error.error_id === 'missing_semicolon') {
    const source = lineText(code, error.highlight.line);
    const insertion = statementEndColumn(source);
    const highlight: CodeRange = { line: error.highlight.line, from: insertion, to: insertion, style: 'error' };
    return needsSemicolon(source) && sameCodeRange(error.highlight, highlight) && error.suggested_fix === ';'
      ? `إضافة الفاصلة المنقوطة «;» في نهاية الأمر في السطر ${error.highlight.line}، قبل أي تعليق ودون تغيير بقية السطر.`
      : null;
  }

  if (error.error_id === 'missing_stream_operator') {
    const finding = inspectCode(code).find((candidate) => candidate.id === error.error_id
      && candidate.line === error.highlight.line && candidate.column === error.highlight.from);
    const entry = errorDictionary.get(error.error_id);
    if (!finding || !entry) return null;
    const highlight = preciseHighlight(code, entry, finding.line, finding.column, finding.message);
    if (!sameCodeRange(error.highlight, highlight)) return null;
    const separateSemicolon = lineText(code, highlight.line)[highlight.from - 1] === ';' && highlight.to === highlight.from + 1;
    if (separateSemicolon && error.suggested_fix === '<<') {
      return `استبدال الفاصلة المنقوطة قبل endl في السطر ${highlight.line} بسهمين «<<» لتصبح «<< endl;»، دون تغيير بقية السطر.`;
    }
    if (!separateSemicolon && highlight.from === highlight.to && error.suggested_fix === '<< ') {
      return `إضافة السهمين «<<» ومسافة قبل endl مباشرة في السطر ${highlight.line}، دون تغيير بقية السطر.`;
    }
  }

  return null;
}

export interface WholeProgramRepair {
  fixRange: CodeRange;
  fix: string;
  fixedCode: string;
  explanation: string;
  required: string;
  fixLabel: string;
}

/**
 * Recovers the unambiguous two-line cout corruption as one complete program.
 * It deliberately refuses ambiguous text or a result that still has findings.
 */
export function recoverBrokenCoutProgram(code: string): WholeProgramRepair | null {
  const lines = code.split('\n');
  for (let index = 0; index < lines.length - 1; index += 1) {
    const first = codeWithCommentsBlanked(lines[index] ?? '');
    const second = codeWithCommentsBlanked(lines[index + 1] ?? '');
    const cout = /^(\s*)((?:std::)?\s*cout)\s*<<([\s\S]*)$/.exec(first);
    if (!cout || !cout[3].includes(';')) continue;
    const intended = /"([^"\\\r\n]+)\s*$/.exec(first)?.[1]?.trim();
    if (!intended || intended.length > 40 || /["\\;:{}\r\n]/.test(intended)) continue;
    if (!/^\s*"+\s*<<\s*endl\s*;?\s*:?\s*$/.test(second)) continue;

    const command = cout[2].replace(/\s+/g, '');
    const replacement = `${cout[1]}${command} <<${JSON.stringify(intended)} << endl;`;
    const fixedLines = [...lines];
    fixedLines.splice(index, 2, replacement);
    const fixedCode = fixedLines.join('\n');
    if (fixedCode === code || inspectCode(fixedCode).length) continue;

    const line = index + 1;
    const removedLine = line + 1;
    const printable = replacement.trim();
    return {
      fixRange: { line, from: 1, endLine: removedLine, to: (lines[index + 1] ?? '').length + 1, style: 'error' },
      fix: replacement,
      fixedCode,
      explanation: `السطران ${line} و${removedLine} يمثلان أمر طباعة واحداً معطوباً؛ إضافة رمز منفرد لن تزيل بقية الرموز الزائدة.`,
      required: `أبقِ \`cout <<\` في السطر ${line}، واحذف الفاصلة المنقوطة والرموز الزائدة، ثم اكتب النص وبعده \`<< endl;\` ليصبح السطر \`${printable}\`. احذف السطر ${removedLine} كاملاً؛ لا تجعل \`endl\` أمراً مستقلاً، ثم شغّل.`,
      fixLabel: 'أصلحت أمر الطباعة كاملاً وحذفت السطر الزائد',
    };
  }
  return null;
}

function findingAsStructuredError(code: string, finding: StaticFinding): StructuredError | null {
  const entry = errorDictionary.get(finding.id);
  if (!entry) return null;
  const highlight = preciseHighlight(code, entry, finding.line, finding.column, finding.message);
  const structured: StructuredError = {
    error_id: finding.id,
    signature: '',
    line: finding.line,
    column: finding.column,
    raw_message: finding.message,
    title: entry.title,
    explanation: entry.explanation,
    highlight,
    suggested_fix: suggestedFix(code, entry, highlight),
  };
  structured.fix_instruction = confirmedFixInstruction(code, structured) ?? undefined;
  return structured;
}

/** A deterministic fallback that covers every visible finding, not only the first. */
export function reviewWholeCode(code: string, result?: ExecutionResult | null): string {
  const recovery = recoverBrokenCoutProgram(code);
  if (recovery) return `${recovery.explanation} ${recovery.required}`;

  const answers: string[] = [];
  const covered = new Set<string>();
  const addAnswer = (error: StructuredError) => {
    const key = `${error.error_id}:${error.highlight.line}:${error.highlight.from}:${error.highlight.to}:${error.highlight.endLine ?? ''}`;
    if (covered.has(key)) return;
    covered.add(key);
    const answer = knownErrorAnswer(error, code);
    answers.push(answer?.message ?? `في السطر ${error.highlight.line}: ${error.explanation}`);
  };
  if (result && !result.ok) parseCompilerErrors(result, code).forEach(addAnswer);
  inspectCode(code).forEach((finding) => {
    const error = findingAsStructuredError(code, finding);
    if (error) addAnswer(error);
    else if (![...covered].some((key) => key.endsWith(`:${finding.line}:${finding.column}`))) {
      answers.push(`في السطر ${finding.line}: ${finding.message}`);
    }
  });
  const unique = [...new Set(answers)];
  if (unique.length) return `**المواضع التي تحتاج إصلاحاً:**\n\n${unique.map((answer) => `- ${answer}`).join('\n')}\n\nأصلح هذه المواضع ثم شغّل البرنامج للتحقق منها معاً.`;
  if (result && !result.ok) {
    return 'رسالة المترجم لا تحدد إصلاحاً محلياً مؤكداً. راجع آخر رسالة خطأ والسطر الذي تشير إليه قبل تغيير بقية البرنامج.';
  }
  if (result?.ok) return 'قارن الناتج بشرط المهمة الحالية قبل التعديل.';
  return 'أكمل وفق خطوة المشهد الحالية.';
}

export function parseCompilerErrors(result: ExecutionResult, code = ''): StructuredError[] {
  if (result.ok) return [];
  const raw = `${result.compileOutput}\n${result.stderr}`.trim();
  if (!raw) return [];
  const blocks = raw.split(/\n(?=[^\n]*(?:error:|fatal error:))/i).filter((block) => /error:/i.test(block));
  const selected = blocks.length ? blocks : [raw];
  const parsed = selected.map((block) => {
    const location = block.match(compilerLocationPattern);
    const line = Number(location?.[1] ?? 1);
    const column = Number(location?.[2] ?? 1);
    const rawMessage = block.replace(/^.*?error:\s*/i, '').split('\n').slice(0, 3).join(' ').slice(0, 600);
    const effectiveCode = code || codeFromCompilerExcerpt(block, line);
    const sourceRepair = strayStringLiteralRepair(effectiveCode, line) ?? coutColonRepair(effectiveCode, line);
    const entry = sourceRepair ? errorDictionary.get(sourceRepair.id) : classifyCompilerMessage(block, effectiveCode);
    const id = entry?.id ?? 'unclassified_error';
    const highlight = sourceRepair?.highlight ?? (entry
      ? preciseHighlight(effectiveCode, entry, line, column, rawMessage)
      : { line, from: column, to: column + 1, style: 'error' as const });
    const unterminated = id === 'unterminated_string' ? firstUnterminatedString(effectiveCode, highlight.line) : null;
    const semicolonTargetConfirmed = id !== 'missing_semicolon' || Boolean(sourceRepair)
      || needsSemicolon(lineText(effectiveCode, highlight.line));
    const structured: StructuredError = {
      error_id: id,
      signature: `${id}:${line}:${rawMessage.replace(/\d+/g, '#').slice(0, 120)}`,
      line,
      column,
      raw_message: rawMessage,
      title: entry?.title ?? 'رسالة تحتاج قراءة أقرب',
      explanation: entry?.explanation ?? 'لم يطابق هذا الخطأ القاموس المحلي؛ سنقرأ موضعه والسطور القريبة منه فقط.',
      highlight,
      suggested_fix: sourceRepair ? sourceRepair.fix : entry && semicolonTargetConfirmed ? suggestedFix(effectiveCode, entry, highlight) : '',
      guidance: sourceRepair?.message ?? (unterminated ? unterminatedAnswer(unterminated).message : undefined),
      fix_label: sourceRepair?.label,
    };
    structured.fix_instruction = confirmedFixInstruction(effectiveCode, structured) ?? undefined;
    return structured;
  });
  const rank = (error: StructuredError) => error.error_id === 'unterminated_string' ? 0
    : error.error_id === 'stray_string_literal' ? 5
      : error.error_id === 'missing_semicolon' ? 10
        : error.error_id === 'unclassified_error' ? 30 : 20;
  const uniqueKey = (error: StructuredError) => `${error.error_id}:${error.highlight.line}:${error.highlight.from}:${error.highlight.to}:${error.highlight.endLine ?? ''}`;
  return parsed.sort((a, b) => rank(a) - rank(b))
    .filter((error, index, all) => all.findIndex((candidate) => uniqueKey(candidate) === uniqueKey(error)) === index);
}

export function coachError(error: StructuredError, sameErrorStreak: number): CoachFeedback {
  const entry = errorDictionary.get(error.error_id);
  const level = Math.min(3, Math.max(1, sameErrorStreak)) as 1 | 2 | 3;
  const variantIndex = Math.max(0, sameErrorStreak - 1) % Math.max(1, entry?.variants.length ?? 1);
  const lead = entry?.variants[variantIndex] ?? 'هذه رسالة جديدة؛ سنقرأها معاً من موضعها المضاء.';
  const unterminatedMessage = error.guidance ?? (level === 1
    ? `في السطر ${error.highlight.line}، راجع علامتي التنصيص في الموضع المضاء قبل أي تعديل.`
    : `ما زالت علامتا التنصيص في السطر ${error.highlight.line} تحتاج مراجعة دقيقة؛ لم يتغير موضع الخطأ المضاء.`);
  return {
    error,
    level,
    message: error.guidance ?? (error.error_id === 'unterminated_string' ? unterminatedMessage : level === 1
      ? `${lead} ماذا تلاحظ في السطر ${error.highlight.line}؟`
      : level === 2
        ? `${lead} ${entry?.hints[1] ?? 'راجع الموضع المضاء وما قبله.'}`
        : `${entry?.explanation ?? error.explanation} ${entry?.hints[2] ?? 'أستطيع اقتراح إصلاح صغير بموافقتك.'}`),
    hint: entry?.hints[level - 1] ?? 'اقرأ الرسالة والسطر المحيط بها ثم جرّب تغييراً صغيراً.',
    offerGhost: level === 3 && Boolean(error.suggested_fix) && Boolean(error.fix_instruction),
  };
}

export function inspectCode(code: string): StaticFinding[] {
  const findings: StaticFinding[] = [];
  const lines = code.split('\n');
  const add = (id: string, line: number, column: number, message: string, extra: Partial<StaticFinding> = {}) => {
    if (!findings.some((finding) => finding.id === id && finding.line === line && finding.column === column)) {
      findings.push({ id, line, column, message, severity: 'warning', ...extra });
    }
  };
  if (code.trim() && !/\bint\s+main\s*\(/.test(code)) add('missing_main', 1, 1, 'نقطة البداية int main() غير موجودة.');
  Object.entries(misspelledIdentifiers).forEach(([id, identifier]) => {
    const pattern = new RegExp(`\\b${identifier}\\b`, 'g');
    const right = id === 'endl_not_declared' ? 'endl' : id === 'cin_not_declared' ? 'cin' : 'cout';
    lines.forEach((line, index) => {
      const maskedLine = codeWithCommentsAndStringsBlanked(line);
      for (const match of maskedLine.matchAll(pattern)) {
        const column = (match.index ?? 0) + 1;
        const lineNumber = index + 1;
        add(id, lineNumber, column, `اكتب ${match[0].toLowerCase()} بحروف صغيرة.`, {
          range: { line: lineNumber, from: column, to: column + match[0].length },
          params: { wrong: match[0], right },
        });
      }
    });
  });
  const directiveCode = code.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\u200B\uFEFF\u00A0]/g, '');
  const usesStream = /\b(?:[Cc]out|[Cc]in|endl|cerr|clog)\b/.test(code);
  const usesUnqualifiedStream = /(?<!std::)\b(?:[Cc]out|[Cc]in|endl|cerr|clog)\b/.test(code);
  if (usesStream && !/#\s*include\s*<iostream>/.test(directiveCode)) add('missing_iostream', 1, 1, 'أدوات الشاشة تحتاج #include <iostream>.');
  const hasUsingStdLine = /^\s*using\s+namespace\s+std(?![:\w])/m.test(directiveCode);
  if (usesUnqualifiedStream && !/using\s+namespace\s+std\s*;|std::\s*(?:cout|cin|endl|cerr|clog)/.test(directiveCode) && !hasUsingStdLine) {
    add('missing_namespace_std', 1, 1, 'استعمل std:: أو أضف using namespace std;.');
  }

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    const withoutComment = codeWithCommentsBlanked(line);
    const strayLiteral = strayStringLiteralAtLine(lines, index);
    if (strayLiteral) add('stray_string_literal', lineNumber, Math.max(1, withoutComment.search(/\S/) + 1), 'النص المستقل بعد أمر cout زائد ولا يطبع شيئاً؛ احذف السطر كاملاً.');
    const unterminated = unterminatedStringAtLine(line, lineNumber);
    if (unterminated) add('unterminated_string', lineNumber, unterminated.openColumn, 'علامتا التنصيص حول النص في هذا السطر غير مكتملتين.');
    const trimmed = withoutComment.trim();
    const cleanTrimmed = trimmed.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\u200B\uFEFF\u00A0]/g, '').trim();
    // أمر cout المكتوب على عدة أسطر: السطر التالي يبدأ بـ << فليس هنا فاصلة ناقصة.
    const continues = /^\s*<</.test(lines.slice(index + 1).find((item) => item.trim()) ?? '');
    if (!unterminated && !continues && /\b[Cc]out\b/.test(cleanTrimmed) && /;/.test(cleanTrimmed) === false && !/[{}]$/.test(cleanTrimmed) && !/\\$/.test(cleanTrimmed)) {
      add('missing_semicolon', lineNumber, statementEndColumn(line), 'أمر cout لا ينتهي بفاصلة منقوطة.');
    }
    if (!unterminated && /\b[Cc]out\b/.test(cleanTrimmed) && /;/.test(cleanTrimmed) && !/;\s*$/.test(cleanTrimmed) && !/[{}]$/.test(cleanTrimmed) && !/\\$/.test(cleanTrimmed)) {
      add('missing_semicolon', lineNumber, statementEndColumn(line), 'أمر cout لا ينتهي بفاصلة منقوطة.');
    }
    const maskedStrings = withoutComment.replace(/"(?:\\.|[^"\\])*"/g, (literal) => `"${' '.repeat(Math.max(0, literal.length - 2))}"`);
    const singleStream = /\b[Cc]out\s*<(?!<)/.exec(maskedStrings);
    if (singleStream) add('single_stream_operator', lineNumber, singleStream.index + singleStream[0].length, 'أداة الإخراج هي <<.');
    const emptyStream = streamWithoutValueIndex(withoutComment);
    const strayStream = strayStreamIndex(withoutComment);
    const endlIndex = maskedStrings.indexOf('endl');
    const hasDetachedEndl = /\b[Cc]out\b/.test(maskedStrings) && /\bendl\b/.test(maskedStrings) && !/<<\s*endl\b/.test(maskedStrings);
    if (/\b[Cc]out\b/.test(trimmed) && emptyStream >= 0) {
      add('stream_without_value', lineNumber, emptyStream + 1, 'بعد << لا توجد قيمة تطبعها cout.');
    } else if (hasDetachedEndl && endlIndex >= 0) {
      const beforeEndl = withoutComment.slice(0, endlIndex);
      const separateSemicolon = beforeEndl.trimEnd().endsWith(';') ? beforeEndl.trimEnd().length - 1 : -1;
      add('missing_stream_operator', lineNumber, (separateSemicolon >= 0 ? separateSemicolon : endlIndex) + 1, 'endl تحتاج << قبلها، وليست أمراً مستقلاً.');
    } else if (/\b[Cc]out\b/.test(trimmed) && strayStream >= 0) {
      add('stray_stream_operator', lineNumber, strayStream + 1, 'بقي سهم < زائد قبل الفاصلة.');
    }
    if (!unterminated && /\b(?:return|int|string|double|float|char|bool|auto|cin|ifstream|ofstream|fstream|ostringstream|istringstream|stringstream)\b[^;{}]*$/.test(cleanTrimmed) && cleanTrimmed && !/\bif\b|\bfor\b|\bwhile\b|#|\/\//.test(cleanTrimmed) && !/\bmain\s*\(/.test(cleanTrimmed) && !/using\s+namespace/.test(cleanTrimmed)) {
      if (!cleanTrimmed.endsWith(';') && !cleanTrimmed.endsWith('{') && !cleanTrimmed.endsWith('}')) add('missing_semicolon', lineNumber, statementEndColumn(line), 'يبدو أن نهاية الأمر تحتاج ;.');
    }
    if (!unterminated && /^using\s+namespace\s+[\w:]+(?:\s*,\s*[\w:]+)?\s*$/.test(cleanTrimmed)) {
      add('missing_semicolon', lineNumber, statementEndColumn(line), 'يبدو أن نهاية الأمر تحتاج ;.');
    }
    if (!unterminated && cleanTrimmed
      && /^(?:[A-Za-z_]\w*(?:\s*\[[^\]]*\])?\s*=\s*\{[^;]*\}|(?:std::)?(?:int|double|float|long|char|bool|string|auto|vector|array)\b[^;=]*=\s*\{[^;]*\})\s*$/.test(cleanTrimmed)
      && !/;/.test(cleanTrimmed)) {
      add('missing_semicolon', lineNumber, statementEndColumn(line), 'يبدو أن نهاية الأمر تحتاج ;.');
    }
    if (!unterminated && !continues && cleanTrimmed && !/[;{}]$/.test(cleanTrimmed)
      && !/^\s*(?:#|\/\/)/.test(cleanTrimmed)
      && !/^\s*(?:if|for|while|switch|else|do|return|case|default|using|namespace|class|struct|enum|typedef|template)\b/.test(cleanTrimmed)
      && (/^[A-Za-z_]\w*(?:\[[^\]]*\])?\s*(?:=|\+=|-=|\*=|%=|\+\+|--)\s*[^;{}]*$/.test(cleanTrimmed)
        || /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*\s*\([^;{}]*\)$/.test(cleanTrimmed)
        || /<<|>>/.test(maskedStrings.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\u200B\uFEFF\u00A0]/g, '')))) {
      add('missing_semicolon', lineNumber, statementEndColumn(line), 'يبدو أن نهاية الأمر تحتاج ;.');
    }
  });

  const stripped = code.replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const pairs: Array<{ open: string; close: string; id: string }> = [
    { open: '{', close: '}', id: 'missing_closing_brace' },
    { open: '(', close: ')', id: 'missing_closing_paren' },
  ];
  pairs.forEach(({ open, close, id }) => {
    const stack: number[] = [];
    let offset = 0;
    for (const character of stripped) {
      if (character === open) stack.push(offset);
      if (character === close) {
        if (!stack.length) {
          const before = stripped.slice(0, offset);
          const line = before.split('\n').length;
          add(id.replace('closing', 'opening'), line, offset - before.lastIndexOf('\n'), `يوجد ${close} دون ${open} مناسب.`);
        } else stack.pop();
      }
      offset += 1;
    }
    if (stack.length) {
      const position = stack[stack.length - 1];
      const before = stripped.slice(0, position);
      add(id, before.split('\n').length, position - before.lastIndexOf('\n'), `القوس ${open} يحتاج ${close}.`);
    }
  });
  const priority = (finding: StaticFinding) => finding.id === 'unterminated_string' ? 0
    : finding.id.startsWith('missing_closing') || finding.id.startsWith('missing_opening') ? 10
      : ['missing_semicolon', 'single_stream_operator', 'missing_stream_operator', 'stray_stream_operator', 'stream_without_value'].includes(finding.id) ? 20 : 30;
  return findings.sort((a, b) => priority(a) - priority(b) || a.line - b.line);
}

function firstCoutMissingEndl(code: string): { line: number; column: number; text: string } | null {
  const lines = code.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const source = codeWithCommentsBlanked(lines[index] ?? '');
    const semicolon = source.indexOf(';');
    if (semicolon < 0 || !/\b(?:std::)?\s*cout\b/.test(source.slice(0, semicolon)) || /\bendl\b/.test(source.slice(0, semicolon))) continue;
    const hasFollowingCout = /\b(?:std::)?\s*cout\b/.test(source.slice(semicolon + 1))
      || lines.slice(index + 1).some((line) => /\b(?:std::)?\s*cout\b/.test(codeWithCommentsBlanked(line)));
    if (!hasFollowingCout) continue;
    const text = source.slice(0, semicolon).match(/"((?:\\.|[^"\\])*)"/)?.[1] ?? 'النص الأول';
    return { line: index + 1, column: semicolon + 1, text };
  }
  return null;
}

const codeQuestionPattern = /c\+\+|cout|cin|endl|main|كود|برنامج|خطأ|أخطأ|مشكلة|لا يعمل|سطر|نجوم|متغير|مترجم|ترجمة|تنصيص|النص|فاصلة|قوس|ناتج|طباعة|يلتصق|ملتصق|متلاصق|سطرين|ألاحظ|compile|print/i;

function unterminatedInstruction(finding: UnterminatedString): string {
  const content = finding.content || 'النص';
  if (finding.closingQuoteLine) {
    return `نقل علامة التنصيص الموجودة في بداية السطر ${finding.closingQuoteLine} إلى ما بعد «${content}» في السطر ${finding.line}، وحذف كسر السطر بينهما دون إضافة علامة جديدة.`;
  }
  if (finding.replacement) {
    return `استبدال المقطع المضاء بـ «${finding.replacement.text}» فقط، بحذف علامات التنصيص الزائدة وإبقاء النص بين علامتين اثنتين.`;
  }
  if (finding.side === 'opening') {
    return `إضافة علامة التنصيص «"» قبل «${content}» مباشرة، مع إبقاء العلامة الموجودة بعده ودون إضافة أي علامة أخرى.`;
  }
  const location = finding.following.startsWith('<<')
    ? ' وقبل السهمين التاليين'
    : finding.following.startsWith(';') ? ' وقبل الفاصلة المنقوطة' : '';
  return `إضافة علامة التنصيص «"» بعد «${content}» مباشرة${location}، دون إضافة علامة عند البداية.`;
}

function unterminatedAnswer(finding: UnterminatedString): { message: string; highlight: CodeRange; emotion: Emotion } {
  const content = finding.content || 'النص';
  const highlight: CodeRange = finding.replacement
    ? { line: finding.line, from: finding.replacement.from, to: finding.replacement.to, endLine: finding.replacement.endLine, style: 'error' }
    : { line: finding.line, from: finding.insertionColumn, to: finding.insertionColumn, style: 'error' };
  if (finding.closingQuoteLine) {
    return {
      message: `علامة الإغلاق موجودة بالفعل في بداية السطر ${finding.closingQuoteLine}، وليست ناقصة. انقلها إلى ما بعد «${content}» في السطر ${finding.line} واحذف كسر السطر بينهما؛ لا تضف علامة أخرى، ثم شغّل.`,
      highlight,
      emotion: 'empathetic',
    };
  }
  if (finding.replacement) {
    return {
      message: `في السطر ${finding.line}، النص «${content}» خارج علامتي التنصيص ومعه علامات زائدة. استبدل الجزء المضاء بـ ${finding.replacement.text}، ثم شغّل.`,
      highlight,
      emotion: 'empathetic',
    };
  }
  if (finding.side === 'opening') {
    return {
      message: `في السطر ${finding.line}، النص «${content}» توجد بعده علامة التنصيص، لكن علامة بدايته ناقصة. أضف " قبل «${content}» مباشرةً، ثم شغّل.`,
      highlight,
      emotion: 'empathetic',
    };
  }
  const location = finding.following.startsWith('<<')
    ? finding.following.match(/^<<\s*endl\b/) ? ' وقبل << endl' : ' وقبل السهمين'
    : finding.following.startsWith(';') ? ' وقبل الفاصلة المنقوطة' : ' في نهاية الأمر';
  return {
    message: `في السطر ${finding.line}، النص «${content}» لا توجد بعده علامة التنصيص الختامية. أضفها بعد «${content}» مباشرةً${location}، ثم شغّل.`,
    highlight,
    emotion: 'empathetic',
  };
}

function knownErrorAnswer(error: StructuredError, code: string): { message: string; highlight: CodeRange; emotion: Emotion } | null {
  if (error.error_id === 'missing_semicolon' || error.error_id === 'stray_string_literal') {
    const strayLiteral = strayStringLiteralRepair(code, error.highlight.line);
    if (strayLiteral) return { message: strayLiteral.message, highlight: strayLiteral.highlight, emotion: 'empathetic' };
  }
  if (error.error_id === 'missing_semicolon') {
    const repair = coutColonRepair(code, error.highlight.line);
    if (repair) return { message: repair.message, highlight: repair.highlight, emotion: 'empathetic' };
  }
  if (error.error_id === 'unterminated_string') {
    const finding = firstUnterminatedString(code, error.highlight.line);
    if (finding) return unterminatedAnswer(finding);
  }
  const entry = errorDictionary.get(error.error_id);
  if (!entry) return null;
  const line = error.highlight.line;
  const highlight = error.highlight;
  const misspelledIdentifier = misspelledIdentifierInCode(error.error_id, code);
  if (misspelledIdentifiers[error.error_id] && !misspelledIdentifier) {
    const unterminated = firstUnterminatedString(code, line);
    if (unterminated) return unterminatedAnswer(unterminated);
  }
  let message: string;
  switch (error.error_id) {
    case 'missing_semicolon':
      message = needsSemicolon(lineText(code, line))
        ? `في السطر ${line} انتهى الأمر دون فاصلة منقوطة. ضع ; في الموضع المضاء بعد نهاية الأمر${lineText(code, line).includes('endl') ? ' بعد endl' : ''}.`
        : `المترجم أشار إلى السطر ${line}، لكن إضافة «;» هنا ليست إصلاحاً مؤكداً. راجع النص أو الرمز المستقل في الموضع المضاء قبل إضافة أي علامة.`;
      break;
    case 'cout_not_declared':
      message = misspelledIdentifier
        ? `في السطر ${line} كتبت Cout بحرف C كبير. استبدلها بـ cout بحروف صغيرة، ثم شغّل.`
        : `في السطر ${line}، cout مكتوبة بحروف صغيرة كما ينبغي. تأكد من تضمين <iostream>، واستخدم std::cout أو أضف using namespace std; ثم شغّل.`;
      break;
    case 'endl_not_declared':
      message = misspelledIdentifier
        ? `في السطر ${line} كتبت Endl بحرف E كبير. استبدلها بـ endl بحروف صغيرة لتنتقل الكتابة إلى سطر جديد.`
        : `في السطر ${line}، endl مكتوبة بحروف صغيرة كما ينبغي. تأكد من تضمين <iostream>، واستخدم std::endl أو أضف using namespace std;.`;
      break;
    case 'cin_not_declared':
      message = misspelledIdentifier
        ? `في السطر ${line} كتبت Cin بحرف C كبير. استبدلها بـ cin بحروف صغيرة.`
        : `في السطر ${line}، cin مكتوبة بحروف صغيرة كما ينبغي. تأكد من تضمين <iostream>، واستخدم std::cin أو أضف using namespace std;.`;
      break;
    case 'missing_iostream':
      message = 'أدوات cout وcin تحتاج المكتبة. أضف #include <iostream> في السطر الأول قبل main.';
      break;
    case 'missing_namespace_std':
      message = 'الأسماء القياسية تحتاج نطاق std. أضف using namespace std; بعد سطر #include، أو اكتب std::cout وstd::endl.';
      break;
    case 'single_stream_operator':
      message = `في السطر ${line} توجد < واحدة بعد cout. استبدلها بسهمين متلاصقين << في الموضع المضاء.`;
      break;
    case 'stray_stream_operator':
      message = `في السطر ${line} بقي سهم < واحد قبل الفاصلة، فلا يجد المترجم القيمة التي ينتظرها. احذف < الزائدة، أو أعد << endl قبل ; إن أردت الاحتفاظ بالسطر الجديد.`;
      break;
    case 'stream_without_value':
      message = `في السطر ${line} توجد << قبل الفاصلة دون قيمة بعدها. أضف نصاً أو endl بعد <<، أو احذف << الزائدة إن لم تكن تريد طباعة هذا الجزء.`;
      break;
    case 'missing_stream_operator': {
      const separateStatement = lineText(code, line)[highlight.from - 1] === ';' && highlight.to === highlight.from + 1;
      message = separateStatement
        ? `في السطر ${line} كُتبت ; endl; فصارت endl جملة مستقلة، وهي ليست أمراً مستقلاً. استبدل ; قبل endl بـ << لتصبح << endl;.`
        : `في السطر ${line} كُتبت endl دون << قبلها. اكتب << endl ليصل سطر الطباعة بأداة السطر الجديد.`;
      break;
    }
    case 'missing_main':
      message = 'نقطة بدء البرنامج غير موجودة. أضف int main() { وضع أوامر البرنامج داخلها، ثم أغلقها بـ }.';
      break;
    case 'missing_closing_brace':
      message = `القوس { في السطر ${line} لم يُغلق. ضع } عند نهاية جسم main أو الكتلة المفتوحة.`;
      break;
    case 'missing_opening_brace':
      message = `السطر ${line} يحتوي } دون بداية مناسبة. أضف { بعد int main() أو بعد بداية الكتلة.`;
      break;
    case 'missing_closing_paren':
      message = `القوس ( في السطر ${line} لم يُغلق. أضف ) في الموضع المضاء بعد محتوى القوس.`;
      break;
    case 'missing_opening_paren':
      message = `السطر ${line} يحتوي ) دون ( سابقة. راجع اسم الدالة وأضف ( في مكانها الصحيح.`;
      break;
    default:
      message = `في السطر ${line}: ${entry.explanation} ${entry.hints[2]}`;
  }
  return { message, highlight, emotion: 'empathetic' };
}

const conceptAnswers: Array<{ pattern: RegExp; message: string; emotion?: Emotion }> = [
  {
    pattern: /(?:أي|اي|أين|اين|وين|فين)\s*(?:شاشة|شاشه)|(?:شاشة|شاشه)\s*(?:النتيجة|النتائج|المخرجات)|أين\s*(?:يظهر|تظهر|يطبع|تطبع)/i,
    message: 'أقصد شاشة النتيجة: اللوحة أسفل المحرر التي تعرض ما يطبعه برنامجك. عندما نكتب cout تذهب الرسالة إليها، ولا تظهر داخل الكود نفسه.',
    emotion: 'encouraging',
  },
  {
    pattern: /cout.*(?:معنى|يعني|ماذا|شنو|ايش)|(?:معنى|ما هو|شنو)\s*cout/i,
    message: 'cout هي أداة الإخراج: تأخذ ما بعد << وترسله إلى شاشة النتيجة. اكتب اسم المتغير بلا تنصيص لتطبع قيمته، أو نصاً بين تنصيص لتطبع الكلام كما هو.',
    emotion: 'thinking',
  },
  {
    pattern: /endl.*(?:يعني|معنى|ماذا|شنو)|(?:معنى|ما هو|شنو)\s*endl/i,
    message: 'endl تعني «نهاية سطر»: تنقل الكتابة إلى سطر جديد في شاشة النتيجة، مثل Enter في محرر النصوص.',
    emotion: 'thinking',
  },
];

/** إجابات مفاهيمية قصيرة لأسئلة الطالب العامة، بديل محلي عند تعذر المخرج الحي. */
export function answerConceptQuestion(question: string): { message: string; emotion?: Emotion } | null {
  const clean = question.trim();
  if (!clean) return null;
  return conceptAnswers.find((entry) => entry.pattern.test(clean)) ?? null;
}

/** Answers from the current code and run, without replacing a known fix by generic chat. */
export function answerCodeQuestion(
  question: string,
  code: string,
  result?: ExecutionResult | null,
): { message: string; highlight?: CodeRange; emotion?: Emotion } | null {
  const aboutCode = codeQuestionPattern.test(question);
  const parsed = result && !result.ok ? parseCompilerErrors(result, code) : [];
  const misspelledCompilerError = parsed.find((error) => misspelledIdentifierInCode(error.error_id, code));
  const primaryCompilerError = parsed[0];
  const knownCompilerError = misspelledCompilerError
    ?? (primaryCompilerError && errorDictionary.has(primaryCompilerError.error_id) ? primaryCompilerError : undefined);
  if (knownCompilerError) return knownErrorAnswer(knownCompilerError, code);

  const strayLiteral = strayStringLiteralRepair(code);
  if (strayLiteral) return { message: strayLiteral.message, highlight: strayLiteral.highlight, emotion: 'empathetic' };

  const colonRepair = coutColonRepair(code);
  if (colonRepair) return { message: colonRepair.message, highlight: colonRepair.highlight, emotion: 'empathetic' };

  const unterminated = firstUnterminatedString(code);
  if (unterminated) return unterminatedAnswer(unterminated);

  const finding = inspectCode(code)[0];
  if (finding) {
    const entry = errorDictionary.get(finding.id);
    if (entry) {
      const highlight = preciseHighlight(code, entry, finding.line, finding.column, finding.message);
      const structured: StructuredError = {
        error_id: finding.id, signature: '', line: finding.line, column: finding.column,
        raw_message: finding.message, title: entry.title, explanation: entry.explanation,
        highlight, suggested_fix: suggestedFix(code, entry, highlight),
      };
      structured.fix_instruction = confirmedFixInstruction(code, structured) ?? undefined;
      const answer = knownErrorAnswer(structured, code);
      if (answer) return answer;
    }
  }

  const missingEndl = firstCoutMissingEndl(code);
  if (missingEndl && (aboutCode || result?.ok)) {
    return {
      message: `في أول أمر cout (السطر ${missingEndl.line}) تطبع ${missingEndl.text} دون نهاية سطر، لذلك يلتصق بها النص التالي. أضف << endl قبل ; في السطر ${missingEndl.line}.`,
      highlight: { line: missingEndl.line, from: missingEndl.column, to: missingEndl.column, style: 'error' },
      emotion: 'thinking',
    };
  }

  const unknown = parsed[0];
  if (unknown && aboutCode) {
    return {
      message: `المترجم يشير إلى السطر ${unknown.highlight.line}، العمود ${unknown.highlight.from}: ${unknown.raw_message.split('\n')[0]}. ابدأ بالموضع المضاء وراجع الرمز الذي قبله.`,
      highlight: unknown.highlight,
      emotion: 'thinking',
    };
  }
  return null;
}

export interface OutputDiffSegment { type: 'same' | 'added' | 'removed'; value: string }
export interface OutputDiffLine { line: number; expected: OutputDiffSegment[]; actual: OutputDiffSegment[] }

export function diffOutput(expected: string, actual: string, showWhitespace = false): OutputDiffLine[] {
  const expectedLines = expected.replace(/\r/g, '').replace(/[ \t]+$/gm, '').split('\n');
  const actualLines = actual.replace(/\r/g, '').replace(/[ \t]+$/gm, '').split('\n');
  const count = Math.max(expectedLines.length, actualLines.length);
  const visual = (value: string) => showWhitespace ? value.replace(/ /g, '·').replace(/\t/g, '→\t') : value;
  return Array.from({ length: count }, (_, index) => {
    const wanted = expectedLines[index] ?? '';
    const got = actualLines[index] ?? '';
    if (wanted === got) return { line: index + 1, expected: [{ type: 'same' as const, value: visual(wanted) }], actual: [{ type: 'same' as const, value: visual(got) }] };
    let prefix = 0;
    while (prefix < wanted.length && prefix < got.length && wanted[prefix] === got[prefix]) prefix += 1;
    let suffix = 0;
    while (suffix < wanted.length - prefix && suffix < got.length - prefix && wanted[wanted.length - 1 - suffix] === got[got.length - 1 - suffix]) suffix += 1;
    return {
      line: index + 1,
      expected: [
        { type: 'same' as const, value: visual(wanted.slice(0, prefix)) },
        { type: 'removed' as const, value: visual(wanted.slice(prefix, wanted.length - suffix)) || '∅' },
        { type: 'same' as const, value: visual(wanted.slice(wanted.length - suffix)) },
      ].filter((part) => part.value),
      actual: [
        { type: 'same' as const, value: visual(got.slice(0, prefix)) },
        { type: 'added' as const, value: visual(got.slice(prefix, got.length - suffix)) || '∅' },
        { type: 'same' as const, value: visual(got.slice(got.length - suffix)) },
      ].filter((part) => part.value),
    };
  });
}

export type TriangleMistake = 'missing_leading_spaces' | 'missing_endl' | 'wrong_star_count' | 'used_tabs_or_extra_spaces' | 'copied_pattern_loop';

export function detectTriangleMistake(code: string, actual: string, expected: string): TriangleMistake | null {
  if (/\b(?:for|while)\s*\(/.test(code) && actual.trimEnd() === expected.trimEnd()) return 'copied_pattern_loop';
  const actualLines = actual.trimEnd().split('\n');
  const expectedLines = expected.trimEnd().split('\n');
  if (actualLines.length === 1 && expectedLines.length > 1) return 'missing_endl';
  if (actualLines.some((line, index) => line.trimStart() === (expectedLines[index] ?? '').trimStart() && !line.startsWith(' ') && (expectedLines[index] ?? '').startsWith(' '))) return 'missing_leading_spaces';
  if (actualLines.some((line, index) => (line.match(/\*/g)?.length ?? 0) !== ((expectedLines[index] ?? '').match(/\*/g)?.length ?? 0))) return 'wrong_star_count';
  if (actual.includes('\t') || actualLines.some((line, index) => line !== (expectedLines[index] ?? '') && line.trim() === (expectedLines[index] ?? '').trim() && line.length !== (expectedLines[index] ?? '').length)) return 'used_tabs_or_extra_spaces';
  return null;
}
