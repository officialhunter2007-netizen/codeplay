import { beforeEach, describe, expect, it } from 'vitest';
import {
  appendTeacherNote,
  clearTeacherNotes,
  formatTeacherNotes,
  loadTeacherNotes,
} from './teacherMemory';
import {
  bindActiveReviewer,
  clearActiveReviewer,
  clearMyProgress,
  scopedStorageKey,
  TEACHER_MEMORY_STORAGE_PREFIX,
} from '../reviewers/storageScope';

const note = (sceneId: string, text: string, at = '2026-12-13T00:00:00.000Z') => ({ sceneId, text, at });

describe('teacher memory', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    clearActiveReviewer();
  });

  it('keeps every question verbatim in scene order and formats it for the teacher', () => {
    bindActiveReviewer('amr');
    appendTeacherNote('first-word', note('welcome', 'ما معنى cout؟'));
    appendTeacherNote('first-word', note('task-endl', 'لماذا لا تظهر << وendl معاً؟'));

    const notes = loadTeacherNotes('first-word');
    expect(notes).toHaveLength(2);
    expect(notes.map((item) => item.text)).toEqual(['ما معنى cout؟', 'لماذا لا تظهر << وendl معاً؟']);
    expect(formatTeacherNotes(notes)).toEqual([
      '[welcome] ما معنى cout؟',
      '[task-endl] لماذا لا تظهر << وendl معاً؟',
    ]);
    expect(notes[0]?.at).toBe('2026-12-13T00:00:00.000Z');
  });

  it('deduplicates the same question from a double submit within five seconds', () => {
    bindActiveReviewer('amr');
    appendTeacherNote('first-word', note('task-endl', 'نفس السؤال', '2026-12-13T00:00:00.000Z'));
    appendTeacherNote('first-word', note('task-endl', 'نفس السؤال', '2026-12-13T00:00:01.000Z'));
    expect(loadTeacherNotes('first-word')).toHaveLength(1);
    appendTeacherNote('first-word', note('task-endl', 'نفس السؤال', '2026-12-13T00:00:08.000Z'));
    expect(loadTeacherNotes('first-word')).toHaveLength(2);
  });

  it('rejects invalid or oversized notes without destroying existing memory', () => {
    bindActiveReviewer('amr');
    appendTeacherNote('first-word', note('welcome', 'صالح'));
    appendTeacherNote('first-word', note('welcome', ''));
    appendTeacherNote('first-word', note('welcome', 'x'.repeat(4_001)));

    const notes = loadTeacherNotes('first-word');
    expect(notes).toHaveLength(1);
    expect(notes[0]?.text).toBe('صالح');
  });

  it('clears one challenge without erasing another challenge', () => {
    bindActiveReviewer('amr');
    appendTeacherNote('first-word', note('welcome', 'أولاً'));
    appendTeacherNote('try-catch', note('try-catch-project', 'ثانياً'));
    clearTeacherNotes('first-word');

    expect(loadTeacherNotes('first-word')).toEqual([]);
    expect(loadTeacherNotes('try-catch')).toHaveLength(1);
  });

  it('reset progress clears only the active reviewer memory', () => {
    bindActiveReviewer('alham');
    appendTeacherNote('first-word', note('welcome', 'ملاحظتي'));
    const otherKey = `${TEACHER_MEMORY_STORAGE_PREFIX}first-word::azzam`;
    localStorage.setItem(otherKey, JSON.stringify([{ sceneId: 'welcome', text: 'ملاحظة أخرى', at: '2026-12-13T00:00:00.000Z' }]));

    clearMyProgress();

    expect(localStorage.getItem(scopedStorageKey(`${TEACHER_MEMORY_STORAGE_PREFIX}first-word`, 'alham'))).toBeNull();
    expect(localStorage.getItem(otherKey)).not.toBeNull();
  });
});
