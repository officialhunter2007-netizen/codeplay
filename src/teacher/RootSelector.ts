import type { Diagnostic, DiagnosticClass } from './types';

const classRank: Record<DiagnosticClass, number> = {
  lexical: 0,
  preproc: 1,
  names: 2,
  stream: 3,
  brackets: 4,
  types: 5,
  link: 6,
  runtime: 7,
  logic: 8,
};

export function diagnosticKey(diagnostic: Diagnostic): string {
  if (diagnostic.line === null || diagnostic.line === undefined) return `${diagnostic.id}:runtime:${diagnostic.origin}`;
  const range = diagnostic.range;
  const from = range?.from ?? diagnostic.column ?? 1;
  const to = range?.to ?? from;
  return `${diagnostic.id}:${diagnostic.line}:${from}:${to}:${range?.endLine ?? diagnostic.line}`;
}

export function uniqueDiagnostics(diagnostics: Diagnostic[]): Diagnostic[] {
  const seen = new Set<string>();
  return diagnostics.filter((diagnostic) => {
    const key = diagnosticKey(diagnostic);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const specificRank: Record<string, number> = {
  invalid_include: 0,
  missing_iostream: 1,
  missing_namespace_std: 2,
};

export function selectRoot(diagnostics: Diagnostic[]): { root: Diagnostic | null; othersMayExist: boolean; remaining: Diagnostic[] } {
  const unique = uniqueDiagnostics(diagnostics);
  const ordered = [...unique].sort((left, right) =>
    classRank[left.cls] - classRank[right.cls]
    || (specificRank[left.id] ?? 50) - (specificRank[right.id] ?? 50)
    || (left.line ?? Number.MAX_SAFE_INTEGER) - (right.line ?? Number.MAX_SAFE_INTEGER)
    || (left.column ?? Number.MAX_SAFE_INTEGER) - (right.column ?? Number.MAX_SAFE_INTEGER));
  return { root: ordered[0] ?? null, othersMayExist: ordered.length > 1, remaining: ordered.slice(1) };
}

export function diagnosticIds(diagnostics: Diagnostic[]): string[] {
  return [...new Set(diagnostics.map((diagnostic) => diagnostic.id))];
}

export function compareRootProgress(previous: Diagnostic[] | undefined, current: Diagnostic[]): TeacherProgress | undefined {
  if (!previous?.length) return undefined;
  const currentKeys = new Set(current.map(diagnosticKey));
  const fixed = previous.filter((old) => !currentKeys.has(diagnosticKey(old))).map((item) => item.id);
  if (!fixed.length) return undefined;
  const currentIds = new Set(current.map((item) => item.id));
  const moved = previous.some((old) => !currentKeys.has(diagnosticKey(old)) && currentIds.has(old.id));
  return {
    fixed_ids: [...new Set(fixed)],
    remaining_ids: diagnosticIds(current),
    kind: current.length === 0 ? 'complete' : moved ? 'moved' : 'partial',
  };
}

export interface TeacherProgress {
  fixed_ids: string[];
  remaining_ids: string[];
  kind: 'partial' | 'complete' | 'moved' | 'worse';
}
