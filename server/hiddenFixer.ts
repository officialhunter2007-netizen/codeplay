import { randomUUID } from 'node:crypto';
import type { CodeRange, ExecutionResult } from '../src/types/scene';
import { collectTeacherDiagnostics } from '../src/teacher/TeacherDecision';
import { issuesFromDiagnostics, createTeachingPlan } from '../src/teacher/TeachingPlan';
import { applyCodeFix, literalsPreserved, validateFixShape } from '../src/teacher/FixValidation';
import { compileWithBwrap } from './fixVerifier';
import type { Diagnostic, TeachingIssue, TeachingPlan } from '../src/teacher/types';

export interface HiddenEdit {
  line: number;
  from: number;
  to: number;
  replacement: string;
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
}

export interface HiddenPlanResponse {
  accepted: boolean;
  source: 'local_template' | 'model_verified' | 'fallback';
  planToken?: string;
  plan?: TeachingPlan;
  correctedCode?: string;
  corrections?: string[];
  rounds: number;
  reasons: string[];
}

interface StoredPlan {
  edits: HiddenEdit[];
  issues: TeachingPlan['issues'];
  expiresAt: number;
  codeHash: string;
}

const plans = new Map<string, StoredPlan>();

function candidateEdit(diagnostic: Diagnostic, code: string): HiddenEdit | null {
  if (diagnostic.candidateFix) {
    return { line: diagnostic.candidateFix.range.line, from: diagnostic.candidateFix.range.from, to: diagnostic.candidateFix.range.to, replacement: diagnostic.candidateFix.replacement, kind: 'local', errorId: diagnostic.id };
  }
  const line = diagnostic.line;
  if (!line) return null;
  const text = code.split('\n')[line - 1] ?? '';
  const range = diagnostic.range;
  const wrong = diagnostic.params?.wrong;
  const right = diagnostic.params?.right;
  if (wrong && right) {
    const index = text.indexOf(wrong);
    if (index >= 0) return { line, from: index + 1, to: index + 1 + wrong.length, replacement: right, kind: 'identifier' };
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
  if (diagnostic.id === 'missing_iostream') return { line: 1, from: 1, to: 1, replacement: '#include <iostream>\n', kind: 'include' };
  if (diagnostic.id === 'invalid_include') return { line: 1, from: 1, to: text.length + 1, replacement: '#include <iostream>', kind: 'include' };
  if (diagnostic.id === 'missing_namespace_std') {
    const includes = code.split('\n').map((lineText, index) => ({ lineText, index })).filter((item) => /^\s*#include/.test(item.lineText));
    const insertLine = (includes.at(-1)?.index ?? 0) + 2;
    return { line: insertLine, from: 1, to: 1, replacement: 'using namespace std;\n', kind: 'include' };
  }
  if (diagnostic.id === 'missing_closing_brace') {
    const lines = code.split('\n');
    return { line: lines.length, from: lines.at(-1)!.length + 1, to: lines.at(-1)!.length + 1, replacement: '\n}', kind: 'insert' };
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
    if (brace >= 0) return { line, from: brace + 1, to: brace + 1, replacement: ')', kind: 'insert' };
  }
  if (diagnostic.id === 'missing_opening_paren') {
    const match = /\b(main|if|for|while)\s*\)/.exec(text);
    if (match) return { line, from: match.index + match[1].length + 1, to: match.index + match[1].length + 1, replacement: '(', kind: 'insert' };
  }
  if (diagnostic.id === 'invalid_main') {
    const index = text.indexOf('void main');
    if (index >= 0) return { line, from: index + 1, to: index + 10, replacement: 'int main', kind: 'identifier' };
  }
  if (diagnostic.id === 'cout_not_declared' || diagnostic.id === 'endl_not_declared' || diagnostic.id === 'cin_not_declared') {
    const wrongWord = diagnostic.id === 'cout_not_declared' ? 'Cout' : diagnostic.id === 'endl_not_declared' ? 'Endl' : 'Cin';
    const rightWord = diagnostic.id === 'cout_not_declared' ? 'cout' : diagnostic.id === 'endl_not_declared' ? 'endl' : 'cin';
    const index = text.indexOf(wrongWord);
    if (index >= 0) return { line, from: index + 1, to: index + wrongWord.length + 1, replacement: rightWord, kind: 'identifier' };
  }
  if (diagnostic.id === 'single_stream_operator') {
    const cout = text.indexOf('cout');
    const index = text.indexOf('<', cout >= 0 ? cout + 4 : 0);
    if (index >= 0 && text[index + 1] !== '<') return { line, from: index + 1, to: index + 2, replacement: '<<', kind: 'stream', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'stray_stream_operator') {
    const matches = [...text.matchAll(/<(?!<)/g)];
    const match = matches.at(-1);
    if (match) return { line, from: match.index + 1, to: match.index + 2, replacement: '', kind: 'delete', errorId: diagnostic.id };
  }
  if (diagnostic.id === 'missing_stream_operator') {
    const index = text.indexOf('endl');
    if (index >= 0) return { line, from: index + 1, to: index + 1, replacement: '<< ', kind: 'insert' };
  }
  if (diagnostic.id === 'stray_string_literal') return { line, from: 1, to: text.length + 1, replacement: '', kind: 'delete' };
  if (diagnostic.id === 'multicharacter_literal') {
    const start = text.indexOf("'");
    const end = text.lastIndexOf("'");
    if (start >= 0 && end > start) return { line, from: start + 1, to: end + 1, replacement: `"${text.slice(start + 1, end)}"`, kind: 'quote' };
  }
  if (diagnostic.id === 'stray_character') {
    const match = /[@#$]/.exec(text);
    if (match) return { line, from: match.index + 1, to: match.index + 2, replacement: '', kind: 'delete' };
  }
  return null;
}

export function candidateHiddenEdits(code: string, diagnostics: Diagnostic[]): HiddenEdit[] {
  const uniqueBySource = new Map<string, Diagnostic>();
  for (const diagnostic of diagnostics) {
    const key = `${diagnostic.id}:${diagnostic.line ?? 'runtime'}`;
    const previous = uniqueBySource.get(key);
    if (!previous) uniqueBySource.set(key, diagnostic);
    else {
      uniqueBySource.set(key, {
        ...previous,
        ...diagnostic,
        origin: previous.origin === 'lexer' ? 'lexer' : diagnostic.origin,
        range: previous.origin === 'lexer' ? previous.range ?? diagnostic.range : diagnostic.range ?? previous.range,
        candidateFix: previous.candidateFix ?? diagnostic.candidateFix,
        params: { ...previous.params, ...diagnostic.params },
      });
    }
  }
  const strayLines = new Set(diagnostics.filter((diagnostic) => diagnostic.id === 'stray_quote_inside_string').map((diagnostic) => diagnostic.line));
  const edits = [...uniqueBySource.values()].filter((diagnostic) => {
    if (diagnostic.line !== null && strayLines.has(diagnostic.line) && ['unterminated_string', 'missing_semicolon'].includes(diagnostic.id)) return false;
    return true;
  }).map((diagnostic) => {
    const edit = candidateEdit(diagnostic, code);
    return edit ? { ...edit, errorId: edit.errorId ?? diagnostic.id } : null;
  }).filter((edit): edit is NonNullable<typeof edit> => edit !== null);
  const seen = new Set<string>();
  return edits.filter((edit) => {
    const key = `${edit.line}:${edit.from}:${edit.to}:${edit.replacement}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => b.line - a.line || b.from - a.from);
}

function applyEdits(code: string, edits: HiddenEdit[]): { code?: string; reasons: string[] } {
  let current = code;
  const reasons: string[] = [];
  for (const edit of edits) {
    const shape = validateFixShape({ code: current, range: { line: edit.line, from: edit.from, to: edit.to }, replacement: edit.replacement });
    if (!shape.ok || !shape.fixedCode) return { reasons: shape.reasons };
    current = shape.fixedCode;
  }
  const changedLines = new Set(edits.map((edit) => edit.line)).size;
  if (changedLines > Math.max(1, Math.ceil(code.split('\n').length * 0.4)) && edits.length > 2) reasons.push('too_many_changed_lines');
  const standaloneLiteralDeletion = edits.length === 1 && edits[0].replacement.trim() === ''
    && /^\s*["'][^"']*["']\s*;?\s*$/.test((code.split('\n')[edits[0].line - 1] ?? '').slice(edits[0].from - 1, edits[0].to - 1));
  if (!standaloneLiteralDeletion && !literalsPreserved(code, current)) reasons.push('literal_changed');
  return reasons.length ? { reasons } : { code: current, reasons: [] };
}

export function normalizeHiddenEdits(code: string, diagnostics: Diagnostic[], edits: HiddenEdit[]): HiddenEdit[] {
  const lines = code.split('\n');
  const aliases: Record<string, string> = { unterminated_string_literal: 'unterminated_string', undeclared_identifier: 'misspelled_std_name' };
  return edits.map((edit) => {
    const normalized = { ...edit, errorId: edit.errorId ? aliases[edit.errorId] ?? edit.errorId : edit.errorId };
    const lineText = lines[edit.line - 1] ?? '';
    if (edit.from === 1 && edit.to > lineText.length + 1 && edit.replacement.trim()) {
      return { ...normalized, from: 1, to: lineText.length + 1 };
    }
    if (edit.from !== edit.to) return normalized;
    const diagnostic = diagnostics.find((item) => item.line === edit.line && item.params?.right === edit.replacement && item.params.wrong);
    if (diagnostic) {
      const wrong = diagnostic.params!.wrong!;
      const index = lineText.indexOf(wrong);
      if (index >= 0) return { ...normalized, from: index + 1, to: index + 1 + wrong.length, errorId: normalized.errorId ?? diagnostic.id };
    }
    const replacementWord = /^[A-Za-z_]\w*/.exec(edit.replacement)?.[0];
    if (replacementWord && /[<>]/.test(edit.replacement) && lineText.toLowerCase().includes(replacementWord.toLowerCase())) {
      const match = new RegExp(`\\b${replacementWord}\\b`, 'i').exec(lineText);
      if (match) {
        const prefix = lineText.slice(0, match.index).trim();
        if (prefix) return { ...normalized, from: match.index + 1, to: match.index + match[0].length + 1, replacement: replacementWord };
      }
      return { ...normalized, from: 1, to: lineText.length + 1 };
    }
    if (replacementWord) {
      const match = [...lineText.matchAll(/[A-Za-z_]\w*/g)].find((token) => token[0].toLowerCase() === replacementWord.toLowerCase() && token[0] !== replacementWord);
      if (match) return { ...normalized, from: match.index + 1, to: match.index + match[0].length + 1 };
    }
    if (/^[)}\]]$/.test(edit.replacement.trim()) && edit.line === lines.length) {
      return { ...normalized, from: lineText.length + 1, to: lineText.length + 1 };
    }
    if (edit.replacement.trimStart().startsWith('//') && /["']/.test(lineText)) {
      const strayLine = diagnostics.find((item) => item.id === 'stray_string_literal')?.line ?? edit.line;
      return { ...normalized, line: strayLine, from: 1, to: (lines[strayLine - 1] ?? lineText).length + 1 };
    }
    if (/cout\b/.test(edit.replacement) && /cout\b/.test(lineText)) {
      return { ...normalized, from: 1, to: lineText.length + 1 };
    }
    if (/\b(?:main|if|for|while|return|int|using|struct|void)\b/.test(edit.replacement) && /\b(?:main|if|for|while|return|int|using|struct|void)\b/.test(lineText)) {
      return { ...normalized, from: 1, to: lineText.length + 1 };
    }
    return normalized;
  });
}

function describeCorrection(issue: TeachingIssue, edit: HiddenEdit | undefined, originalCode: string): string {
  const line = issue.ranges[0]?.line ?? edit?.line ?? 1;
  const text = originalCode.split('\n')[line - 1] ?? '';
  const replacement = edit?.replacement ?? '';
  switch (issue.id) {
    case 'cout_not_declared':
      return `\`${issue.token || 'Cout'}\` ← اكتبها \`cout\` (بحروف صغيرة).`;
    case 'misspelled_std_name': {
      const right = replacement || 'cout';
      const wrong = issue.token || 'الكلمة';
      const hint = wrong === 'cot' && right === 'cout' ? ' (ينقصها حرف u)' : '';
      return `\`${wrong}\` ← الصحيح \`${right}\`${hint}.`;
    }
    case 'wrong_stream_direction':
      return `\`cout ${issue.token || '>>'}\` ← الصحيح \`cout ${replacement || '<<'}\` (السهمان يتجهان نحو cout).`;
    case 'missing_semicolon':
      return `\`${text.trim()}\` ← ينقصها \`;\` في آخر السطر.`;
    case 'stray_quote_inside_string': {
      const range = issue.ranges[0];
      const original = range ? text.slice(range.from - 1, range.to - 1) : issue.token;
      const fixed = replacement || '"عمرو"';
      return `\`${original || issue.token}\` ← علامة " زائدة في المنتصف، اجعلها \`${fixed}\`.`;
    }
    case 'unterminated_string':
      return `\`${text.trim()}\` ← النص لم يُغلق؛ أضف علامة التنصيص الناقصة.`;
    case 'single_stream_operator':
      return `\`${issue.token || '<'}\` ← الصحيح \`<<\`.`;
    case 'missing_stream_operator':
      return `\`${text.trim()}\` ← ينقصها \`<<\` قبل \`endl\`.`;
    default:
      return `\`${issue.token || issue.id}\` في السطر ${line} ← راجع الموضع وطبّق الإصلاح المناسب.`;
  }
}

async function eliminateRedundantEdits(code: string, edits: HiddenEdit[]): Promise<HiddenEdit[]> {
  if (edits.length <= 1) return edits;
  const removable = new Set<number>();
  for (let index = 0; index < edits.length; index += 1) {
    const subset = edits.filter((_, candidate) => candidate !== index);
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

export async function buildHiddenPlan(input: HiddenFixInput, proposedEdits?: HiddenEdit[]): Promise<HiddenPlanResponse> {
  const diagnostics = collectTeacherDiagnostics({ code: input.code, result: input.result });
  const issues = issuesFromDiagnostics(diagnostics, input.code);
  const allIssues = [...issues];
  const plan = createTeachingPlan(issues, input.studentLevel ?? 'steady', input.round ?? 1);
  const allEdits = proposedEdits
    ? normalizeHiddenEdits(input.code, diagnostics, proposedEdits)
    : candidateHiddenEdits(input.code, diagnostics);
  let pendingEdits = [...allEdits];
  let current = input.code;
  for (let round = 1; round <= 3; round += 1) {
    if (!pendingEdits.length && round === 1) return { accepted: false, source: 'fallback', rounds: 0, reasons: ['no_candidate_fix'] };
    const applied = applyEdits(current, pendingEdits);
    if (!applied.code) return { accepted: false, source: 'fallback', rounds: round, reasons: applied.reasons };
    current = applied.code;
    try {
      const compiled = await compileWithBwrap(current);
      if (compiled.ok) {
        const minimalEdits = await eliminateRedundantEdits(input.code, allEdits);
        const keptErrorIds = new Set(minimalEdits.map((edit) => edit.errorId).filter(Boolean));
        const keptLinesById = new Map<string, Set<number>>();
        for (const edit of minimalEdits) {
          if (!edit.errorId) continue;
          const lines = keptLinesById.get(edit.errorId) ?? new Set<number>();
          lines.add(edit.line);
          keptLinesById.set(edit.errorId, lines);
        }
        const countsById = new Map<string, number>();
        for (const issue of allIssues) countsById.set(issue.id, (countsById.get(issue.id) ?? 0) + 1);
        const minimalIssues = allIssues.filter((issue) => {
          if (!keptErrorIds.has(issue.id)) return false;
          if ((countsById.get(issue.id) ?? 0) <= 1) return true;
          const issueLine = issue.ranges[0]?.line;
          return issueLine != null && keptLinesById.get(issue.id)?.has(issueLine) === true;
        });
        const knownKeys = new Set(minimalIssues.map((issue) => `${issue.id}:${issue.ranges[0]?.line ?? 0}`));
        const missingFromLaterRounds = allIssues.filter((issue) => keptErrorIds.has(issue.id)
          && !knownKeys.has(`${issue.id}:${issue.ranges[0]?.line ?? 0}`));
        const finalPlan = createTeachingPlan(
          minimalIssues.length || missingFromLaterRounds.length ? [...minimalIssues, ...missingFromLaterRounds] : allIssues,
          input.studentLevel ?? 'steady',
          input.round ?? 1,
        );
        const minimalCode = applyEdits(input.code, minimalEdits).code ?? current;
        const orderedIssues = [...finalPlan.issues].sort((left, right) =>
          (left.ranges[0]?.line ?? Number.MAX_SAFE_INTEGER) - (right.ranges[0]?.line ?? Number.MAX_SAFE_INTEGER));
        const corrections = orderedIssues.map((issue) => {
          const edit = minimalEdits.find((item) => item.errorId === issue.id
            && (item.line === issue.ranges[0]?.line || !issue.ranges[0]?.line));
          return describeCorrection(issue, edit, input.code);
        });
        const planToken = randomUUID();
        plans.set(planToken, {
          edits: minimalEdits,
          issues: finalPlan.issues,
          expiresAt: Date.now() + 30 * 60_000,
          codeHash: minimalCode,
        });
        return {
          accepted: true,
          source: proposedEdits ? 'model_verified' : 'local_template',
          planToken,
          plan: finalPlan,
          correctedCode: minimalCode,
          corrections,
          rounds: round,
          reasons: [],
        };
      }
      if (round === 3) return { accepted: false, source: 'fallback', rounds: round, reasons: ['compile_failed'] };
      const nextResult: ExecutionResult = {
        ok: false, stdout: '', stderr: '', compileOutput: compiled.diagnostics.map((item) => `main.cpp:${item.line ?? 1}:${item.column ?? 1}: error: ${item.rawMessage ?? ''}`).join('\n'), exitCode: 1, timedOut: false, durationMs: 0,
      };
      const nextDiagnostics = collectTeacherDiagnostics({ code: current, result: nextResult });
      const nextIssues = issuesFromDiagnostics(nextDiagnostics, current);
      const issueKeys = new Set(allIssues.map((issue) => `${issue.id}:${issue.ranges[0]?.line ?? 0}:${issue.ranges[0]?.from ?? 0}:${issue.ranges[0]?.to ?? 0}`));
      for (const issue of nextIssues) {
        const key = `${issue.id}:${issue.ranges[0]?.line ?? 0}:${issue.ranges[0]?.from ?? 0}:${issue.ranges[0]?.to ?? 0}`;
        if (!issueKeys.has(key)) {
          allIssues.push(issue);
          issueKeys.add(key);
        }
      }
      const nextEdits = candidateHiddenEdits(current, nextDiagnostics);
      const known = new Set(allEdits.map((edit) => `${edit.line}:${edit.from}:${edit.to}:${edit.replacement}`));
      pendingEdits = nextEdits.filter((edit) => {
        const key = `${edit.line}:${edit.from}:${edit.to}:${edit.replacement}`;
        if (known.has(key)) return false;
        allEdits.push(edit);
        known.add(key);
        return true;
      });
      if (!pendingEdits.length) return { accepted: false, source: 'fallback', rounds: round, reasons: ['no_more_candidates'] };
    } catch {
      return { accepted: false, source: 'fallback', rounds: round, reasons: ['compile_unavailable'] };
    }
  }
  return { accepted: false, source: 'fallback', rounds: 3, reasons: ['compile_failed'] };
}

export function revealHiddenFix(planToken: string, issueId: string, level: number, consent: boolean): HiddenEdit | null {
  const stored = plans.get(planToken);
  if (!stored || stored.expiresAt < Date.now() || level !== 3 || !consent) return null;
  const index = stored.issues.findIndex((issue) => issue.id === issueId);
  return index >= 0 ? stored.edits.find((edit) => edit.errorId === issueId) ?? null : null;
}

export function forgetHiddenPlan(planToken: string): void {
  plans.delete(planToken);
}
