import { describe, it } from 'vitest';
import { loopsChallenge } from '../packs/cpp/scenes/loops';
import questions from '../packs/cpp/curriculum/checks/loops.questions.json';
import bugs from '../packs/cpp/curriculum/checks/loops.bugs.json';
import { verifyAdvancedChallenge } from './AdvancedChallengeTestUtils';

describe('التحدي السادس: التكرار', () => {
  it('يتحقق من الرحلة والبنوك والتحولات والاختبارات المتغيرة', () => {
    verifyAdvancedChallenge(loopsChallenge, questions, bugs, 'LP');
  });
});
