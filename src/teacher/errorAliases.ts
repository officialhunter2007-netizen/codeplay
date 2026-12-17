/**
 * New, more specific IDs remain separate in raw telemetry. Only reads that
 * intentionally aggregate a concept use these aliases; stored history is
 * never rewritten.
 */
export const ERROR_ALIASES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  undeclared_variable: ['misspelled_std_name'],
});

export function canonicalIds(id: string): string[] {
  return [id, ...(ERROR_ALIASES[id] ?? [])];
}

export function sameErrorConcept(left: string | undefined, right: string | undefined): boolean {
  if (!left || !right) return false;
  if (left === right) return true;
  return canonicalIds(left).includes(right) || canonicalIds(right).includes(left);
}

export function aggregateErrorStat<T>(stats: Record<string, T | undefined>, id: string, merge: (values: T[]) => T): T | undefined {
  const values = canonicalIds(id).map((key) => stats[key]).filter((value): value is T => value !== undefined);
  return values.length ? merge(values) : undefined;
}
