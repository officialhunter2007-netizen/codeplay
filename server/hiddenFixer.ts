import { randomUUID } from 'node:crypto';
import type { CodeRange, ExecutionResult } from '../src/types/scene';
import { collectTeacherDiagnostics } from '../src/teacher/TeacherDecision';
import { issuesFromDiagnostics, createTeachingPlan, diagnosticPositionKey, rangeToken } from '../src/teacher/TeachingPlan';
import { applyCodeFix, literalsPreserved, validateFixShape } from '../src/teacher/FixValidation';
import { describeIssueCorrection, correctionDescription, correctionInstruction, formatCombinedLineCorrection, labelFor, lineWithEdits } from '../src/teacher/HiddenPlanMessage';
import { maskCppNonCode } from '../src/teacher/Lexer';
import { codeRangeToOffsets } from '../src/engine/ranges';
import { compileWithBwrap } from './fixVerifier';
import type { Diagnostic, TeachingIssue, TeachingPlan } from '../src/teacher/types';
import type { ChallengeContext } from '../src/teacher/ChallengeContext';

/** Shared prompt for model-proposed hidden fixes; `to` is an exclusive 1-based end column. */
export const HIDDEN_FIX_SYSTEM_PROMPT = `أنت محلل C++ دقيق. اقترح أقل تعديلات ضرورية لجعل الكود يترجم. أعد JSON فقط بالشكل {"edits":[{"line":5,"from":1,"to":4,"replacement":"...","errorId":"..."}],"ambiguities":[]}.
كل المواضع 1-based وto حصري (يشير إلى العمود التالي بعد آخر حرف): لاستبدال int كاملة في السطر 5 استخدم from=1 وto=4 وليس to=3. from=to يعني إدراجاً فارغاً. عدّل أصغر جزء ممكن ولا تغيّر أي نص عربي أو علامة تنصيص ولا تحذف أوامر أخرى. أضف فقط تعديلات الترجمة الضرورية دون شرح خارج JSON.`;

/** Documented safety ceilings, high enough to preserve real multi-error cases. */
export const MAX_MODEL_EDITS = 50;
export const MAX_HIDDEN_ROUNDS = 5;

export interface HiddenScopeEdit {
  line: number;
  from: number;
  to: number;
  replacement: string;
  endLine?: number;
}

export interface HiddenEdit extends HiddenScopeEdit {
  kind?: string;
  reason?: string;
  errorId?: string;
}

export interface HiddenFixInput {
  code: string;
  result?: ExecutionResult | null;
  goal?: string;
  studentLevel?: 'struggling' | 'steady' | 'flying';
  round?: number;
  expectedOutput?: string;
  checkPassed?: boolean;
  challengeContext?: ChallengeContext;
}

export interface HiddenDiagnosticSummary {
  id: string;
  line: number | null;
  range?: CodeRange;
  title: string;
  description: string;
  fixable: boolean;
}

export interface HiddenPlanUsage {
  input: number;
  output: number;
  durationMs: number;
}

export interface HiddenPlanModelFirstMeta {
  attempted: boolean;
  modelErrors: number;
  rejectedFixes: number;
  fallbackReason?: string;
  truncatedErrors?: number;
  runtimeChecked?: boolean;
  outputMatched?: boolean;
}

export interface HiddenPlanResponse {
  accepted: boolean;
  source: 'local_template' | 'model_verified' | 'fallback' | 'model_first' | 'deterministic';
  planToken?: string;
  plan?: TeachingPlan;
  correctedCode?: string;
  corrections?: string[];
  edits?: HiddenScopeEdit[];
  /** Full remaining diagnostics on rejection; never contains replacement text. */
  remainingDiagnostics?: HiddenDiagnosticSummary[];
  rounds: number;
  reasons: string[];
  usage?: HiddenPlanUsage;
  modelFirst?: HiddenPlanModelFirstMeta;
  truncatedErrors?: number;
}

interface StoredPlan {
  edits: HiddenEdit[];
  issues: TeachingPlan['issues'];
  expiresAt: number;
  codeHash: string;
}

const plans = new Map<string, StoredPlan>();

function countUnescapedQuotes(text: string): number {
  let count = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '"' && text[index - 1] !== '\\') count += 1;
  }
  return count;
}

function preferredColumn(diagnostic: Diagnostic): number {
  return diagnostic.range?.from ?? diagnostic.column ?? 1;
}

function nearestTokenIndex(text: string, token: string, diagnostic: Diagnostic): number {
  if (!token) return -1;
  const preferred = preferredColumn(diagnostic);
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  let cursor = 0;
  while (cursor <= text.length) {
    const index = text.indexOf(token, cursor);
    if (index < 0) break;
    const distance = Math.abs(index + 1 - preferred);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
    cursor = index + Math.max(1, token.length);
  }
  return best;
}

function nearestPatternMatch(text: string, pattern: RegExp, diagnostic: Diagnostic): RegExpMatchArray | null {
  const global = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  const matches = Array.from(text.matchAll(global));
  if (!matches.length) return null;
  const preferred = preferredColumn(diagnostic);
  return matches.sort((left, right) =>
    Math.abs((left.index ?? 0) + 1 - preferred) - Math.abs((right.index ?? 0) + 1 - preferred))[0] ?? null;
}

function multilineUnterminatedEdit(diagnostic: Diagnostic, code: string, line: number, text: string): HiddenEdit | null | undefined {
  if (diagnostic.id !== 'unterminated_string') return undefined;
  if (countUnescapedQuotes(text) % 2 !== 1) return undefined;
  const lines = code.split('\n');
  const previousOdd = line > 1 && countUnescapedQuotes(lines[line - 2] ?? '') % 2 === 1;
  const nextText = lines[line] ?? '';
  const nextOdd = nextText.length > 0 && countUnescapedQuotes(nextText) % 2 === 1;
  if (nextOdd) {
    return { line, from: text.length + 1, to: 1, endLine: line + 1, replacement: '\\n', kind: 'escape', errorId: diagnostic.id };
  }
  if (previousOdd) return null;
  return undefined;
}

