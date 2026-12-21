import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const TEACHER_FLAG_NAMES = [
  'TEACHER_V2', 'ARABIC_GUARD', 'LEXER_V2', 'DIAG_JSON', 'MODEL_EXPLAINER',
  'FIX_COMPILE_VERIFY', 'LEVEL_GATE', 'RUNTIME_CLASSIFY', 'PROGRESS_MSG', 'HIDDEN_FIX',
  'MODEL_FIRST', 'MODEL_ONLY',
] as const;
export type TeacherFlagName = typeof TEACHER_FLAG_NAMES[number];
export type FlagRule = 'off' | 'on' | number | { percent: number } | { allow: string[] };
export type FlagFile = Partial<Record<TeacherFlagName, FlagRule>>;

function defaultFlags(): Record<TeacherFlagName, FlagRule> {
  return Object.fromEntries(TEACHER_FLAG_NAMES.map((name) => [name, 'off'])) as Record<TeacherFlagName, FlagRule>;
}

export class FlagsStore {
  private rules = defaultFlags();
  private loadedAt = 0;

  constructor(private readonly file = process.env.CODEPLAY_FLAGS_FILE ?? path.resolve('config/flags.json'), private readonly reloadMs = 10_000) {}

  private reload(now: number): void {
    if (now - this.loadedAt < this.reloadMs) return;
    this.loadedAt = now;
    if (!existsSync(this.file)) return;
    try {
      const value = JSON.parse(readFileSync(this.file, 'utf8')) as FlagFile;
      this.rules = { ...defaultFlags(), ...value };
    } catch {
      // Keep the last known good rules if an editor writes a partial file.
    }
  }

  evaluate(sessionId: string, now = Date.now()): { flags: Record<TeacherFlagName, boolean>; active: TeacherFlagName[] } {
    this.reload(now);
    const flags = {} as Record<TeacherFlagName, boolean>;
    for (const name of TEACHER_FLAG_NAMES) {
      const rule = this.rules[name];
      if (rule === 'on') flags[name] = true;
      else if (typeof rule === 'number') flags[name] = this.percent(sessionId, rule) ;
      else if (rule && typeof rule === 'object' && 'percent' in rule) flags[name] = this.percent(sessionId, rule.percent);
      else if (rule && typeof rule === 'object' && 'allow' in rule) flags[name] = Array.isArray(rule.allow) && rule.allow.includes(sessionId);
      else flags[name] = false;
    }
    return { flags, active: TEACHER_FLAG_NAMES.filter((name) => flags[name]) };
  }

  private percent(sessionId: string, percent: number): boolean {
    const bounded = Math.max(0, Math.min(100, percent));
    const value = Number.parseInt(createHash('sha256').update(sessionId).digest('hex').slice(0, 8), 16) % 100;
    return value < bounded;
  }
}

export const flagsStore = new FlagsStore();
