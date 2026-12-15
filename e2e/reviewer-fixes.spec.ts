import { expect, test, type Page } from '@playwright/test';

const starter = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';

async function openScene(page: Page, sceneId: string, code = starter) {
  await page.addInitScript(({ sceneId, code }) => {
    const key = 'codeplay-progress-v1';
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({
        state: {
          session: {
            challengeId: 'first-word', sceneId, stepIndex: 0, code,
            updatedAt: new Date().toISOString(),
          },
        },
        version: 3,
      }));
    }
    localStorage.setItem('codeplay-welcome-seen', 'true');
  }, { sceneId, code });
  await page.goto('/#lesson');
  await expect(page.locator('.cm-content')).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { scene?: string } }
  ).__CODEPLAY_CONTEXT__?.scene)).toBe(sceneId);
}

async function expandCoach(page: Page) {
  const input = page.locator('#ramez-question');
  if (await input.isVisible()) return;
  const shell = page.locator('[data-coach-dock]');
  if (await shell.evaluate((element) => element.classList.contains('is-sheet-collapsed'))) {
    await page.locator('.coach-collapsed-copy').click();
  }
  await page.locator('.coach-sheet-toggle').click();
  await expect(input).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
});

test('a finished program has no terminal run button or duplicate run action', async ({ page }) => {
  await openScene(page, 'task-more');
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { waiting?: string | null } }
  ).__CODEPLAY_CONTEXT__?.waiting)).toBe('run');

  await page.locator('.run-button').click();
  const terminal = page.getByTestId('interactive-terminal');
  await expect(terminal.locator('[data-terminal-output]')).toContainText('مرحبا', { timeout: 20_000 });
  await expect(page.locator('.run-button')).toBeEnabled({ timeout: 20_000 });
  await expect(page.getByTestId('terminal-run')).toHaveCount(0);
  await expect(terminal.getByRole('button', { name: 'تشغيل', exact: true })).toHaveCount(0);
});

test('the first challenge run button stays locked until the teacher requests a run', async ({ page }) => {
  await openScene(page, 'welcome');
  const run = page.locator('.run-button');
  await expect(run).toBeDisabled();
  await expect(run).toHaveAttribute('title', 'انتظر حتى يطلب المعلم التشغيل');

  await page.evaluate(({ code }) => {
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: {
        session: {
          challengeId: 'first-word', sceneId: 'tour', stepIndex: 6, code,
          updatedAt: new Date().toISOString(),
        },
      },
      version: 3,
    }));
  }, { code: starter });
  await page.reload();
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { scene?: string; waiting?: string | null } }
  ).__CODEPLAY_CONTEXT__)).toMatchObject({ scene: 'tour', waiting: 'next' });
  await expect(run).toBeDisabled();
  await expect(page.locator('.teacher-message')).toContainText('لا تضغطه الآن؛ سيأتي وقته');
  await expect(page.locator('.teacher-next')).toBeEnabled();

  await page.evaluate(({ code }) => {
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: {
        session: {
          challengeId: 'first-word', sceneId: 'task-name', stepIndex: 0, code,
          updatedAt: new Date().toISOString(),
        },
      },
      version: 3,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  }, { code: starter });
  await page.reload();
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { scene?: string; waiting?: string | null } }
  ).__CODEPLAY_CONTEXT__?.waiting)).toBe('run');
  await expect(page.locator('.run-button')).toBeEnabled();
});

test('next is disabled during a run wait so the student focuses on running the code', async ({ page }) => {
  await openScene(page, 'task-name');
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { waiting?: string | null } }
  ).__CODEPLAY_CONTEXT__?.waiting)).toBe('run');

  const next = page.locator('.teacher-next');
  const message = page.locator('.teacher-message');
  await expect(message).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  await expect(next).toBeVisible();
  await expect(next).toBeDisabled();
  await expect(next).toHaveAttribute('title', 'شغّل الكود أولاً');
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { scene?: string; waiting?: string | null } }
  ).__CODEPLAY_CONTEXT__)).toMatchObject({ scene: 'task-name', waiting: 'run' });
  const events = await page.evaluate(() => (
    JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state.learningEvents ?? []
  ) as Array<{ type: string }>);
  expect(events.some((event) => event.type === 'run_success')).toBe(false);
});

