import type { Challenge } from '../../../types/scene';
import { useProgressStore } from '../../../store/useProgressStore';
import { scopedStorageKey } from '../../../reviewers/storageScope';
import { firstWordChallenge } from './firstWord';
import { variablesChallenge } from './variables';
import { inputChallenge } from './input';
import { dynamicMemoryChallenge } from './dynamicMemory';
import { vectorsChallenge } from './vectors';
import { recordsChallenge } from './records';
import { textChallenge } from './text';
import { savingChallenge } from './saving';
import { passByReferenceChallenge } from './passByReference';
import { pointerBasicsChallenge } from './pointerBasics';
import { pointerArraysChallenge } from './pointerArrays';

export const DEFAULT_CHALLENGE_ID = 'first-word';
export const ACTIVE_CHALLENGE_KEY = 'codeplay-active-challenge';

export const challengeRegistry: Record<string, Challenge> = {
  [firstWordChallenge.id]: firstWordChallenge,
  [variablesChallenge.id]: variablesChallenge,
  [inputChallenge.id]: inputChallenge,
  [dynamicMemoryChallenge.id]: dynamicMemoryChallenge,
  [vectorsChallenge.id]: vectorsChallenge,
  [recordsChallenge.id]: recordsChallenge,
  [textChallenge.id]: textChallenge,
  [savingChallenge.id]: savingChallenge,
  [passByReferenceChallenge.id]: passByReferenceChallenge,
  [pointerBasicsChallenge.id]: pointerBasicsChallenge,
  [pointerArraysChallenge.id]: pointerArraysChallenge,
};

export const challengesByNumber: Challenge[] = [
  firstWordChallenge,
  variablesChallenge,
  inputChallenge,
  dynamicMemoryChallenge,
  vectorsChallenge,
  recordsChallenge,
  textChallenge,
  savingChallenge,
  passByReferenceChallenge,
  pointerBasicsChallenge,
  pointerArraysChallenge,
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
