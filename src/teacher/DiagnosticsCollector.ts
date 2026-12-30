import errorEntries from '../packs/cpp/errors.json';
import type { CodeRange, ExecutionResult } from '../types/scene';
import type { ErrorEntry } from '../engine/ErrorCoach';
import type { Diagnostic, DiagnosticClass } from './types';
import { inspectCodeV2 } from './StaticAnalysis';
import { lexCpp } from './Lexer';

/** Hard safety ceiling; overflow is always reported explicitly, never dropped silently. */
export const MAX_COMPILER_DIAGNOSTICS = 50;

export interface CompilerDiagnostic {
  line: number;
  column: number;
  severity: 'error' | 'warning' | 'note';
  message: string;
  suggestions?: string[];
}

export interface SanitizedCompilerOutput {
  text: string;
  diagnostics: CompilerDiagnostic[];
}

const dictionary = errorEntries as ErrorEntry[];

export function decodeCompilerUnicode(value: string): string {
  const decode = (hex: string) => {
    const point = Number.parseInt(hex, 16);
    return Number.isFinite(point) && point <= 0x10ffff ? String.fromCodePoint(point) : `U+${hex}`;
  };
  return value
    .replace(/\\U([0-9a-fA-F]{8})/g, (_, hex: string) => decode(hex))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => decode(hex))
    .replace(/(?:^|[\s\\n])U([0-9a-fA-F]{8})\b/g, (_, prefix: string, hex: string) => `${prefix}${decode(hex)}`);
}

/** Removes host noise and keeps only primary diagnostics belonging to main.cpp. */
export function sanitizeCompilerOutput(raw: string): SanitizedCompilerOutput {
  const normalized = decodeCompilerUnicode(raw.replace(/main\.cpp\.cpp/g, 'main.cpp').replace(/\/work\/main\.cpp/g, 'main.cpp'));
  const diagnostics: CompilerDiagnostic[] = [];
  const fallback: string[] = [];
  const pattern = /^(?:<stdin>|main\.cpp):(\d+)(?::(\d+))?:\s*(fatal error|error|warning|note):\s*(.*)$/;
  for (const originalLine of normalized.split('\n')) {
    const line = originalLine.trimEnd();
    if (/^chmod:\s+cannot access 'a\.out'/.test(line.trim()) || /^compilation terminated due to/.test(line.trim())) continue;
    if (/^\s*(?:\/usr\/|\/piston\/)/.test(line) || /\/usr\/include\//.test(line)) continue;
    const match = pattern.exec(line);
    if (match) {
      const message = match[4].slice(0, 240);
      const diagnostic: CompilerDiagnostic = {
        line: Number(match[1]), column: Number(match[2] ?? 1),
        severity: match[3] === 'note' ? 'note' : match[3] === 'warning' ? 'warning' : 'error', message,
      };
      if (diagnostic.severity === 'note') {
        if (/did you mean/i.test(message) && diagnostics.length) {
          (diagnostics[diagnostics.length - 1].suggestions ??= []).push(message);
        }
      } else diagnostics.push(diagnostic);
      continue;
    }
    if (/undefined reference|collect2:|ld returned|No such file or directory|must return.*int/i.test(line)) fallback.push(line);
  }
  if (!diagnostics.length && fallback.length) {
    const seenFallback = new Set<string>();
    for (const line of fallback) {
      const message = line.trim().slice(0, 240);
      if (!message || seenFallback.has(message)) continue;
      seenFallback.add(message);
      diagnostics.push({ line: 1, column: 1, severity: 'error', message });
    }
  }
  const errorKeys = new Set(
    diagnostics
      .filter((item) => item.severity === 'error')
      .map((item) => `${item.line}:${item.column}:${item.message}`),
  );
  const dedupedDiagnostics = diagnostics.filter((item) =>
    item.severity !== 'warning' || !errorKeys.has(`${item.line}:${item.column}:${item.message}`));
  const limited = dedupedDiagnostics.slice(0, MAX_COMPILER_DIAGNOSTICS);
  const overflow = Math.max(0, dedupedDiagnostics.length - limited.length);
  if (overflow > 0) {
    const last = limited.at(-1);
    limited.push({
      line: last?.line ?? 1,
      column: last?.column ?? 1,
      severity: 'warning',
      message: `+${overflow} أخطاء أخرى`,
    });
  }
  const text = limited.map((diagnostic) => {
    const suggestions = diagnostic.suggestions?.length ? ` ${diagnostic.suggestions.join(' ')}` : '';
    return `main.cpp:${diagnostic.line}:${diagnostic.column}: ${diagnostic.severity}: ${diagnostic.message}${suggestions}`;
  }).join('\n');
  return { text, diagnostics: limited };
}

function editDistance(left: string, right: string): number {
  const a = left.toLowerCase();
  const b = right.toLowerCase();
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const saved = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = saved;
    }
  }
  return row[b.length];
}

