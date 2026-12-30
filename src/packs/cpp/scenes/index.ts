import type { Challenge } from '../../../types/scene';
import { useProgressStore } from '../../../store/useProgressStore';
import { scopedStorageKey } from '../../../reviewers/storageScope';
import { firstWordChallenge } from './firstWord';
import { variablesChallenge } from './variables';
import { inputChallenge } from './input';
import { vectorsChallenge } from './vectors';
import { recordsChallenge } from './records';
import { constructorsChallenge } from './constructors';
import { initListsChallenge } from './initLists';
import { textChallenge } from './text';
import { savingChallenge } from './saving';
import { classesChallenge } from './classes';
import { objectListsChallenge } from './objectLists';

export const DEFAULT_CHALLENGE_ID = 'first-word';
export const ACTIVE_CHALLENGE_KEY = 'codeplay-active-challenge';

export const challengeRegistry: Record<string, Challenge> = {
  [firstWordChallenge.id]: firstWordChallenge,
  [variablesChallenge.id]: variablesChallenge,
  [inputChallenge.id]: inputChallenge,
  [vectorsChallenge.id]: vectorsChallenge,
  [recordsChallenge.id]: recordsChallenge,
  [constructorsChallenge.id]: constructorsChallenge,
  [initListsChallenge.id]: initListsChallenge,
  [textChallenge.id]: textChallenge,
  [savingChallenge.id]: savingChallenge,
  [classesChallenge.id]: classesChallenge,
  [objectListsChallenge.id]: objectListsChallenge,
};

export const challengesByNumber: Challenge[] = [
  firstWordChallenge,
  variablesChallenge,
  inputChallenge,
  vectorsChallenge,
  recordsChallenge,
  constructorsChallenge,
  initListsChallenge,
  textChallenge,
  savingChallenge,
  classesChallenge,
  objectListsChallenge,
].sort((a, b) => a.number - b.number);

export function getChallenge(id?: string | null): Challenge {
  return (id ? challengeRegistry[id] : undefined) ?? firstWordChallenge;
}

export function setActiveChallenge(id: string): void {
  const safeId = getChallenge(id).id;
  try {
    const key = scopedStorageKey(ACTIVE_CHALLENGE_KEY);
    window.sessionStorage.setItem(key, safeId);
    window.localStorage.setItem(key, safeId);
  } catch {
    // التخزين قد يكون غير متاح في وضع التصفح الخاص أو خارج المتصفح.
  }
}

export function getActiveChallengeId(): string {
  const sessionChallenge = useProgressStore.getState().session?.challengeId;
  try {
    const key = scopedStorageKey(ACTIVE_CHALLENGE_KEY);
    const stored = window.localStorage.getItem(key)
      ?? window.sessionStorage.getItem(key);
    return getChallenge(stored ?? sessionChallenge).id;
  } catch {
    return getChallenge(sessionChallenge ?? DEFAULT_CHALLENGE_ID).id;
  }
}
