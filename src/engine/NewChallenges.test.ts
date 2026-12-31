import { beforeEach, describe, expect, it } from 'vitest';
import type { Challenge, CheckCondition, Scene } from '../types/scene';
import { firstWordChallenge } from '../packs/cpp/scenes/firstWord';
import { variablesChallenge } from '../packs/cpp/scenes/variables';
import { inputChallenge } from '../packs/cpp/scenes/input';
import { mathChallenge } from '../packs/cpp/scenes/math';
import { conditionsChallenge } from '../packs/cpp/scenes/conditions';
import { loopsChallenge } from '../packs/cpp/scenes/loops';
import { functionsChallenge } from '../packs/cpp/scenes/functions';
import { arraysChallenge } from '../packs/cpp/scenes/arrays';
import { stringsChallenge } from '../packs/cpp/scenes/strings';
import { charsChallenge } from '../packs/cpp/scenes/chars';
import { tryCatchChallenge } from '../packs/cpp/scenes/tryCatch';
import { shapeFunctionsChallenge } from '../packs/cpp/scenes/shapeFunctions';
import { referencesChallenge } from '../packs/cpp/scenes/references';
import { pointersChallenge } from '../packs/cpp/scenes/pointers';
import firstWordQuestions from '../packs/cpp/curriculum/checks/questions.json';
import firstWordBugs from '../packs/cpp/curriculum/checks/bugs.json';
import variablesQuestions from '../packs/cpp/curriculum/checks/variables.questions.json';
import variablesBugs from '../packs/cpp/curriculum/checks/variables.bugs.json';
import inputQuestions from '../packs/cpp/curriculum/checks/input.questions.json';
import inputBugs from '../packs/cpp/curriculum/checks/input.bugs.json';
import mathQuestions from '../packs/cpp/curriculum/checks/math.questions.json';
import mathBugs from '../packs/cpp/curriculum/checks/math.bugs.json';
import conditionsQuestions from '../packs/cpp/curriculum/checks/conditions.questions.json';
import conditionsBugs from '../packs/cpp/curriculum/checks/conditions.bugs.json';
import loopsQuestions from '../packs/cpp/curriculum/checks/loops.questions.json';
import loopsBugs from '../packs/cpp/curriculum/checks/loops.bugs.json';
import functionsQuestions from '../packs/cpp/curriculum/checks/functions.questions.json';
import functionsBugs from '../packs/cpp/curriculum/checks/functions.bugs.json';
import arraysQuestions from '../packs/cpp/curriculum/checks/arrays.questions.json';
import arraysBugs from '../packs/cpp/curriculum/checks/arrays.bugs.json';
import stringsQuestions from '../packs/cpp/curriculum/checks/strings.questions.json';
import stringsBugs from '../packs/cpp/curriculum/checks/strings.bugs.json';
import charsQuestions from '../packs/cpp/curriculum/checks/chars.questions.json';
import charsBugs from '../packs/cpp/curriculum/checks/chars.bugs.json';
import tryCatchQuestions from '../packs/cpp/curriculum/checks/tryCatch.questions.json';
import tryCatchBugs from '../packs/cpp/curriculum/checks/tryCatch.bugs.json';
import shapeFunctionsQuestions from '../packs/cpp/curriculum/checks/shapeFunctions.questions.json';
import shapeFunctionsBugs from '../packs/cpp/curriculum/checks/shapeFunctions.bugs.json';
import referencesQuestions from '../packs/cpp/curriculum/checks/references.questions.json';
import referencesBugs from '../packs/cpp/curriculum/checks/references.bugs.json';
import pointersQuestions from '../packs/cpp/curriculum/checks/pointers.questions.json';
import pointersBugs from '../packs/cpp/curriculum/checks/pointers.bugs.json';
import curriculum from '../packs/cpp/curriculum/challenges.json';
import { bugBanks, questionBanks } from '../packs/cpp/curriculum/checks';
import { useProgressStore } from '../store/useProgressStore';
import {
  ACTIVE_CHALLENGE_KEY,
  challengeRegistry,
  challengesByNumber,
  getActiveChallengeId,
  getChallenge,
  setActiveChallenge,
} from '../packs/cpp/scenes';

interface QuestionOption {
  id: string;
  correct?: boolean;
  misconception_id?: string;
  explanation?: string;
}

interface BankQuestion {
  id: string;
  options: QuestionOption[];
}

interface BankBug {
  id: string;
  trick?: boolean;
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  hints: string[];
}

interface ChallengeCase {
  id: string;
  challenge: Challenge;
  questions: BankQuestion[];
  bugs: BankBug[];
}

