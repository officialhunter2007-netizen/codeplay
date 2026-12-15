import { scopedStorageKey, TEACHER_MEMORY_STORAGE_PREFIX } from '../reviewers/storageScope';

export interface TeacherNote {
  sceneId: string;
  text: string;
  at: string;
}

export const TEACHER_NOTE_TEXT_LIMIT = 4_000;
export const TEACHER_NOTES_LIMIT = 200;

function memoryKey(challengeId: string): string {
  return scopedStorageKey(`${TEACHER_MEMORY_STORAGE_PREFIX}${challengeId.trim()}`);
}

function normalizeNote(value: unknown): TeacherNote | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.sceneId !== 'string' || typeof candidate.text !== 'string' || typeof candidate.at !== 'string') {
    return null;
  }
  const sceneId = candidate.sceneId.trim();
  const text = candidate.text.trim();
  const at = candidate.at.trim();
  if (!sceneId || !text || !at || text.length > TEACHER_NOTE_TEXT_LIMIT) return null;
  return { sceneId, text, at };
}

/** Keep the persisted representation inert even if it is later copied into markup. */
function serializeNotes(notes: TeacherNote[]): string {
  return JSON.stringify(notes)
    .replace(/&/g, '\\u0026')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function loadTeacherNotes(challengeId: string): TeacherNote[] {
  if (typeof window === 'undefined' || !challengeId.trim()) return [];
  try {
    const raw = window.localStorage.getItem(memoryKey(challengeId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeNote)
      .filter((note): note is TeacherNote => note !== null)
      .slice(-TEACHER_NOTES_LIMIT);
  } catch {
    return [];
  }
}

export function appendTeacherNote(challengeId: string, note: TeacherNote): TeacherNote[] {
  const current = loadTeacherNotes(challengeId);
  const clean = normalizeNote(note);
  if (typeof window === 'undefined' || !clean) return current;
  const last = current.at(-1);
  if (last && last.sceneId === clean.sceneId && last.text === clean.text
    && Math.abs(Date.parse(clean.at) - Date.parse(last.at)) < 5_000) return current;
  const next = [...current, clean].slice(-TEACHER_NOTES_LIMIT);
  try {
    window.localStorage.setItem(memoryKey(challengeId), serializeNotes(next));
  } catch {
    // Storage can be unavailable in private or embedded browsing contexts.
  }
  return next;
}

export function formatTeacherNotes(notes: TeacherNote[]): string[] {
  return notes
    .map(normalizeNote)
    .filter((note): note is TeacherNote => note !== null)
    .slice(-TEACHER_NOTES_LIMIT)
    .map((note) => `[${note.sceneId}] ${note.text}`);
}

export function clearTeacherNotes(challengeId: string): void {
  if (typeof window === 'undefined' || !challengeId.trim()) return;
  const key = memoryKey(challengeId);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore unavailable storage.
  }
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Also remove any legacy session-scoped copy when storage is available.
  }
}
