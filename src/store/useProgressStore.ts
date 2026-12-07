import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { initialStudentCard, type StudentCard } from '../engine/StudentObserver';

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
  updatedAt: string;
}

interface Completion {
  stars: number;
  completedAt: string;
  output: string;
}

interface ProgressState {
  studentName: string;
  concepts: string[];
  completions: Record<string, Completion>;
  streak: number;
  lastActiveDay?: string;
  session?: SavedSession;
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
      updateStudentCard: (studentCard) => set({ studentCard }),
      setInterests: (interests) => set((state) => ({ studentCard: { ...state.studentCard, interests: interests.slice(0, 2) } })),
      recordLearningEvent: (type, data = {}) => set((state) => ({
        learningEvents: [...state.learningEvents, { type, data, at: new Date().toISOString() }].slice(-150),
      })),
      recordActivity: () => {
        const today = localDay();
        if (get().lastActiveDay === today) return;
        const yesterday = localDay(new Date(Date.now() - 86_400_000));
        set((state) => ({
          lastActiveDay: today,
          streak: state.lastActiveDay === yesterday ? state.streak + 1 : 1,
        }));
      },
      saveSession: (session) => set({
        session: { ...session, updatedAt: new Date().toISOString() },
      }),
      clearSession: () => set({ session: undefined }),
      completeChallenge: (id, hints, attempts, output) => {
        const stars = hints === 0 && attempts <= 2 ? 3 : hints <= 2 ? 2 : 1;
        const previous = get().completions[id];
        const earned = Math.max(previous?.stars ?? 0, stars);
        set((state) => ({
          completions: {
            ...state.completions,
            [id]: {
              stars: earned,
              completedAt: previous?.completedAt ?? new Date().toISOString(),
              output: output.slice(0, 500),
            },
          },
          session: undefined,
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
      name: 'codeplay-progress-v1',
      version: 2,
      migrate: (persisted, version) => {
        const state = persisted as Partial<ProgressState>;
        return version < 2 ? { ...state, theme: 'dark' } : state;
      },
    },
  ),
);

export const useTotalStars = () => useProgressStore((state) =>
  Object.values(state.completions).reduce((total, item) => total + item.stars, 0),
);
