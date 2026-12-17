import { expect, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test';
import type { Challenge, CheckCondition } from '../src/types/scene';
import { randomChallenge } from '../src/packs/cpp/scenes/random';
import { logicChallenge } from '../src/packs/cpp/scenes/logic';
import { switchChallenge } from '../src/packs/cpp/scenes/switch';
import { structsChallenge } from '../src/packs/cpp/scenes/structs';
import { filesChallenge } from '../src/packs/cpp/scenes/files';
import { applyCodeReplacements } from '../src/engine/checks';
import { evaluateCodeStructure } from '../src/engine/CodeStructure';
import { questionBanks, bugBanks } from '../src/packs/cpp/curriculum/checks';
import { challengesByNumber } from '../src/packs/cpp/scenes/index';

interface MutationTest {
  input: string;
  hidden?: boolean;
  replacements?: Array<{ from: string; to: string }>;
  randomValues?: number[];
  timeValue?: number;
  initialFiles?: Record<string, string>;
  expectedFiles?: Record<string, string>;
  runs?: Array<{ input: string; expectedFiles?: Record<string, string>; hidden?: boolean }>;
}
interface MutationCondition {
  type: 'mutate_and_run';
  referenceCode: string;
  tests: MutationTest[];
}
interface StructureCondition {
  type: 'code_structure';
  rule: Parameters<typeof evaluateCodeStructure>[0]['rule'];
  name?: string;
  minimum?: number;
  beforeMain?: boolean;
  parameters?: number;
  returnsValue?: boolean;
}
interface TaskEntry {
  sceneId: string;
  mutation: MutationCondition;
  structures: StructureCondition[];
}
interface BugEntry {
  id: string;
  failure: 'compile' | 'wrong_output';
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  stdin?: string;
  trick?: boolean;
  allowTimeout?: boolean;
}
interface QuestionEntry {
  id: string;
  type: string;
  code?: string;
  expectedOutput?: string;
  stdin?: string;
}

const challenges = [randomChallenge, logicChallenge, switchChallenge, structsChallenge, filesChallenge];

function collect(condition: CheckCondition, mutations: MutationCondition[], structures: StructureCondition[]): void {
  if (condition.type === 'mutate_and_run') mutations.push(condition as unknown as MutationCondition);
  if (condition.type === 'code_structure') structures.push(condition as unknown as StructureCondition);
  if (condition.type === 'all' || condition.type === 'any') condition.conditions.forEach((child) => collect(child, mutations, structures));
  if (condition.type === 'not') collect(condition.condition, mutations, structures);
}

function tasks(challenge: Challenge): TaskEntry[] {
  const entries: TaskEntry[] = [];
  for (const scene of challenge.scenes) {
    for (const step of scene.steps) {
      if (!('give_task' in step)) continue;
      const mutations: MutationCondition[] = [];
      const structures: StructureCondition[] = [];
      collect(step.give_task.check, mutations, structures);
      for (const mutation of mutations) entries.push({ sceneId: scene.id, mutation, structures });
    }
  }
  return entries;
}

async function postWithRetry(request: APIRequestContext, url: string, data: unknown): Promise<APIResponse> {
  let response: APIResponse | undefined;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    response = await request.post(url, { data });
    if (response.status() !== 429) return response;
    const retryAfter = Number(response.headers()['retry-after'] ?? response.headers()['x-ratelimit-reset']);
    const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 + 250 : Math.min(1000 * (attempt + 1), 3000);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  return response!;
}

async function execute(request: APIRequestContext, code: string, testCase: MutationTest): Promise<APIResponse> {
  const hasSupport = testCase.randomValues !== undefined || testCase.timeValue !== undefined
    || testCase.initialFiles !== undefined || testCase.runs !== undefined || testCase.expectedFiles !== undefined;
  if (hasSupport) {
    return postWithRetry(request, '/api/sandbox/execute', { code, stdin: testCase.input, testSupport: testCase });
  }
  return postWithRetry(request, '/api/execute', { code, stdin: testCase.input });
}

for (const challenge of challenges) {
  test(`@piston ${challenge.id}: all reference tasks, structures and mutations execute`, async ({ request }) => {
    test.setTimeout(300_000);
    const entries = tasks(challenge);
    expect(entries.length).toBeGreaterThanOrEqual(6);
    for (const entry of entries) {
      for (const condition of entry.structures) {
        expect(evaluateCodeStructure(condition, entry.mutation.referenceCode), `${challenge.id}/${entry.sceneId}/${condition.rule}`).toBe(true);
      }
      const outputs: string[] = [];
      for (const testCase of entry.mutation.tests) {
        const reference = applyCodeReplacements(entry.mutation.referenceCode, testCase.replacements ?? []);
        expect(reference, `${challenge.id}/${entry.sceneId}: replacement anchor`).not.toBeNull();
        const response = await execute(request, reference ?? '', testCase);
        expect(response.ok(), `${challenge.id}/${entry.sceneId}: HTTP ${response.status()}`).toBe(true);
        const result = await response.json() as { ok: boolean; stdout: string; fullStdout?: string; compileOutput: string; error?: string; files?: Record<string, string> };
        expect(result.ok, `${challenge.id}/${entry.sceneId}: ${result.compileOutput || result.error}`).toBe(true);
        outputs.push(`${result.fullStdout ?? result.stdout}\n${JSON.stringify(result.files ?? {})}`);
        const expectedFiles = testCase.expectedFiles ?? testCase.runs?.at(-1)?.expectedFiles;
        for (const [name, content] of Object.entries(expectedFiles ?? {})) {
          expect(result.files?.[name], `${challenge.id}/${entry.sceneId}: file ${name}`).toBe(content);
        }
      }
      expect(new Set(outputs.map((output) => output.trimEnd())).size, `${challenge.id}/${entry.sceneId}: varied behavior`).toBeGreaterThan(1);
    }
  });

  test(`@piston ${challenge.id}: quick outputs and every bug bank pair`, async ({ request }) => {
    test.setTimeout(240_000);
    const questions = (questionBanks[challenge.id] ?? []) as unknown as QuestionEntry[];
    const outputQuestions = questions.filter((item) => item.type === 'output' && item.code);
    expect(outputQuestions.length, `${challenge.id}: quick output bank must not be empty`).toBeGreaterThan(0);
    for (const question of outputQuestions) {
      const response = await postWithRetry(request, '/api/execute', { code: question.code, stdin: question.stdin ?? '' });
      const result = await response.json() as { ok: boolean; stdout: string; compileOutput: string };
      expect(result.ok, `${question.id}: ${result.compileOutput}`).toBe(true);
      expect(result.stdout.trimEnd(), question.id).toBe((question.expectedOutput ?? '').trimEnd());
    }
    const bugs = (bugBanks[challenge.id] ?? []) as unknown as BugEntry[];
    expect(bugs).toHaveLength(6);
    for (const bug of bugs) {
      const broken = await postWithRetry(request, '/api/execute', { code: bug.buggyCode, stdin: bug.stdin ?? '' });
      expect(broken.ok(), `${bug.id}: transport/rate-limit response`).toBe(true);
      const brokenResult = await broken.json() as { ok: boolean; stdout: string; compileOutput: string; timedOut?: boolean; outputTruncated?: boolean; exitCode?: number | null };
      if (bug.trick) {
        expect(brokenResult.ok, `${bug.id} trick must be healthy`).toBe(true);
        expect(brokenResult.stdout.trimEnd()).toBe(bug.expectedOutput.trimEnd());
      } else if (bug.allowTimeout) {
        expect(brokenResult.ok, `${bug.id}: loop must stop, not succeed`).toBe(false);
        expect(Boolean(brokenResult.timedOut || brokenResult.outputTruncated), `${bug.id}: loop must stop by timeout or output cap`).toBe(true);
      } else if (bug.failure === 'compile') {
        expect(brokenResult.ok, `${bug.id}: compile must fail`).toBe(false);
        expect(brokenResult.compileOutput, `${bug.id}: must expose a real compiler error`).toMatch(/error|fatal|expected|not declared|undeclared|error:/i);
      } else {
        expect(brokenResult.ok, `${bug.id}: wrong_output must run, not fail compilation`).toBe(true);
        expect(brokenResult.stdout.trimEnd(), `${bug.id}: wrong output must differ from fixed output`).not.toBe(bug.expectedOutput.trimEnd());
      }
      const fixed = await postWithRetry(request, '/api/execute', { code: bug.fixedCode, stdin: bug.stdin ?? '' });
      const fixedResult = await fixed.json() as { ok: boolean; stdout: string; compileOutput: string };
      expect(fixedResult.ok, `${bug.id}: ${fixedResult.compileOutput}`).toBe(true);
      expect(fixedResult.stdout.trimEnd(), bug.id).toBe(bug.expectedOutput.trimEnd());
    }
  });
}

const mapCases = challengesByNumber.map((challenge) => ({
  id: challenge.id,
  shortTitle: challenge.shortTitle,
  fullTitle: challenge.title,
}));

test('map exposes nineteen playable challenges and every welcome is reachable', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/#map');
  await expect(page.locator('.challenge-node')).toHaveCount(19);
  for (const item of mapCases) {
    await page.locator('.challenge-info-card h3').getByText(item.shortTitle, { exact: true }).click();
    await expect(page.locator('.preview-start')).toBeEnabled();
    await page.locator('.preview-start').click();
    await expect(page.locator('h1')).toHaveText(item.fullTitle);
    await expect(page.locator('[data-question-id="welcome-name"]')).toHaveCount(0);
    const pendingQuestion = page.locator('.quick-check-overlay__option').first();
    if (await pendingQuestion.isVisible()) await pendingQuestion.click();
    await page.getByRole('button', { name: 'رجوع', exact: true }).click();
    await expect(page.locator('.map-screen')).toBeVisible();
  }
});

