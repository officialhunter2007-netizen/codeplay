import hints from './hints.ar.json';
import type { CodeRange } from '../types/scene';
import { collectCompilerDiagnostics } from './DiagnosticsCollector';
import { errorClass } from './DiagnosticsCollector';
import { inspectCodeV2 } from './StaticAnalysis';
import { classifyRuntime } from './RuntimeClassifier';
import { levelFor } from './LevelPolicy';
import { compareRootProgress, diagnosticIds, selectRoot } from './RootSelector';
import { diagnosticPositionKey, rangeToken } from './TeachingPlan';
import type { Diagnostic, TeacherDecision, TeacherDecisionInput, TeacherLevel } from './types';

const templates = hints as unknown as Record<string, [string, string, string]>;

export function trimAtSentenceBoundary(value: string, max = 220): string {
  const clean = value.trim().replace(/\s+/g, ' ');
  if (clean.length <= max) return clean;
  const prefix = clean.slice(0, max + 1);
  const punctuation = Math.max(prefix.lastIndexOf('.'), prefix.lastIndexOf('!'), prefix.lastIndexOf('؟'), prefix.lastIndexOf('؛'));
  if (punctuation >= 40) return prefix.slice(0, punctuation + 1).trim();
  const space = prefix.lastIndexOf(' ');
  if (space >= 40) return `${prefix.slice(0, space).trim()}…`;
  return `${prefix.slice(0, max - 1).trim()}…`;
}

function appendOthersHint(message: string): string {
  if (message.includes('قد توجد أخطاء أخرى')) return message;
  const suffix = 'قد توجد أخطاء أخرى';
  const match = /([.!؟])$/.exec(message);
  return match ? `${message.slice(0, -1)}، و${suffix}${match[1]}` : `${message}، و${suffix}.`;
}

function tokenFor(root: Diagnostic, code: string): string {
  return root.params?.token || rangeToken(code, root.range) || root.params?.wrong || 'النص';
}

export function renderDiagnostic(root: Diagnostic, level: TeacherLevel, code: string): string {
  if ((root.origin === 'runtime' || root.origin === 'logic') && root.params?.message) return trimAtSentenceBoundary(root.params.message);
  const template = templates[root.id]?.[level - 1];
  const line = root.line === null ? '' : String(root.line);
  const fallback: Record<TeacherLevel, string> = {
    1: `في السطر ${line || 'المحدد'} توجد مشكلة تحتاج مراجعة. ما الذي تلاحظه؟`,
    2: `في السطر ${line || 'المحدد'} توجد مشكلة يوضحها التشخيص؛ راجع الموضع المضاء.`,
    3: `عدّل الموضع المضاء في السطر ${line || 'المحدد'} وفق التلميح، ثم شغّل.`,
  };
  const message = (template ?? fallback[level])
    .replaceAll('{line}', line)
    .replaceAll('{token}', tokenFor(root, code))
    .replaceAll('{wrong}', root.params?.wrong ?? '')
    .replaceAll('{right}', root.params?.right ?? '')
    .replaceAll('{message}', root.params?.message ?? '');
  const withLine = level === 2 && root.line !== null && !message.includes(`السطر ${root.line}`)
    ? `في السطر ${root.line}: ${message}`
    : message;
  return trimAtSentenceBoundary(withLine);
}

function staticDiagnostics(code: string, input: TeacherDecisionInput): Diagnostic[] {
  const mapped = inspectCodeV2(code, {
    lexerV2: input.useLexerV2 !== false,
    arabicGuard: input.useArabicGuard !== false,
  }).map((finding) => {
    let range = finding.range;
    if (!range && ['cout_not_declared', 'endl_not_declared', 'cin_not_declared'].includes(finding.id)) {
      const lineText = code.split('\n')[finding.line - 1] ?? '';
      const token = finding.id === 'cout_not_declared' ? /Cout/i : finding.id === 'endl_not_declared' ? /Endl/i : /Cin/i;
      const match = token.exec(lineText);
      if (match) range = { line: finding.line, from: match.index + 1, to: match.index + match[0].length + 1 };
    }
    return {
      id: finding.id,
      language: 'cpp' as const,
      origin: finding.id.startsWith('arabic_') || ['smart_quote', 'invisible_char', 'tatweel'].includes(finding.id) ? 'arabic_guard' as const : 'lexer' as const,
      line: finding.line,
      column: finding.column,
      range,
      rawMessage: finding.message,
      confidence: finding.confidence ?? 'high',
      cls: errorClass(finding.id),
      ...(finding.candidateFix ? { candidateFix: finding.candidateFix } : {}),
      ...(finding.params ? { params: finding.params } : {}),
    };
  });
  // Legacy inspectCode adds a generic unterminated_string alongside the exact lexer finding.
  return mapped.filter((diagnostic) => !(
    diagnostic.id === 'unterminated_string'
    && !diagnostic.range
    && mapped.some((other) => other !== diagnostic && other.id === 'unterminated_string'
      && other.line === diagnostic.line && Boolean(other.range))
  ));
}

