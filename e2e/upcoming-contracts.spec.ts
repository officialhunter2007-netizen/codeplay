import { expect, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test';
import type { Challenge, CheckCondition, Scene } from '../src/types/scene';
import { tryCatchChallenge } from '../src/packs/cpp/scenes/tryCatch';
import { shapeFunctionsChallenge } from '../src/packs/cpp/scenes/shapeFunctions';
import { referencesChallenge } from '../src/packs/cpp/scenes/references';
import { pointersChallenge } from '../src/packs/cpp/scenes/pointers';
import { challengeRegistry } from '../src/packs/cpp/scenes/index';
import { applyCodeReplacements } from '../src/engine/checks';

const ACTIVE_CHALLENGE_KEY = 'codeplay-active-challenge';
const PROGRESS_KEY = 'codeplay-progress-v1';
const upcomingChallenges = [tryCatchChallenge, shapeFunctionsChallenge, referencesChallenge, pointersChallenge];

type MutationCondition = Extract<CheckCondition, { type: 'mutate_and_run' }>;
type MutationTest = MutationCondition['tests'][number];

interface ProjectCase {
  challenge: Challenge;
  scene: Scene;
  mutation: MutationCondition;
  waitStep: number;
}

interface LearningEvent {
  type: string;
  data?: { scene?: string };
}

function firstMutation(condition: CheckCondition): MutationCondition | undefined {
  if (condition.type === 'mutate_and_run') return condition;
  if (condition.type === 'all' || condition.type === 'any') {
    for (const child of condition.conditions) {
      const match = firstMutation(child);
      if (match) return match;
    }
  }
  if (condition.type === 'not') return firstMutation(condition.condition);
  return undefined;
}

function projectCase(challenge: Challenge): ProjectCase {
  const scene = challenge.scenes.find((candidate) => candidate.id === `${challenge.id}-project`);
  if (!scene) throw new Error(`Missing ${challenge.id}-project`);
  const waitStep = scene.steps.findIndex((step) => 'wait_for' in step && step.wait_for.event === 'run');
  const task = scene.steps.find((step) => 'give_task' in step);
  const mutation = task && 'give_task' in task ? firstMutation(task.give_task.check) : undefined;
  if (!mutation || waitStep < 0) throw new Error(`${scene.id} needs give_task/mutate_and_run/wait_for`);
  return { challenge, scene, mutation, waitStep };
}

async function seedScene(page: Page, challenge: Challenge, scene: Scene, stepIndex: number, code: string): Promise<void> {
  await page.addInitScript(({ activeKey, progressKey, id, sceneId, step, source }) => {
    const session = {
      challengeId: id,
      sceneId,
      stepIndex: step,
      code: source,
      message: 'شرح المعلم المحفوظ للتحدي الجديد',
      emotion: 'encouraging',
      updatedAt: new Date().toISOString(),
    };
    sessionStorage.setItem(activeKey, id);
    localStorage.setItem(activeKey, id);
    localStorage.setItem('codeplay-welcome-seen', 'true');
    // لا نعيد زرع الجلسة عند الخروج والعودة داخل اختبار الاستئناف.
    if (!localStorage.getItem(progressKey)) {
      localStorage.setItem(progressKey, JSON.stringify({
        state: { session, sessions: { [id]: session }, learningEvents: [] },
        version: 3,
      }));
    }
  }, {
    activeKey: ACTIVE_CHALLENGE_KEY,
    progressKey: PROGRESS_KEY,
    id: challenge.id,
    sceneId: scene.id,
    step: stepIndex,
    source: code,
  });
}

async function openSceneAtStep(page: Page, challenge: Challenge, scene: Scene, stepIndex: number, code: string): Promise<void> {
  await seedScene(page, challenge, scene, stepIndex, code);
  await page.goto('/#lesson');
  await expect(page.locator('.lesson-heading h1')).toHaveText(challenge.title);
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { scene?: string } }
  ).__CODEPLAY_CONTEXT__?.scene)).toBe(scene.id);
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { waiting?: string | null } }
  ).__CODEPLAY_CONTEXT__?.waiting)).toBe('run');
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { teacherReading?: boolean } }
  ).__CODEPLAY_CONTEXT__?.teacherReading)).toBe(false);
  await expect(page.locator('.run-button')).toBeEnabled();
}

async function learningEvents(page: Page): Promise<LearningEvent[]> {
  return page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) ?? '{}').state ?? {};
    return state.learningEvents ?? [];
  }, PROGRESS_KEY);
}

