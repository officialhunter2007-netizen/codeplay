import { expect, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test';
import type { Challenge, CheckCondition, Scene, SceneStep } from '../src/types/scene';
import { firstWordChallenge } from '../src/packs/cpp/scenes/firstWord';
import { variablesChallenge } from '../src/packs/cpp/scenes/variables';
import { inputChallenge } from '../src/packs/cpp/scenes/input';
import { mathChallenge } from '../src/packs/cpp/scenes/math';
import { conditionsChallenge } from '../src/packs/cpp/scenes/conditions';
import { loopsChallenge } from '../src/packs/cpp/scenes/loops';
import { functionsChallenge } from '../src/packs/cpp/scenes/functions';
import { arraysChallenge } from '../src/packs/cpp/scenes/arrays';
import { stringsChallenge } from '../src/packs/cpp/scenes/strings';
import { charsChallenge } from '../src/packs/cpp/scenes/chars';
import { bugBanks, questionBanks } from '../src/packs/cpp/curriculum/checks';

const ACTIVE_CHALLENGE_KEY = 'codeplay-active-challenge';
const progressStorageKey = 'codeplay-progress-v1';
const newChallenges = [
  variablesChallenge,
  inputChallenge,
  mathChallenge,
  conditionsChallenge,
  loopsChallenge,
  functionsChallenge,
  arraysChallenge,
  stringsChallenge,
  charsChallenge,
];
const allChallenges = [firstWordChallenge, ...newChallenges];
const challengesSixToTen = [loopsChallenge, functionsChallenge, arraysChallenge, stringsChallenge, charsChallenge];

interface BankQuestion {
  id: string;
  type: string;
  code?: string;
  stdin?: string;
  expectedOutput?: string;
  options: Array<{ id: string; label: string; correct?: boolean }>;
}

interface BankBug {
  id: string;
  title: string;
  buggyCode: string;
  fixedCode: string;
  expectedOutput: string;
  failure: 'compile' | 'wrong_output';
  bugRange: { line: number; from: number; to: number };
  stdin?: string;
  trick?: boolean;
}

interface ExecutionPayload {
  ok: boolean;
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
}

const typedQuestionBanks = questionBanks as Record<string, BankQuestion[]>;
const typedBugBanks = bugBanks as Record<string, BankBug[]>;

function execution(overrides: Partial<ExecutionPayload> = {}): ExecutionPayload {
  return {
    ok: true,
    stdout: 'ناتج مطابق\n',
    stderr: '',
    compileOutput: '',
    exitCode: 0,
    timedOut: false,
    durationMs: 1,
    ...overrides,
  };
}

async function postExecution(request: APIRequestContext, code: string | undefined, stdin: string): Promise<APIResponse> {
  let response: APIResponse | undefined;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    response = await request.post('/api/execute', { data: { code, stdin } });
    if (response.status() !== 429) return response;
    const retryAfter = Number(response.headers()['retry-after']);
    await new Promise((resolve) => setTimeout(resolve, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 16_000));
  }
  return response!;
}

async function seedLesson(page: Page, challengeId: string) {
  await page.addInitScript(({ activeKey, progressKey, id }) => {
    sessionStorage.setItem(activeKey, id);
    localStorage.setItem(activeKey, id);
    localStorage.setItem('codeplay-welcome-seen', 'true');
    localStorage.setItem(progressKey, JSON.stringify({
      // بلا session محفوظة: يجب أن يختار الدرس التحدي ويبدأ عند welcome.
      state: {},
      version: 3,
    }));
  }, { activeKey: ACTIVE_CHALLENGE_KEY, progressKey: progressStorageKey, id: challengeId });
}