export function collectRawTeacherDiagnostics(input: TeacherDecisionInput): Diagnostic[] {
  const code = input.code;
  const staticFindings = staticDiagnostics(code, input);
  let compiler: Diagnostic[] = [];
  let runtime: Diagnostic[] = [];
  if (input.result && !input.result.ok) {
    if (input.useRuntimeClassifier !== false && (input.result.timedOut || !input.result.compileOutput.trim())) {
      runtime = classifyRuntime(input.result, { awaitingInput: /\bcin\b|\bscanf\s*\(|\bgetline\s*\(/.test(code), code });
    }
    if (!runtime.length) compiler = collectCompilerDiagnostics(input.result, code);
  }
  const logic: Diagnostic[] = [];
  if (input.result?.ok && input.checkPassed === false) {
    if (input.result.compileOutput.trim()) compiler = collectCompilerDiagnostics(input.result, code);
    const hasExpected = typeof input.expectedOutput === 'string';
    const actualLines = input.result.stdout.replace(/\s+$/g, '').split('\n');
    const expectedLines = hasExpected ? input.expectedOutput!.replace(/\s+$/g, '').split('\n') : [];
    const mismatch = hasExpected
      ? actualLines.findIndex((line, index) => line !== expectedLines[index])
      : -1;
    const logicLevel = levelFor({
      conceptStreak: Math.max(1, input.conceptStreak ?? input.positionStreak ?? 1),
      positionStreak: Math.max(1, input.positionStreak ?? 1),
      helpClicks: Math.max(0, input.helpClicks ?? 0),
    });
    const message = logicLevel === 1
      ? 'قارن أول سطر مختلف في الناتج بالمطلوب. أي جزء من الكود سببه؟'
      : logicLevel === 2
        ? mismatch >= 0
          ? `السطر ${mismatch + 1} من النتيجة يختلف عن المطلوب؛ راجع سبباً واحداً في الكود.`
          : 'الناتج لا يطابق المطلوب؛ راجع سبباً واحداً في الكود ثم أعد التشغيل.'
        : 'عدّل سبب أول اختلاف في الناتج، ثم أعد التشغيل وقارن من جديد.';
    logic.push({
      id: 'logic_wrong_output', language: 'cpp', origin: 'logic', line: mismatch >= 0 ? mismatch + 1 : null,
      confidence: 'high', cls: 'logic', params: { message },
    });
  }
  const combined = [...staticFindings, ...compiler, ...runtime, ...logic];
  return combined;
}

function spanOf(diagnostic: Diagnostic): { line: number; from: number; to: number } | null {
  if (diagnostic.line === null || diagnostic.line === undefined) return null;
  const range = diagnostic.range;
  const from = range?.from ?? diagnostic.column ?? 1;
  const to = range?.to ?? from;
  return { line: range?.line ?? diagnostic.line, from, to };
}

/** Drops a cascading semicolon/expected error only when it is proven to be the same lexical defect. */
function isConfirmedLexicalCascade(item: Diagnostic, lexical: Diagnostic, codeLine: string): boolean {
  const a = spanOf(item);
  const b = spanOf(lexical);
  if (!a || !b || a.line !== b.line) return false;
  if (lexical.id === 'arabic_semicolon' && lexical.candidateFix?.replacement === ';') {
    return a.from >= b.from - 1 && a.from <= b.to + 1;
  }
  if (lexical.id === 'arabic_comma' && lexical.candidateFix?.replacement === ';') {
    return a.from >= b.from - 1 && a.from <= b.to + 1;
  }
  if (lexical.id === 'stray_quote_inside_string') {
    // A compiler "expected ;" around a stray quote is a cascade when a real
    // statement terminator already follows the corrupted literal; without one,
    // the missing semicolon is a genuine second error and must be kept.
    const outsideSemicolon = codeLine.replace(/["'][^"']*["']/g, '').includes(';') || codeLine.trimEnd().endsWith(';');
    return outsideSemicolon && a.from >= b.from && a.from <= b.to;
  }
  if (lexical.id === 'unterminated_string' && a.from === b.from && a.to === b.to) return true;
  return a.from === b.from && a.to === b.to;
}

function spansTouch(a: { line: number; from: number; to: number } | null, b: { line: number; from: number; to: number } | null): boolean {
  if (!a || !b || a.line !== b.line) return false;
  return a.from <= b.to + 1 && b.from <= a.to + 1;
}

export function collectTeacherDiagnostics(input: TeacherDecisionInput): Diagnostic[] {
  const combined = collectRawTeacherDiagnostics(input);
  const codeLines = input.code.split('\n');
  const strippedDirectives = input.code.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\u200B\uFEFF\u00A0]/g, '');
  const hasUsingStdLine = /^\s*using\s+namespace\s+std(?![:\w])/m.test(strippedDirectives);
  const hasIostreamInclude = /#\s*include\s*<iostream>/.test(strippedDirectives);
  const strayLines = new Set(combined.filter((item) => item.id === 'stray_quote_inside_string' && item.line !== null).map((item) => item.line));
  const lexical = combined.filter((item) => item.cls === 'lexical' && item.line !== null && item.line !== undefined);
  const filtered = combined.filter((item) => {
    if (item.id === 'unterminated_string' && item.line !== null && strayLines.has(item.line)) return false;
    if (item.line === null || item.line === undefined) return true;
    const itemLine = item.line;
    const lineText = codeLines[itemLine - 1] ?? '';
    if (item.id === 'missing_namespace_std' && hasUsingStdLine) return false;
    if (item.id === 'missing_iostream' && hasIostreamInclude) return false;
    if (item.id === 'single_stream_operator' && item.origin === 'compiler') {
      const column = (item.range?.from ?? item.column ?? 1) - 1;
      if (lineText.slice(column, column + 2) === '<<') return false;
    }
    if (item.id === 'missing_semicolon' || item.id.startsWith('expected_')) {
      const lineLexical = lexical.filter((candidate) => candidate !== item && candidate.line === itemLine);
      if (item.id === 'missing_semicolon' && lineLexical.some((candidate) => candidate.id === 'arabic_semicolon')) return false;
      if (item.id === 'missing_semicolon' && item.origin === 'compiler' && /;\s*$/.test(lineText)) return false;
      if (lineLexical.some((candidate) => isConfirmedLexicalCascade(item, candidate, lineText))) return false;
      if (item.id.startsWith('expected_') && itemLine > 1) {
        const previousLineUnterminated = lexical.some((candidate) => candidate.line === itemLine - 1 && candidate.id === 'unterminated_string');
        if (previousLineUnterminated) return false;
      }
    }
    if (item.id === 'undeclared_variable' || item.id === 'unclassified_error' || item.id === 'stray_character') {
      const lineLexical = lexical.filter((candidate) => candidate.line === itemLine
        && ['invisible_char', 'smart_quote', 'tatweel', 'arabic_semicolon', 'arabic_comma', 'arabic_digit', 'unterminated_string', 'stray_quote_inside_string'].includes(candidate.id));
      if (lineLexical.some((candidate) => spansTouch(spanOf(item), spanOf(candidate)))) return false;
    }
    return true;
  });
  const unique = new Map<string, Diagnostic>();
  for (const diagnostic of filtered) {
    const globalKey = diagnostic.id === 'missing_namespace_std' || diagnostic.id === 'missing_iostream'
      ? `global:${diagnostic.id}`
      : diagnostic.id === 'missing_closing_brace' ? 'global:missing_closing_brace' : null;
    if (globalKey) {
      const previous = unique.get(globalKey);
      if (diagnostic.id === 'missing_closing_brace') {
        if (!previous
          || (previous.origin === 'compiler' && diagnostic.origin !== 'compiler')
          || (previous.origin === diagnostic.origin && (diagnostic.line ?? 0) > (previous.line ?? 0))) {
          unique.set(globalKey, diagnostic);
        }
        continue;
      }
      const normalized = diagnostic.origin === 'compiler'
        ? { ...diagnostic, line: 1, column: 1, range: { line: 1, from: 1, to: 2 } }
        : diagnostic;
      if (!previous || (previous.origin === 'compiler' && normalized.origin !== 'compiler')) {
        unique.set(globalKey, normalized);
      }
      continue;
    }
    const key = diagnosticPositionKey(diagnostic);
    const previous = unique.get(key);
    if (!previous) {
      unique.set(key, diagnostic);
      continue;
    }
    unique.set(key, {
      ...previous,
      ...diagnostic,
      origin: previous.origin === 'lexer' ? 'lexer' : diagnostic.origin,
      range: previous.range ?? diagnostic.range,
      candidateFix: previous.candidateFix ?? diagnostic.candidateFix,
      params: { ...previous.params, ...diagnostic.params },
    });
  }
  return [...unique.values()];
}