async function hasProjectSuccess(page: Page, sceneId: string): Promise<boolean> {
  return (await learningEvents(page)).some((event) => event.type === 'run_success' && event.data?.scene === sceneId);
}

async function postExecution(request: APIRequestContext, code: string, stdin: string): Promise<APIResponse> {
  let response: APIResponse | undefined;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    response = await request.post('/api/execute', { data: { code, stdin } });
    if (response.status() !== 429) return response;
    const retryAfter = Number(response.headers()['retry-after']);
    const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 + 250 : 1000 * (attempt + 1);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  return response!;
}

function usableInteractiveTest(testCase: MutationTest): boolean {
  return testCase.initialFiles === undefined
    && testCase.expectedFiles === undefined
    && testCase.runs === undefined
    && testCase.randomValues === undefined
    && testCase.timeValue === undefined;
}

const resumeScene = referencesChallenge.scenes.find((scene) => scene.id === 'references-add-ten');
if (!resumeScene) throw new Error('references-add-ten is required for the resume contract');
const resumeTaskStep = resumeScene.steps.findIndex((step) => 'give_task' in step);
if (resumeTaskStep < 0) throw new Error('references-add-ten needs a real task');

// اختيار مشروع واختبار حقيقيين، لا برنامجاً مصطنعاً داخل الاختبار.
const interactiveProject = projectCase(referencesChallenge);
const interactiveTest = interactiveProject.mutation.tests.find((testCase) => (
  usableInteractiveTest(testCase) && testCase.input.trim().split(/\s+/).length >= 3
));
if (!interactiveTest) throw new Error('references-project needs a sequential cin test');
const interactiveCode = applyCodeReplacements(
  interactiveProject.mutation.referenceCode,
  interactiveTest.replacements ?? [],
);
if (interactiveCode === null || !/\bcin\b/.test(interactiveCode) || /\bgetline\s*\(/.test(interactiveCode)) {
  throw new Error('references-project reference must support sequential cin input');
}
const interactiveTokens = interactiveTest.input.trim().split(/\s+/);
const teacherDemoScene = referencesChallenge.scenes.find((scene) => scene.id === 'references-project-demo');
const teacherDemoStep = teacherDemoScene?.steps.findIndex((step) => 'teacher_demo' in step) ?? -1;
const teacherDemoCode = teacherDemoStep >= 0
  ? teacherDemoScene!.steps[teacherDemoStep]!
  : undefined;
if (!teacherDemoScene || teacherDemoStep < 0 || !teacherDemoCode || !('teacher_demo' in teacherDemoCode)) {
  throw new Error('references-project-demo needs a real teacher_demo');
}

// كل المحطات الأربعة مسجلة؛ يمنع هذا اختفاء محطة من مسار القبول.
test('all four upcoming challenges are registered with playable project contracts', async () => {
  expect(upcomingChallenges.map((challenge) => challenge.id)).toEqual([
    'try-catch', 'shape-functions', 'references', 'pointers',
  ]);
  for (const challenge of upcomingChallenges) {
    expect(challengeRegistry[challenge.id]).toBe(challenge);
    expect(() => projectCase(challenge)).not.toThrow();
  }
});

test('leaving and reopening a new challenge preserves teacher text, code and exact step', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openSceneAtStep(page, referencesChallenge, resumeScene!, resumeTaskStep, referencesChallenge.starterCode);
  const message = page.locator('.teacher-message');
  await expect(message).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  const explanation = (await message.innerText()).trim();
  expect(explanation.length).toBeGreaterThan(0);

  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('\n// upcoming-resume-marker');
  await expect(editor).toContainText('upcoming-resume-marker');
  await expect(message).toHaveAttribute('aria-busy', 'false');
  const beforeExitMessage = (await message.evaluate((element) => {
    const visible = element.cloneNode(true) as HTMLElement;
    visible.querySelectorAll('.sr-only').forEach((speech) => speech.remove());
    return visible.textContent ?? '';
  })).trim();
  await page.getByRole('button', { name: 'رجوع', exact: true }).click();
  await expect(page.locator('.map-screen')).toBeVisible();
  const saved = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) ?? '{}').state ?? {};
    return { step: state.session?.stepIndex, message: state.session?.message, code: state.session?.code };
  }, PROGRESS_KEY);
  expect(saved.message?.trim().length).toBeGreaterThan(0);
  expect(beforeExitMessage.replaceAll('**', '')).toContain(saved.message?.replaceAll('**', '') ?? '');
  expect(saved.code).toContain('upcoming-resume-marker');
  await page.goto('/#lesson');
  await expect(page.locator('.lesson-heading h1')).toHaveText(referencesChallenge.title);
  const restoredMessage = (await page.locator('.teacher-message').evaluate((element) => {
    const visible = element.cloneNode(true) as HTMLElement;
    visible.querySelectorAll('.sr-only').forEach((speech) => speech.remove());
    return visible.textContent ?? '';
  })).trim();
  expect(restoredMessage).toBe(beforeExitMessage);
  await expect(page.locator('.cm-content')).toContainText('upcoming-resume-marker');
  await expect.poll(() => page.evaluate((key) => (
    JSON.parse(localStorage.getItem(key) ?? '{}').state?.session?.stepIndex
  ), PROGRESS_KEY)).toBe(saved.step);
});