async function seedScene(page: Page, challenge: Challenge, sceneId: string, code = challenge.starterCode, stepIndex = 0) {
  await page.addInitScript(({ activeKey, progressKey, id, scene, starter, step }) => {
    const session = { challengeId: id, sceneId: scene, stepIndex: step, code: starter, updatedAt: new Date().toISOString() };
    sessionStorage.setItem(activeKey, id);
    localStorage.setItem(activeKey, id);
    localStorage.setItem('codeplay-welcome-seen', 'true');
    localStorage.setItem(progressKey, JSON.stringify({
      state: { session, sessions: { [id]: session } },
      version: 3,
    }));
  }, { activeKey: ACTIVE_CHALLENGE_KEY, progressKey: progressStorageKey, id: challenge.id, scene: sceneId, starter: code, step: stepIndex });
}

async function openSeededScene(page: Page, challenge: Challenge, sceneId: string, code?: string) {
  await seedScene(page, challenge, sceneId, code);
  await page.goto('/#lesson');
  await expect(page.locator('.lesson-screen')).toBeVisible();
  await expect(page.locator('.lesson-heading h1')).toHaveText(challenge.title);
  await expect(page.locator('body')).not.toContainText('تعذّر فتح هذا المشهد');
}

function challengeStop(page: Page, number: number) {
  const node = page.locator(`.challenge-node[aria-label^="${number}."]`);
  return page.locator('.journey-stop').filter({ has: node });
}

function findScene(challenge: Challenge, sceneId: string): Scene {
  const scene = challenge.scenes.find((item) => item.id === sceneId);
  if (!scene) throw new Error(`Missing ${challenge.id}/${sceneId}`);
  return scene;
}

function stepCheck(step: SceneStep): CheckCondition | undefined {
  if ('give_task' in step) return step.give_task.check;
  if ('wait_for' in step) return step.wait_for.check;
  return undefined;
}

function findCondition<T extends CheckCondition['type']>(condition: CheckCondition | undefined, type: T): Extract<CheckCondition, { type: T }> | undefined {
  if (!condition) return undefined;
  if (condition.type === type) return condition as Extract<CheckCondition, { type: T }>;
  if (condition.type === 'all' || condition.type === 'any') {
    for (const child of condition.conditions) {
      const match = findCondition(child, type);
      if (match) return match;
    }
  }
  if (condition.type === 'not') return findCondition(condition.condition, type);
  return undefined;
}

function findSceneCondition<T extends CheckCondition['type']>(challenge: Challenge, type: T) {
  for (const scene of challenge.scenes) {
    for (const step of scene.steps) {
      const condition = findCondition(stepCheck(step), type);
      if (condition) return { scene, condition };
    }
  }
  return undefined;
}

function finalProjectScene(challenge: Challenge): Scene {
  const scene = challenge.scenes.filter((item) => /مشروع/.test(`${item.title ?? ''} ${item.goal ?? ''}`)).at(-1);
  if (!scene) throw new Error(`Missing final project for ${challenge.id}`);
  return scene;
}

function referenceSolution(challenge: Challenge, sceneId: string): string {
  const scene = findScene(challenge, sceneId);
  for (const step of scene.steps) {
    const check = stepCheck(step);
    if (!check) continue;
    const conditions = check.type === 'all' ? check.conditions : [check];
    for (const condition of conditions) {
      if (condition.type === 'behaves_like') return condition.referenceCode;
    }
  }
  for (const step of scene.steps) {
    if (!('set_code' in step)) continue;
    if (challenge.id === 'math' && sceneId === 'm-cafe') {
      return step.set_code.code.replaceAll('<< total << endl', '<< total - discount << endl');
    }
    if (challenge.id === 'variables' && sceneId === 'v-project') {
      return step.set_code.code.replace(
        '    // أكمل سطر النقاط وسطر الرتبة',
        '    cout << "النقاط: " << points << endl;\n    cout << "الرتبة: " << rank << endl;',
      );
    }
  }
  throw new Error(`No reference solution for ${challenge.id}/${sceneId}`);
}