/** Standard names a beginner types by hand; a near miss of one of these is a spelling mistake. */
const STD_NAMES = ['cout', 'cin', 'endl', 'string', 'getline', 'to_string', 'length', 'push_back', 'vector', 'ifstream', 'ofstream', 'sqrt', 'srand', 'rand', 'time'];

function undeclaredName(message: string): string | undefined {
  const match = /['‘`]([^'‘’`]+)['’`]?\s+was not declared|([A-Za-z_]\w*)\s+was not declared/i.exec(message);
  return match?.[1] ?? match?.[2];
}

/** The intended name: the compiler's own "did you mean" first, then a one-edit std name. */
function intendedName(message: string, wrong: string, code: string): string | undefined {
  if (wrong.length < 3) return undefined;
  const suggestion = /did you mean\s+['‘`]([A-Za-z_]\w*)['’`]/i.exec(message)?.[1];
  if (suggestion && suggestion !== wrong && editDistance(wrong, suggestion) <= 2
    && editDistance(wrong, suggestion) < wrong.length / 2
    && (STD_NAMES.includes(suggestion) || isDeclaredIdentifier(code, suggestion))) return suggestion;
  if (wrong.length < 5) return undefined;
  return STD_NAMES.find((name) => name !== wrong && editDistance(wrong, name) === 1);
}

export function errorClass(id: string): DiagnosticClass {
  if (id.startsWith('runtime_')) return 'runtime';
  if (id.startsWith('logic_')) return 'logic';
  if (['unterminated_string', 'unterminated_comment', 'stray_string_literal', 'multicharacter_literal', 'adjacent_string_literals'].includes(id)) return 'lexical';
  if (/quote|comment|character|smart_quote|invisible|tatweel|arabic_|string_literal/.test(id)) return 'lexical';
  if (/include|iostream/.test(id)) return 'preproc';
  if (/not_declared|missing_main|invalid_main|misspelled|namespace|undeclared/.test(id)) return 'names';
  if (/stream|semicolon|colon/.test(id)) return 'stream';
  if (/brace|paren/.test(id)) return 'brackets';
  if (/linker|undefined_reference/.test(id)) return 'link';
  return 'types';
}

export interface ClassifiedMessage {
  id: string;
  entry?: ErrorEntry;
  params?: Record<string, string>;
}

function isDeclaredIdentifier(code: string, name: string): boolean {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const declaration = new RegExp(
    `(?:^|[;{(,\\n])\\s*(?:const\\s+)?(?:std::)?[A-Za-z_]\\w*(?:::[A-Za-z_]\\w*)?\\s*(?:<[^;\\n=(){}]*>)?\\s*[*&]*\\s*${escaped}\\s*(?:=|;|,|\\)|\\[|\\()`,
    'm',
  );
  return declaration.test(code);
}

export function classifyCompilerMessage(message: string, code = '', line = 1): ClassifiedMessage {
  const decoded = decodeCompilerUnicode(message);
  const sourceLine = code.split('\n')[Math.max(0, line - 1)] ?? '';
  if (/no match for.*operator>>/i.test(decoded) && (/\bcout\b/.test(sourceLine) || /basic_ostream/.test(decoded))) {
    return { id: 'wrong_stream_direction', params: { wrong: '>>', right: '<<' } };
  }
  if (/no match for.*operator<(?!<)/i.test(decoded) && /\b(?:cout|out|stream|ofstream|ifstream)\b/.test(sourceLine)) {
    return { id: 'single_stream_operator', entry: dictionary.find((entry) => entry.id === 'single_stream_operator') };
  }
  if (/no match for.*operator<</i.test(decoded) && /\bcin\b/.test(sourceLine)) {
    return { id: 'wrong_stream_direction', params: { wrong: '<<', right: '>>' } };
  }
  if (/missing terminating|unterminated.*string/i.test(decoded)) return { id: 'unterminated_string', entry: dictionary.find((entry) => entry.id === 'unterminated_string') };

  const namespaceTypo = /['‘`]([A-Za-z_]\w*)['’`]?\s+is not a namespace-name/i.exec(decoded);
  if (namespaceTypo) {
    return { id: 'misspelled_std_name', params: { wrong: namespaceTypo[1], right: 'std' } };
  }
  const typeTypo = /['‘`]([A-Za-z_]\w*)['’`]?\s+does not name a type/i.exec(decoded);
  if (typeTypo) {
    const wrongType = typeTypo[1];
    if (wrongType === 'string') {
      if (!/\busing\s+namespace\s+std\s*;|\bstd::/.test(code)) return { id: 'missing_namespace_std', entry: dictionary.find((entry) => entry.id === 'missing_namespace_std') };
      return { id: 'string_not_declared', entry: dictionary.find((entry) => entry.id === 'string_not_declared') };
    }
    const candidates = ['int', 'double', 'char', 'bool', 'long', 'float', 'string'];
    const nearest = candidates.map((name) => ({ name, distance: editDistance(wrongType, name) })).sort((a, b) => a.distance - b.distance)[0];
    if (nearest.distance <= 2 && nearest.distance > 0) return { id: 'misspelled_std_name', params: { wrong: wrongType, right: nearest.name } };
  }
  const wrong = undeclaredName(decoded);
  if (wrong) {
    const hasInclude = /^\s*#include\s*[<"]iostream[>"]/m.test(code);
    const hasNamespace = /\busing\s+namespace\s+std\s*;|\bstd::/.test(code);
    if (!hasInclude && /^(?:cout|cin|endl)$/i.test(wrong)) return { id: 'missing_iostream', entry: dictionary.find((entry) => entry.id === 'missing_iostream') };
    if (!hasNamespace && /^(?:cout|cin|endl)$/i.test(wrong)) return { id: 'missing_namespace_std', entry: dictionary.find((entry) => entry.id === 'missing_namespace_std') };
    if (wrong === 'Cout') return { id: 'cout_not_declared', entry: dictionary.find((entry) => entry.id === 'cout_not_declared') };
    if (wrong === 'Endl') return { id: 'endl_not_declared', entry: dictionary.find((entry) => entry.id === 'endl_not_declared') };
    if (wrong === 'Cin') return { id: 'cin_not_declared', entry: dictionary.find((entry) => entry.id === 'cin_not_declared') };
    if (/did you mean ['`]?std::/.test(decoded)) return { id: 'missing_namespace_std', entry: dictionary.find((entry) => entry.id === 'missing_namespace_std') };
    if (wrong === 'cout') return { id: 'cout_not_declared', entry: dictionary.find((entry) => entry.id === 'cout_not_declared') };
    if (wrong === 'cin') return { id: 'cin_not_declared', entry: dictionary.find((entry) => entry.id === 'cin_not_declared') };
    if (wrong === 'endl') return { id: 'endl_not_declared', entry: dictionary.find((entry) => entry.id === 'endl_not_declared') };
    // Short local names such as "in"/"out" are one edit away from cin/cout;
    // when the identifier is declared in this code, an undeclared-scope error
    // is a cascade of the declaration failing, not a std-name misspelling.
    if (isDeclaredIdentifier(code, wrong)) return { id: 'undeclared_variable', entry: dictionary.find((entry) => entry.id === 'undeclared_variable') };
    const candidates = ['cout', 'cin', 'endl', 'string'];
    const nearest = candidates.map((name) => ({ name, distance: editDistance(wrong, name) })).sort((a, b) => a.distance - b.distance)[0];
    if (wrong.length >= 3 && wrong.length <= 4 && nearest.distance <= 2 && nearest.distance > 0) {
      return { id: 'misspelled_std_name', params: { wrong, right: nearest.name } };
    }
    const right = intendedName(decoded, wrong, code);
    if (right) return { id: STD_NAMES.includes(right) ? 'misspelled_std_name' : 'undeclared_variable', params: { wrong, right } };
    return { id: 'undeclared_variable', entry: dictionary.find((entry) => entry.id === 'undeclared_variable') };
  }

  if (/redeclaration of|redefinition of|declaration of .* shadows a parameter/i.test(decoded)) return { id: 'redefined_variable', entry: dictionary.find((entry) => entry.id === 'redefined_variable') };
  if (/undefined reference to/i.test(decoded)) return { id: 'linker_error', entry: dictionary.find((entry) => entry.id === 'linker_error') };
  if (/invalid conversion.*size_type|invalid types.*array subscript|subscripted value/i.test(decoded)) return { id: 'invalid_array_subscript', entry: dictionary.find((entry) => entry.id === 'invalid_array_subscript') };
  if (/forbids comparison between pointer and integer/i.test(decoded)) return { id: 'type_mismatch', entry: dictionary.find((entry) => entry.id === 'type_mismatch') };
  if (/expected.*;.*before.*endl/i.test(decoded)) return { id: 'missing_stream_operator', entry: dictionary.find((entry) => entry.id === 'missing_stream_operator') };
  if (/cannot convert|invalid conversion|invalid initialization/i.test(decoded)) return { id: 'type_mismatch', entry: dictionary.find((entry) => entry.id === 'type_mismatch') };
  if (/expected primary-expression before/i.test(decoded)) {
    if (/<<\s*;/.test(sourceLine)) return { id: 'stream_without_value', entry: dictionary.find((entry) => entry.id === 'stream_without_value') };
    if (/<\s*;/.test(sourceLine) && /\bcout\b/.test(sourceLine)) return { id: 'stray_stream_operator', entry: dictionary.find((entry) => entry.id === 'stray_stream_operator') };
    return { id: 'expected_primary_expression', entry: dictionary.find((entry) => entry.id === 'expected_primary_expression') };
  }
  for (const entry of dictionary) {
    if (entry.id === 'unterminated_string' || entry.id === 'undeclared_variable' || entry.id === 'cout_not_declared' || entry.id === 'cin_not_declared' || entry.id === 'endl_not_declared') continue;
    if (entry.patterns.some((pattern) => {
      try { return new RegExp(pattern, 'ims').test(decoded); } catch { return false; }
    })) return { id: entry.id, entry };
  }
  return { id: 'unclassified_error' };
}

function nearestTokenRange(line: number, lineText: string, token: string, column: number): CodeRange | null {
  if (!token) return null;
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  let cursor = 0;
  while (cursor <= lineText.length) {
    const index = lineText.indexOf(token, cursor);
    if (index < 0) break;
    const distance = Math.abs(index + 1 - column);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
    cursor = index + Math.max(1, token.length);
  }
  return best >= 0 ? { line, from: best + 1, to: best + token.length + 1 } : null;
}

/** Where the `;` belongs: after the last real character before the compiler's position. */
function semicolonRange(code: string, line: number, column: number): CodeRange {
  const chars = code.split('');
  for (const token of lexCpp(code)) {
    if (token.kind !== 'comment') continue;
    for (let index = token.start; index < token.end; index += 1) if (chars[index] !== '\n') chars[index] = ' ';
  }
  const lines = chars.join('').split('\n');
  let target = Math.max(1, Math.min(line, lines.length));
  let prefix = (lines[target - 1] ?? '').slice(0, Math.max(0, column - 1)).trimEnd();
  // gcc often points at the first token of the *next* statement.
  while (!prefix.trim() && target > 1) {
    target -= 1;
    prefix = (lines[target - 1] ?? '').trimEnd();
  }
  return { line: target, from: prefix.length + 1, to: prefix.length + 1 };
}

/** Sanitizes once, then classifies only primary messages (never template notes). */
export function collectCompilerDiagnostics(result: ExecutionResult, code: string): Diagnostic[] {
  const sanitized = sanitizeCompilerOutput(`${result.compileOutput}\n${result.stderr}`);
  const staticFindings = inspectCodeV2(code);
  const lines = code.split('\n');
  const usedFindings = new Set<number>();
  const diagnostics: Diagnostic[] = [];
  const seen = new Set<string>();
  for (const item of sanitized.diagnostics) {
    if (/^\+\d+ أخطاء أخرى$/.test(item.message)) {
      const key = `additional_errors:${item.line}:${item.column}`;
      if (seen.has(key)) continue;
      seen.add(key);
      diagnostics.push({
        id: 'additional_errors',
        language: 'cpp',
        origin: 'compiler',
        line: item.line,
        column: item.column,
        range: { line: item.line, from: item.column, to: item.column + 1 },
        rawMessage: item.message,
        confidence: 'high',
        cls: 'types',
      });
      continue;
    }
    const classified = classifyCompilerMessage(item.message, code, item.line);
    let line = item.line;
    if (classified.id === 'missing_semicolon') {
      const direct = staticFindings.some((candidate) => candidate.id === 'missing_semicolon' && candidate.line === item.line);
      if (!direct) {
        const previous = staticFindings
          .filter((candidate) => candidate.id === 'missing_semicolon' && candidate.line < item.line && candidate.line >= item.line - 2)
          .sort((left, right) => right.line - left.line)[0];
        if (previous) line = previous.line;
      }
    }
    const distance = (candidate: { range?: CodeRange; column: number }) => {
      const from = candidate.range?.from ?? candidate.column;
      const to = candidate.range?.to ?? from;
      if (item.column >= from && item.column <= to) return 0;
      return Math.min(Math.abs(item.column - from), Math.abs(item.column - to));
    };
    const matches = staticFindings
      .map((candidate, index) => ({ candidate, index }))
      .filter(({ candidate }) => candidate.id === classified.id && candidate.line === line);
    const available = matches.filter(({ index }) => !usedFindings.has(index));
    const pool = available.length ? available : matches;
    const chosen = [...pool].sort((left, right) =>
      distance(left.candidate) - distance(right.candidate)
      || (left.candidate.range?.from ?? left.candidate.column) - (right.candidate.range?.from ?? right.candidate.column))[0];
    const finding = chosen?.candidate;
    if (chosen) usedFindings.add(chosen.index);
    const lineText = lines[line - 1] ?? '';
    const wrongToken = classified.params?.wrong
      ?? (classified.id === 'undeclared_variable' ? undeclaredName(decodeCompilerUnicode(item.message)) : undefined);
    const declaredToken = classified.id === 'cout_not_declared' ? 'Cout'
      : classified.id === 'endl_not_declared' ? 'Endl'
        : classified.id === 'cin_not_declared' ? 'Cin'
          : undefined;
    const fallbackFrom = Math.max(1, Math.min(item.column, lineText.length + 1));
    const semicolon = classified.id === 'missing_semicolon' && !finding?.range
      ? semicolonRange(code, item.line, item.column)
      : undefined;
    if (semicolon) line = semicolon.line;
    const range = finding?.range
      ?? semicolon
      ?? nearestTokenRange(line, lineText, wrongToken ?? declaredToken ?? '', item.column)
      ?? {
        line,
        from: fallbackFrom,
        to: fallbackFrom + (lineText[fallbackFrom - 1] ? 1 : 0),
      };
    const uniqueKey = `${classified.id}:${line}:${range.from}:${range.to}:${range.endLine ?? line}`;
    if (seen.has(uniqueKey)) continue;
    seen.add(uniqueKey);
    const params = { ...(finding?.params ?? {}), ...(classified.params ?? {}) };
    diagnostics.push({
      id: classified.id,
      language: 'cpp',
      origin: 'compiler',
      line,
      column: semicolon?.from ?? finding?.column ?? item.column,
      range,
      rawMessage: item.message,
      confidence: finding?.confidence ?? 'high',
      cls: errorClass(classified.id),
      ...(finding?.candidateFix ? { candidateFix: finding.candidateFix } : {}),
      ...(Object.keys(params).length ? { params } : {}),
    } satisfies Diagnostic);
  }
  return diagnostics;
}
