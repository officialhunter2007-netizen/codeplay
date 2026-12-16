import { codeRangeToOffsets } from '../engine/ranges';
import { literalContents } from './Lexer';
import type { CodeRange } from '../types/scene';
import { trimAtSentenceBoundary } from './TeacherDecision';
import type { Diagnostic, TeacherLevel } from './types';

export interface ModelExplanation {
  schema_version: 1;
  decision: 'accept_local' | 'correct_local' | 'reject_local';
  root: { id: string; line: number; range?: CodeRange };
  message: string;
  evidence: string[];
  confidence: number;
}

export interface ExplanationGuardInput {
  code: string;
  level: TeacherLevel;
  localCandidate?: { id: string; line: number | null };
  allowedRepairs?: string[];
  allowedText?: string[];
}

export interface GuardResult {
  ok: boolean;
  value?: ModelExplanation;
  reasons: string[];
}

const literalPatterns = [
  /"([^"\n]{1,120})"/g,
  /«([^»\n]{1,120})»/g,
  /'([^'\n]{1,120})'/g,
  /`([^`\n]{1,120})`/g,
  /“([^”\n]{1,120})”/g,
];

export function literalGuard(message: string, code: string, allowedRepairs: string[] = [], allowedText: string[] = []): string[] {
  const violations = new Set<string>();
  const exactLiterals = new Set<string>([
    ...literalContents(code),
    ...(code.match(/[\p{Script=Arabic}]+/gu) ?? []),
    ...allowedRepairs,
  ]);
  for (const pattern of literalPatterns) {
    for (const match of message.matchAll(pattern)) {
      const literal = match[1].trim();
      if (!literal) continue;
      const naturalLanguage = /[\p{Script=Arabic}]/u.test(literal);
      const allowedByText = allowedText.some((text) => text.includes(literal));
      const allowed = naturalLanguage
        ? exactLiterals.has(literal) || allowedByText
        : allowedByText || code.includes(literal) || allowedRepairs.some((repair) => repair.includes(literal));
      if (!allowed) violations.add(literal);
    }
  }
  return [...violations];
}

export function validateModelExplanation(payload: unknown, input: ExplanationGuardInput): GuardResult {
  const reasons: string[] = [];
  let value: unknown = payload;
  if (typeof value === 'string') {
    try { value = JSON.parse(value.replace(/^```(?:json)?\s*|\s*```$/g, '').trim()); } catch { return { ok: false, reasons: ['invalid_json'] }; }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, reasons: ['not_object'] };
  const object = value as Record<string, unknown>;
  const allowedKeys = new Set(['schema_version', 'decision', 'root', 'message', 'evidence', 'confidence']);
  if (Object.keys(object).some((key) => !allowedKeys.has(key))) reasons.push('unexpected_key');
  if (object.schema_version !== 1) reasons.push('bad_schema');
  if (!['accept_local', 'correct_local', 'reject_local'].includes(String(object.decision))) reasons.push('bad_decision');
  const root = object.root && typeof object.root === 'object' && !Array.isArray(object.root) ? object.root as Record<string, unknown> : {};
  const line = root.line;
  const lineCount = input.code.split('\n').length;
  if (!Number.isInteger(line) || Number(line) < 1 || Number(line) > lineCount) reasons.push('line_out_of_range');
  if (typeof root.id !== 'string' || !root.id) reasons.push('missing_error_id');
  if (root.range !== undefined) {
    const range = root.range as CodeRange;
    if (!codeRangeToOffsets(input.code, range)) reasons.push('range_out_of_bounds');
  }
  if (object.decision === 'accept_local' && input.localCandidate) {
    if (root.id !== input.localCandidate.id || Number(line) !== input.localCandidate.line) reasons.push('local_candidate_mismatch');
  }
  if (typeof object.message !== 'string' || !object.message.trim()) reasons.push('empty_message');
  else {
    const message = object.message.trim();
    if (message.length > 220) {
      const prefix = message.slice(0, 221);
      if (Math.max(prefix.lastIndexOf('.'), prefix.lastIndexOf('!'), prefix.lastIndexOf('؟')) < 40) reasons.push('length_without_sentence_boundary');
    }
    for (const violation of literalGuard(message, input.code, input.allowedRepairs, input.allowedText)) reasons.push(`literal_changed:${violation}`);
    for (const match of message.matchAll(/السطر\s+(\d+)/g)) {
      const referenced = Number(match[1]);
      if (referenced < 1 || referenced > lineCount) reasons.push('hallucinated_line');
    }
    if (input.level < 3) {
      if (/```/.test(message)) reasons.push('code_block_before_level3');
      if (/(?:^|\s)(?:اكتب|استبدل)\s+[^\n]*(?:cout|#include|int main)/i.test(message)) reasons.push('solution_before_level3');
    }
  }
  if (!Array.isArray(object.evidence) || object.evidence.some((item) => typeof item !== 'string')) reasons.push('bad_evidence');
  if (typeof object.confidence !== 'number' || object.confidence < 0 || object.confidence > 1) reasons.push('bad_confidence');
  if (reasons.length) return { ok: false, reasons };
  return {
    ok: true,
    reasons: [],
    value: {
      schema_version: 1,
      decision: object.decision as ModelExplanation['decision'],
      root: { id: String(root.id), line: Number(line), ...(root.range ? { range: root.range as CodeRange } : {}) },
      message: trimAtSentenceBoundary(object.message as string),
      evidence: object.evidence as string[],
      confidence: object.confidence as number,
    },
  };
}
