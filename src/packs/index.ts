import type { Challenge, ProgrammingLanguage } from '../types/scene';
import { scopedStorageKey } from '../reviewers/storageScope';
import cppCurriculum from './cpp/curriculum/challenges.json';
import {
  challengesByNumber as cppChallenges,
  getActiveChallengeId as getCppChallengeId,
  getChallenge as getCppChallenge,
  setActiveChallenge as setCppChallenge,
} from './cpp/scenes';
import pythonCurriculum from './python/curriculum/challenges.json';
import {
  challengesByNumber as pythonChallenges,
  getActiveChallengeId as getPythonChallengeId,
  getChallenge as getPythonChallenge,
  setActiveChallenge as setPythonChallenge,
} from './python/scenes';

export type WorldId = ProgrammingLanguage;

export interface CurriculumItem {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
  learn: string;
  duration: string;
  icon: string;
}

export interface WorldPack {
  id: WorldId;
  languageLabel: string;
  worldName: string;
  worldTitle: string;
  teacherName: string;
  fileName: string;
  curriculum: CurriculumItem[];
  challenges: Challenge[];
  getActiveChallengeId: () => string;
  getChallenge: (id?: string | null) => Challenge;
  setActiveChallenge: (id: string) => void;
}

const ACTIVE_WORLD_KEY = 'codeplay-active-world';

export const worldPacks: Record<WorldId, WorldPack> = {
  cpp: {
    id: 'cpp',
    languageLabel: 'C++',
    worldName: 'عالم C++',
    worldTitle: 'أساسيات صناعة الأوامر',
    teacherName: 'المعلم عمرو',
    fileName: 'main.cpp',
    curriculum: cppCurriculum,
    challenges: cppChallenges,
    getActiveChallengeId: getCppChallengeId,
    getChallenge: getCppChallenge,
    setActiveChallenge: setCppChallenge,
  },
  python: {
    id: 'python',
    languageLabel: 'Python',
    worldName: 'عالم Python',
    worldTitle: 'خطواتك الأولى مع Python',
    teacherName: 'المعلم عمرو',
    fileName: 'main.py',
    curriculum: pythonCurriculum,
    challenges: pythonChallenges,
    getActiveChallengeId: getPythonChallengeId,
    getChallenge: getPythonChallenge,
    setActiveChallenge: setPythonChallenge,
  },
};

export function getWorldPack(id?: string | null): WorldPack {
  return id === 'python' ? worldPacks.python : worldPacks.cpp;
}

export function getActiveWorldId(): WorldId {
  try {
    const key = scopedStorageKey(ACTIVE_WORLD_KEY);
    const stored = window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
    return stored === 'python' ? 'python' : 'cpp';
  } catch {
    return 'cpp';
  }
}

export function setActiveWorld(id: WorldId): void {
  try {
    window.localStorage.setItem(scopedStorageKey(ACTIVE_WORLD_KEY), id);
    window.sessionStorage.setItem(scopedStorageKey(ACTIVE_WORLD_KEY), id);
  } catch {
    // العالم الافتراضي يبقى صالحاً عند منع التخزين.
  }
}