const challengeCases: ChallengeCase[] = [
  {
    id: 'first-word',
    challenge: firstWordChallenge,
    questions: firstWordQuestions as unknown as BankQuestion[],
    bugs: firstWordBugs as unknown as BankBug[],
  },
  {
    id: 'variables',
    challenge: variablesChallenge,
    questions: variablesQuestions as unknown as BankQuestion[],
    bugs: variablesBugs as unknown as BankBug[],
  },
  {
    id: 'input',
    challenge: inputChallenge,
    questions: inputQuestions as unknown as BankQuestion[],
    bugs: inputBugs as unknown as BankBug[],
  },
  {
    id: 'math',
    challenge: mathChallenge,
    questions: mathQuestions as unknown as BankQuestion[],
    bugs: mathBugs as unknown as BankBug[],
  },
  {
    id: 'conditions',
    challenge: conditionsChallenge,
    questions: conditionsQuestions as unknown as BankQuestion[],
    bugs: conditionsBugs as unknown as BankBug[],
  },
  {
    id: 'loops',
    challenge: loopsChallenge,
    questions: loopsQuestions as unknown as BankQuestion[],
    bugs: loopsBugs as unknown as BankBug[],
  },
  {
    id: 'functions',
    challenge: functionsChallenge,
    questions: functionsQuestions as unknown as BankQuestion[],
    bugs: functionsBugs as unknown as BankBug[],
  },
  {
    id: 'arrays',
    challenge: arraysChallenge,
    questions: arraysQuestions as unknown as BankQuestion[],
    bugs: arraysBugs as unknown as BankBug[],
  },
  {
    id: 'strings',
    challenge: stringsChallenge,
    questions: stringsQuestions as unknown as BankQuestion[],
    bugs: stringsBugs as unknown as BankBug[],
  },
  {
    id: 'chars',
    challenge: charsChallenge,
    questions: charsQuestions as unknown as BankQuestion[],
    bugs: charsBugs as unknown as BankBug[],
  },
  {
    id: 'try-catch',
    challenge: tryCatchChallenge,
    questions: tryCatchQuestions as unknown as BankQuestion[],
    bugs: tryCatchBugs as unknown as BankBug[],
  },
  {
    id: 'shape-functions',
    challenge: shapeFunctionsChallenge,
    questions: shapeFunctionsQuestions as unknown as BankQuestion[],
    bugs: shapeFunctionsBugs as unknown as BankBug[],
  },
  {
    id: 'references',
    challenge: referencesChallenge,
    questions: referencesQuestions as unknown as BankQuestion[],
    bugs: referencesBugs as unknown as BankBug[],
  },
  {
    id: 'pointers',
    challenge: pointersChallenge,
    questions: pointersQuestions as unknown as BankQuestion[],
    bugs: pointersBugs as unknown as BankBug[],
  },
];

const targetKeys = new Set(['next', 'on_success', 'on_fail', 'scene_id', 'on_level_change']);
const targetContainers = new Set(['on_wrong_output', 'on_error', 'on_level_change', 'branch_by_level']);
const ignoredDynamicTargets = new Set(['unknown']);

interface SceneTarget {
  key: string;
  target: string;
  path: string;
}

function collectSceneTargets(value: unknown, path = 'scenes', targets: SceneTarget[] = []): SceneTarget[] {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectSceneTargets(item, `${path}[${index}]`, targets));
    return targets;
  }
  if (!value || typeof value !== 'object') return targets;

  for (const [key, child] of Object.entries(value)) {
    const childPath = `${path}.${key}`;
    if (targetKeys.has(key) && typeof child === 'string' && !ignoredDynamicTargets.has(child)) {
      targets.push({ key, target: child, path: childPath });
    }
    if (targetContainers.has(key)) {
      const leafTargets: string[] = [];
      const collectStrings = (entry: unknown) => {
        if (typeof entry === 'string') leafTargets.push(entry);
        else if (entry && typeof entry === 'object') Object.values(entry).forEach(collectStrings);
      };
      collectStrings(child);
      leafTargets.filter((target) => !ignoredDynamicTargets.has(target))
        .forEach((target, index) => targets.push({ key, target, path: `${childPath}.${index}` }));
    }
    collectSceneTargets(child, childPath, targets);
  }
  return targets;
}

function flattenConditions(condition: CheckCondition): CheckCondition[] {
  if (condition.type === 'all' || condition.type === 'any') {
    return [condition, ...condition.conditions.flatMap(flattenConditions)];
  }
  if (condition.type === 'not') return [condition, ...flattenConditions(condition.condition)];
  return [condition];
}

function sceneConditions(scene: Scene): CheckCondition[] {
  return scene.steps.flatMap((step) => {
    if ('give_task' in step) return flattenConditions(step.give_task.check);
    if ('wait_for' in step && step.wait_for.check) return flattenConditions(step.wait_for.check);
    return [];
  });
}