function firstBehavioralInput(challenge: Challenge, sceneId: string): string {
  const scene = findScene(challenge, sceneId);
  for (const step of scene.steps) {
    if (!('give_task' in step) && !('wait_for' in step)) continue;
    const condition = 'give_task' in step ? step.give_task.check : step.wait_for.check;
    const queue = condition ? [condition] : [];
    while (queue.length) {
      const current = queue.shift()!;
      if ((current.type === 'behaves_like' || current.type === 'custom_tests' || current.type === 'mutate_and_run')
        && 'tests' in current && current.tests.length) return current.tests[0].input;
      if (current.type === 'all' || current.type === 'any') queue.push(...current.conditions);
      if (current.type === 'not') queue.push(current.condition);
    }
  }
  return '';
}

function firstStepOfType(challenge: Challenge, type: 'quick_check' | 'start_bug_hunt') {
  for (const scene of challenge.scenes) {
    for (const step of scene.steps) {
      if (type === 'quick_check' && 'quick_check' in step) return { scene, id: step.quick_check.question_id };
      if (type === 'start_bug_hunt' && 'start_bug_hunt' in step) return { scene, id: step.start_bug_hunt.bug_id };
    }
  }
  throw new Error(`Missing ${type} in ${challenge.id}`);
}

async function replaceEditorCode(page: Page, code: string) {
  const editor = page.locator('.cm-content');
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  await editor.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(code);
}

async function currentSceneId(page: Page): Promise<string | undefined> {
  return page.evaluate(() => (window as unknown as {
    __CODEPLAY_CONTEXT__?: { scene?: string };
  }).__CODEPLAY_CONTEXT__?.scene);
}

for (const challenge of newChallenges.slice(0, 4)) {
  test(`${challenge.id} opens its welcome lesson without a scene error`, async ({ page }) => {
    await seedLesson(page, challenge.id);
    await page.goto('/#lesson');

    await expect(page.locator('.lesson-screen')).toBeVisible();
    await expect(page.locator('.lesson-heading h1')).toHaveText(challenge.title);
    await expect.poll(() => currentSceneId(page)).toBe('welcome');
    await expect(page.locator('body')).not.toContainText('تعذّر فتح هذا المشهد');
  });
}

for (const challenge of challengesSixToTen) {
  test(`${challenge.id} opens from the map at welcome and advances without first-word fallback`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('codeplay-welcome-seen', 'true');
      sessionStorage.setItem('codeplay-map-greeted', '1');
    });
    await page.goto('/#map');
    await challengeStop(page, challenge.number).locator('.challenge-node').click();
    await page.locator('.challenge-preview-card .preview-start').click();

    await expect(page.locator('.lesson-heading h1')).toHaveText(challenge.title);
    await expect.poll(() => currentSceneId(page)).toBe('welcome');
    await expect(page.locator('body')).not.toContainText('تعذّر فتح هذا المشهد');

    const quickCheck = page.locator('[data-learning-card="quick-check"]');
    const welcomeHasQuickCheck = challenge.scenes[0]?.steps.some((step) => 'quick_check' in step);
    if (welcomeHasQuickCheck) {
      await expect(quickCheck).toBeVisible();
      const questionId = await quickCheck.getAttribute('data-question-id');
      const question = typedQuestionBanks[challenge.id]?.find((item) => item.id === questionId);
      expect(question, `${challenge.id} must use its own quick-check bank`).toBeDefined();
      const correctIndex = question!.options.findIndex((option) => option.correct === true);
      await quickCheck.locator('.learning-options button').nth(correctIndex).click();
    }
    const next = page.locator('.teacher-next');
    await expect(next).toBeEnabled();
    await next.click();
    await expect.poll(() => currentSceneId(page)).not.toBe('welcome');
    await expect(page.locator('.lesson-heading h1')).toHaveText(challenge.title);
  });
}

