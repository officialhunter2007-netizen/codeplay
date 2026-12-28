import type { Challenge, ProgrammingLanguage } from '../types/scene';
import { scopedStorageKey } from '../reviewers/storageScope';
import cppCurriculum from './cpp/curriculum/challenges.json';
import {
  challengesByNumber as cppChallenges,
  getActiveChallengeId as getCppChallengeId,
  getChallenge as getCppChallenge,
  setActiveChallenge as setCppChallenge,
} from './cpp/scenes';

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

export const worldPacks: Record<'cpp', WorldPack> = {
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
};

export function getWorldPack(id?: string | null): WorldPack {
  // دروس Python ستأتي قريباً، فكل معرّف يفتح عالم C++.
  void id;
  return worldPacks.cpp;
}

export function getActiveWorldId(): WorldId {
  return 'cpp';
}

export function setActiveWorld(id: WorldId): void {
  try {
    window.localStorage.setItem(scopedStorageKey(ACTIVE_WORLD_KEY), id);
    window.sessionStorage.setItem(scopedStorageKey(ACTIVE_WORLD_KEY), id);
  } catch {
    // العالم الافتراضي يبقى صالحاً عند منع التخزين.
  }
}
