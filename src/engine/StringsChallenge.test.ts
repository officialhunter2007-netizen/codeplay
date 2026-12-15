import { describe, it } from 'vitest';
import { stringsChallenge } from '../packs/cpp/scenes/strings';
import questions from '../packs/cpp/curriculum/checks/strings.questions.json';
import bugs from '../packs/cpp/curriculum/checks/strings.bugs.json';
import { verifyAdvancedChallenge } from './AdvancedChallengeTestUtils';

describe('التحدي التاسع: النصوص', () => {
  it('يتحقق من الرحلة والبنوك والتحولات والاختبارات المتغيرة', () => {
    verifyAdvancedChallenge(stringsChallenge, questions, bugs, 'ST');
  });
});
