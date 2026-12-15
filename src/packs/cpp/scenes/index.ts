import type { Challenge } from '../../../types/scene';
import { useProgressStore } from '../../../store/useProgressStore';
import { scopedStorageKey } from '../../../reviewers/storageScope';
import { firstWordChallenge } from './firstWord';
import { variablesChallenge } from './variables';
import { inputChallenge } from './input';
import { mathChallenge } from './math';
import { conditionsChallenge } from './conditions';
import { loopsChallenge } from './loops';
import { functionsChallenge } from './functions';
import { arraysChallenge } from './arrays';
import { stringsChallenge } from './strings';
import { charsChallenge } from './chars';
import { randomChallenge } from './random';
import { logicChallenge } from './logic';
import { switchChallenge } from './switch';
import { structsChallenge } from './structs';
import { filesChallenge } from './files';
import { tryCatchChallenge } from './tryCatch';
import { shapeFunctionsChallenge } from './shapeFunctions';
import { referencesChallenge } from './references';
import { pointersChallenge } from './pointers';

export const DEFAULT_CHALLENGE_ID = 'first-word';
export const ACTIVE_CHALLENGE_KEY = 'codeplay-active-challenge';

export const challengeRegistry: Record<string, Challenge> = {
  [firstWordChallenge.id]: firstWordChallenge,
  [variablesChallenge.id]: variablesChallenge,
  [inputChallenge.id]: inputChallenge,
  [mathChallenge.id]: mathChallenge,
  [conditionsChallenge.id]: conditionsChallenge,
  [loopsChallenge.id]: loopsChallenge,
  [functionsChallenge.id]: functionsChallenge,
  [arraysChallenge.id]: arraysChallenge,
  [stringsChallenge.id]: stringsChallenge,
  [charsChallenge.id]: charsChallenge,
  [randomChallenge.id]: randomChallenge,
  [logicChallenge.id]: logicChallenge,
  [switchChallenge.id]: switchChallenge,
  [structsChallenge.id]: structsChallenge,
  [filesChallenge.id]: filesChallenge,
  [tryCatchChallenge.id]: tryCatchChallenge,
  [shapeFunctionsChallenge.id]: shapeFunctionsChallenge,
  [referencesChallenge.id]: referencesChallenge,
  [pointersChallenge.id]: pointersChallenge,
};

export const challengesByNumber: Challenge[] = [
  firstWordChallenge,
  variablesChallenge,
  inputChallenge,
  mathChallenge,
  conditionsChallenge,
  loopsChallenge,
  functionsChallenge,
  arraysChallenge,
  stringsChallenge,
  charsChallenge,
  randomChallenge,
  logicChallenge,
  switchChallenge,
  structsChallenge,
  filesChallenge,
  tryCatchChallenge,
  shapeFunctionsChallenge,
  referencesChallenge,
  pointersChallenge,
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
