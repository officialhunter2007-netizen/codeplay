import type { TeacherLevel } from './types';

export interface LevelSignals {
  conceptStreak?: number;
  positionStreak?: number;
  helpClicks?: number;
  previousLevel?: TeacherLevel;
}

export function levelFor(signals: LevelSignals): TeacherLevel {
  const position = signals.positionStreak ?? 1;
  const concept = signals.conceptStreak ?? position;
  const help = signals.helpClicks ?? 0;
  let level: TeacherLevel = 1;
  if (position >= 2 || help >= 1) level = 2;
  if (position >= 3 || help >= 2 || concept >= 4) level = 3;
  if (signals.previousLevel) level = Math.min(3, Math.max(level, signals.previousLevel), signals.previousLevel + 1) as TeacherLevel;
  return level;
}

export function canOfferFix(level: TeacherLevel, alreadyOffered: boolean, declined: boolean): boolean {
  return level === 3 && !alreadyOffered && !declined;
}

export function shouldEnterManualMode(declinedCount: number): boolean {
  return declinedCount >= 2;
}
