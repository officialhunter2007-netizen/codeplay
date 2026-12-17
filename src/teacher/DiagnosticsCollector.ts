import errorEntries from '../packs/cpp/errors.json';
import type { CodeRange, ExecutionResult } from '../types/scene';
import { parseCompilerErrors, type ErrorEntry } from '../engine/ErrorCoach';
import type { Diagnostic, DiagnosticClass } from './types';
import { inspectCodeV2 } from './StaticAnalysis';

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
    diagnostics.push({ line: 1, column: 1, severity: 'error', message: fallback.slice(0, 3).join(' ').slice(0, 240) });
  }
  const limited = diagnostics.slice(0, 8);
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
  const declaration = /['‘`]([^'‘`]+)['’`]?\s+was not declared|([A-Za-z_]\w*)\s+was not declared/i.exec(decoded);
  const wrong = declaration?.[1] ?? declaration?.[2];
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
    const candidates = ['cout', 'cin', 'endl', 'string'];
    const nearest = candidates.map((name) => ({ name, distance: editDistance(wrong, name) })).sort((a, b) => a.distance - b.distance)[0];
    if (nearest.distance <= 2 && nearest.distance > 0) {
      return { id: 'misspelled_std_name', params: { wrong, right: nearest.name } };
    }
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

function rangeFor(line: number, column: number, finding?: { range?: CodeRange }, legacy?: { highlight?: CodeRange }): CodeRange {
  return finding?.range ?? legacy?.highlight ?? { line, from: column, to: column + 1 };
}

/** Sanitizes once, then classifies only primary messages (never template notes). */
export function collectCompilerDiagnostics(result: ExecutionResult, code: string): Diagnostic[] {
  const sanitized = sanitizeCompilerOutput(`${result.compileOutput}\n${result.stderr}`);
  const legacy = sanitized.text ? parseCompilerErrors({ ...result, compileOutput: sanitized.text, stderr: '' }, code) : [];
  const staticFindings = inspectCodeV2(code);
  return sanitized.diagnostics.map((item, index) => {
    const classified = classifyCompilerMessage(item.message, code, item.line);
    const finding = staticFindings.find((candidate) => candidate.id === classified.id && candidate.line === item.line);
    const old = legacy[index] ?? legacy.find((candidate) => candidate.line === item.line);
    const line = classified.id === 'missing_semicolon' && finding?.line ? finding.line : item.line;
    let range = rangeFor(line, item.column, finding, old);
    const wrongToken = classified.params?.wrong;
    if ((classified.id === 'misspelled_std_name' || classified.id === 'wrong_stream_direction') && wrongToken) {
      const lineText = code.split('\n')[line - 1] ?? '';
      const index = lineText.indexOf(wrongToken);
      if (index >= 0) range = { line, from: index + 1, to: index + wrongToken.length + 1 };
    }
    return {
      id: classified.id,
      language: 'cpp',
      origin: 'compiler',
      line,
      column: item.column,
      range,
      rawMessage: item.message,
      confidence: finding?.confidence ?? 'high',
      cls: errorClass(classified.id),
      ...(finding?.candidateFix ? { candidateFix: finding.candidateFix } : {}),
      ...(classified.params ?? finding?.params ? { params: { ...finding?.params, ...classified.params } } : {}),
    } satisfies Diagnostic;
  });
}
