import { scopedStorageKey } from '../reviewers/storageScope';

const PREFIX = 'codeplay-coach-history-v2:';
const LIMIT = 10;

export function loadCoachHistory(sessionKey: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(scopedStorageKey(`${PREFIX}${sessionKey}`));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(-LIMIT);
  } catch {
    return [];
  }
}

export function saveCoachHistory(sessionKey: string, messages: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = messages.filter((item) => item.trim().length > 0).slice(-LIMIT);
    window.sessionStorage.setItem(scopedStorageKey(`${PREFIX}${sessionKey}`), JSON.stringify(clean));
  } catch {
    // Session storage may be unavailable in private or embedded contexts.
  }
}

export function appendCoachHistory(messages: string[], message: string): string[] {
  if (!message.trim()) return messages.slice(-LIMIT);
  if (messages.at(-1) === message) return messages.slice(-LIMIT);
  return [...messages, message].slice(-LIMIT);
}
