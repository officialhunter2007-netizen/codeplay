import type { CodeRange } from '../types/scene';
import type { Diagnostic, TeachingIssue, TeachingPlan } from './types';
import { selectRoot } from './RootSelector';

export function rangeToken(code: string, range?: CodeRange): string {
  if (!range?.line) return '';
  const lines = code.split('\n');
  const line = lines[range.line - 1] ?? '';
  const start = Math.max(0, range.from - 1);
  const sameLineEnd = range.endLine ? line.length : Math.max(start, range.to - 1);
  const token = line.slice(start, sameLineEnd);
  return token.slice(0, 120);
}

export function issuesFromDiagnostics(diagnostics: Diagnostic[], code: string): TeachingIssue[] {
  const groups = new Map<string, TeachingIssue>();
  for (const diagnostic of diagnostics) {
    const key = diagnostic.id;
    const existing = groups.get(key);
    const range = diagnostic.range ?? (diagnostic.line ? { line: diagnostic.line, from: diagnostic.column ?? 1, to: (diagnostic.column ?? 1) + 1 } : undefined);
    if (existing) {
      if (range) existing.ranges.push(range);
      existing.hasFix ||= Boolean(diagnostic.candidateFix);
      continue;
    }
    groups.set(key, {
      id: diagnostic.id,
      group: key,
      cls: diagnostic.cls,
      ranges: range ? [range] : [],
      token: diagnostic.params?.token ?? rangeToken(code, range) ?? diagnostic.params?.wrong ?? diagnostic.id,
      hasFix: Boolean(diagnostic.candidateFix),
    });
  }
  const { root, remaining } = selectRoot(diagnostics);
  const ordered = root ? [root, ...remaining] : remaining;
  return ordered.map((diagnostic) => groups.get(diagnostic.id)!).filter(Boolean);
}

export function createTeachingPlan(issues: TeachingIssue[], studentLevel: 'struggling' | 'steady' | 'flying', round = 1): TeachingPlan {
  const batchSize = issues.length > 8 ? 1 : studentLevel === 'struggling' ? 1 : studentLevel === 'steady' ? 2 : 4;
  return {
    issues,
    batch: issues.slice(0, batchSize).map((_, index) => index),
    totalCount: issues.length,
    round,
  };
}