for (const [challengeId, sceneId, nextTitle] of [
  ['variables', 'v-project', 'مكافأة: تبديل الصندوقين'],
  ['input', 'i-card-project', 'مكافأة: تبديل الاسمين'],
  ['math', 'm-cafe', 'إضافة: تفكيك الرقم'],
  ['conditions', 'c-cashier', 'إضافة: رتّب الرقمين'],
] as const) {
  test(`@piston ${challengeId}/${sceneId} passes its real behavioral checks`, async ({ page }) => {
    const challenge = newChallenges.find((item) => item.id === challengeId)!;
    const solution = referenceSolution(challenge, sceneId);
    await openSeededScene(page, challenge, sceneId, solution);
    await expect(page.locator('.lesson-heading span')).toContainText(findScene(challenge, sceneId).title ?? '');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __CODEPLAY_CONTEXT__?: { waiting?: string | null } }).__CODEPLAY_CONTEXT__?.waiting)).toBe('run');
    await replaceEditorCode(page, solution);
    const firstInput = firstBehavioralInput(challenge, sceneId);
    if (firstInput) {
      const stdinInput = page.locator('[data-testid="program-stdin"]');
      await expect(stdinInput).toBeVisible();
      await stdinInput.fill(firstInput);
    }
    await expect.poll(() => page.evaluate(() => (window as unknown as { __CODEPLAY_CONTEXT__?: { teacherReading?: boolean } }).__CODEPLAY_CONTEXT__?.teacherReading)).toBe(false);
    await expect(page.locator('.run-button')).toBeEnabled();
    await page.locator('.run-button').click();
    await expect(page.locator('.lesson-heading span'), 'the success transition must fire').toContainText(nextTitle, { timeout: 90_000 });
  });
}

for (const challenge of newChallenges) {
  const project = finalProjectScene(challenge);
  test(`${challenge.id}/${project.id} resumes the final project from correctly shaped storage`, async ({ page }) => {
    await openSeededScene(page, challenge, project.id);
    await expect(page.locator('.lesson-heading span')).toContainText(project.title ?? '');
    await expect.poll(() => currentSceneId(page)).toBe(project.id);
    await expect(page.locator('.cm-content')).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('codeplay-active-challenge'))).toBe(challenge.id);
  });
}

test('map displays all nineteen implemented challenges without prerequisites', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('codeplay-welcome-seen', 'true');
    sessionStorage.setItem('codeplay-map-greeted', '1');
  });
  await page.goto('/#map');
  await expect(page.locator('.map-screen')).toBeVisible();
  await expect(page.locator('.challenge-node')).toHaveCount(19);

  for (const challenge of allChallenges) {
    const stop = challengeStop(page, challenge.number);
    await expect(stop).toHaveClass(/status-available/);
    await expect(stop.locator('.challenge-node')).toBeEnabled();
    await expect(stop.locator('.available-label')).toBeVisible();
  }
});

