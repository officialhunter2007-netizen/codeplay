import hints from './hints.ar.json';
import type { CodeRange } from '../types/scene';
import { collectCompilerDiagnostics } from './DiagnosticsCollector';
import { errorClass } from './DiagnosticsCollector';
import { inspectCodeV2 } from './StaticAnalysis';
import { classifyRuntime } from './RuntimeClassifier';
import { levelFor } from './LevelPolicy';
import { compareRootProgress, diagnosticIds, selectRoot } from './RootSelector';
import { rangeToken } from './TeachingPlan';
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
  return inspectCodeV2(code, {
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
    const actualLines = input.result.stdout.replace(/\s+$/g, '').split('\n');
    const expectedLines = (input.expectedOutput ?? '').replace(/\s+$/g, '').split('\n');
    const mismatch = actualLines.findIndex((line, index) => line !== expectedLines[index]);
    const logicLevel = levelFor({
      conceptStreak: Math.max(1, input.conceptStreak ?? input.positionStreak ?? 1),
      positionStreak: Math.max(1, input.positionStreak ?? 1),
      helpClicks: Math.max(0, input.helpClicks ?? 0),
    });
    const message = logicLevel === 1
      ? 'قارن أول سطر مختلف في الناتج بالمطلوب. أي جزء من الكود سببه؟'
      : logicLevel === 2
        ? `السطر ${mismatch >= 0 ? mismatch + 1 : 1} من النتيجة يختلف عن المطلوب؛ راجع سبباً واحداً في الكود.`
        : 'عدّل سبب أول اختلاف في الناتج، ثم أعد التشغيل وقارن من جديد.';
    logic.push({
      id: 'logic_wrong_output', language: 'cpp', origin: 'logic', line: mismatch >= 0 ? mismatch + 1 : null,
      confidence: 'high', cls: 'logic', params: { message },
    });
  }
  const combined = [...staticFindings, ...compiler, ...runtime, ...logic];
  return combined;
}

export function collectTeacherDiagnostics(input: TeacherDecisionInput): Diagnostic[] {
  const combined = collectRawTeacherDiagnostics(input);
  const strayLines = new Set(combined.filter((item) => item.id === 'stray_quote_inside_string' && item.line !== null).map((item) => item.line));
  const lexicalLines = new Set(combined.filter((item) => item.cls === 'lexical' && item.line !== null && item.line !== undefined).map((item) => item.line));
  return combined.filter((item) => {
    if (item.id === 'unterminated_string' && item.line !== null && strayLines.has(item.line)) return false;
    if (item.line !== null && item.line !== undefined && lexicalLines.has(item.line)
      && (item.id === 'missing_semicolon' || item.id.startsWith('expected_'))) return false;
    return true;
  });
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
  const mainParenIssue = all.find((diagnostic) => diagnostic.id === 'missing_closing_paren' && diagnostic.line !== null
    && /\b(?:main|if|for|while)\s*\([^)]*\{/.test(code.split('\n')[diagnostic.line - 1] ?? ''));
  const candidates = mainParenIssue
    ? all.filter((diagnostic) => diagnostic.id !== 'missing_semicolon' || diagnostic.line === null || diagnostic.line < mainParenIssue.line!)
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
  const highlights: CodeRange[] = root?.range ? [root.range] : [];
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
