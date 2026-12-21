import { telemetrySessionId } from '../engine/telemetry';

export const ACTIVE_REVIEWER_KEY = 'codeplay-active-reviewer';
export const TEACHER_MEMORY_STORAGE_PREFIX = 'codeplay-teacher-memory-v1:';

export type ReviewerRole = 'reviewer' | 'admin';

export interface ReviewerUser {
  id: string;
  name: string;
  role: ReviewerRole;
  guest?: boolean;
}

const PROGRESS_KEYS = [
  'codeplay-progress-v1',
  'codeplay-active-challenge',
  'codeplay-welcome-seen',
  'codeplay-map-greeted',
] as const;

const COACH_HISTORY_PREFIX = 'codeplay-coach-history-v2:';

export function activeReviewerId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const id = window.localStorage.getItem(ACTIVE_REVIEWER_KEY);
    return id && /^[A-Za-z0-9_-]{1,40}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Guest/test sessions retain the original keys so local fixtures stay compatible. */
export function scopedStorageKey(base: string, reviewerId = activeReviewerId()): string {
  return reviewerId ? `${base}::${reviewerId}` : base;
}

export function bindActiveReviewer(id: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ACTIVE_REVIEWER_KEY, id);
}

export function clearActiveReviewer(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ACTIVE_REVIEWER_KEY);
}

export function clearMyProgress(): void {
  if (typeof window === 'undefined') return;
  const reviewerId = activeReviewerId();
  if (!reviewerId) return;
  const suffix = `::${reviewerId}`;
  for (const base of PROGRESS_KEYS) {
    const key = scopedStorageKey(base, reviewerId);
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  }
  for (const storage of [window.localStorage, window.sessionStorage]) {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key && ((key.startsWith(COACH_HISTORY_PREFIX) || key.startsWith(TEACHER_MEMORY_STORAGE_PREFIX)) && key.endsWith(suffix))) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  }
}

export async function fetchCurrentUser(): Promise<ReviewerUser | null> {
  try {
    const response = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok) return null;
    const body = await response.json() as { user?: ReviewerUser };
    return body.user && typeof body.user.id === 'string'
      && typeof body.user.name === 'string'
      && (body.user.role === 'reviewer' || body.user.role === 'admin')
      ? body.user
      : null;
  } catch {
    return null;
  }
}

export async function loginReviewer(password: string): Promise<{
  ok: true;
  user: ReviewerUser;
} | {
  ok: false;
  error: string;
}> {
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'x-codeplay-session': telemetrySessionId() },
      body: JSON.stringify({ password }),
    });
    const body = await response.json().catch(() => ({})) as { user?: ReviewerUser; error?: string };
    if (!response.ok || !body.user) return { ok: false, error: body.error ?? 'تعذّر تسجيل الدخول.' };
    return { ok: true, user: body.user };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم.' };
  }
}

export function recordReviewerQuestion(message: string, scene: string): void {
  if (!activeReviewerId() || !message.trim()) return;
  const sessionId = window.sessionStorage.getItem('codeplay-session-id') ?? undefined;
  void fetch('/api/reviewer/question', {
    method: 'POST',
    credentials: 'same-origin',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: message.trim().slice(0, 4_000),
      page: window.location.hash.replace(/^#/, '') || 'home',
      scene,
      sessionId,
    }),
  }).catch(() => undefined);
}

export async function logoutReviewer(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } finally {
    clearActiveReviewer();
  }
}

export async function loginStudent(): Promise<{
  ok: true;
  user: ReviewerUser;
} | {
  ok: false;
  error: string;
}> {
  try {
    const response = await fetch('/api/auth/student', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'x-codeplay-session': telemetrySessionId() },
      body: JSON.stringify({}),
    });
    const body = await response.json().catch(() => ({})) as { user?: ReviewerUser; error?: string };
    if (!response.ok || !body.user) return { ok: false, error: body.error ?? 'تعذّر الدخول كطالب.' };
    return { ok: true, user: body.user };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم.' };
  }
}
