import errorEntries from '../packs/cpp/errors.json';
import type { CodeRange, ExecutionResult } from '../types/scene';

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
}

export interface StaticFinding {
  id: string;
  line: number;
  column: number;
  message: string;
  severity: 'info' | 'warning';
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

function preciseHighlight(code: string, entry: ErrorEntry, line: number, column: number, raw: string): CodeRange {
  const lines = code.split('\n');
  const totalLines = Math.max(1, lines.length);
  const safeLine = Math.max(1, Math.min(line || 1, totalLines));

  if (entry.id === 'missing_semicolon') {
    // The compiler reports the line *after* the missing semicolon.
    // Find the actual offending line by scanning backwards for a cout/statement line without ';'
    for (let l = safeLine; l >= Math.max(1, safeLine - 2); l -= 1) {
      const text = lineText(code, l).trimEnd();
      const withoutComment = text.replace(/\/\/.*$/, '');
      const hasCout = /\b[Cc]out\b/.test(withoutComment);
      const hasStatement = /\b(?:return|int|string|double|float|char|bool|auto|cin)\b/.test(withoutComment);
      if ((hasCout || hasStatement) && !withoutComment.trim().endsWith(';') && withoutComment.trim() !== '') {
        return { line: l, from: Math.max(1, text.length), to: text.length + 1, style: 'error' };
      }
    }
    // Fallback: highlight the reported line itself
    const text = lineText(code, safeLine).trimEnd();
    return { line: safeLine, from: Math.max(1, text.length), to: text.length + 1, style: 'error' };
  }
  if (entry.anchor === 'line_end_previous') {
    const text = lineText(code, safeLine).trimEnd();
    return { line: safeLine, from: Math.max(1, text.length), to: text.length + 1, style: 'error' };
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
    const match = safeRegex(anchor)?.exec(text);
    if (match?.index !== undefined) {
      return { line: safeLine, from: match.index + 1, to: match.index + match[0].length + 1, style: 'error' };
    }
  }
  const rawWord = raw.match(/‘([^’]+)’|'([^']+)'|`([^`]+)`/)?.slice(1).find(Boolean);
  if (rawWord && text.includes(rawWord)) {
    const from = text.indexOf(rawWord) + 1;
    return { line: safeLine, from, to: from + rawWord.length, style: 'error' };
  }
  const from = Math.max(1, Math.min(column || 1, text.length + 1));
  return { line: safeLine, from, to: Math.max(from + 1, Math.min(text.length + 1, from + 8)), style: 'error' };
}

export function classifyCompilerMessage(rawMessage: string, code = ''): ErrorEntry | undefined {
  const namespaceHint = /note:.*std::(?:cout|cin|endl)|‘std::(?:cout|cin|endl)’/.test(rawMessage);
  const candidates = namespaceHint
    ? [...entries].sort((a, b) => Number(b.id === 'missing_namespace_std') - Number(a.id === 'missing_namespace_std'))
    : entries;
  const direct = candidates.find((entry) => entry.patterns.some((pattern) => safeRegex(pattern)?.test(rawMessage)));
  if (direct) return direct;
  const findings = inspectCode(code);
  return findings.length ? errorDictionary.get(findings[0].id) : undefined;
}

export function parseCompilerErrors(result: ExecutionResult, code = ''): StructuredError[] {
  if (result.ok) return [];
  const raw = `${result.compileOutput}\n${result.stderr}`.trim();
  if (!raw) return [];
  const blocks = raw.split(/\n(?=[^\n]*(?:error:|fatal error:))/i).filter((block) => /error:/i.test(block));
  const selected = blocks.length ? blocks : [raw];
  return selected.slice(0, 3).map((block) => {
    const location = block.match(/(?:main\.cpp|[^\s:]+\.cpp):(\d+)(?::(\d+))?/);
    const line = Number(location?.[1] ?? 1);
    const column = Number(location?.[2] ?? 1);
    const rawMessage = block.replace(/^.*?error:\s*/i, '').split('\n').slice(0, 3).join(' ').slice(0, 600);
    const entry = classifyCompilerMessage(block, code);
    const id = entry?.id ?? 'unclassified_error';
    return {
      error_id: id,
      signature: `${id}:${line}:${rawMessage.replace(/\d+/g, '#').slice(0, 120)}`,
      line,
      column,
      raw_message: rawMessage,
      title: entry?.title ?? 'رسالة تحتاج قراءة أقرب',
      explanation: entry?.explanation ?? 'لم يطابق هذا الخطأ القاموس المحلي؛ سنقرأ موضعه والسطور القريبة منه فقط.',
      highlight: entry ? preciseHighlight(code, entry, line, column, rawMessage) : { line, from: column, to: column + 1, style: 'error' },
      suggested_fix: entry?.fix ?? '',
    };
  });
}

