import { expect, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test';
import type { Challenge, CheckCondition, Scene } from '../src/types/scene';
import { tryCatchChallenge } from '../src/packs/cpp/scenes/tryCatch';
import { shapeFunctionsChallenge } from '../src/packs/cpp/scenes/shapeFunctions';
import { referencesChallenge } from '../src/packs/cpp/scenes/references';
import { pointersChallenge } from '../src/packs/cpp/scenes/pointers';
import { challengesByNumber } from '../src/packs/cpp/scenes/index';
import curriculumItems from '../src/packs/cpp/curriculum/challenges.json' with { type: 'json' };
import { bugBanks, questionBanks } from '../src/packs/cpp/curriculum/checks';
import { applyCodeReplacements, evaluateCheck } from '../src/engine/checks';
import { evaluateCodeStructure } from '../src/engine/CodeStructure';

const ACTIVE_CHALLENGE_KEY = 'codeplay-active-challenge';
const PROGRESS_STORAGE_KEY = 'codeplay-progress-v1';
const challenges = [tryCatchChallenge, shapeFunctionsChallenge, referencesChallenge, pointersChallenge];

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

interface ReferenceCondition {
  type: 'behaves_like' | 'mutate_and_run';
  referenceCode: string;
  tests: MutationTest[];
}

type StructureCondition = Parameters<typeof evaluateCodeStructure>[0];

interface TaskEntry {
  sceneId: string;
  condition: CheckCondition;
  reference: ReferenceCondition;
  structures: StructureCondition[];
}

interface BugEntry {
  id: string;
  failure: 'compile' | 'wrong_output' | 'runtime';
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

interface ExecutionPayload {
  ok: boolean;
  stdout: string;
  fullStdout?: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  signal?: string | null;
  timedOut: boolean;
  outputTruncated?: boolean;
  error?: string;
  files?: Record<string, string>;
}

function collect(
  condition: CheckCondition,
  references: ReferenceCondition[],
  structures: StructureCondition[],
): void {
  if (condition.type === 'behaves_like' || condition.type === 'mutate_and_run') {
    references.push(condition as unknown as ReferenceCondition);
  }
  if (condition.type === 'code_structure') structures.push(condition as StructureCondition);
  if (condition.type === 'all' || condition.type === 'any') {
    condition.conditions.forEach((child) => collect(child, references, structures));
  }
  if (condition.type === 'not') collect(condition.condition, references, structures);
}

function tasks(challenge: Challenge): TaskEntry[] {
  const entries: TaskEntry[] = [];
  const seen = new Set<CheckCondition>();
  for (const scene of challenge.scenes) {
    for (const step of scene.steps) {
      const condition = 'give_task' in step
        ? step.give_task.check
        : 'wait_for' in step ? step.wait_for.check : undefined;
      if (!condition || seen.has(condition)) continue;
      seen.add(condition);
      const references: ReferenceCondition[] = [];
      const structures: StructureCondition[] = [];
      collect(condition, references, structures);
      for (const reference of references) entries.push({ sceneId: scene.id, condition, reference, structures });
    }
  }
  return entries;
}

async function postWithRetry(request: APIRequestContext, data: unknown): Promise<APIResponse> {
  let response: APIResponse | undefined;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    response = await request.post('/api/sandbox/execute', { data });
    if (response.status() !== 429) return response;
    const retryAfter = Number(response.headers()['retry-after'] ?? response.headers()['x-ratelimit-reset']);
    const delay = Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter * 1000 + 250
      : Math.min(1000 * (attempt + 1), 5000);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  return response!;
}

async function executeSandbox(
  request: APIRequestContext,
  code: string,
  testCase: MutationTest,
  label: string,
): Promise<ExecutionPayload> {
  const response = await postWithRetry(request, {
    code,
    stdin: testCase.input ?? '',
    testSupport: testCase,
  });
  if (!response.ok()) {
    throw new Error(`${label}: HTTP ${response.status()} ${await response.text()}`);
  }
  return response.json() as Promise<ExecutionPayload>;
}

for (const challenge of challenges) {
  test(`@sandbox ${challenge.id}: every reference task and AST condition works with varied outputs`, async ({ request }) => {
    test.setTimeout(600_000);
    const entries = tasks(challenge);
    expect(entries.length, `${challenge.id}: reference task count`).toBeGreaterThanOrEqual(6);
    expect(entries.some((entry) => entry.structures.length > 0), `${challenge.id}: AST coverage`).toBe(true);

    for (const entry of entries) {
      for (const condition of entry.structures) {
        expect(
          evaluateCodeStructure(condition, entry.reference.referenceCode),
          `${challenge.id}/${entry.sceneId}: AST ${condition.rule}`,
        ).toBe(true);
        expect(
          evaluateCodeStructure(condition, 'int main(){}'),
          `${challenge.id}/${entry.sceneId}: AST ${condition.rule} must reject an empty implementation`,
        ).toBe(false);
      }

      expect(entry.reference.tests.length, `${challenge.id}/${entry.sceneId}: tests`).toBeGreaterThanOrEqual(2);
      const outputs: string[] = [];
      const rawOutputs: string[] = [];
      for (const [index, testCase] of entry.reference.tests.entries()) {
        const reference = applyCodeReplacements(entry.reference.referenceCode, testCase.replacements ?? []);
        expect(reference, `${challenge.id}/${entry.sceneId}: replacement ${index + 1} anchor`).not.toBeNull();
        const label = `${challenge.id}/${entry.sceneId}: reference test ${index + 1}`;
        const result = await executeSandbox(request, reference ?? '', testCase, label);
        expect(result.ok, `${label}: ${result.compileOutput || result.stderr || result.error}`).toBe(true);
        expect(result.timedOut, `${label}: must finish`).toBe(false);
        const output = result.fullStdout ?? result.stdout;
        const emptyRepeat = entry.sceneId === 'shape-functions-repeat' && testCase.input.trim() === '0';
        if (emptyRepeat) expect(output.trim(), `${label}: repeat(0) must be empty apart from its final newline`).toBe('');
        else expect(output.trim().length, `${label}: behavioral output must not be empty`).toBeGreaterThan(0);
        rawOutputs.push(output);
        outputs.push(`${output}\n${JSON.stringify(result.files ?? {})}`);

        const expectedFiles = testCase.expectedFiles ?? testCase.runs?.at(-1)?.expectedFiles;
        for (const [name, content] of Object.entries(expectedFiles ?? {})) {
          expect(result.files?.[name], `${label}: file ${name}`).toBe(content);
        }
      }
      expect(
        new Set(outputs.map((output) => output.trimEnd())).size,
        `${challenge.id}/${entry.sceneId}: inputs must produce varied behavior`,
      ).toBeGreaterThan(1);
      expect(evaluateCheck(entry.condition, {
        code: entry.reference.referenceCode,
        initialCode: entry.reference.referenceCode,
        output: rawOutputs[0] ?? '',
        result: {
          ok: true, stdout: rawOutputs[0] ?? '', stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 0,
        },
        customTestResults: entry.reference.tests.map(() => true),
        referenceOutputs: rawOutputs,
      }), `${challenge.id}/${entry.sceneId}: full acceptance condition`).toBe(true);
    }
  });

  test(`@sandbox ${challenge.id}: output questions and every bug pair prove failure then success`, async ({ request }) => {
    test.setTimeout(360_000);
    const questions = (questionBanks[challenge.id] ?? []) as QuestionEntry[];
    const outputQuestions = questions.filter((item) => item.type === 'output' && item.code);
    expect(outputQuestions.length, `${challenge.id}: output-question bank`).toBeGreaterThan(0);
    for (const question of outputQuestions) {
      expect(question.expectedOutput?.trim(), `${question.id}: declared expected output`).toBeTruthy();
      const result = await executeSandbox(
        request,
        question.code ?? '',
        { input: question.stdin ?? '' },
        question.id,
      );
      expect(result.ok, `${question.id}: ${result.compileOutput || result.stderr}`).toBe(true);
      expect(result.timedOut, `${question.id}: must finish`).toBe(false);
      expect(result.stdout.trimEnd(), question.id).toBe((question.expectedOutput ?? '').trimEnd());
    }

    const bugs = (bugBanks[challenge.id] ?? []) as BugEntry[];
    expect(bugs, `${challenge.id}: complete bug bank`).toHaveLength(6);
    for (const bug of bugs) {
      const broken = await executeSandbox(
        request,
        bug.buggyCode,
        { input: bug.stdin ?? '' },
        `${bug.id}: buggy program`,
      );
      if (bug.trick) {
        // الجولة الخادعة سليمة عمداً؛ يجب ألا يختلق الاختبار فشلاً غير موجود.
        expect(broken.ok, `${bug.id}: healthy trick must compile and run`).toBe(true);
        expect(broken.timedOut, `${bug.id}: healthy trick must finish`).toBe(false);
        expect(broken.stdout.trimEnd(), `${bug.id}: healthy trick output`).toBe(bug.expectedOutput.trimEnd());
      } else if (bug.allowTimeout) {
        expect(broken.ok, `${bug.id}: unbounded program must not succeed`).toBe(false);
        expect(
          Boolean(broken.timedOut || broken.outputTruncated),
          `${bug.id}: must stop by timeout or output cap`,
        ).toBe(true);
      } else if (bug.failure === 'compile') {
        expect(broken.ok, `${bug.id}: compile failure`).toBe(false);
        expect(
          broken.compileOutput,
          `${bug.id}: compiler diagnostic, not a transport failure`,
        ).toMatch(/error|fatal|expected|not declared|undeclared/i);
      } else if (bug.failure === 'runtime') {
        expect(broken.ok, `${bug.id}: runtime failure`).toBe(false);
        expect(broken.compileOutput, `${bug.id}: must compile before failing at runtime`).not.toMatch(/error:|fatal error:/i);
        expect(broken.timedOut, `${bug.id}: runtime failure is not a timeout`).toBe(false);
        expect(broken.error ?? '', `${bug.id}: must be a program failure, not transport failure`)
          .not.toMatch(/sandbox_unavailable|fetch|network|connection|transport/i);
        expect(
          typeof broken.exitCode === 'number' ? broken.exitCode !== 0 : Boolean(broken.signal),
          `${bug.id}: documented nonzero exit or termination signal`,
        ).toBe(true);
      } else {
        expect(broken.ok, `${bug.id}: wrong_output must compile and run`).toBe(true);
        expect(broken.timedOut, `${bug.id}: wrong_output must finish`).toBe(false);
        expect(
          broken.stdout.trimEnd(),
          `${bug.id}: wrong output must differ from the fixed output`,
        ).not.toBe(bug.expectedOutput.trimEnd());
      }

      const fixed = await executeSandbox(
        request,
        bug.fixedCode,
        { input: bug.stdin ?? '' },
        `${bug.id}: fixed program`,
      );
      expect(fixed.ok, `${bug.id}: fixed ${fixed.compileOutput || fixed.stderr || fixed.error}`).toBe(true);
      expect(fixed.timedOut, `${bug.id}: fixed program must finish`).toBe(false);
      expect(fixed.stdout.trimEnd(), `${bug.id}: fixed output`).toBe(bug.expectedOutput.trimEnd());
    }
  });
}

test('upcoming bug banks cover compile, wrong-output, runtime and healthy-trick contracts', () => {
  const bugs = challenges.flatMap((challenge) => (bugBanks[challenge.id] ?? []) as BugEntry[]);
  const failures = new Set(bugs.filter((bug) => !bug.trick).map((bug) => bug.failure));
  expect(failures.has('compile')).toBe(true);
  expect(failures.has('wrong_output')).toBe(true);
  expect(failures.has('runtime')).toBe(true);
  expect(bugs.some((bug) => bug.trick)).toBe(true);
});

test('map exposes nineteen playable stations and a dynamic final challenge', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    localStorage.setItem('codeplay-welcome-seen', 'true');
    sessionStorage.setItem('codeplay-map-greeted', '1');
  });
  await page.goto('/#map');
  await expect(page.locator('.map-screen')).toBeVisible();
  await expect(page.locator('.challenge-node')).toHaveCount(19);

  for (const challenge of challengesByNumber) {
    const node = page.locator(`.challenge-node[aria-label^="${challenge.number}."]`);
    const stop = page.locator('.journey-stop').filter({ has: node });
    await expect(node, `${challenge.id}: playable node`).toBeEnabled();
    await stop.locator('.challenge-info-card').click();
    await expect(page.locator('.preview-start'), `${challenge.id}: playable preview`).toBeEnabled();
    await page.locator('.preview-start').click();
    await expect(page.locator('.lesson-heading h1')).toHaveText(challenge.title);
    await page.getByRole('button', { name: 'رجوع', exact: true }).click();
    await expect(page.locator('.map-screen')).toBeVisible();
  }

  const finalItem = [...curriculumItems].sort((a, b) => a.number - b.number).at(-1)!;
  await expect(page.locator('.journey-finish strong')).toHaveText(finalItem.title);
  await expect(page.locator('.journey-finish small')).toContainText(finalItem.learn);
});