describe('new challenge registry', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('registers every new challenge in numeric order and resolves it by id', () => {
    const registeredNumbers = challengesByNumber.map((challenge) => challenge.number);
    expect(registeredNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    expect(challengeCases.map((entry) => entry.id)).toEqual([
      'first-word', 'variables', 'input', 'math', 'conditions', 'loops', 'functions', 'arrays', 'strings', 'chars',
      'try-catch', 'shape-functions', 'references', 'pointers',
    ]);
    expect(curriculum).toHaveLength(19);
    curriculum.forEach((item, index) => {
      const challenge = challengesByNumber[index];
      expect(item.id).toBe(challenge.id);
      expect(item.number).toBe(challenge.number);
      expect(item.title).toBe(challenge.title);
      expect(item.shortTitle).toBe(challenge.shortTitle);
    });

    for (const { id, challenge, questions, bugs } of challengeCases) {
      expect(challenge.id).toBe(id);
      expect(challengesByNumber[challenge.number - 1]).toBe(challenge);
      expect(challengeRegistry[id]).toBe(challenge);
      expect(challengesByNumber).toContain(challenge);
      expect(getChallenge(id)).toBe(challenge);
      expect((questionBanks[id] as BankQuestion[]).map((question) => question.id))
        .toEqual(questions.map((question) => question.id));
      expect((bugBanks[id] as BankBug[]).map((bug) => bug.id)).toEqual(bugs.map((bug) => bug.id));
    }
  });

  it('stores and restores the active challenge with the public storage key', () => {
    expect(ACTIVE_CHALLENGE_KEY).toBe('codeplay-active-challenge');
    for (const { id, challenge } of challengeCases) {
      setActiveChallenge(id);
      expect(window.sessionStorage.getItem(ACTIVE_CHALLENGE_KEY)).toBe(id);
      expect(getActiveChallengeId()).toBe(challenge.id);
    }
  });

  it('prefers an explicit selection over a stale resumable session and falls back to the session', () => {
    setActiveChallenge('loops');
    useProgressStore.getState().saveSession({ challengeId: 'variables', sceneId: 'welcome', stepIndex: 0, code: '' });
    expect(getActiveChallengeId()).toBe('loops');

    window.localStorage.removeItem(ACTIVE_CHALLENGE_KEY);
    window.sessionStorage.removeItem(ACTIVE_CHALLENGE_KEY);
    expect(getActiveChallengeId()).toBe('variables');
    useProgressStore.getState().clearSession();
  });
});