const projectCases: Array<{ id: string; challenge: Challenge; testCase: MutationTest; expectedOutput: string }> = [
  {
    id: 'random', challenge: randomChallenge,
    testCase: { input: '50\n30\n42\n', randomValues: [41] },
    expectedOutput: 'خمّنت رقماً من 1 إلى 100\nخمّن: رقمك كبير، جرّب أصغر\nخمّن: رقمك صغير، جرّب أكبر\nخمّن: أحسنت! خمّنت الرقم بعد 3 محاولات\nممتاز! أنت تفكر مثل المبرمجين',
  },
  {
    id: 'logic', challenge: logicChallenge,
    testCase: { input: '12\n125\n0\n' },
    expectedOutput: 'كم عمرك؟ كم طولك بالسنتيمتر؟ هل معك بالغ؟ (1 نعم، 0 لا) تذكرتك: دخول كامل\nالسعر: 30',
  },
  {
    id: 'switch', challenge: switchChallenge,
    testCase: { input: '3\n6\n7\n5\n' },
    expectedOutput: '1) جمع  2) طرح  3) ضرب  4) قسمة  5) خروج\nاختر: الرقم الأول: الرقم الثاني: الناتج: 42\n1) جمع  2) طرح  3) ضرب  4) قسمة  5) خروج\nاختر: إلى اللقاء!',
  },
  {
    id: 'structs', challenge: structsChallenge,
    testCase: { input: '3\nSara\n7\n98.5\nOmar\n5\n80\nLina\n9\n91.5\n' },
    expectedOutput: 'كم لاعباً؟ === دفتر اللاعبين ===\n1) Sara - مستوى 7 - نقاط 98.5\n2) Omar - مستوى 5 - نقاط 80\n3) Lina - مستوى 9 - نقاط 91.5\nالأفضل: Sara',
  },
  {
    id: 'files', challenge: filesChallenge,
    testCase: {
      input: '1\nSara\n98.5\n3\n',
      initialFiles: { 'scores.txt': '' },
      runs: [
        { input: '1\nSara\n98.5\n3\n', expectedFiles: { 'scores.txt': 'Sara 98.5\n' } },
        { input: '2\n3\n', expectedFiles: { 'scores.txt': 'Sara 98.5\n' } },
      ],
    },
    expectedOutput: '1) إضافة لاعب  2) عرض الدفتر  3) خروج\nاختر: الاسم والنقاط: تم الحفظ!\n1) إضافة لاعب  2) عرض الدفتر  3) خروج\nاختر: وداعاً\n1) إضافة لاعب  2) عرض الدفتر  3) خروج\nاختر: Sara 98.5\n1) إضافة لاعب  2) عرض الدفتر  3) خروج\nاختر: وداعاً',
  },
];

for (const item of projectCases) {
  test(`@piston ${item.id}: final project output and persistence contract`, async ({ request }) => {
    const entry = tasks(item.challenge).find((task) => task.sceneId === `${item.id}-project`);
    expect(entry, `${item.id}-project`).toBeDefined();
    const response = await execute(request, entry!.mutation.referenceCode, item.testCase);
    const result = await response.json() as { ok: boolean; stdout: string; fullStdout?: string; compileOutput: string; files?: Record<string, string> };
    expect(result.ok, result.compileOutput).toBe(true);
    const output = result.fullStdout ?? result.stdout;
    expect(output.trimEnd()).toBe(item.expectedOutput);
    if (item.id === 'files') expect(result.files?.['scores.txt']).toBe('Sara 98.5\n');
  });
}
