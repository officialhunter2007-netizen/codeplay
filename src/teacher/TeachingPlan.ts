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

export function diagnosticPositionKey(diagnostic: Diagnostic): string {
  if (diagnostic.line === null || diagnostic.line === undefined) return `${diagnostic.id}:runtime:${diagnostic.origin}`;
  const range = diagnostic.range;
  const from = range?.from ?? diagnostic.column ?? 1;
  const to = range?.to ?? from;
  const endLine = range?.endLine ?? diagnostic.line;
  return `${diagnostic.id}:${diagnostic.line}:${from}:${to}:${endLine}`;
}

export function issuesFromDiagnostics(diagnostics: Diagnostic[], code: string): TeachingIssue[] {
  const groups = new Map<string, TeachingIssue>();
  const keyFor = diagnosticPositionKey;
  for (const diagnostic of diagnostics) {
    const key = keyFor(diagnostic);
    const existing = groups.get(key);
    const range = diagnostic.range ?? (diagnostic.line ? { line: diagnostic.line, from: diagnostic.column ?? 1, to: (diagnostic.column ?? 1) + 1 } : undefined);
    if (existing) {
      if (range) {
        const sameRange = existing.ranges.some((current) => current.line === range.line && current.from === range.from && current.to === range.to);
        if (!sameRange) existing.ranges.push(range);
      }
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
  for (const issue of groups.values()) {
    issue.ranges = issue.ranges.filter((range, index, all) => !all.some((other, otherIndex) =>
      otherIndex !== index && other.line === range.line && other.from <= range.from && other.to >= range.to
      && (other.to - other.from) > (range.to - range.from)));
    const best = [...issue.ranges].sort((left, right) => (right.to - right.from) - (left.to - left.from))[0];
    if (best && (issue.id === 'misspelled_std_name' || issue.id === 'cout_not_declared' || issue.id === 'wrong_stream_direction' || issue.token.length <= 1)) {
      const token = rangeToken(code, best);
      if (token) issue.token = token;
    }
  }
  const { root, remaining } = selectRoot(diagnostics);
  const ordered = root ? [root, ...remaining] : remaining;
  const seen = new Set<string>();
  return ordered.map((diagnostic) => groups.get(keyFor(diagnostic))).filter((issue): issue is TeachingIssue => {
    if (!issue) return false;
    const key = issue.group;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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