describe.each(challengeCases)('$id challenge contract', ({ id, challenge, questions, bugs }) => {
  it('has structurally valid starter code and starts at welcome', () => {
    expect(challenge.starterCode).toMatch(/#include\s*<iostream>/);
    expect(challenge.starterCode).toMatch(/\bint\s+main\s*\(\s*\)\s*\{/);
    expect(challenge.starterCode).toMatch(/\breturn\s+0\s*;/);
    expect(challenge.scenes.length).toBeGreaterThanOrEqual(8);
    expect(challenge.scenes[0]?.id).toBe('welcome');
  });

  it('has unique scene ids and a completion step', () => {
    const sceneIds = challenge.scenes.map((scene) => scene.id);
    expect(new Set(sceneIds).size).toBe(sceneIds.length);
    expect(
      challenge.scenes.some((scene) => scene.steps.some((step) => 'complete_challenge' in step && step.complete_challenge)),
    ).toBe(true);
  });

  it('points every next, on_success and on_fail transition at a real scene', () => {
    const sceneIds = new Set(challenge.scenes.map((scene) => scene.id));
    const targets = collectSceneTargets(challenge.scenes);
    expect(targets.length).toBeGreaterThan(0);
    for (const { key, target, path } of targets) {
      expect(sceneIds.has(target), `${challenge.id}: ${path} (${key}) -> ${target}`).toBe(true);
    }
  });

  it('references only questions and bugs from its own learning banks', () => {
    const questionIds = new Set(questions.map((question) => question.id));
    const bugIds = new Set(bugs.map((bug) => bug.id));
    let questionReferences = 0;
    let bugReferences = 0;

    for (const scene of challenge.scenes) {
      for (const step of scene.steps) {
        if ('quick_check' in step) {
          questionReferences += 1;
          if (step.quick_check.question_id !== 'adaptive') {
            expect(questionIds.has(step.quick_check.question_id), `${challenge.id}/${scene.id}: ${step.quick_check.question_id}`).toBe(true);
          }
        }
        if ('start_bug_hunt' in step) {
          bugReferences += 1;
          expect(bugIds.has(step.start_bug_hunt.bug_id), `${challenge.id}/${scene.id}: ${step.start_bug_hunt.bug_id}`).toBe(true);
        }
      }
    }

    expect(questionReferences).toBeGreaterThan(0);
    // تصميم درس الإدخال لا يتضمن جولة «ابحث عن الخطأ» داخل المشاهد.
    if (id !== 'input' && id !== 'math') expect(bugReferences).toBeGreaterThan(0);
  });

  it('gives every question one correct answer and explains every wrong answer', () => {
    expect(questions.length).toBeGreaterThan(0);
    expect(new Set(questions.map((question) => question.id)).size).toBe(questions.length);

    for (const question of questions) {
      // Tap-line questions use their own line-selection card and carry no options.
      if (question.options.length === 0) continue;
      expect(question.options.filter((option) => option.correct === true), question.id).toHaveLength(1);
      for (const option of question.options.filter((item) => item.correct !== true)) {
        expect(option.misconception_id?.trim(), `${question.id}/${option.id}: misconception`).toBeTruthy();
        expect(option.explanation?.trim(), `${question.id}/${option.id}: explanation`).toBeTruthy();
      }
    }
  });

  it('gives every bug four hints and a fixed answer, with identical code allowed only for tricks', () => {
    expect(bugs.length).toBeGreaterThan(0);
    expect(new Set(bugs.map((bug) => bug.id)).size).toBe(bugs.length);

    for (const bug of bugs) {
      expect(bug.hints, bug.id).toHaveLength(4);
      expect(bug.hints.every((hint) => hint.trim().length > 0), bug.id).toBe(true);
      if (!bug.trick) expect(bug.fixedCode, bug.id).not.toBe(bug.buggyCode);
      expect(bug.expectedOutput.trim().length, bug.id).toBeGreaterThan(0);
    }
  });

  it('validates the final project with structural or varied behavioral checks', () => {
    if (id === 'first-word') {
      const finale = challenge.scenes.find((scene) => scene.id === 'finale');
      expect(finale, 'first-word: finale').toBeDefined();
      expect(finale!.steps.some((step) => 'reference_output' in step && step.reference_output.code === '{{triangle_solution}}')).toBe(true);
      expect(finale!.steps.some((step) => 'show_target' in step || 'diff_output' in step)).toBe(false);
      expect(sceneConditions(finale!).some((condition) => condition.type === 'output_equals_trim_end' || condition.type === 'output_equals'))
        .toBe(true);
      return;
    }
    const projects = challenge.scenes.filter((scene) => /مشروع/.test(`${scene.title ?? ''} ${scene.goal ?? ''}`));
    const finalProject = projects.at(-1);
    expect(finalProject, `${challenge.id}: final project scene`).toBeDefined();
    if (!finalProject) return;

    const conditions = sceneConditions(finalProject);
    if (id === 'variables') {
      // المتغيرات تسبق تعلم cin، لذلك يتحقق المشروع من التصريحات والطباعة عبر المتغيرات
      // بدلاً من إدخال شكلي لا يغيّر الناتج.
      expect(conditions.filter((condition) => condition.type === 'code_matches_regex').length).toBeGreaterThanOrEqual(4);
      expect(conditions.some((condition) => condition.type === 'output_equals_trim_end')).toBe(true);
      return;
    }

    const behavioralChecks = conditions.filter(
      (condition) => condition.type === 'behaves_like' || condition.type === 'custom_tests' || condition.type === 'mutate_and_run',
    );
    expect(behavioralChecks.length, `${challenge.id}/${finalProject.id}: behaves_like, custom_tests or mutate_and_run`).toBeGreaterThan(0);

    for (const condition of behavioralChecks) {
      expect(condition.tests.length, `${challenge.id}/${finalProject.id}: test count`).toBeGreaterThanOrEqual(2);
      expect(new Set(condition.tests.map((test) => test.input)).size, `${challenge.id}/${finalProject.id}: distinct inputs`).toBeGreaterThan(1);
      expect(condition.tests.some((test) => test.hidden), `${challenge.id}/${finalProject.id}: hidden test`).toBe(true);

      if (condition.type === 'custom_tests') {
        expect(new Set(condition.tests.map((test) => test.expected)).size, `${challenge.id}/${finalProject.id}: distinct outputs`).toBeGreaterThan(1);
        for (const test of condition.tests) {
          expect(test.expected.trim(), `${challenge.id}/${finalProject.id}: expected output`).toBeTruthy();
        }
      } else {
        expect(condition.referenceCode).toMatch(/#include\s*<iostream>/);
        expect(condition.referenceCode).toMatch(/\bint\s+main\s*\(\s*\)\s*\{/);
      }
    }
  });
});