function extendedCandidateEdit(diagnostic: Diagnostic, code: string, line: number, text: string): HiddenEdit | null {
  if (diagnostic.id === 'type_mismatch') {
    const literalDecl = /\b(int|char|float|double|long|bool)\s+([A-Za-z_]\w*)\s*=\s*"/.exec(text);
    if (literalDecl) {
      const at = literalDecl.index;
      return { line, from: at + 1, to: at + literalDecl[1].length + 1, replacement: 'const char*', kind: 'type', errorId: diagnostic.id };
    }
    const pointerDecl = /\b(double|float|long|char|bool)\s*(\*+)\s*([A-Za-z_]\w*)\s*=\s*&\s*([A-Za-z_]\w*)/.exec(text);
    if (pointerDecl) {
      const lines = code.split('\n');
      const lineStart = lines.slice(0, line - 1).reduce((sum, item) => sum + item.length + 1, 0);
      const before = code.slice(0, lineStart + pointerDecl.index);
      const declared = new RegExp(`\\b(int|double|float|long|char|bool|string)\\s+${pointerDecl[4]}\\b`).exec(before);
      if (declared && declared[1] !== pointerDecl[1]) {
        return { line, from: pointerDecl.index + 1, to: pointerDecl.index + pointerDecl[1].length + 1, replacement: declared[1], kind: 'type', errorId: diagnostic.id };
      }
    }
    const referenceLiteral = /\b(int|double|float|long|char|bool)\s*(&+)\s*([A-Za-z_]\w*)\s*=\s*(?=\d)/.exec(text);
    if (referenceLiteral) {
      const at = referenceLiteral.index + referenceLiteral[0].indexOf('&');
      return { line, from: at + 1, to: at + referenceLiteral[2].length + 1, replacement: '', kind: 'type', errorId: diagnostic.id };
    }
    const stringComparison = /"[0-9]+"/.exec(text);
    if (stringComparison) {
      const literal = stringComparison[0].slice(1, -1);
      return { line, from: stringComparison.index + 1, to: stringComparison.index + stringComparison[0].length + 1, replacement: literal, kind: 'type', errorId: diagnostic.id };
    }
    const returnLiteral = /\b(int|char|float|double|long|bool)\s+([A-Za-z_]\w*)\s*\([^)]*\)\s*\{[^}]*\breturn\s+"/.exec(text);
    if (returnLiteral) {
      return { line, from: returnLiteral.index + 1, to: returnLiteral.index + returnLiteral[1].length + 1, replacement: 'const char*', kind: 'type', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'assignment_in_condition') {
    const condition = /\b(?:if|while)\s*\(([^)]*)\)/.exec(text);
    if (condition) {
      const bodyStart = condition.index + condition[0].indexOf('(') + 1;
      const equal = /(^|[^=!<>])=($|[^=])/.exec(condition[1]);
      if (equal) {
        const at = bodyStart + equal.index + equal[1].length;
        return { line, from: at + 1, to: at + 2, replacement: '==', kind: 'operator', errorId: diagnostic.id };
      }
    }
  }
  if (diagnostic.id === 'missing_closing_paren') {
    const missing = /\b(?:if|for|while|switch)\s*\([^)]*\{/.exec(text);
    if (missing) {
      const brace = missing.index + missing[0].lastIndexOf('{');
      const before = text.slice(0, brace).trimEnd().length;
      return { line, from: before + 1, to: before + 1, replacement: ')', kind: 'insert', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'missing_opening_paren') {
    const missing = /\b(?:if|for|while|switch)(\s+)(?=[^\s(])/.exec(text);
    if (missing) {
      const at = missing.index + missing[0].length;
      if (text.slice(at).includes(')')) {
        return { line, from: at + 1, to: at + 1, replacement: '(', kind: 'insert', errorId: diagnostic.id };
      }
    }
  }
  if (diagnostic.id === 'missing_colon') {
    const label = /\bcase\s+[^:;\s{}]+/.exec(text) ?? /\bdefault\b/.exec(text);
    if (label) {
      const at = label.index + label[0].length;
      return { line, from: at + 1, to: at + 1, replacement: ':', kind: 'insert', errorId: diagnostic.id };
    }
    const question = text.indexOf('?');
    if (question >= 0) {
      const semicolon = text.indexOf(';', question);
      const body = text.slice(question + 1, semicolon > question ? semicolon : text.length);
      if (!body.includes(':')) {
        const tokens = [...body.matchAll(/\S+/g)];
        if (tokens.length >= 2) {
          const second = tokens[tokens.length - 1];
          const at = question + 1 + second.index;
          return { line, from: at + 1, to: at + 1, replacement: ': ', kind: 'insert', errorId: diagnostic.id };
        }
      }
    }
  }
  if (diagnostic.id === 'invalid_array_subscript') {
    const quoted = /\[\s*(["'])([^"'\]]*)\1\s*\]/.exec(text);
    if (quoted) {
      const quote = quoted[1];
      const start = text.indexOf(quote, quoted.index);
      const end = text.indexOf(quote, start + 1);
      if (start >= 0 && end > start) {
        return { line, from: start + 1, to: end + 2, replacement: `'${quoted[2]}'`, kind: 'quote', errorId: diagnostic.id };
      }
    }
    const numeric = /\b([A-Za-z_]\w*)\s*\[\s*\d+\s*\]/.exec(text);
    if (numeric) {
      return { line, from: numeric.index + 1, to: numeric.index + numeric[0].length + 1, replacement: numeric[1], kind: 'subscript', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'stream_without_value') {
    const missing = /<<\s*;/.exec(text);
    if (missing) {
      const semicolon = missing.index + missing[0].lastIndexOf(';');
      return { line, from: semicolon + 1, to: semicolon + 1, replacement: '""', kind: 'insert', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'missing_return') {
    const close = text.lastIndexOf('}');
    if (close >= 0) {
      return { line, from: close + 1, to: close + 1, replacement: ' return 0; ', kind: 'insert', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'expected_primary_expression') {
    const missing = /(<<\s*)([+\-*/])(\s*;)/.exec(text);
    if (missing) {
      const at = missing.index + missing[1].length;
      return { line, from: at + 1, to: at + 2, replacement: '0', kind: 'expression', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'expected_unqualified_id') {
    const numericDecl = /\b(int|char|double|float|long|bool|string)\s+(\d+)\b/.exec(text);
    if (numericDecl) {
      const at = numericDecl.index + numericDecl[0].length - numericDecl[2].length;
      return { line, from: at + 1, to: at + numericDecl[2].length + 1, replacement: `v${numericDecl[2]}`, kind: 'identifier', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'stray_character') {
    const stray = nearestPatternMatch(text, /[@#$]/, diagnostic);
    if (stray && stray.index !== undefined) {
      const before = text.slice(0, stray.index).trimEnd();
      const after = text.slice(stray.index + 1).trimStart();
      const beforeChar = before.slice(-1);
      const afterChar = after.slice(0, 1);
      const betweenOperands = /[A-Za-z0-9_)\]]/.test(beforeChar) && /[A-Za-z0-9_(\[]/.test(afterChar);
      return { line, from: stray.index + 1, to: stray.index + 2, replacement: betweenOperands ? '+' : '', kind: 'delete', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'unterminated_comment') {
    const at = text.trimEnd().length;
    return { line, from: at + 1, to: at + 1, replacement: '*/', kind: 'insert', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'loop_empty_body') {
    const loop = /\b(?:for|while)\s*\([^)]*\)\s*;/.exec(text);
    if (loop) {
      const semicolon = loop.index + loop[0].lastIndexOf(';');
      return { line, from: semicolon + 1, to: semicolon + 2, replacement: '', kind: 'delete', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'arabic_comma') {
    const commaIndex = nearestTokenIndex(text, '،', diagnostic);
    if (commaIndex >= 0) {
      const rest = text.slice(commaIndex + 1).trimStart();
      const replacement = !rest || /^(?:int|char|double|float|long|bool|string)\b/.test(rest) ? ';' : ',';
      return { line, from: commaIndex + 1, to: commaIndex + 2, replacement, kind: 'punctuation', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'function_argument_mismatch') {
    const definitions = new Map<string, number>();
    const definitionsPattern = /\b(?:int|void|double|float|long|char|bool|string|auto)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{/g;
    for (const match of code.matchAll(definitionsPattern)) {
      const params = match[2].trim();
      definitions.set(match[1], params ? params.split(',').length : 0);
    }
    for (const call of text.matchAll(/\b([A-Za-z_]\w*)\s*\(([^)]*)\)/g)) {
      const expected = definitions.get(call[1]);
      if (expected === undefined) continue;
      const argsText = call[2].trim();
      const args = argsText ? argsText.split(',').map((item) => item.trim()) : [];
      if (args.length === expected) continue;
      const openIndex = call.index + call[0].indexOf('(');
      const closeIndex = call.index + call[0].lastIndexOf(')');
      if (args.length < expected) {
        const missing = Array.from({ length: expected - args.length }, () => '0');
        return {
          line,
          from: closeIndex + 1,
          to: closeIndex + 1,
          replacement: `${args.length ? ', ' : ''}${missing.join(', ')}`,
          kind: 'arguments',
          errorId: diagnostic.id,
        };
      }
      return {
        line,
        from: openIndex + 2,
        to: closeIndex + 1,
        replacement: args.slice(0, expected).join(', '),
        kind: 'arguments',
        errorId: diagnostic.id,
      };
    }
  }
  if (diagnostic.id === 'linker_error') {
    const lines = code.split('\n');
    for (let index = 0; index < lines.length; index += 1) {
      const prototype = /^\s*(int|double|float|long|char|bool|string)\s+([A-Za-z_]\w*)\s*\(\s*\)\s*;\s*$/.exec(lines[index]);
      if (prototype) {
        return {
          line: index + 1,
          from: 1,
          to: lines[index].length + 1,
          replacement: `${prototype[1]} ${prototype[2]}(){ return 0; }`,
          kind: 'definition',
          errorId: diagnostic.id,
        };
      }
    }
  }
  if (diagnostic.id === 'redefined_variable') {
    const declarations = [...text.matchAll(/\b(int|double|float|long|char|bool|string)\s+([A-Za-z_]\w*)\s*(?==)/g)];
    const declaration = declarations[declarations.length - 1];
    if (declaration) {
      const typeStart = declaration.index;
      const nameStart = text.indexOf(declaration[2], typeStart);
      if (nameStart > typeStart) {
        return { line, from: typeStart + 1, to: nameStart + 1, replacement: '', kind: 'redeclare', errorId: diagnostic.id };
      }
    }
  }
  if (diagnostic.id === 'undeclared_variable') {
    const use = /(?:<<|>>)\s*([A-Za-z_]\w*)\s*(?=[;,)\s]|$)/.exec(text);
    if (use && !['cout', 'cin', 'endl', 'return', 'true', 'false', 'nullptr'].includes(use[1])) {
      return { line, from: 1, to: 1, replacement: `int ${use[1]} = 0;\n`, kind: 'declare', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'misspelled_std_name') {
    const typo = nearestPatternMatch(text, /\b(cot|cuot|Cout)\b/, diagnostic);
    if (typo && typo.index !== undefined) {
      return { line, from: typo.index + 1, to: typo.index + typo[0].length + 1, replacement: 'cout', kind: 'identifier', errorId: diagnostic.id };
    }
  }
  return null;
}

function candidateEdit(diagnostic: Diagnostic, code: string, extended = false): HiddenEdit | null {
  const line = diagnostic.line;
  const text = line ? code.split('\n')[line - 1] ?? '' : '';
  if (extended && line) {
    const multiline = multilineUnterminatedEdit(diagnostic, code, line, text);
    if (multiline !== undefined) return multiline;
    const special = extendedCandidateEdit(diagnostic, code, line, text);
    if (special) return special;
  }
  if (diagnostic.candidateFix) {
    return { line: diagnostic.candidateFix.range.line, from: diagnostic.candidateFix.range.from, to: diagnostic.candidateFix.range.to, replacement: diagnostic.candidateFix.replacement, kind: 'local', errorId: diagnostic.id };
  }
  if (!line) return null;
  const range = diagnostic.range;
  const wrong = diagnostic.params?.wrong;
  const right = diagnostic.params?.right;
  if (wrong && right) {
    const index = nearestTokenIndex(text, wrong, diagnostic);
    if (index >= 0) return { line, from: index + 1, to: index + 1 + wrong.length, replacement: right, kind: 'identifier', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'missing_semicolon') {
    const end = text.trimEnd().length + 1;
    return { line, from: end, to: end, replacement: ';', kind: 'insert', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'unterminated_string') {
    const end = text.trimEnd().length;
    const insertion = diagnostic.params?.side === 'opening' && range ? range.to : text.trimEnd().endsWith(';') ? end : end + 1;
    return { line, from: insertion, to: insertion, replacement: '"', kind: 'insert', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'missing_iostream') return { line: 1, from: 1, to: 1, replacement: '#include <iostream>\n', kind: 'include', errorId: diagnostic.id };
  if (diagnostic.id === 'invalid_include') return { line: 1, from: 1, to: text.length + 1, replacement: '#include <iostream>', kind: 'include', errorId: diagnostic.id };
  if (diagnostic.id === 'missing_namespace_std') {
    const includes = code.split('\n').map((lineText, index) => ({ lineText, index })).filter((item) => /^\s*#include/.test(item.lineText));
    const insertLine = (includes.at(-1)?.index ?? 0) + 2;
    return { line: insertLine, from: 1, to: 1, replacement: 'using namespace std;\n', kind: 'include', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'missing_closing_brace') {
    const lines = code.split('\n');
    return { line: lines.length, from: lines.at(-1)!.length + 1, to: lines.at(-1)!.length + 1, replacement: '\n}', kind: 'insert', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'missing_opening_brace') {
    const match = /\bmain\s*\([^)]*\)/.exec(code);
    if (match) {
      const before = code.slice(0, match.index + match[0].length);
      const openingLine = before.split('\n').length;
      const from = before.length - before.lastIndexOf('\n');
      return { line: openingLine, from, to: from, replacement: ' {', kind: 'insert', errorId: diagnostic.id };
    }
  }
  if (diagnostic.id === 'missing_closing_paren') {
    const brace = text.indexOf('{');
    if (brace >= 0) return { line, from: brace + 1, to: brace + 1, replacement: ')', kind: 'insert', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'missing_opening_paren') {
    const match = /\b(main|if|for|while)\s*\)/.exec(text);
    if (match) return { line, from: match.index + match[1].length + 1, to: match.index + match[1].length + 1, replacement: '(', kind: 'insert', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'invalid_main') {
    const index = text.indexOf('void main');
    if (index >= 0) return { line, from: index + 1, to: index + 10, replacement: 'int main', kind: 'identifier', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'cout_not_declared' || diagnostic.id === 'endl_not_declared' || diagnostic.id === 'cin_not_declared') {
    const wrongWord = diagnostic.id === 'cout_not_declared' ? 'Cout' : diagnostic.id === 'endl_not_declared' ? 'Endl' : 'Cin';
    const rightWord = diagnostic.id === 'cout_not_declared' ? 'cout' : diagnostic.id === 'endl_not_declared' ? 'endl' : 'cin';
    const index = nearestTokenIndex(text, wrongWord, diagnostic);
    if (index >= 0) return { line, from: index + 1, to: index + wrongWord.length + 1, replacement: rightWord, kind: 'identifier', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'single_stream_operator') {
    const cout = nearestTokenIndex(text, 'cout', diagnostic);
    const searchFrom = cout >= 0 ? cout + 4 : 0;
    const candidates = [...text.matchAll(/<(?!<)/g)].filter((match) => (match.index ?? 0) >= searchFrom);
    const match = candidates.sort((left, right) =>
      Math.abs((left.index ?? 0) + 1 - preferredColumn(diagnostic)) - Math.abs((right.index ?? 0) + 1 - preferredColumn(diagnostic)))[0];
    if (match && match.index !== undefined) return { line, from: match.index + 1, to: match.index + 2, replacement: '<<', kind: 'stream', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'stray_stream_operator') {
    const matches = [...text.matchAll(/<(?!<)/g)];
    const match = matches.sort((left, right) =>
      Math.abs((left.index ?? 0) + 1 - preferredColumn(diagnostic)) - Math.abs((right.index ?? 0) + 1 - preferredColumn(diagnostic)))[0]
      ?? matches.at(-1);
    if (match && match.index !== undefined) return { line, from: match.index + 1, to: match.index + 2, replacement: '', kind: 'delete', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'missing_stream_operator') {
    const index = nearestTokenIndex(text, 'endl', diagnostic);
    if (index >= 0) return { line, from: index + 1, to: index + 1, replacement: '<< ', kind: 'insert', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'stray_string_literal') return { line, from: 1, to: text.length + 1, replacement: '', kind: 'delete', errorId: diagnostic.id };
  if (diagnostic.id === 'multicharacter_literal') {
    const quotes = [...text.matchAll(/'/g)].map((match) => match.index ?? -1).filter((index) => index >= 0);
    const preferred = preferredColumn(diagnostic) - 1;
    const start = quotes.filter((index) => index <= preferred).at(-1) ?? quotes[0];
    const end = quotes.find((index) => index > start);
    if (start !== undefined && end !== undefined) return { line, from: start + 1, to: end + 2, replacement: `"${text.slice(start + 1, end)}"`, kind: 'quote', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'stray_character') {
    const match = nearestPatternMatch(text, /[@#$]/, diagnostic);
    if (match && match.index !== undefined) return { line, from: match.index + 1, to: match.index + 2, replacement: '', kind: 'delete', errorId: diagnostic.id };
  }
  return null;
}

function runtimeCandidateEdit(diagnostic: Diagnostic, code: string): HiddenEdit | null {
  if (diagnostic.id !== 'runtime_nonzero_exit') return null;
  const match = /\breturn\s+[1-9]\d*\s*;/.exec(code);
  if (!match) return null;
  const before = code.slice(0, match.index);
  const line = before.split('\n').length;
  const lineStart = before.lastIndexOf('\n') + 1;
  return {
    line,
    from: match.index - lineStart + 1,
    to: match.index - lineStart + match[0].length + 1,
    replacement: 'return 0;',
    kind: 'runtime',
    errorId: diagnostic.id,
  };
}

function collectCandidateHiddenEdits(code: string, diagnostics: Diagnostic[], extended: boolean): HiddenEdit[] {
  const uniqueBySource = new Map<string, Diagnostic>();
  for (const diagnostic of diagnostics) {
    const key = diagnosticPositionKey(diagnostic);
    const previous = uniqueBySource.get(key);
    if (!previous) uniqueBySource.set(key, diagnostic);
    else {
      uniqueBySource.set(key, {
        ...previous,
        ...diagnostic,
        origin: previous.origin === 'lexer' ? 'lexer' : diagnostic.origin,
        range: previous.range ?? diagnostic.range,
        candidateFix: previous.candidateFix ?? diagnostic.candidateFix,
        params: { ...previous.params, ...diagnostic.params },
      });
    }
  }
  const codeLines = code.split('\n');
  const strayLines = new Set(diagnostics.filter((diagnostic) => diagnostic.id === 'stray_quote_inside_string').map((diagnostic) => diagnostic.line));
  const invalidIncludeAtLine1 = diagnostics.some((diagnostic) => diagnostic.id === 'invalid_include' && diagnostic.line === 1);
  const edits = [...uniqueBySource.values()].filter((diagnostic) => {
    if (diagnostic.line !== null && strayLines.has(diagnostic.line) && diagnostic.id === 'unterminated_string') return false;
    if (diagnostic.line !== null && strayLines.has(diagnostic.line) && diagnostic.id === 'missing_semicolon') {
      const text = (codeLines[diagnostic.line - 1] ?? '').replace(/\/\/.*$/, '').trimEnd();
      if (text.endsWith(';')) return false;
    }
    if (extended && invalidIncludeAtLine1 && diagnostic.id === 'missing_iostream') return false;
    return true;
  }).map((diagnostic) => {
    const edit = candidateEdit(diagnostic, code, extended) ?? (extended ? runtimeCandidateEdit(diagnostic, code) : null);
    return edit ? { ...edit, errorId: edit.errorId ?? diagnostic.id } : null;
  }).filter((edit): edit is NonNullable<typeof edit> => edit !== null);
  const seen = new Set<string>();
  return edits.filter((edit) => {
    const key = `${edit.line}:${edit.from}:${edit.to}:${edit.endLine ?? ''}:${edit.replacement}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => b.line - a.line || b.from - a.from);
}

export function candidateHiddenEdits(code: string, diagnostics: Diagnostic[]): HiddenEdit[] {
  return collectCandidateHiddenEdits(code, diagnostics, false);
}

/** Includes extra deterministic fixes used by hidden-plan building; mutation metrics keep the baseline set. */
export function extendedCandidateHiddenEdits(code: string, diagnostics: Diagnostic[]): HiddenEdit[] {
  return collectCandidateHiddenEdits(code, diagnostics, true);
}

function applyEdits(code: string, edits: HiddenEdit[]): { code?: string; reasons: string[] } {
  let current = code;
  const reasons: string[] = [];
  for (const edit of edits) {
    const shape = validateFixShape({
      code: current,
      range: { line: edit.line, from: edit.from, to: edit.to, ...(edit.endLine !== undefined ? { endLine: edit.endLine } : {}) },
      replacement: edit.replacement,
    });
    if (!shape.ok || !shape.fixedCode) return { reasons: shape.reasons };
    current = shape.fixedCode;
  }
  const changedLines = new Set(edits.map((edit) => edit.line)).size;
  if (changedLines > Math.max(1, Math.ceil(code.split('\n').length * 0.4)) && edits.length > 2
    && edits.some((edit) => !edit.errorId)) reasons.push('too_many_changed_lines');
  const standaloneLiteralDeletion = edits.length === 1 && edits[0].replacement.trim() === ''
    && /^\s*["'][^"']*["']\s*;?\s*$/.test((code.split('\n')[edits[0].line - 1] ?? '').slice(edits[0].from - 1, edits[0].to - 1));
  if (!standaloneLiteralDeletion && !literalsPreserved(code, current)) reasons.push('literal_changed');
  return reasons.length ? { reasons } : { code: current, reasons: [] };
}

function simultaneousEditsCode(code: string, edits: HiddenEdit[]): string | null {
  const offsets: Array<{ from: number; to: number; insert: string }> = [];
  for (const edit of edits) {
    const resolved = codeRangeToOffsets(code, {
      line: edit.line,
      from: edit.from,
      to: edit.to,
      ...(edit.endLine !== undefined ? { endLine: edit.endLine } : {}),
    });
    if (!resolved) return null;
    offsets.push({ ...resolved, insert: edit.replacement });
  }
  offsets.sort((left, right) => left.from - right.from || left.to - right.to);
  for (let index = 1; index < offsets.length; index += 1) {
    if (offsets[index].from < offsets[index - 1].to) return null;
  }
  let result = code;
  for (let index = offsets.length - 1; index >= 0; index -= 1) {
    const item = offsets[index];
    result = `${result.slice(0, item.from)}${item.insert}${result.slice(item.to)}`;
  }
  return result;
}

function clientSafeEdits(
  code: string,
  finalCode: string,
  edits: HiddenEdit[],
  issues: TeachingIssue[],
): HiddenEdit[] {
  if (simultaneousEditsCode(code, edits) === finalCode) return edits;
  const derived = assignErrorIds(deriveScopeEdits(code, finalCode), issues);
  return derived.length ? derived : edits;
}

function contextPreferredEdits(
  code: string,
  edits: HiddenEdit[],
  context: ChallengeContext | undefined,
): HiddenEdit[] {
  const rawName = context?.studentName?.trim();
  if (!rawName || rawName === 'صديقي') return edits;
  const name = rawName.replace(/["\\\r\n]/g, '').trim().slice(0, 40);
  if (!name) return edits;
  const taskMentionsName = context?.sceneId === 'task-name'
    || /اسمك|اسم الطالب|يناديك/.test(`${context?.sceneTitle ?? ''} ${context?.taskText ?? ''} ${context?.sceneBrief ?? ''}`);
  if (!taskMentionsName) return edits;
  const nameLetters = name.replace(/[^\u0600-\u06FF]/g, '');
  const matchesNameIntent = (raw: string): boolean => {
    const letters = raw.replace(/[^\u0600-\u06FF]/g, '');
    if (letters === nameLetters) return true;
    for (let index = 1; index < letters.length; index += 1) {
      if (letters[index] === letters[index - 1]
        && `${letters.slice(0, index)}${letters.slice(index + 1)}` === nameLetters) return true;
    }
    return false;
  };
  return edits.map((edit) => {
    if (edit.errorId !== 'stray_quote_inside_string') return edit;
    const line = code.split('\n')[edit.line - 1] ?? '';
    const raw = line.slice(Math.max(0, edit.from - 1), Math.max(edit.from - 1, edit.to - 1));
    if (!/["'“”]/.test(raw) || !matchesNameIntent(raw)) return edit;
    const replacement = `"${name}"`;
    return raw === replacement ? edit : { ...edit, replacement };
  });
}

export function applyHiddenEdits(code: string, edits: HiddenEdit[]): { code?: string; reasons: string[] } {
  return applyEdits(code, edits);
}

function sharedTokens(left: string, right: string): boolean {
  const tokenize = (value: string) => new Set((value.match(/[\p{L}\p{N}_]+/gu) ?? []).map((token) => token.toLowerCase()));
  const rightTokens = tokenize(right);
  return [...tokenize(left)].some((token) => rightTokens.has(token));
}

function nearestEditorDiagnostic(
  diagnostics: Diagnostic[],
  predicate: (diagnostic: Diagnostic) => boolean,
  line: number,
  from: number,
): Diagnostic | undefined {
  return diagnostics
    .filter((diagnostic) => diagnostic.line === line && predicate(diagnostic))
    .sort((left, right) =>
      Math.abs((left.range?.from ?? left.column ?? 1) - from) - Math.abs((right.range?.from ?? right.column ?? 1) - from))[0];
}

export function normalizeHiddenEdits(code: string, diagnostics: Diagnostic[], edits: HiddenEdit[]): HiddenEdit[] {
  const lines = code.split('\n');
  const maskedLines = maskCppNonCode(code).split('\n');
  const aliases: Record<string, string> = { unterminated_string_literal: 'unterminated_string', undeclared_identifier: 'misspelled_std_name' };
  return edits.map((raw) => {
    let normalized: HiddenEdit = { ...raw, errorId: raw.errorId ? aliases[raw.errorId] ?? raw.errorId : raw.errorId };
    const lineText = lines[normalized.line - 1] ?? '';
    const masked = maskedLines[normalized.line - 1] ?? '';
    if (normalized.from === 1 && normalized.to > lineText.length + 1 && normalized.replacement.trim()) {
      normalized = { ...normalized, from: 1, to: lineText.length + 1 };
    }
    // Models often resend a whole corrected statement with a zero-width range at column 1.
    if (
      normalized.from === 1 && normalized.to === 1 && normalized.replacement.trim()
      && !normalized.replacement.includes('\n') && lineText.trim()
      && lineText.includes(';') && normalized.replacement.includes(';')
      && sharedTokens(lineText, normalized.replacement)
    ) {
      normalized = { ...normalized, from: 1, to: lineText.length + 1 };
    }
    // Snap to diagnostic wrong/right ranges (including inclusive model ranges).
    const paramDiagnostic = nearestEditorDiagnostic(
      diagnostics,
      (item) => item.params?.right === normalized.replacement && Boolean(item.params.wrong),
      normalized.line,
      normalized.from,
    );
    if (paramDiagnostic) {
      const wrong = paramDiagnostic.params!.wrong!;
      const positions: number[] = [];
      let cursor = lineText.indexOf(wrong);
      while (cursor >= 0) {
        positions.push(cursor);
        cursor = lineText.indexOf(wrong, cursor + 1);
      }
      const index = positions.sort((left, right) => Math.abs(left + 1 - normalized.from) - Math.abs(right + 1 - normalized.from))[0];
      if (index !== undefined) {
        normalized = { ...normalized, from: index + 1, to: index + wrong.length + 1, errorId: normalized.errorId ?? paramDiagnostic.id };
      }
    }
    // Interpret zero-width model edits that target a character as a single-character replacement.
    if (normalized.from === normalized.to && normalized.from <= lineText.length && normalized.replacement) {
      const character = lineText[normalized.from - 1];
      if (character && !/\s/.test(character) && normalized.replacement.includes(character)) {
        normalized = { ...normalized, to: normalized.from + 1 };
      }
    }
    if (normalized.from !== normalized.to && normalized.from <= lineText.length) {
      let start = normalized.from - 1;
      let end = Math.min(normalized.to - 1, lineText.length);
      const isWord = (character?: string) => Boolean(character && /[A-Za-z0-9_]/.test(character));
      const inCode = (index: number) => (masked[index] ?? lineText[index] ?? '') === lineText[index];
      if (start > 0 && start < end && isWord(lineText[start]) && isWord(lineText[start - 1]) && inCode(start) && inCode(start - 1)) {
        while (start > 0 && isWord(lineText[start - 1]) && inCode(start - 1)) start -= 1;
      }
      if (end > start && end < lineText.length && isWord(lineText[end]) && isWord(lineText[end - 1]) && inCode(end - 1) && inCode(end)) {
        while (end < lineText.length && isWord(lineText[end]) && inCode(end)) end += 1;
      }
      while (
        end > start && end < lineText.length
        && /[<>=!&|]/.test(lineText[end - 1] ?? '')
        && lineText[end] === lineText[end - 1]
      ) end += 1;
      const countChar = (value: string, character: string) => [...value].filter((item) => item === character).length;
      let slice = lineText.slice(start, end);
      if (lineText[end] === ']' && countChar(slice, '[') > countChar(slice, ']')) end += 1;
      if (lineText[end] === ')' && countChar(slice, '(') > countChar(slice, ')')) end += 1;
      if (lineText[end] === '}' && countChar(slice, '{') > countChar(slice, '}')) end += 1;
      slice = lineText.slice(start, end);
      if (lineText[end] === '"' && countUnescapedQuotes(slice) % 2 === 1) end += 1;
      if (lineText[end] === "'" && countChar(slice, "'") % 2 === 1) end += 1;
      normalized = { ...normalized, from: start + 1, to: end + 1 };
    }
    if (normalized.from !== normalized.to) return normalized;
    const diagnostic = nearestEditorDiagnostic(
      diagnostics,
      (item) => item.params?.right === normalized.replacement && Boolean(item.params.wrong),
      normalized.line,
      normalized.from,
    );
    if (diagnostic) {
      const wrong = diagnostic.params!.wrong!;
      const index = nearestTokenIndex(lineText, wrong, { ...diagnostic, range: { line: normalized.line, from: normalized.from, to: normalized.from } });
      if (index >= 0) return { ...normalized, from: index + 1, to: index + 1 + wrong.length, errorId: normalized.errorId ?? diagnostic.id };
    }
    const replacementWord = /^[A-Za-z_]\w*/.exec(normalized.replacement)?.[0];
    if (replacementWord && /[<>]/.test(normalized.replacement) && lineText.toLowerCase().includes(replacementWord.toLowerCase())) {
      const matches = [...lineText.matchAll(new RegExp(`\\b${replacementWord}\\b`, 'gi'))];
      const match = matches.sort((left, right) =>
        Math.abs((left.index ?? 0) + 1 - normalized.from) - Math.abs((right.index ?? 0) + 1 - normalized.from))[0];
      if (match && match.index !== undefined) {
        const prefix = lineText.slice(0, match.index).trim();
        if (prefix) return { ...normalized, from: match.index + 1, to: match.index + match[0].length + 1, replacement: replacementWord };
      }
      return { ...normalized, from: 1, to: lineText.length + 1 };
    }
    if (replacementWord) {
      const matches = [...lineText.matchAll(/[A-Za-z_]\w*/g)]
        .filter((token) => token[0].toLowerCase() === replacementWord.toLowerCase() && token[0] !== replacementWord);
      const match = matches.sort((left, right) =>
        Math.abs((left.index ?? 0) + 1 - normalized.from) - Math.abs((right.index ?? 0) + 1 - normalized.from))[0];
      if (match && match.index !== undefined) return { ...normalized, from: match.index + 1, to: match.index + match[0].length + 1 };
    }
    if (/^[)}\]]$/.test(normalized.replacement.trim()) && normalized.line === lines.length) {
      return { ...normalized, from: lineText.length + 1, to: lineText.length + 1 };
    }
    if (normalized.replacement.trimStart().startsWith('//') && /["']/.test(lineText)) {
      const strayCandidates = diagnostics.filter((item) => item.id === 'stray_string_literal' && item.line !== null);
      const strayLine = (strayCandidates.sort((left, right) =>
        Math.abs((left.line ?? 0) - normalized.line) - Math.abs((right.line ?? 0) - normalized.line))[0]?.line) ?? normalized.line;
      return { ...normalized, line: strayLine, from: 1, to: (lines[strayLine - 1] ?? lineText).length + 1 };
    }
    if (/cout\b/.test(normalized.replacement) && /cout\b/.test(lineText)) {
      return { ...normalized, from: 1, to: lineText.length + 1 };
    }
    if (/\b(?:main|if|for|while|return|int|using|struct|void)\b/.test(normalized.replacement) && /\b(?:main|if|for|while|return|int|using|struct|void)\b/.test(lineText)) {
      return { ...normalized, from: 1, to: lineText.length + 1 };
    }
    return normalized;
  });
}

interface SourceLine {
  text: string;
  start: number;
  end: number;
  hasNewline: boolean;
}

function sourceLines(code: string): SourceLine[] {
  if (!code) return [{ text: '', start: 0, end: 0, hasNewline: false }];
  const lines: SourceLine[] = [];
  let start = 0;
  while (start < code.length) {
    const newline = code.indexOf('\n', start);
    if (newline === -1) {
      lines.push({ text: code.slice(start), start, end: code.length, hasNewline: false });
      break;
    }
    lines.push({ text: code.slice(start, newline), start, end: newline + 1, hasNewline: true });
    start = newline + 1;
  }
  return lines.length ? lines : [{ text: '', start: 0, end: 0, hasNewline: false }];
}

function positionInLines(code: string, lines: SourceLine[], offset: number): { line: number; from: number } {
  const clamped = Math.max(0, Math.min(offset, code.length));
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const contentEnd = line.start + line.text.length;
    if (clamped <= contentEnd) return { line: index + 1, from: clamped - line.start + 1 };
  }
  const last = lines[lines.length - 1];
  if (last?.hasNewline && clamped === code.length) return { line: lines.length + 1, from: 1 };
  return { line: lines.length, from: (last?.text.length ?? 0) + 1 };
}

function offsetEdit(code: string, lines: SourceLine[], fromOffset: number, toOffset: number, replacement: string): HiddenEdit {
  const from = positionInLines(code, lines, fromOffset);
  const to = positionInLines(code, lines, toOffset);
  return {
    line: from.line,
    from: from.from,
    to: to.from,
    ...(to.line !== from.line ? { endLine: to.line } : {}),
    replacement,
  };
}

/** Derives scope edits relative to baseCode so multi-round fixes target the original document. */
export function deriveScopeEdits(baseCode: string, targetCode: string): HiddenEdit[] {
  if (baseCode === targetCode) return [];
  const linesA = sourceLines(baseCode);
  const linesB = sourceLines(targetCode);
  const a = linesA.map((line) => line.text);
  const b = linesB.map((line) => line.text);
  const n = a.length;
  const m = b.length;
  const edits: HiddenEdit[] = [];

  const buildHunk = (startI: number, endI: number, startJ: number, endJ: number) => {
    const oldCount = endI - startI;
    const newCount = endJ - startJ;
    if (oldCount === 0 && newCount === 0) return;
    if (oldCount === newCount) {
      for (let k = 0; k < oldCount; k += 1) {
        const oldLine = a[startI + k];
        const newLine = b[startJ + k];
        if (oldLine === newLine) continue;
        let prefix = 0;
        while (prefix < oldLine.length && prefix < newLine.length && oldLine[prefix] === newLine[prefix]) prefix += 1;
        let suffix = 0;
        while (
          suffix < oldLine.length - prefix
          && suffix < newLine.length - prefix
          && oldLine[oldLine.length - 1 - suffix] === newLine[newLine.length - 1 - suffix]
        ) suffix += 1;
        edits.push({
          line: startI + k + 1,
          from: prefix + 1,
          to: oldLine.length - suffix + 1,
          replacement: newLine.slice(prefix, newLine.length - suffix),
        });
      }
      return;
    }
    const fromOffset = oldCount > 0
      ? linesA[startI].start
      : (startI < n ? linesA[startI].start : baseCode.length);
    const toOffset = oldCount > 0 ? linesA[endI - 1].end : fromOffset;
    const newStart = newCount > 0
      ? linesB[startJ].start
      : (startJ < m ? linesB[startJ].start : targetCode.length);
    const newEnd = newCount > 0 ? linesB[endJ - 1].end : newStart;
    edits.push(offsetEdit(baseCode, linesA, fromOffset, toOffset, targetCode.slice(newStart, newEnd)));
  };

  if (n * m > 2_000_000) {
    let prefix = 0;
    while (prefix < n && prefix < m && a[prefix] === b[prefix]) prefix += 1;
    let suffix = 0;
    while (suffix < n - prefix && suffix < m - prefix && a[n - 1 - suffix] === b[m - 1 - suffix]) suffix += 1;
    buildHunk(prefix, n - suffix, prefix, m - suffix);
  } else {
    const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) {
        i += 1;
        j += 1;
        continue;
      }
      const startI = i;
      const startJ = j;
      while ((i < n || j < m) && !(i < n && j < m && a[i] === b[j])) {
        if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) j += 1;
        else i += 1;
      }
      buildHunk(startI, i, startJ, j);
    }
  }
  return edits.sort((left, right) => right.line - left.line || right.from - left.from);
}

function editOverlapsRange(edit: HiddenEdit, range: CodeRange): boolean {
  const editEnd = edit.endLine ?? edit.line;
  const rangeEnd = range.endLine ?? range.line;
  if (editEnd < range.line || rangeEnd < edit.line) return false;
  if (edit.line !== editEnd || range.line !== rangeEnd) return true;
  const editFrom = Math.min(edit.from, edit.to);
  const editTo = Math.max(edit.from, edit.to);
  const rangeFrom = range.from;
  const rangeTo = Math.max(range.to, range.from);
  return editFrom <= rangeTo && editTo >= rangeFrom;
}

function editCoversIssue(edit: HiddenEdit, issue: TeachingIssue): boolean {
  if (!issue.ranges.length) return Boolean(edit.errorId && edit.errorId === issue.id);
  return issue.ranges.some((range) => editOverlapsRange(edit, range));
}

function rangeDistance(edit: HiddenEdit, range: CodeRange): number {
  const editLine = edit.line;
  const editColumn = edit.from;
  const rangeLine = range.line;
  const rangeColumn = range.from;
  return Math.abs(editLine - rangeLine) * 1000 + Math.abs(editColumn - rangeColumn);
}

function assignErrorIds(edits: HiddenEdit[], issues: TeachingPlan['issues']): HiddenEdit[] {
  for (const edit of edits) {
    if (edit.errorId) continue;
    const matches = issues.filter((issue) => editCoversIssue(edit, issue));
    if (matches.length === 1) edit.errorId = matches[0].id;
    else if (matches.length > 1) {
      const scored = matches
        .map((issue) => ({
          issue,
          distance: issue.ranges.length
            ? Math.min(...issue.ranges.map((range) => rangeDistance(edit, range)))
            : 0,
        }))
        .sort((left, right) => left.distance - right.distance);
      edit.errorId = scored[0].issue.id;
    }
  }
  return edits;
}

function findEditForIssue(issue: TeachingIssue, edits: HiddenEdit[]): HiddenEdit | undefined {
  const sameId = edits.filter((edit) => edit.errorId === issue.id);
  if (issue.ranges.length) {
    const overlapping = edits.filter((edit) => issue.ranges.some((range) => editOverlapsRange(edit, range)));
    const sameIdOverlapping = overlapping.filter((edit) => edit.errorId === issue.id);
    const pool = sameIdOverlapping.length ? sameIdOverlapping : overlapping;
    if (pool.length) {
      return [...pool].sort((left, right) =>
        Math.min(...issue.ranges.map((range) => rangeDistance(left, range)))
        - Math.min(...issue.ranges.map((range) => rangeDistance(right, range))))[0];
    }
  }
  return sameId[0];
}

async function eliminateRedundantEdits(code: string, edits: HiddenEdit[], issues: TeachingPlan['issues']): Promise<HiddenEdit[]> {
  if (edits.length <= 1) return edits;
  const removable = new Set<number>();
  for (let index = 0; index < edits.length; index += 1) {
    const edit = edits[index];
    const subset = edits.filter((_, candidate) => candidate !== index);
    const keepsCoverage = issues.every((issue) =>
      !editCoversIssue(edit, issue) || subset.some((candidate) => editCoversIssue(candidate, issue)));
    if (!keepsCoverage) continue;
    const applied = applyEdits(code, subset);
    if (!applied.code) continue;
    try {
      if ((await compileWithBwrap(applied.code)).ok) removable.add(index);
    } catch {
      // Keep the edit when verification is unavailable.
    }
  }
  return edits.filter((_, index) => !removable.has(index));
}

function sortEdits(edits: HiddenEdit[]): HiddenEdit[] {
  return [...edits].sort((left, right) =>
    right.line - left.line || right.from - left.from || (right.endLine ?? right.line) - (left.endLine ?? left.line));
}

function editsOverlap(left: HiddenEdit, right: HiddenEdit, code: string): boolean {
  const leftEnd = left.endLine ?? left.line;
  const rightEnd = right.endLine ?? right.line;
  if (leftEnd < right.line || rightEnd < left.line) return false;
  if (left.errorId && right.errorId && left.errorId === right.errorId) return true;
  if (left.line !== leftEnd || right.line !== rightEnd) return true;
  const lineLength = (code.split('\n')[left.line - 1] ?? '').length + 1;
  const leftContains = left.from === 1 && left.to >= lineLength;
  const rightContains = right.from === 1 && right.to >= lineLength;
  if (leftContains || rightContains) return true;
  const leftEndColumn = Math.max(left.to, left.from + (left.from === left.to ? 1 : 0));
  const rightEndColumn = Math.max(right.to, right.from + (right.from === right.to ? 1 : 0));
  return left.from < rightEndColumn && right.from < leftEndColumn;
}

function mergeEdits(modelEdits: HiddenEdit[], deterministicEdits: HiddenEdit[], code: string, deterministicFirst: boolean): HiddenEdit[] {
  if (deterministicFirst) {
    const merged = [...deterministicEdits];
    for (const edit of modelEdits) {
      if (!deterministicEdits.some((item) => editsOverlap(edit, item, code))) merged.push(edit);
    }
    return merged;
  }
  const merged = [...modelEdits];
  for (const edit of deterministicEdits) {
    if (!modelEdits.some((item) => editsOverlap(edit, item, code))) merged.push(edit);
  }
  return merged;
}

function inclusiveModelVariant(code: string, diagnostics: Diagnostic[], edits: HiddenEdit[]): HiddenEdit[] {
  const lines = code.split('\n');
  const shifted = edits.map((edit) => {
    const line = lines[edit.line - 1] ?? '';
    if (edit.from < edit.to && edit.to <= line.length) return { ...edit, to: edit.to + 1 };
    if (edit.from === edit.to && edit.from <= line.length) {
      const character = line[edit.from - 1] ?? '';
      if (character && !/\s/.test(character) && !(edit.from === 1 && edit.replacement.includes(';'))) {
        return { ...edit, to: edit.from + 1 };
      }
    }
    return edit;
  });
  return normalizeHiddenEdits(code, diagnostics, shifted);
}

function summarizeRemainingDiagnostics(diagnostics: Diagnostic[], code: string): HiddenDiagnosticSummary[] {
  const seen = new Set<string>();
  return diagnostics.filter((diagnostic) => {
    const key = diagnosticPositionKey(diagnostic);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map((diagnostic) => {
    const range = diagnostic.range ?? (diagnostic.line
      ? { line: diagnostic.line, from: diagnostic.column ?? 1, to: (diagnostic.column ?? 1) + 1 }
      : undefined);
    const issue: TeachingIssue = {
      id: diagnostic.id,
      group: diagnosticPositionKey(diagnostic),
      cls: diagnostic.cls,
      ranges: range ? [range] : [],
      token: diagnostic.params?.wrong ?? diagnostic.params?.token ?? rangeToken(code, range) ?? '',
      hasFix: Boolean(diagnostic.candidateFix),
    };
    const title = labelFor(issue);
    const description = diagnostic.cls === 'runtime' || diagnostic.cls === 'logic'
      ? (diagnostic.params?.message ?? title)
      : (diagnostic.id === 'additional_errors' ? (diagnostic.rawMessage ?? title) : correctionDescription(issue));
    const fixable = diagnostic.cls !== 'runtime' && diagnostic.cls !== 'logic'
      && diagnostic.line !== null && diagnostic.line !== undefined
      && extendedCandidateHiddenEdits(code, [diagnostic]).length > 0;
    return {
      id: diagnostic.id,
      line: diagnostic.line ?? null,
      ...(range ? { range } : {}),
      title,
      description,
      fixable,
    };
  });
}

function issueKey(issue: TeachingIssue): string {
  const range = issue.ranges[0];
  return range
    ? `${issue.id}:${range.line}:${range.from}:${range.to}:${range.endLine ?? range.line}`
    : `${issue.id}:runtime`;
}

/** Maps a diagnostic discovered on an intermediate fixed document back to original coordinates. */
function mapIssueToOriginal(issue: TeachingIssue, currentCode: string, originalCode: string): TeachingIssue {
  const range = issue.ranges[0];
  if (!range) return issue;
  const currentLines = currentCode.split('\n');
  const originalLines = originalCode.split('\n');
  const currentLineText = currentLines[range.line - 1] ?? '';
  const originalLineText = originalLines[range.line - 1] ?? '';
  if (range.from === range.to && range.from >= currentLineText.length + 1) {
    const end = originalLineText.length + 1;
    const mappedRange: CodeRange = { ...range, line: range.line, from: end, to: end, endLine: range.line };
    return {
      ...issue,
      group: `${issue.id}:${mappedRange.line}:${mappedRange.from}:${mappedRange.to}:${mappedRange.line}`,
      ranges: [mappedRange],
    };
  }
  let targetLine = range.line;
  if (originalLines[range.line - 1] !== currentLineText) {
    const exact = originalLines
      .map((text, index) => ({ text, line: index + 1 }))
      .filter((item) => item.text === currentLineText)
      .sort((left, right) => Math.abs(left.line - range.line) - Math.abs(right.line - range.line))[0];
    if (exact) targetLine = exact.line;
    else {
      const token = issue.token || rangeToken(currentCode, range);
      if (token) {
        const matches: Array<{ line: number; from: number }> = [];
        originalLines.forEach((text, index) => {
          let cursor = 0;
          while (cursor <= text.length) {
            const at = text.indexOf(token, cursor);
            if (at < 0) break;
            matches.push({ line: index + 1, from: at + 1 });
            cursor = at + token.length;
          }
        });
        const best = matches.sort((left, right) =>
          (Math.abs(left.line - range.line) * 1000 + Math.abs(left.from - range.from))
          - (Math.abs(right.line - range.line) * 1000 + Math.abs(right.from - range.from)))[0];
        if (best) {
          return {
            ...issue,
            group: `${issue.id}:${best.line}:${best.from}:${best.from + token.length}:${best.line}`,
            ranges: [{ ...range, line: best.line, from: best.from, to: best.from + token.length, endLine: best.line }],
          };
        }
      }
    }
  }
  if (targetLine === range.line) return issue;
  const offset = targetLine - range.line;
  const ranges = issue.ranges.map((item) => ({
    ...item,
    line: item.line + offset,
    ...(item.endLine !== undefined ? { endLine: item.endLine + offset } : {}),
  }));
  return {
    ...issue,
    group: `${issue.id}:${ranges[0]?.line ?? 0}:${ranges[0]?.from ?? 0}:${ranges[0]?.to ?? 0}:${ranges[0]?.endLine ?? ranges[0]?.line ?? 0}`,
    ranges,
  };
}

function buildGroupedDeterministicCorrections(
  issues: TeachingIssue[],
  edits: HiddenEdit[],
  code: string,
  finalCode: string,
): string[] {
  const groups = new Map<number, { issues: TeachingIssue[]; edits: HiddenEdit[]; order: number }>();
  const outputs: Array<{ order: number; text: string }> = [];
  issues.forEach((issue, index) => {
    const edit = findEditForIssue(issue, edits);
    const line = issue.ranges[0]?.line ?? edit?.line ?? null;
    if (!edit || line === null) {
      outputs.push({ order: index, text: describeIssueCorrection(issue, edit, code) });
      return;
    }
    const group = groups.get(line) ?? { issues: [], edits: [], order: index };
    group.issues.push(issue);
    if (!group.edits.includes(edit)) group.edits.push(edit);
    groups.set(line, group);
  });
  for (const [line, group] of groups) {
    if (group.issues.length === 1) {
      outputs.push({ order: group.order, text: describeIssueCorrection(group.issues[0], group.edits[0], code) });
      continue;
    }
    const lineEdits = edits.filter((edit) => edit.line === line && (edit.endLine ?? edit.line) === line);
    const before = (code.split('\n')[line - 1] ?? '').trim();
    const finalLines = finalCode.split('\n');
    const after = (finalLines.length === code.split('\n').length
      ? finalLines[line - 1] ?? ''
      : lineWithEdits(code, line, lineEdits)).trim();
    if (!before || !after || before === after) {
      outputs.push({ order: group.order, text: describeIssueCorrection(group.issues[0], group.edits[0], code) });
      continue;
    }
    outputs.push({
      order: group.order,
      text: formatCombinedLineCorrection({
        line,
        titles: group.issues.map((issue) => correctionDescription(issue)),
        before,
        after,
        guidance: group.issues.map((issue) => correctionInstruction(issue, findEditForIssue(issue, edits))),
      }),
    });
  }
  return outputs.sort((left, right) => left.order - right.order).map((item) => item.text);
}

export async function buildHiddenPlan(input: HiddenFixInput, proposedEdits?: HiddenEdit[]): Promise<HiddenPlanResponse> {
  const diagnostics = collectTeacherDiagnostics({
    code: input.code,
    result: input.result,
    ...(typeof input.expectedOutput === 'string' ? { expectedOutput: input.expectedOutput } : {}),
    ...(input.checkPassed !== undefined ? { checkPassed: input.checkPassed } : {}),
  });
  const issues = issuesFromDiagnostics(diagnostics, input.code);

  const fail = (reasons: string[], rounds: number, code: string, remaining: Diagnostic[]): HiddenPlanResponse => ({
    accepted: false,
    source: 'fallback',
    rounds,
    reasons,
    remainingDiagnostics: summarizeRemainingDiagnostics(remaining, code),
  });

  const unresolvedBehaviorDiagnostics = (edits: HiddenEdit[]) => diagnostics.filter((diagnostic) => {
    if (diagnostic.cls !== 'runtime' && diagnostic.cls !== 'logic') return false;
    if (diagnostic.id === 'runtime_nonzero_exit' && edits.some((edit) => edit.errorId === diagnostic.id)) return false;
    return true;
  });

  async function attempt(initialEdits: HiddenEdit[], source: HiddenPlanResponse['source']): Promise<HiddenPlanResponse> {
    const allEdits = sortEdits(initialEdits);
    const discoveredIssues = [...issues];
    const discoveredKeys = new Set(discoveredIssues.map(issueKey));
    let pendingEdits = [...allEdits];
    let current = input.code;
    if (!pendingEdits.length) return fail(['no_candidate_fix'], 0, input.code, diagnostics);
    for (let round = 1; round <= MAX_HIDDEN_ROUNDS; round += 1) {
      const applied = applyEdits(current, pendingEdits);
      if (!applied.code) return fail(applied.reasons.length ? applied.reasons : ['no_candidate_fix'], round, current, diagnostics);
      current = applied.code;
      try {
        const compiled = await compileWithBwrap(current);
        if (compiled.ok) {
          // Round-one edits already use input.code coordinates. If multiple
          // rounds shifted lines/columns, derive equivalent scope edits against
          // the original document instead of replaying stale later-round ranges.
          const directApplied = applyEdits(input.code, allEdits);
          const candidateEdits = directApplied.code === current
            ? allEdits
            : assignErrorIds(deriveScopeEdits(input.code, current), discoveredIssues);
          const assignedEdits = assignErrorIds(candidateEdits, discoveredIssues);
          const minimalEdits = await eliminateRedundantEdits(input.code, assignedEdits, discoveredIssues);
          if (!minimalEdits.length) return fail(['no_candidate_fix'], round, input.code, diagnostics);
          const minimalCode = applyEdits(input.code, minimalEdits).code ?? current;
          const clientEdits = clientSafeEdits(input.code, minimalCode, minimalEdits, discoveredIssues);
          const staticRemaining = collectTeacherDiagnostics({ code: minimalCode });
          const remaining = [...staticRemaining, ...unresolvedBehaviorDiagnostics(minimalEdits)];
          if (remaining.length) return fail(['unhandled_diagnostics'], round, minimalCode, remaining);
          if (!discoveredIssues.length) return fail(['no_diagnostics'], round, input.code, diagnostics);
          const finalPlan = createTeachingPlan(
            discoveredIssues,
            input.studentLevel ?? 'steady',
            input.round ?? 1,
          );
          const orderedIssues = [...finalPlan.issues].sort((left, right) =>
            (left.ranges[0]?.line ?? Number.MAX_SAFE_INTEGER) - (right.ranges[0]?.line ?? Number.MAX_SAFE_INTEGER));
          const corrections = buildGroupedDeterministicCorrections(orderedIssues, minimalEdits, input.code, minimalCode);
          const planToken = randomUUID();
          plans.set(planToken, {
            edits: clientEdits,
            issues: finalPlan.issues,
            expiresAt: Date.now() + 30 * 60_000,
            codeHash: minimalCode,
          });
          return {
            accepted: true,
            source,
            planToken,
            plan: finalPlan,
            correctedCode: minimalCode,
            corrections,
            edits: clientEdits.map(({ line, from, to, replacement, endLine }) => ({
              line, from, to, replacement, ...(endLine !== undefined ? { endLine } : {}),
            })),
            rounds: round,
            reasons: [],
          };
        }
        const nextResult: ExecutionResult = {
          ok: false, stdout: '', stderr: '', compileOutput: compiled.diagnostics.map((item) => `main.cpp:${item.line ?? 1}:${item.column ?? 1}: error: ${item.rawMessage ?? ''}`).join('\n'), exitCode: 1, timedOut: false, durationMs: 0,
        };
        const nextDiagnostics = collectTeacherDiagnostics({ code: current, result: nextResult });
        for (const nextIssue of issuesFromDiagnostics(nextDiagnostics, current)) {
          const mapped = mapIssueToOriginal(nextIssue, current, input.code);
          const key = issueKey(mapped);
          if (!discoveredKeys.has(key)) {
            discoveredIssues.push(mapped);
            discoveredKeys.add(key);
          }
        }
        if (round === MAX_HIDDEN_ROUNDS) return fail(['compile_failed'], round, current, nextDiagnostics);
        const nextEdits = extendedCandidateHiddenEdits(current, nextDiagnostics);
        const known = new Set(allEdits.map((edit) => `${edit.line}:${edit.from}:${edit.to}:${edit.endLine ?? ''}:${edit.replacement}`));
        pendingEdits = nextEdits.filter((edit) => {
          const key = `${edit.line}:${edit.from}:${edit.to}:${edit.endLine ?? ''}:${edit.replacement}`;
          if (known.has(key)) return false;
          allEdits.push(edit);
          known.add(key);
          return true;
        });
        if (!pendingEdits.length) return fail(['no_more_candidates'], round, current, nextDiagnostics);
      } catch {
        return fail(['compile_unavailable'], round, current, diagnostics);
      }
    }
    return fail(['compile_failed'], MAX_HIDDEN_ROUNDS, current, diagnostics);
  }

  const sets: Array<{ edits: HiddenEdit[]; source: HiddenPlanResponse['source'] }> = [];
  const seen = new Set<string>();
  const add = (edits: HiddenEdit[], source: HiddenPlanResponse['source']) => {
    const sorted = sortEdits(edits);
    const key = `${source}:${JSON.stringify(sorted.map((edit) => [edit.line, edit.from, edit.to, edit.endLine, edit.replacement]))}`;
    if (seen.has(key)) return;
    seen.add(key);
    sets.push({ edits: sorted, source });
  };

  if (proposedEdits) {
    const normalized = normalizeHiddenEdits(input.code, diagnostics, proposedEdits);
    const deterministic = extendedCandidateHiddenEdits(input.code, diagnostics);
    const preferred = contextPreferredEdits(input.code, deterministic, input.challengeContext);
    const inclusive = inclusiveModelVariant(input.code, diagnostics, proposedEdits);
    const modelSource: HiddenPlanResponse['source'] = normalized.length || inclusive.length ? 'model_verified' : 'local_template';
    add(mergeEdits(normalized, deterministic, input.code, false), modelSource);
    add(mergeEdits(normalized, deterministic, input.code, true), modelSource);
    add(mergeEdits(inclusive, deterministic, input.code, false), 'model_verified');
    add(mergeEdits(inclusive, deterministic, input.code, true), 'model_verified');
    add(normalized, modelSource);
    add(inclusive, 'model_verified');
    add(preferred, 'local_template');
    add(deterministic, 'local_template');
  } else {
    const deterministic = extendedCandidateHiddenEdits(input.code, diagnostics);
    add(contextPreferredEdits(input.code, deterministic, input.challengeContext), 'local_template');
    add(deterministic, 'local_template');
  }

  let firstFailure: HiddenPlanResponse | null = null;
  for (const candidate of sets) {
    const response = await attempt(candidate.edits, candidate.source);
    if (response.accepted) return response;
    if (!firstFailure) firstFailure = response;
  }
  return firstFailure ?? fail(['no_candidate_fix'], 0, input.code, diagnostics);
}

export function storeHiddenPlan(
  edits: HiddenEdit[],
  issues: TeachingPlan['issues'],
  codeHash: string,
  ttlMs = 30 * 60_000,
): string {
  const planToken = randomUUID();
  plans.set(planToken, {
    edits,
    issues,
    expiresAt: Date.now() + ttlMs,
    codeHash,
  });
  return planToken;
}

export function revealHiddenFix(planToken: string, issueId: string, level: number, consent: boolean): HiddenEdit | null {
  const stored = plans.get(planToken);
  if (!stored || stored.expiresAt < Date.now() || level !== 3 || !consent) return null;
  const issue = stored.issues.find((item) => item.group === issueId) ?? stored.issues.find((item) => item.id === issueId);
  return issue ? findEditForIssue(issue, stored.edits) ?? null : null;
}

export function forgetHiddenPlan(planToken: string): void {
  plans.delete(planToken);
}