function projectScene(challenge: Challenge): Scene {
  const namedProject = challenge.scenes.find((scene) => scene.id === `${challenge.id}-project`);
  const project = challenge.scenes.filter((scene) => (
    /مشروع/.test(`${scene.title ?? ''} ${scene.goal ?? ''}`)
    && scene.steps.some((step) => 'give_task' in step)
  )).at(-1);
  const fallback = challenge.scenes.find((scene) => scene.steps.some((step) => 'give_task' in step));
  const scene = namedProject ?? project ?? fallback;
  if (!scene) throw new Error(`${challenge.id}: no resumable task scene`);
  return scene;
}

function sceneStarter(scene: Scene, challenge: Challenge): string {
  for (const step of scene.steps) {
    if ('set_code' in step) return step.set_code.code;
  }
  return challenge.starterCode;
}

async function currentSceneId(page: Page): Promise<string | undefined> {
  return page.evaluate(() => (window as unknown as {
    __CODEPLAY_CONTEXT__?: { scene?: string };
  }).__CODEPLAY_CONTEXT__?.scene);
}

for (const challenge of challenges) {
  test(`${challenge.id}: edited code and scene survive a real reload`, async ({ page }) => {
    const scene = projectScene(challenge);
    const starter = sceneStarter(scene, challenge);
    const marker = `// resume-${challenge.id}-proof`;
    await page.addInitScript(({ activeKey, progressKey, id, sceneId, code }) => {
      if (!localStorage.getItem('e2e-active-challenge-seeded')) {
        sessionStorage.setItem(activeKey, id);
        localStorage.setItem(activeKey, id);
        localStorage.setItem('e2e-active-challenge-seeded', id);
      }
      localStorage.setItem('codeplay-welcome-seen', 'true');
      if (localStorage.getItem(progressKey)) return;
      const session = { challengeId: id, sceneId, stepIndex: 0, code, updatedAt: new Date().toISOString() };
      localStorage.setItem(progressKey, JSON.stringify({
        state: { session, sessions: { [id]: session } },
        version: 3,
      }));
    }, {
      activeKey: ACTIVE_CHALLENGE_KEY,
      progressKey: PROGRESS_STORAGE_KEY,
      id: challenge.id,
      sceneId: scene.id,
      code: starter,
    });

    await page.goto('/#lesson');
    await expect(page.locator('.lesson-heading h1')).toHaveText(challenge.title);
    await expect.poll(() => currentSceneId(page)).toBe(scene.id);
    const editor = page.locator('.cm-content');
    await expect(editor).toHaveAttribute('contenteditable', 'true');
    await expect.poll(() => page.evaluate(() => (window as unknown as {
      __CODEPLAY_CONTEXT__?: { waiting?: string | null };
    }).__CODEPLAY_CONTEXT__?.waiting)).toBe('run');

    await editor.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText(`${marker}\n${starter}`);
    await expect.poll(() => page.evaluate(({ progressKey, id, sceneId, resumeMarker }) => {
      const state = JSON.parse(localStorage.getItem(progressKey) ?? '{}').state as {
        session?: { challengeId: string; sceneId: string; code: string };
        sessions?: Record<string, { challengeId: string; sceneId: string; code: string }>;
      };
      const saved = state.sessions?.[id] ?? state.session;
      return saved?.challengeId === id && saved.sceneId === sceneId && saved.code.includes(resumeMarker);
    }, { progressKey: PROGRESS_STORAGE_KEY, id: challenge.id, sceneId: scene.id, resumeMarker: marker })).toBe(true);

    await page.reload();
    await expect(page.locator('.lesson-heading h1')).toHaveText(challenge.title);
    await expect.poll(() => currentSceneId(page)).toBe(scene.id);
    await expect(page.locator('.cm-content')).toContainText(marker);
    expect(await page.evaluate((key) => localStorage.getItem(key), ACTIVE_CHALLENGE_KEY)).toBe(challenge.id);
  });
}