export function coachError(error: StructuredError, sameErrorStreak: number): CoachFeedback {
  const entry = errorDictionary.get(error.error_id);
  const level = Math.min(3, Math.max(1, sameErrorStreak)) as 1 | 2 | 3;
  const variantIndex = Math.max(0, sameErrorStreak - 1) % Math.max(1, entry?.variants.length ?? 1);
  const lead = entry?.variants[variantIndex] ?? 'هذه رسالة جديدة؛ سنقرأها معاً من موضعها المضاء.';
  return {
    error,
    level,
    message: level === 1
      ? `${lead} ماذا تلاحظ في السطر ${error.line}؟`
      : level === 2
        ? `${lead} ${entry?.hints[1] ?? 'راجع الموضع المضاء وما قبله.'}`
        : `${entry?.explanation ?? error.explanation} ${entry?.hints[2] ?? 'أستطيع اقتراح إصلاح صغير بموافقتك.'}`,
    hint: entry?.hints[level - 1] ?? 'اقرأ الرسالة والسطر المحيط بها ثم جرّب تغييراً صغيراً.',
    offerGhost: level === 3 && Boolean(error.suggested_fix),
  };
}

export function inspectCode(code: string): StaticFinding[] {
  const findings: StaticFinding[] = [];
  const lines = code.split('\n');
  const add = (id: string, line: number, column: number, message: string) => {
    if (!findings.some((finding) => finding.id === id && finding.line === line)) {
      findings.push({ id, line, column, message, severity: 'warning' });
    }
  };
  if (code.trim() && !/\bint\s+main\s*\(/.test(code)) add('missing_main', 1, 1, 'نقطة البداية int main() غير موجودة.');
  if (/\bCout\b/.test(code)) add('cout_not_declared', lines.findIndex((line) => line.includes('Cout')) + 1, (lines.find((line) => line.includes('Cout'))?.indexOf('Cout') ?? 0) + 1, 'اكتب cout بحروف صغيرة.');
  if (/\bEndl\b/.test(code)) add('endl_not_declared', lines.findIndex((line) => line.includes('Endl')) + 1, 1, 'اكتب endl بحروف صغيرة.');
  if (/\bCin\b/.test(code)) add('cin_not_declared', lines.findIndex((line) => line.includes('Cin')) + 1, 1, 'اكتب cin بحروف صغيرة.');
  if (/\b[Cc]out\b|\b[Cc]in\b/.test(code) && !/#\s*include\s*<iostream>/.test(code)) add('missing_iostream', 1, 1, 'أدوات الشاشة تحتاج #include <iostream>.');
  if (/\b[Cc]out\b|\b[Cc]in\b/.test(code) && !/using\s+namespace\s+std\s*;|std::\s*(?:cout|cin)/.test(code)) add('missing_namespace_std', 1, 1, 'استعمل std:: أو أضف using namespace std;.');

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    const withoutComment = line.replace(/\/\/.*$/, '');
    const strings = withoutComment.match(/"/g)?.length ?? 0;
    if (strings % 2 === 1) add('unterminated_string', lineNumber, withoutComment.indexOf('"') + 1, 'علامة التنصيص في هذا السطر بلا نهاية.');
    const trimmed = withoutComment.trim();
    if (/\b[Cc]out\b/.test(trimmed) && /;/.test(trimmed) === false && !/[{}]$/.test(trimmed) && !/\\$/.test(trimmed)) {
      add('missing_semicolon', lineNumber, Math.max(1, trimmed.length), 'أمر cout لا ينتهي بفاصلة منقوطة.');
    }
    if (/\b[Cc]out\s*<(?!<)/.test(trimmed)) add('single_stream_operator', lineNumber, trimmed.indexOf('<') + 1, 'أداة الإخراج هي <<.');
    if (/\b(?:return|int|string|double|float|char|bool|auto|cin)\b[^;{}]*$/.test(trimmed) && trimmed && !/\bif\b|\bfor\b|\bwhile\b|#|\/\//.test(trimmed) && !/\bmain\s*\(/.test(trimmed) && !/using\s+namespace/.test(trimmed)) {
      if (!trimmed.endsWith(';') && !trimmed.endsWith('{') && !trimmed.endsWith('}')) add('missing_semicolon', lineNumber, Math.max(1, trimmed.length), 'يبدو أن نهاية الأمر تحتاج ;.');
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
          const line = stripped.slice(0, offset).split('\n').length;
          add(id.replace('closing', 'opening'), line, 1, `يوجد ${close} دون ${open} مناسب.`);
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
  return findings.slice(0, 12);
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