test('project cin accepts real sequential inputs and succeeds only after exact output', async ({ page, request }) => {
  test.setTimeout(180_000);
  const expectedResponse = await postExecution(request, interactiveCode!, interactiveTest!.input);
  expect(expectedResponse.ok(), `reference HTTP ${expectedResponse.status()}`).toBe(true);
  const expected = await expectedResponse.json() as {
    ok: boolean;
    stdout: string;
    fullStdout?: string;
    compileOutput: string;
    stderr: string;
  };
  expect(expected.ok, `${expected.compileOutput}\n${expected.stderr}`).toBe(true);

  await openSceneAtStep(
    page,
    interactiveProject.challenge,
    interactiveProject.scene,
    interactiveProject.waitStep,
    interactiveCode!,
  );
  await expect(page.locator('[data-target-output]')).toHaveCount(0);
  await expect(page.locator('[data-output-diff]')).toHaveCount(0);
  await expect(page.locator('.output-diagram')).toHaveCount(0);
  await page.locator('.run-button').click();
  const terminal = page.locator('[data-testid="interactive-terminal"]');

  for (const [index, token] of interactiveTokens.entries()) {
    await expect(terminal).toHaveAttribute('data-awaiting-input', 'true', { timeout: 25_000 });
    const input = page.locator('[data-testid="program-stdin"]');
    await expect(input).toBeVisible();
    await expect(input).toBeEnabled();
    await input.fill(token);
    const accepted = page.waitForResponse((response) => (
      response.request().method() === 'POST'
      && response.url().includes('/api/interactive/')
      && response.url().endsWith('/input')
    ));
    await input.press('Enter');
    expect((await accepted).ok()).toBe(true);
    await expect(terminal.locator('.terminal-echo')).toHaveCount(index + 1);
    if (index === 0) {
      expect(await hasProjectSuccess(page, interactiveProject.scene.id)).toBe(false);
      await expect.poll(() => page.evaluate(() => (
        window as unknown as { __CODEPLAY_CONTEXT__?: { scene?: string } }
      ).__CODEPLAY_CONTEXT__?.scene)).toBe(interactiveProject.scene.id);
    }
  }

  await expect(terminal).toHaveAttribute('data-awaiting-input', 'false', { timeout: 30_000 });
  await expect.poll(() => hasProjectSuccess(page, interactiveProject.scene.id), { timeout: 45_000 }).toBe(true);
  const actualOutput = await terminal.locator('[data-terminal-output]').evaluate((root) => {
    let text = '';
    let skipEchoNewline = false;
    for (const node of Array.from(root.childNodes)) {
      if (node instanceof HTMLElement && node.classList.contains('terminal-echo')) {
        skipEchoNewline = true;
        continue;
      }
      let part = node.textContent ?? '';
      if (skipEchoNewline) {
        part = part.replace(/^\n/, '');
        skipEchoNewline = false;
      }
      text += part;
    }
    return text;
  });
  expect(actualOutput.trimEnd()).toBe((expected.fullStdout ?? expected.stdout).trimEnd());
  expect(actualOutput).toContain('1) زِد x  2) بدّل  3) صفّر  4) اقرأ جديدين  5) خروج');
  expect(actualOutput).toContain('x = 7, y = 2');
  expect(actualOutput).toContain('إلى اللقاء!');
  await expect(page.locator('[data-target-output]')).toHaveCount(0);
  await expect(page.locator('[data-output-diff]')).toHaveCount(0);
  await expect(page.locator('.output-diagram')).toHaveCount(0);
});