test('next advances normally when the scene is waiting for next', async ({ page }) => {
  await openScene(page, 'name-success');
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { waiting?: string | null } }
  ).__CODEPLAY_CONTEXT__?.waiting)).toBe('next');

  const next = page.locator('.teacher-next');
  await expect(next).toBeEnabled();
  await next.click();
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { scene?: string } }
  ).__CODEPLAY_CONTEXT__?.scene)).toBe('task-endl');
  await expect(page.locator('[data-learning-card="quick-check"]')).toBeVisible();
});

test('task-endl has a short question, collapsed example, and highlights both stream tokens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-endl');
  const card = page.locator('[data-learning-card="quick-check"]');
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute('data-question-id', 'endl-print');
  await expect(card.locator('.quick-check-heading')).toHaveText('سؤال واحد');
  await expect(card.locator('.learning-card-actions')).toHaveCount(0);
  const inlineToken = card.locator('.teacher-code-token').first();
  await expect(inlineToken).toHaveCSS('display', 'inline');
  await expect(inlineToken.locator('code')).toHaveCSS('border-top-width', '0px');
  await expect(inlineToken.locator('code')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  const prompt = (await card.locator('.quick-check-prompt').innerText()).trim();
  expect(prompt).toContain('endl');
  expect(Array.from(prompt).length).toBeLessThanOrEqual(100);
  const example = card.locator('details.quick-check-example');
  await expect(example).toBeVisible();
  expect(await example.evaluate((element) => (element as HTMLDetailsElement).open)).toBe(false);
  await expect(example.locator('pre')).toBeHidden();
  await expect(example.locator('pre')).toContainText('cout');
  await expect(example.locator('pre')).toContainText('<<');
  await expect(example.locator('pre')).toContainText('endl');

  await card.getByRole('button', { name: 'خطأ', exact: true }).click();
  await expect(card).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (
    window as unknown as { __CODEPLAY_CONTEXT__?: { waiting?: string | null } }
  ).__CODEPLAY_CONTEXT__?.waiting)).toBe('next');
  await page.locator('.teacher-next').click();
  const choices = page.locator('.coach-choices button');
  await expect(choices).toHaveCount(3);
  const labels = await choices.allTextContents();
  expect(labels).toEqual(['";"', '"<<"', '"<< endl;"']);
  await choices.first().click();

  await expect(page.locator('.cm-teacher-highlight').first()).toBeVisible();
  await expect.poll(async () => {
    const text = (await page.locator('.cm-teacher-highlight').allTextContents()).join(' ');
    return text.includes('<<') && text.includes('endl') && !text.includes(';') && !text.includes('cout');
  }).toBe(true);
  expect(await page.locator('.cm-teacher-highlight.cm-teacher-soft')).toHaveCount(
    await page.locator('.cm-teacher-highlight').count(),
  );
});

test('teacher memory keeps two complete questions across reload in the director request', async ({ page }) => {
  const requests: Array<Record<string, unknown>> = [];
  await page.route('**/api/director', async (route) => {
    requests.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
      body: [
        `event: message\ndata: ${JSON.stringify({ delta: `إجابة محلية ${requests.length}`, emotion: 'encouraging' })}\n\n`,
        `event: done\ndata: ${JSON.stringify({ mode: 'mock' })}\n\n`,
      ].join(''),
    });
  });
  await openScene(page, 'task-name');

  const ask = async (question: string) => {
    const previous = requests.length;
    await expandCoach(page);
    const input = page.locator('#ramez-question');
    await input.fill(question);
    await input.press('Enter');
    await expect.poll(() => requests.length).toBe(previous + 1);
    await expect(page.locator('[data-director-chat]')).toHaveAttribute('aria-busy', 'false');
    return requests[previous];
  };

  const first = 'لماذا نستخدم السهمين مع cout في هذا البرنامج؟';
  const second = 'ماذا يفعل endl في السطر الخامس؟';
  const third = 'ما الخطوة التالية بعد هذين السؤالين؟';
  await ask(first);
  await ask(second);
  await page.reload();
  await expect(page.locator('.cm-content')).toBeVisible({ timeout: 20_000 });
  const request = await ask(third);

  expect(request.question).toBe(third);
  const serialized = JSON.stringify(request);
  expect(serialized).toContain(first);
  expect(serialized).toContain(second);
});
