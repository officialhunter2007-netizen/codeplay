import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LessonProgress } from '../lesson/firstWordLesson';
import { initialStudentCard, type StudentCard } from '../engine/StudentObserver';
import { logEvent } from '../engine/telemetry';
import type { Emotion } from '../types/scene';
import { scopedStorageKey } from '../reviewers/storageScope';

export interface LearningEvent {
  type: string;
  at: string;
  data: Record<string, string | number | boolean>;
}

export interface SavedSession {
  challengeId: string;
  sceneId: string;
  stepIndex: number;
  code: string;
  message?: string;
  emotion?: Emotion;
  model?: {
    tourStep?: number;
    attempts?: number;
    stage?: number;
    nextReady?: boolean;
    history?: Array<{ role: string; text: string }>;
    lastActions?: string[];
    lesson?: LessonProgress;
  };
  updatedAt: string;
}

export interface Completion {
  stars: number;
  completedAt: string;
  output: string;
}

interface ProgressState {
  studentName: string;
  setStudentName: (name: string) => void;
  concepts: string[];
  completions: Record<string, Completion>;
  streak: number;
  lastActiveDay?: string;
  session?: SavedSession;
  sessions: Record<string, SavedSession>;
  theme: 'light' | 'dark';
  sound: boolean;
  teacherVisible: boolean;
  studentCard: StudentCard;
  learningEvents: LearningEvent[];
  updateStudentCard: (card: StudentCard) => void;
  setInterests: (interests: string[]) => void;
  recordLearningEvent: (type: string, data?: Record<string, string | number | boolean>) => void;
  recordActivity: () => void;
  saveSession: (session: Omit<SavedSession, 'updatedAt'>) => void;
  clearSession: () => void;
  completeChallenge: (id: string, hints: number, attempts: number, output: string) => number;
  learnConcept: (id: string) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setSound: (sound: boolean) => void;
  setTeacherVisible: (visible: boolean) => void;
}

const localDay = (date = new Date()) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const normalizeStars = (value: unknown): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(3, Math.max(0, Math.floor(value)));
};

export const getTotalStars = (
  completions: Readonly<Record<string, Completion | undefined>>,
): number => Object.values(completions).reduce((total, completion) => total + normalizeStars(completion?.stars), 0);

export const calculateChallengeProgress = (
  completions: Readonly<Record<string, Completion | undefined>>,
  challengeIds: readonly string[],
) => {
  const total = challengeIds.length;
  const completed = challengeIds.filter((id) => Boolean(completions[id])).length;
  return {
    completed,
    total,
    percentage: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
};

export function migrateProgress(persisted: unknown, version: number): Partial<ProgressState> {
  const state = persisted && typeof persisted === 'object'
    ? persisted as Partial<ProgressState>
    : {};

  return {
    ...state,
    studentName: state.studentName ?? 'صديقي',
    concepts: state.concepts ?? [],
    completions: state.completions ?? {},
    streak: state.streak ?? 0,
    theme: version < 2 ? 'dark' : state.theme ?? 'dark',
    sound: state.sound ?? false,
    teacherVisible: state.teacherVisible ?? true,
    studentCard: { ...initialStudentCard(), ...(state.studentCard ?? {}) },
    learningEvents: state.learningEvents ?? [],
    sessions: state.sessions ?? (state.session ? { [state.session.challengeId]: state.session } : {}),
  };
}

export const useProgressStore = create<ProgressState>()(
  persist(
    (set, get) => ({
      studentName: 'صديقي',
      concepts: [],
      completions: {},
      streak: 0,
      theme: 'dark',
      sound: false,
      teacherVisible: true,
      studentCard: initialStudentCard(),
      learningEvents: [],
      sessions: {},
      setStudentName: (studentName) => set({ studentName }),
      updateStudentCard: (studentCard) => set({ studentCard }),
      setInterests: (interests) => set((state) => ({ studentCard: { ...state.studentCard, interests: interests.slice(0, 2) } })),
      recordLearningEvent: (type, data = {}) => {
        logEvent('learning.event', { type, data });
        set((state) => ({
          learningEvents: [...(state.learningEvents ?? []), { type, data, at: new Date().toISOString() }].slice(-1_000),
        }));
      },
      recordActivity: () => {
        const today = localDay();
        if (get().lastActiveDay === today) return;
        const yesterday = localDay(new Date(Date.now() - 86_400_000));
        set((state) => ({
          lastActiveDay: today,
          streak: state.lastActiveDay === yesterday ? state.streak + 1 : 1,
        }));
      },
      saveSession: (session) => set((state) => {
        const saved = { ...session, updatedAt: new Date().toISOString() };
        return {
          session: saved,
          sessions: { ...(state.sessions ?? {}), [saved.challengeId]: saved },
        };
      }),
      clearSession: () => set({ session: undefined }),
      completeChallenge: (id, hints, attempts, output) => {
        const stars = hints === 0 && attempts <= 2 ? 3 : hints <= 2 ? 2 : 1;
        const previous = (get().completions ?? {})[id];
        const earned = Math.max(normalizeStars(previous?.stars), normalizeStars(stars));
        set((state) => ({
          completions: {
            ...(state.completions ?? {}),
            [id]: {
              stars: earned,
              completedAt: previous?.completedAt ?? new Date().toISOString(),
              output: output.slice(0, 500),
            },
          },
          sessions: Object.fromEntries(Object.entries(state.sessions ?? {}).filter(([challengeId]) => challengeId !== id)),
          session: state.session?.challengeId === id ? undefined : state.session,
        }));
        get().recordActivity();
        return earned;
      },
      learnConcept: (id) => set((state) => ({
        concepts: state.concepts.includes(id) ? state.concepts : [...state.concepts, id],
      })),
      setTheme: (theme) => set({ theme }),
      setSound: (sound) => set({ sound }),
      setTeacherVisible: (teacherVisible) => set({ teacherVisible }),
    }),
    {
      name: scopedStorageKey('codeplay-progress-v1'),
      version: 3,
      migrate: migrateProgress,
      merge: (persisted, currentState) => ({
        ...currentState,
        ...migrateProgress(persisted, 3),
      }),
    },
  ),
);

export const useTotalStars = () => useProgressStore((state) => getTotalStars(state.completions ?? {}));
