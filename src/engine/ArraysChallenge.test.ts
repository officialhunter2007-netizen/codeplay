import { describe, it } from 'vitest';
import { arraysChallenge } from '../packs/cpp/scenes/arrays';
import questions from '../packs/cpp/curriculum/checks/arrays.questions.json';
import bugs from '../packs/cpp/curriculum/checks/arrays.bugs.json';
import { verifyAdvancedChallenge } from './AdvancedChallengeTestUtils';

describe('التحدي الثامن: المصفوفات', () => {
  it('يتحقق من الرحلة والبنوك والتحولات والاختبارات المتغيرة', () => {
    verifyAdvancedChallenge(arraysChallenge, questions, bugs, 'AR');
  });
});