for (const challenge of newChallenges) {
  test(`${challenge.id} renders one set of options from its own quick-check bank`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    const reference = firstStepOfType(challenge, 'quick_check');
    const sceneQuestionIds = reference.scene.steps.filter((step) => 'quick_check' in step)
      .map((step) => step.quick_check.question_id);
    expect(sceneQuestionIds).toContain(reference.id);
    await openSeededScene(page, challenge, reference.scene.id);

    const card = page.locator('[data-learning-card="quick-check"]');
    const next = page.locator('.teacher-next');
    for (let step = 0; step < 8 && (await card.count()) === 0; step += 1) {
      await expect.poll(async () => (await card.count()) > 0 || (await next.isEnabled())).toBe(true);
      if ((await card.count()) === 0 && (await next.isEnabled())) await next.click();
    }

    for (const questionId of sceneQuestionIds) {
      const question = typedQuestionBanks[challenge.id]?.find((item) => item.id === questionId);
      expect(question, `${challenge.id}/${questionId} bank entry`).toBeDefined();
      await expect(card).toBeVisible({ timeout: 15_000 });
      await expect(card).toHaveAttribute('data-question-id', questionId);
      await expect(card.locator('.quick-check-overlay__option')).toHaveCount(question!.options.length);
      await expect(page.locator('.coach-choices button')).toHaveCount(0);
      const correctIndex = question!.options.findIndex((option) => option.correct === true);
      expect(correctIndex).toBeGreaterThanOrEqual(0);
      const correct = card.locator('.quick-check-overlay__option').nth(correctIndex);
      await correct.focus();
      await page.keyboard.press('Enter');
      await expect.poll(async () => await page.locator(`[data-learning-card="quick-check"][data-question-id="${questionId}"]`).count()).toBe(0);
      await expect.poll(() => page.evaluate((answeredId) => {
        const state = JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state;
        return state.learningEvents?.some((event: { type: string; data: { question?: string } }) => event.type === 'quick_check_answer' && event.data.question === answeredId);
      }, questionId)).toBe(true);
    }
    await expect(card).toHaveCount(0);
  });

  test(`${challenge.id} bug hunt uses its own bank and accepts bugRange.line`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    const reference = firstStepOfType(challenge, 'start_bug_hunt');
    const bug = typedBugBanks[challenge.id]?.find((item) => item.id === reference.id);
    expect(bug, `${challenge.id}/${reference.id} bank entry`).toBeDefined();
    await openSeededScene(page, challenge, reference.scene.id);

    const card = page.locator('[data-learning-card="bug-hunt"]');
    await expect(card).toBeVisible({ timeout: 15_000 });
    await expect(card).toHaveAttribute('data-bug-id', bug!.id);
    await expect(card).toContainText(bug!.title);
    const buggyLine = bug!.buggyCode.split('\n')[bug!.bugRange.line - 1]?.trim();
    expect(buggyLine).toBeTruthy();
    await expect(page.locator('.cm-content')).toContainText(buggyLine);

    const lineField = page.locator('#ramez-question');
    await lineField.fill(String(bug!.bugRange.line));
    await lineField.press('Enter');
    await expect(card).toHaveAttribute('data-bug-step', 'fix');
    await expect(card.locator('.bug-hunt-step')).toContainText('2');
    await expect(card).toContainText(`السطر ${bug!.bugRange.line}`);
  });
}

const mutateTarget = findSceneCondition(arraysChallenge, 'mutate_and_run');

test('@mocked arrays rejects stale mutate_and_run success after the student edits code', async ({ page }) => {
  if (!mutateTarget) throw new Error('arrays must contain a mutate_and_run acceptance scene');
  const { scene, condition } = mutateTarget;
  let requestCount = 0;
  let announceBehavioralRequest!: () => void;
  let releaseBehavioralRequest!: () => void;
  const behavioralRequestStarted = new Promise<void>((resolve) => { announceBehavioralRequest = resolve; });
  const behavioralRequestRelease = new Promise<void>((resolve) => { releaseBehavioralRequest = resolve; });

  await page.route('**/api/execute', async (route) => {
    requestCount += 1;
    if (requestCount === 2) {
      announceBehavioralRequest();
      await behavioralRequestRelease;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(execution()),
    }).catch(() => undefined);
  });
  await openSeededScene(page, arraysChallenge, scene.id, condition.referenceCode);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __CODEPLAY_CONTEXT__?: { waiting?: string | null } }).__CODEPLAY_CONTEXT__?.waiting)).toBe('run');
  await replaceEditorCode(page, condition.referenceCode);
  const stdin = condition.tests[0]?.input ?? '';
  if (stdin && await page.locator('[data-testid="program-stdin"]').isVisible()) await page.locator('[data-testid="program-stdin"]').fill(stdin);
  await page.locator('.run-button').click();
  await behavioralRequestStarted;

  await replaceEditorCode(page, `${condition.referenceCode}\n// stale-result-guard\n`);
  await expect(page.locator('.cm-content')).toContainText('stale-result-guard');
  releaseBehavioralRequest();

  await expect(page.locator('.run-button')).toBeEnabled({ timeout: 15_000 });
  await expect.poll(() => currentSceneId(page)).toBe(scene.id);
  await expect(page.locator('.lesson-heading span')).toContainText(scene.title ?? '');
  await expect.poll(() => page.evaluate((sceneId) => {
    const state = JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state;
    return state.learningEvents?.some((event: { type: string; data: { scene?: string } }) => event.type === 'run_success' && event.data.scene === sceneId) ?? false;
  }, scene.id)).toBe(false);
});