export function safeDecideTeacher(input: TeacherDecisionInput, decider: (value: TeacherDecisionInput) => TeacherDecision = decideTeacher): TeacherDecision | null {
  try {
    return decider(input);
  } catch {
    return null;
  }
}

export function decideTeacher(input: TeacherDecisionInput): TeacherDecision {
  const code = input.code;
  const attempt = Math.max(1, input.attempt ?? 1);
  const conceptStreak = Math.max(1, input.conceptStreak ?? input.positionStreak ?? 1);
  const positionStreak = Math.max(1, input.positionStreak ?? 1);
  const helpClicks = Math.max(0, input.helpClicks ?? 0);
  const level = levelFor({ conceptStreak, positionStreak, helpClicks });
  const all = collectTeacherDiagnostics(input);
  const mainParenLines = all
    .filter((diagnostic) => diagnostic.id === 'missing_closing_paren' && diagnostic.line !== null
      && /\b(?:main|if|for|while)\s*\([^)]*\{/.test(code.split('\n')[diagnostic.line - 1] ?? ''))
    .map((diagnostic) => diagnostic.line!);
  const mainParenCutoff = mainParenLines.length ? Math.min(...mainParenLines) : null;
  const candidates = mainParenCutoff !== null
    ? all.filter((diagnostic) => diagnostic.id !== 'missing_semicolon' || diagnostic.line === null || diagnostic.line < mainParenCutoff)
    : all;
  const { root, othersMayExist } = selectRoot(candidates);
  const progress = input.useProgressMessage ? compareRootProgress(input.previousRoots, all) : undefined;
  let message = root ? renderDiagnostic(root, level, code) : 'قارن الناتج بشرط المهمة الحالية قبل التعديل.';
  if (progress?.kind === 'complete') {
    message = `أصلحت الخطأ بنفسك بعد ${attempt} ${attempt === 1 ? 'محاولة' : 'محاولات'} وعمل البرنامج. هذا هو الإصرار.`;
  } else if (progress?.kind === 'partial') {
    message = `أصلحت خطأً سابقاً، وبقي خطأ آخر. ${message}`;
  }
  if (othersMayExist) message = appendOthersHint(message);
  if (root && !/شغّل|تشغيل/.test(message)) message = `${message} أصلحه ثم شغّل.`;
  const highlights: CodeRange[] = [];
  const seenRanges = new Set<string>();
  for (const diagnostic of candidates) {
    if (!diagnostic.range) continue;
    const key = `${diagnostic.range.line}:${diagnostic.range.from}:${diagnostic.range.to}:${diagnostic.range.endLine ?? diagnostic.range.line}`;
    if (seenRanges.has(key)) continue;
    seenRanges.add(key);
    highlights.push(diagnostic.range);
  }
  return {
    schema: 1,
    root,
    othersMayExist,
    level,
    message: trimAtSentenceBoundary(message),
    highlights,
    source: 'local_template',
    certificate: 'none',
    ...(progress ? { progress } : {}),
    telemetry: {
      error_ids: diagnosticIds(all),
      attempt,
      concept_streak: conceptStreak,
      position_streak: positionStreak,
      unclassified_count: all.filter((item) => item.id === 'unclassified_error').length,
      compiler_error_count: all.filter((item) => item.origin === 'compiler').length,
      remaining_hint: othersMayExist,
      fix_offered: false,
      fix_accepted: false,
      fix_declined_count: input.fixDeclinedCount ?? 0,
    },
  };
}
