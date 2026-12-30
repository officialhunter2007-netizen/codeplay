import type { Challenge } from '../../../types/scene';
import { useProgressStore } from '../../../store/useProgressStore';
import { scopedStorageKey } from '../../../reviewers/storageScope';
import { firstWordChallenge } from './firstWord';
import { variablesChallenge } from './variables';
import { inputChallenge } from './input';
import { mathChallenge } from './math';
import { conditionsChallenge } from './conditions';
import { loopsLesson } from './loopsLesson';
import { functionsLesson } from './functionsLesson';
import { arraysLesson } from './arraysLesson';
import { vectorsChallenge } from './vectors';
import { recordsChallenge } from './records';
import { textChallenge } from './text';
import { savingChallenge } from './saving';
import { passByReferenceChallenge } from './passByReference';
import { pointerBasicsChallenge } from './pointerBasics';
import { pointerArraysChallenge } from './pointerArrays';
import { dynamicMemoryChallenge } from './dynamicMemory';
import { classesChallenge } from './classes';
import { objectListsChallenge } from './objectLists';
import { constructorsChallenge } from './constructors';
import { initListsChallenge } from './initLists';
import { enumStatesChallenge } from './enumStates';
import { staticMembersChallenge } from './staticMembers';
import { copyConstructorChallenge } from './copyConstructor';
import { constObjectsChallenge } from './constObjects';
import { constMembersChallenge } from './constMembers';

export const DEFAULT_CHALLENGE_ID = 'first-word';
export const ACTIVE_CHALLENGE_KEY = 'codeplay-active-challenge';

export const challengeRegistry: Record<string, Challenge> = {
  [staticMembersChallenge.id]: staticMembersChallenge,
  [firstWordChallenge.id]: firstWordChallenge,
  [variablesChallenge.id]: variablesChallenge,
  [inputChallenge.id]: inputChallenge,
  [mathChallenge.id]: mathChallenge,
  [conditionsChallenge.id]: conditionsChallenge,
  [loopsLesson.id]: loopsLesson,
  [functionsLesson.id]: functionsLesson,
  [arraysLesson.id]: arraysLesson,
  [vectorsChallenge.id]: vectorsChallenge,
  [recordsChallenge.id]: recordsChallenge,
  [textChallenge.id]: textChallenge,
  [savingChallenge.id]: savingChallenge,
  [passByReferenceChallenge.id]: passByReferenceChallenge,
  [pointerBasicsChallenge.id]: pointerBasicsChallenge,
  [pointerArraysChallenge.id]: pointerArraysChallenge,
  [dynamicMemoryChallenge.id]: dynamicMemoryChallenge,
  [classesChallenge.id]: classesChallenge,
  [objectListsChallenge.id]: objectListsChallenge,
  [constructorsChallenge.id]: constructorsChallenge,
  [initListsChallenge.id]: initListsChallenge,
  [enumStatesChallenge.id]: enumStatesChallenge,
  [copyConstructorChallenge.id]: copyConstructorChallenge,
  [constObjectsChallenge.id]: constObjectsChallenge,
  [constMembersChallenge.id]: constMembersChallenge,
};

export const challengesByNumber: Challenge[] = [
  staticMembersChallenge,
  firstWordChallenge,
  variablesChallenge,
  inputChallenge,
  mathChallenge,
  conditionsChallenge,
  loopsLesson,
  functionsLesson,
  arraysLesson,
  vectorsChallenge,
  recordsChallenge,
  textChallenge,
  savingChallenge,
  passByReferenceChallenge,
  pointerBasicsChallenge,
  pointerArraysChallenge,
  dynamicMemoryChallenge,
  classesChallenge,
  objectListsChallenge,
  constructorsChallenge,
  initListsChallenge,
  enumStatesChallenge,
  copyConstructorChallenge,
  constObjectsChallenge,
  constMembersChallenge,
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