test('teacher demo completes through the interactive runner without student run_success', async ({ page }) => {
  test.setTimeout(120_000);
  const demoCode = teacherDemoCode.teacher_demo.code;
  let interactiveStarts = 0;
  await page.route('**/api/interactive/start', async (route) => {
    interactiveStarts += 1;
    await route.continue();
  });
  await seedScene(page, referencesChallenge, teacherDemoScene!, teacherDemoStep, demoCode);
  await page.goto('/#lesson');
  await expect(page.locator('.lesson-heading h1')).toHaveText(referencesChallenge.title);
  const terminal = page.locator('[data-testid="interactive-terminal"]');
  const demoTokens = ['1', '1', '2', '5'];
  for (const [index, token] of demoTokens.entries()) {
    await expect(terminal).toHaveAttribute('data-awaiting-input', 'true', { timeout: 30_000 });
    const input = page.locator('[data-testid="program-stdin"]');
    await expect(input).toBeEnabled();
    await input.fill(token);
    const accepted = page.waitForResponse((response) => (
      response.request().method() === 'POST'
      && response.url().includes('/api/interactive/')
      && response.url().endsWith('/input')
    ));
    await input.press('Enter');
    expect((await accepted).ok()).toBe(true);
    await expect(terminal.locator('.terminal-echo')).toHaveCount(index + 1);
  }
  const demoOutput = terminal.locator('[data-terminal-output]');
  await expect(demoOutput).toContainText('إلى اللقاء!', { timeout: 45_000 });
  await expect(demoOutput).toContainText('1) زِد x  2) بدّل  3) صفّر  4) اقرأ جديدين  5) خروج');
  await expect(demoOutput).toContainText('x = 7, y = 9');
  await expect(demoOutput).toContainText('x = 9, y = 7');
  await expect(terminal).toHaveAttribute('data-awaiting-input', 'false');
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { waiting?: string | null } }
  ).__CODEPLAY_CONTEXT__?.waiting), { timeout: 30_000 }).toBe('next');

  expect(interactiveStarts).toBe(1);
  expect((await learningEvents(page)).filter((event) => event.type === 'run_success')).toHaveLength(0);
  await expect(page.locator('[data-target-output]')).toHaveCount(0);
  await expect(page.locator('[data-output-diff]')).toHaveCount(0);
  await expect(page.locator('.output-diagram')).toHaveCount(0);
});

test('double submit in a new challenge produces one real director call', async ({ page }) => {
  await openSceneAtStep(page, referencesChallenge, interactiveProject.scene, interactiveProject.waitStep, interactiveCode!);
  let calls = 0;
  await page.route('**/api/director', async (route) => {
    calls += 1;
    await route.continue();
  });
  const input = page.locator('#ramez-question');
  await input.fill('ما وظيفة المرجع في هذا المشروع؟');
  await page.evaluate(() => {
    const form = document.querySelector<HTMLFormElement>('[data-director-chat]');
    form?.requestSubmit();
    form?.requestSubmit();
  });
  await expect.poll(async () => (
    (await learningEvents(page)).filter((event) => event.type === 'director_done').length
  ), { timeout: 25_000 }).toBe(1);
  await page.waitForTimeout(300);
  expect(calls).toBe(1);
  expect((await learningEvents(page)).filter((event) => event.type === 'director_done')).toHaveLength(1);
});

test('idle help is offered once and is not repeated after opening the hint', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T08:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T10:00:00Z'));
  await openSceneAtStep(page, referencesChallenge, interactiveProject.scene, interactiveProject.waitStep, interactiveCode!);
  const idleCount = async () => (
    (await learningEvents(page)).filter((event) => event.type === 'idle_help_offer').length
  );

  await page.clock.runFor(50_000);
  await expect.poll(idleCount).toBe(1);
  const hint = page.locator('.coach-hint-action');
  await expect(hint).toBeVisible();
  await hint.click();
  await expect(hint).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { teacherReading?: boolean } }
  ).__CODEPLAY_CONTEXT__?.teacherReading)).toBe(false);

  // فتح العرض لا يبرر إعادته في المشهد نفسه بعد انقضاء cooldown.
  await page.clock.runFor(185_000);
  await expect.poll(idleCount).toBe(1);
  await expect(page.locator('.teacher-message')).toBeVisible();
});