for (const [label, stdin] of [
  ['empty', ''],
  ['zero age', 'سارة\n0\n'],
] as const) {
  test(`@mocked input project rejects ${label} visible input instead of accepting only suite successes`, async ({ page }) => {
    const sceneId = 'i-card-project';
    const solution = referenceSolution(inputChallenge, sceneId);
    await page.route('**/api/execute', async (route) => {
      const request = route.request().postDataJSON() as { stdin?: string };
      const lines = (request.stdin ?? '').split('\n');
      const name = lines[0] ?? '';
      const age = lines[1] || '0';
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(execution({
          stdout: `ما اسمك؟\nكم عمرك؟\nأهلاً يا ${name}، عمرك ${age} سنة!\n`,
        })),
      });
    });
    await openSeededScene(page, inputChallenge, sceneId, solution);
    await replaceEditorCode(page, solution);
    const input = page.locator('[data-testid="program-stdin"]');
    await expect(input).toBeVisible();
    await expect(input).toHaveAttribute('dir', 'auto');
    await expect(input).toHaveAttribute('aria-describedby', /-hint$/);
    await input.fill(stdin);
    await expect(input).toHaveValue(stdin);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __CODEPLAY_CONTEXT__?: { waiting?: string | null } }).__CODEPLAY_CONTEXT__?.waiting)).toBe('run');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __CODEPLAY_CONTEXT__?: { teacherReading?: boolean } }).__CODEPLAY_CONTEXT__?.teacherReading)).toBe(false);
    await expect(page.locator('.run-button')).toBeEnabled();
    await page.locator('.run-button').click();

    if (!stdin) {
      // Empty pre-run input starts a real cin session; it must wait for a value,
      // not fabricate a completed Piston run or accept the independent suite.
      const terminal = page.locator('[data-testid="interactive-terminal"]');
      await expect(terminal).toHaveAttribute('data-awaiting-input', 'true');
      await expect(terminal.locator('[data-testid="program-stdin"]')).toBeVisible();
      await expect(page.locator('.run-button')).toBeDisabled();
      await expect.poll(() => currentSceneId(page)).toBe(sceneId);
      await expect.poll(() => page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state;
        return state.learningEvents?.some((event: { type: string; data: { scene?: string } }) => event.type === 'run_success' && event.data.scene === sceneId) ?? false;
      })).toBe(false);
      await page.locator('[data-cancel-session]').click();
      await expect(page.locator('.run-button')).toBeEnabled();
      return;
    }

    await expect(page.locator('.run-button')).toBeEnabled({ timeout: 20_000 });
    await expect(page.locator('.output-panel')).toContainText('عمرك 0');
    await expect.poll(() => currentSceneId(page)).toBe(sceneId);
    await expect(page.locator('.lesson-heading span')).not.toContainText('مكافأة: تبديل الاسمين');
    await expect.poll(() => page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state;
      return state.learningEvents?.some((event: { type: string; data: { scene?: string } }) => event.type === 'run_success' && event.data.scene === 'i-card-project') ?? false;
    })).toBe(false);
  });
}

const runnableLoopScene = loopsChallenge.scenes.find((scene) => !scene.predict && scene.steps.some((step) => (
  ('wait_for' in step && step.wait_for.event === 'run') || 'give_task' in step
)));

test('@mocked while timeout retains partial stdout and does not complete the task', async ({ page }) => {
  if (!runnableLoopScene) throw new Error('loops must contain a runnable scene');
  await page.route('**/api/execute', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(execution({
        ok: false,
        stdout: '0\n1\n2\n',
        timedOut: true,
        exitCode: null,
      })),
    });
  });
  await openSeededScene(page, loopsChallenge, runnableLoopScene.id);
  await replaceEditorCode(page, '#include <iostream>\nusing namespace std;\nint main() {\n    int i = 0;\n    while (true) { cout << i++ << endl; }\n    return 0;\n}\n');
  await page.locator('.run-button').click();

  await expect(page.locator('[data-output-timeout]')).toBeVisible();
  await expect(page.locator('.program-output')).toContainText('0\n1\n2');
  await expect(page.locator('.output-panel')).toContainText('أوقفناه بأمان');
  await expect(page.locator('.run-button')).toBeEnabled();
  await expect.poll(() => currentSceneId(page)).toBe(runnableLoopScene.id);
});

