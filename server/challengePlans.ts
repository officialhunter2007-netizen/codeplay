import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
const plansDirectory = path.resolve(directory, '../challenge-plans');
const PLAN_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,80}$/i;
const MAX_PLAN_LENGTH = 40_000;

export function challengePlanFor(challengeId: unknown): string | null {
  if (typeof challengeId !== 'string' || !PLAN_ID_PATTERN.test(challengeId)) return null;
  try {
    const raw = readFileSync(path.join(plansDirectory, `${challengeId}.md`), 'utf8').trim();
    if (!raw || raw.includes('PLAN_PENDING') || raw.length < 40) return null;
    return raw.slice(0, MAX_PLAN_LENGTH);
  } catch {
    return null;
  }
}