test('@mocked output truncates after 200 lines and the disclosure works from the keyboard', async ({ page }) => {
  if (!runnableLoopScene) throw new Error('loops must contain a runnable scene');
  const stdout = Array.from({ length: 205 }, (_, index) => `line-${index + 1}`).join('\n');
  await page.route('**/api/execute', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(execution({ ok: false, stdout, exitCode: 1 })),
    });
  });
  await openSeededScene(page, loopsChallenge, runnableLoopScene.id);
  await replaceEditorCode(page, '#include <iostream>\nusing namespace std;\nint main() {\n    while (true) { cout << "line" << endl; }\n    return 0;\n}\n');
  await page.locator('.run-button').click();

  const output = page.locator('[data-testid="program-output"]');
  await expect(output).toHaveAttribute('data-output-lines', '205');
  await expect(output).toHaveAttribute('data-output-collapsed', 'true');
  expect((await output.textContent())?.split('\n')).toHaveLength(200);
  await expect(output).toContainText('line-1');
  await expect(output).toContainText('line-200');
  await expect(output).not.toContainText('line-201');
  await expect(page.locator('[data-testid="output-truncation"]')).toHaveText('+ 5 سطراً');

  const disclosure = page.locator('.output-collapse-toggle');
  await disclosure.focus();
  await page.keyboard.press('Enter');
  await expect(disclosure).toHaveAttribute('aria-expanded', 'true');
  await expect(output).toContainText('line-205');
  await page.keyboard.press('Enter');
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  await expect(output).not.toContainText('line-201');
});

for (const challenge of challengesSixToTen) {
  test(`@piston ${challenge.id} quick-output questions and bug-bank fixes execute as documented`, async ({ request }) => {
    test.setTimeout(180_000);
    const questions = typedQuestionBanks[challenge.id] ?? [];
    const bugs = typedBugBanks[challenge.id] ?? [];
    expect(questions.length, `${challenge.id} quick bank`).toBeGreaterThan(0);
    expect(bugs.length, `${challenge.id} bug bank`).toBeGreaterThan(0);

    for (const question of questions.filter((item) => item.type === 'output')) {
      const response = await postExecution(request, question.code, question.stdin ?? '');
      expect(response.ok(), `${question.id} request`).toBe(true);
      const result = await response.json() as { ok: boolean; stdout: string };
      expect(result.ok, question.id).toBe(true);
      expect(result.stdout.trimEnd(), question.id).toBe(question.expectedOutput?.trimEnd());
    }

    for (const bug of bugs) {
      const broken = await postExecution(request, bug.buggyCode, bug.stdin ?? '');
      expect(broken.ok(), `${bug.id} request`).toBe(true);
      const brokenResult = await broken.json() as { ok: boolean; stdout: string };
      if (bug.trick) {
        expect(brokenResult.ok, `${bug.id} healthy trick code compiles`).toBe(true);
        expect(brokenResult.stdout.trimEnd(), `${bug.id} healthy trick output`).toBe(bug.expectedOutput.trimEnd());
      } else {
        expect(
          bug.failure === 'compile' ? brokenResult.ok : brokenResult.stdout.trimEnd() === bug.expectedOutput.trimEnd(),
          `${bug.id} must fail as documented`,
        ).toBe(false);
      }

      const fixed = await postExecution(request, bug.fixedCode, bug.stdin ?? '');
      expect(fixed.ok(), `${bug.id} fixed request`).toBe(true);
      const fixedResult = await fixed.json() as { ok: boolean; stdout: string };
      expect(fixedResult.ok, `${bug.id} fixed code compiles`).toBe(true);
      expect(fixedResult.stdout.trimEnd(), `${bug.id} fixed output`).toBe(bug.expectedOutput.trimEnd());
    }
  });
}
