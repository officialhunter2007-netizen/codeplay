import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const bugs = JSON.parse(readFileSync(new URL('../src/packs/cpp/curriculum/checks/bugs.json', import.meta.url), 'utf8')) as Array<{ id: string; buggyCode: string; fixedCode: string; expectedOutput: string; failure: string }>;
const questions = JSON.parse(readFileSync(new URL('../src/packs/cpp/curriculum/checks/questions.json', import.meta.url), 'utf8')) as Array<{ id: string; type: string; code?: string; expectedOutput?: string }>;

const starter = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';
const triangleCode = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "  *" << endl;\n    cout << " ***" << endl;\n    cout << "*****" << endl;\n    return 0;\n}\n';
const openQuoteCode = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا << endl;\n    return 0;\n}\n';

async function openScene(page: Page, sceneId: string) {
  await page.addInitScript(({ sceneId, starter }) => {
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId, stepIndex: 0, code: starter, updatedAt: new Date().toISOString() } },
      version: 1,
    }));
    if (sceneId !== 'welcome') localStorage.setItem('codeplay-welcome-seen', 'true');
  }, { sceneId, starter });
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
    await expect(shell).toHaveClass(/is-sheet-peek/);
  }
  await page.locator('.coach-sheet-toggle').click();
  await expect(shell).toHaveClass(/is-sheet-expanded/);
  await expect(input).toBeVisible();
}

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
}

test('challenge opens with Ramez introduction and keeps his message visible beside the highlight', async ({ page, browser }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'welcome');
  const message = page.locator('.teacher-message');
  await expect(message).toContainText('مرحباً! أنا المعلم عمرو');
  await expect(message).toContainText('خطوة بخطوة');

  const explainContext = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const explainPage = await explainContext.newPage();
  await openScene(explainPage, 'explain');
  const highlight = explainPage.locator('.cm-teacher-highlight').first();
  await expect(highlight).toHaveText('cout');
  const highlightStyle = await highlight.evaluate((element) => ({
    background: getComputedStyle(element).backgroundColor,
    rect: element.getBoundingClientRect().toJSON(),
  }));
  expect(highlightStyle.background).not.toBe('rgba(0, 0, 0, 0)');
  expect(highlightStyle.rect.width).toBeGreaterThan(0);
  await expect(explainPage.locator('.teacher-message')).toContainText('أداة الإخراج');
  const coach = await explainPage.locator('[data-coach-dock]').boundingBox();
  expect(coach?.height).toBeGreaterThan(100);
  const overlay = explainPage.locator('.spotlight-overlay.is-explain');
  await expect(overlay.locator('.spotlight-pointer')).toHaveAttribute('data-teacher-connector', 'true');
  await expect(overlay.locator('rect[mask]')).toHaveCount(0);
  await explainContext.close();
});

test('explain points to the intended operator and keeps code inside spoken chips', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'explain');

  const highlight = page.locator('.cm-teacher-highlight').first();
  await expect(highlight).toHaveText('cout');
  await expect(highlight).toHaveAttribute('data-teacher-anchor', 'true');
  await expect(page.locator('.spotlight-pointer')).toHaveAttribute('data-teacher-connector', 'true');

  await advanceTo(page, async () => (await highlight.textContent()) === '<<');
  await expect(highlight).toHaveText('<<');
  await expect(highlight).toHaveAttribute('data-teacher-anchor', 'true');
  const pointer = page.locator('.spotlight-pointer');
  await expect(pointer).toHaveAttribute('data-teacher-connector', 'true');
  expect(await pointer.evaluate((element) => (element as SVGPathElement).getTotalLength())).toBeGreaterThan(0);

  const coutCode = page.locator('.teacher-message .teacher-code-token code').filter({ hasText: /^cout$/ }).first();
  await advanceTo(page, async () => await coutCode.isVisible(), 20);
  await expect(coutCode).toBeVisible();
  await expect(coutCode).toHaveAttribute('aria-hidden', 'true');
  await expect(coutCode.locator('..').locator('.sr-only')).toContainText(/سي أوت|الطباعة/);
  const proseWithoutChips = await page.locator('.teacher-message').evaluate((element) => {
    const clone = element.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.teacher-code-token').forEach((chip) => chip.remove());
    return clone.textContent ?? '';
  });
  expect(proseWithoutChips).not.toContain('cout');
});

test('mobile explain card has no overlap or horizontal overflow and keeps readable controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'explain');
  const card = page.locator('[data-learning-card="quick-check"]');
  await advanceTo(page, async () => await card.isVisible(), 20);
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-coach-dock] .teacher-code-token').first()).toBeVisible();

  const coach = await page.locator('[data-coach-dock]').boundingBox();
  expect(coach).not.toBeNull();
  const dockClass = await page.locator('[data-coach-dock]').getAttribute('class') ?? '';
  expect(dockClass).toMatch(/is-sheet-(?:peek|expanded)/);
  if (dockClass.includes('is-sheet-expanded')) await expect(page.locator('.coach-sheet-backdrop')).toBeVisible();
  else await expect(page.locator('.coach-sheet-backdrop')).toHaveCount(0);
  const messageRect = await page.locator('.teacher-message').boundingBox();
  const cardRect = await card.boundingBox();
  expect(messageRect && cardRect ? overlaps(messageRect, cardRect) : 1).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
  for (const selector of ['[data-coach-dock]', '[data-learning-card="quick-check"]', '.teacher-message']) {
    const overflows = await page.locator(selector).evaluate((element) => element.scrollWidth > element.clientWidth + 1);
    expect(overflows, selector).toBe(false);
  }

  const optionRects = await card.locator('button').evaluateAll((buttons) => buttons.map((button) => {
    const rect = button.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  }));
  expect(optionRects.length).toBeGreaterThan(0);
  for (const rect of optionRects) {
    expect(rect.width).toBeGreaterThanOrEqual(44);
    expect(rect.height).toBeGreaterThanOrEqual(44);
  }

  const contrasts = await page.evaluate(() => {
    const channel = (value: number) => {
      const normalized = value / 255;
      return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (rgb: number[]) => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
    const contrast = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) return 0;
      const foreground = (getComputedStyle(element).color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      let current: Element | null = element;
      let background: number[] = [];
      while (current && background.length === 0) {
        const match = (getComputedStyle(current).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
        if (match.length === 3 || (match.length >= 4 && match[3] === 1)) background = match.slice(0, 3);
        current = current.parentElement;
      }
      if (foreground.length !== 3 || background.length !== 3 || [...foreground, ...background].some(Number.isNaN)) return 0;
      const first = luminance(foreground);
      const second = luminance(background);
      return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
    };
    return {
      message: contrast('.teacher-message'),
      code: contrast('[data-coach-dock] .teacher-code-token code'),
    };
  });
  expect(contrasts.message).toBeGreaterThanOrEqual(4.5);
  expect(contrasts.code).toBeGreaterThanOrEqual(4.5);
});

test('task three highlights cout visibly while the full coach message stays present', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'task-more');
  const highlight = page.locator('.cm-teacher-highlight').first();
  await expect(highlight).toHaveText('cout');
  await expect(highlight).toHaveClass(/cm-teacher-soft/);
  const rect = await highlight.boundingBox();
  expect(rect?.width).toBeGreaterThan(20);
  const background = await highlight.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(background).not.toBe('rgba(0, 0, 0, 0)');
  await expect(page.locator('.teacher-message')).toContainText('أضف سطراً جديداً');
  expect((await page.locator('[data-coach-dock]').boundingBox())?.height).toBeGreaterThan(100);
});

async function advanceTo(page: Page, predicate: () => Promise<boolean>, max = 16) {
  for (let index = 0; index < max; index += 1) {
    if (await predicate()) return;
    const next = page.locator('.teacher-next');
    if (await next.isVisible()) await next.click();
    await page.waitForTimeout(120);
  }
}

test('prediction card runs the code but keeps output hidden until the student chooses', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-endl');
  const quickCheck = page.locator('[data-learning-card="quick-check"]');
  await expect(quickCheck).toBeVisible({ timeout: 15_000 });
  await quickCheck.getByRole('button').first().click();
  const next = page.locator('.teacher-next');
  await expect(next).toBeEnabled({ timeout: 10_000 });
  await next.click();
  await page.locator('.run-button').click();
  const card = page.locator('[data-learning-card="prediction"]');
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.program-output')).toHaveCount(0);
  const dockClass = await page.locator('[data-coach-dock]').getAttribute('class') ?? '';
  expect(dockClass).toMatch(/is-sheet-(?:peek|expanded)/);
  if (dockClass.includes('is-sheet-expanded')) await expect(page.locator('.coach-sheet-backdrop')).toBeVisible();
  await card.getByRole('button', { name: 'مرحبا', exact: true }).click();
  await expect(page.locator('.program-output')).toContainText('مرحبا', { timeout: 20_000 });
  const events = await page.evaluate(() => JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state.learningEvents ?? []);
  expect(events.some((event: { type: string }) => event.type === 'prediction_result')).toBe(true);
});

test('quick check stays inside the dock, records mastery and comments on the misconception', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'explain');
  const card = page.locator('[data-learning-card="quick-check"]');
  await advanceTo(page, async () => await card.isVisible(), 20);
  await expect(card).toBeVisible({ timeout: 10_000 });
  await card.getByRole('button', { name: 'تقرأ من لوحة المفاتيح' }).click();
  await expect(page.locator('.teacher-message')).toContainText('cin', { timeout: 10_000 });
  const dockClass = await page.locator('[data-coach-dock]').getAttribute('class') ?? '';
  expect(dockClass).toMatch(/is-sheet-(?:peek|expanded)/);
  if (dockClass.includes('is-sheet-expanded')) await expect(page.locator('.coach-sheet-backdrop')).toBeVisible();
  else await expect(page.locator('.coach-sheet-backdrop')).toHaveCount(0);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state);
  expect(stored.studentCard.misconceptions).toContain('cout_reads_input');
});

test('interest question never appears after first success', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'victory');
  await expect(page.locator('[data-learning-card="interests"]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-learning-card="interests"]')).toHaveCount(0);
});

test('bug hunt accepts a typed line number and gives a closer hint for a wrong suspect', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'bug-round');
  const card = page.locator('[data-learning-card="bug-hunt"]');
  await expect(card).toBeVisible({ timeout: 10_000 });
  const lineField = page.locator('#ramez-question');
  await lineField.fill('1');
  await lineField.press('Enter');
  await expect(page.locator('.teacher-message')).toContainText('ليس هذا السطر');
  await expect(card).toContainText('تلميح');
  await lineField.fill('5');
  await lineField.press('Enter');
  await expect(card).toContainText('أصبت موضع الخلل');
  await expect(page.locator('.cm-content')).toBeVisible();
});

test('bug hunt explains wrong and correct typed line numbers', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'bug-round');
  const card = page.locator('[data-learning-card="bug-hunt"]');
  await expect(card).toBeVisible({ timeout: 10_000 });

  const lineField = page.locator('#ramez-question');
  await lineField.fill('4');
  await lineField.press('Enter');
  await expect(card).toContainText('اخترت السطر 4');
  await expect(card.locator('.bug-hint')).toContainText(/قارن نهاية أمر cout|موضع الخطأ بين cout وreturn/);
  await expect(card).toContainText(/ليس هذا السطر|قريب/);

  await lineField.fill('5');
  await lineField.press('Enter');
  await expect(card.locator('.bug-hunt-step')).toContainText('2');
  await expect(card).toContainText('أصبت موضع الخلل');
  await expect(card.locator('p').filter({ hasText: /الفاصلة|موضع الخلل/ }).first()).toBeVisible();
  await expect(card).toContainText(/أصلحه/);
  await expect(card).toContainText(/شغّل/);
  await expect(page.locator('.cm-content')).toBeVisible();
});

test('triangle finale shows a real teacher example before asking for the same output', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.route('**/api/execute', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true, stdout: '  *\n ***\n*****\n', stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1,
      }),
    });
  });
  await openScene(page, 'finale');

  const exampleOutput = page.locator('[data-testid="program-output"]');
  await expect(exampleOutput).toContainText('***', { timeout: 20_000 });
  await expect(page.locator('.cm-whole-editor-blurred')).toHaveCount(0);
  await expect(page.locator('[data-target-output]')).toHaveCount(0);
  await expect(page.locator('[data-output-diff]')).toHaveCount(0);
  await expect(page.locator('.output-diagram')).toHaveCount(0);
  await expect(page.locator('.teacher-message')).toContainText('ناتج حقيقي');

  await page.locator('.teacher-next').click();
  await expect(page.locator('.cm-whole-editor-blurred')).toHaveCount(0);
  await expect(exampleOutput).toContainText('***');
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(triangleCode);
  await page.locator('.run-button').click();
  await expect(page.locator('.teacher-message')).toContainText('المسافات', { timeout: 20_000 });
  const events = await page.evaluate(() => JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state.learningEvents ?? []);
  expect(events.some((event: { type: string }) => event.type === 'run_success')).toBe(true);
  for (let index = 0; index < 5 && !(await page.locator('.completion-card').isVisible()); index += 1) {
    await page.locator('.teacher-next').click();
    await page.waitForTimeout(150);
  }
  await expect(page.locator('.completion-card')).toBeVisible({ timeout: 10_000 });
});

test('finale replaces stale output with a real example and clears it after editing', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.route('**/api/execute', async (route) => {
    const request = route.request().postDataJSON() as { code?: string };
    const fixedBug = /cout\s*<<\s*"مرحبا"\s*<<\s*endl\s*;/.test(request.code ?? '');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        stdout: fixedBug ? 'مرحبا\n' : '*\n***\n*****\n',
        stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1,
      }),
    });
  });
  await openScene(page, 'bug-round');
  const card = page.locator('[data-learning-card="bug-hunt"]');
  await expect(card).toBeVisible({ timeout: 10_000 });
  const content = page.locator('.cm-content');
  const lineField = page.locator('#ramez-question');
  await lineField.fill('5');
  await lineField.press('Enter');
  await expect(card).toContainText('أصبت موضع الخلل');
  await expect(content).toHaveAttribute('contenteditable', 'true');
  await content.locator('.cm-line').nth(4).click();
  await page.keyboard.press('End');
  await page.keyboard.type(';');
  await page.locator('.run-button').click();

  await expect(page.locator('.program-output')).toContainText('***', { timeout: 20_000 });
  await expect(page.locator('.program-output')).not.toContainText('مرحبا');
  await expect(page.locator('[data-target-output]')).toHaveCount(0);
  await expect(page.locator('[data-output-diff]')).toHaveCount(0);

  await expect(page.locator('.teacher-message')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.teacher-message')).toContainText('ناتج حقيقي');
  await page.locator('.teacher-next').click();
  await expect(page.locator('.program-output')).toContainText('***');
  await content.locator('.cm-line').nth(4).click();
  await page.keyboard.press('End');
  await page.keyboard.type(' ');
  await expect(page.locator('.reference-output-panel .program-output')).toContainText('***');
  await expect(page.locator('[data-target-output]')).toHaveCount(0);
  await expect(page.locator('[data-output-diff]')).toHaveCount(0);
});

test('redesigned coach preserves single-step next messages and requested hints', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-01-01T08:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T10:00:00Z'));
  await openScene(page, 'tour');

  const coach = page.locator('[data-coach-dock]');
  const identity = coach.locator('.coach-message-meta');
  const chat = coach.locator('[data-director-chat]');
  const message = coach.locator('.teacher-message');
  const pending = coach.locator('.teacher-pending-message');
  const sceneBefore = await page.locator('.lesson-heading span').textContent();
  await expect(message).toContainText('هذا هو المحرر');
  await expect(identity).toBeVisible();
  await expect(identity).toContainText('عمرو');
  await expect(identity.locator('.ramez-avatar')).toBeVisible();
  await expect(chat).toBeVisible();
  await expect(chat.locator('#ramez-question')).toBeVisible();
  await expect(pending).toHaveCount(0);

  const initialMessage = (await message.textContent())?.trim() ?? '';
  await coach.locator('.teacher-next').click();
  await page.clock.runFor(5_000);
  await expect(message).toContainText('هذا زر التشغيل');
  await expect(message).not.toHaveText(initialMessage);
  await expect(coach.locator('.teacher-history-message').filter({ hasText: initialMessage })).toHaveCount(0);
  await expect(page.locator('.lesson-heading span')).toHaveText(sceneBefore ?? '');
  const afterOneNext = (await message.textContent())?.trim() ?? '';
  expect(afterOneNext.length).toBeGreaterThan(0);
  await page.clock.runFor(200);
  await expect(message).toHaveText(afterOneNext);
  await expect(pending).toHaveCount(0);

  await coach.locator('.teacher-next').click();
  await page.clock.runFor(5_000);
  await expect(message).toContainText('وهنا تظهر نتيجة');
  await coach.locator('.teacher-next').click();
  await page.clock.runFor(5_000);
  await expect(message).toContainText('هذا الكود');
  const beforeHint = (await message.textContent())?.trim() ?? '';
  await page.clock.runFor(38_000);
  const hint = coach.locator('.coach-hint-action');
  await expect(hint).toBeVisible();
  await expect(message).toHaveText(beforeHint);
  await expect(pending).toHaveCount(0);
  await hint.click();
  await page.clock.runFor(5_000);
  await expect(message).toContainText('اضغط زر التشغيل الأخضر');
  await expect(message).not.toHaveText('');
  await expect(page.locator('.lesson-heading span')).toHaveText(sceneBefore ?? '');
  await expect(identity).toBeVisible();
  await expect(chat).toBeVisible();
  await expect(pending).toHaveCount(0);
});

test('director typed question answers at 331px without changing the scene or hiding Ramez', async ({ page }) => {
  await page.setViewportSize({ width: 331, height: 844 });
  await openScene(page, 'task-more');
  const coach = page.locator('[data-coach-dock]');
  const message = coach.locator('.teacher-message');
  const avatar = coach.locator('.ramez-avatar').last();
  const sceneBefore = await page.locator('.lesson-heading span').textContent();
  const content = page.locator('.cm-content');
  await expect(content).toHaveAttribute('contenteditable', 'true');
  await content.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(openQuoteCode);

  await expandCoach(page);
  const input = page.locator('#ramez-question');
  await expect(input).toBeVisible();
  const inputRect = await input.boundingBox();
  expect(inputRect).not.toBeNull();
  expect(inputRect!.x).toBeGreaterThanOrEqual(0);
  expect(inputRect!.x + inputRect!.width).toBeLessThanOrEqual(331);
  expect(inputRect!.width).toBeGreaterThan(0);
  expect(inputRect!.height).toBeGreaterThanOrEqual(44);
  const initialMessage = (await message.textContent())?.trim() ?? '';
  const suggestionText = 'ما الخطأ في السطر؟';
  await input.fill(suggestionText);
  await expect(input).toHaveValue(suggestionText);
  await input.press('Enter');

  await expect(message).toContainText(/علامة (?:التنصيص|تنصيص)/);
  await expect(message).toContainText('السطر 5');
  await expect(message).not.toHaveText(initialMessage);
  await expect(message).toHaveAttribute('aria-busy', 'false');
  await expect(coach.locator('.teacher-history-message').filter({ hasText: initialMessage })).toHaveCount(0);
  await expect(coach.locator('.teacher-pending-message')).toHaveCount(0);
  await expect(input).toBeVisible();
  await expect(avatar).toBeVisible();
  await expect(page.locator('.lesson-heading span')).toHaveText(sceneBefore ?? '');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state.session.sceneId)).toBe('task-more');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
});

test('director chat answers without breaking the lesson', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-name');
  await expandCoach(page);
  const input = page.locator('#ramez-question');
  await input.fill('لماذا يظهر الخطأ في السطر الخامس؟');
  await input.press('Enter');
  await expect(page.locator('.teacher-message')).toContainText('السطر', { timeout: 20_000 });
  await expect.poll(async () => page.evaluate(() => {
    const events = JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state.learningEvents ?? [];
    return events.some((event: { type: string }) => event.type === 'director_done');
  }), { timeout: 20_000 }).toBe(true);
});

test('duplicate question submission produces one director request', async ({ page }) => {
  await openScene(page, 'task-name');
  let calls = 0;
  await page.route('**/api/director', async (route) => {
    calls += 1;
    await route.fulfill({
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
      body: [
        `event: message\ndata: ${JSON.stringify({ delta: 'سؤال واحد، وشرح واحد.', emotion: 'encouraging' })}\n\n`,
        `event: done\ndata: ${JSON.stringify({ mode: 'live' })}\n\n`,
      ].join(''),
    });
  });

  await page.locator('#ramez-question').fill('ما وظيفة cout؟');
  await page.evaluate(() => {
    const form = document.querySelector<HTMLFormElement>('[data-director-chat]');
    form?.requestSubmit();
    form?.requestSubmit();
  });
  await expect(page.locator('.teacher-message')).toContainText('سؤال واحد', { timeout: 15_000 });
  expect(calls).toBe(1);
});

test('director network failure keeps the lesson alive with an immediate fallback', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-name');
  await page.route('**/api/director', (route) => route.abort());
  await expandCoach(page);
  await page.locator('#ramez-question').fill('لماذا لا يعمل الكود؟');
  await page.locator('#ramez-question').press('Enter');
  await expect(page.locator('.teacher-message')).toContainText('تعذر الاتصال', { timeout: 10_000 });
  await expect(page.locator('.cm-content')).toBeVisible();
});

test('quote errors and code questions replace the coach message automatically without advancing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-more');
  const message = page.locator('.teacher-message');
  const pending = page.locator('.teacher-pending-message');
  const sceneBefore = await page.locator('.lesson-heading span').textContent();
  await expect(message).toContainText('أضف سطراً جديداً');
  const initialMessage = (await message.textContent())?.trim() ?? '';
  expect(initialMessage).toContain('أضف سطراً جديداً');

  const content = page.locator('.cm-content');
  await expect(content).toHaveAttribute('contenteditable', 'true');
  await content.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(openQuoteCode);
  await page.locator('.run-button').click();

  const outputError = page.locator('.output-panel .compile-error-content');
  await expect(outputError).toContainText(/علامة (?:التنصيص|تنصيص)/, { timeout: 20_000 });
  await expect(outputError).not.toContainText(/فاصلة منقوطة/);
  const technical = page.locator('.output-panel [data-technical-details]');
  await expect(technical).not.toHaveAttribute('open', '');
  await expect(technical.locator('.technical-output')).toContainText(/missing terminating|unterminated|error/i);
  await expect(technical.locator('.technical-output')).not.toContainText('main.cpp.cpp');
  await expect(message).toContainText(/علامة (?:التنصيص|تنصيص)/);
  await expect(message).toContainText(/مرحبا|<< endl|السطر 5/);
  await expect(message).not.toContainText(/فاصلة منقوطة/);
  await expect(message).toHaveAttribute('aria-busy', 'false');
  await expect.poll(() => page.locator('.cm-line').evaluateAll((lines) => lines.findIndex((line) => line.querySelector('[data-teacher-anchor="true"]')) + 1)).toBe(5);
  await expect(pending).toHaveCount(0);
  await expect(page.locator('.teacher-history-message').filter({ hasText: initialMessage })).toHaveCount(0);
  await expect(page.locator('.lesson-heading span')).toHaveText(sceneBefore ?? '');
  await expect(page.locator('.teacher-next')).toBeDisabled();
  const errorMessage = (await message.textContent())?.trim() ?? '';
  expect(errorMessage).not.toBe(initialMessage);

  await expandCoach(page);
  const input = page.locator('#ramez-question');
  await input.fill('ما الخطأ؟ لا ألاحظ شيئًا');
  await input.press('Enter');
  await expect(message).toContainText(/علامة (?:التنصيص|تنصيص)/);
  await expect(message).toContainText(/مرحبا|<< endl|السطر 5/);
  await expect(message).not.toContainText('سؤالك يستحق الفضول');
  await expect(message).not.toContainText(/فاصلة منقوطة/);
  await expect(message).toHaveAttribute('aria-busy', 'false');
  await expect(pending).toHaveCount(0);
  await expect(page.locator('.teacher-history-message').filter({ hasText: errorMessage })).toHaveCount(0);
  await expect(page.locator('.lesson-heading span')).toHaveText(sceneBefore ?? '');
  await expect(page.locator('.teacher-next')).toBeDisabled();
});

test('Arabic string editing keeps bidi order, deletion and insertion stable', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'task-name');
  await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable', 'true');

  const placeCursor = (offset: number) => page.evaluate((offset) => {
    const line = document.querySelectorAll('.cm-line')[4];
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    let node: Text | null = null;
    let word = '';
    while (walker.nextNode()) {
      const candidate = walker.currentNode as Text;
      const match = candidate.textContent?.match(/[\u0600-\u06FF]+/);
      if (match) { node = candidate; word = match[0]; break; }
    }
    if (!node) throw new Error('Arabic string node was not rendered');
    const start = node.textContent!.indexOf(word);
    const range = document.createRange();
    range.setStart(node, start + Math.min(offset, word.length));
    range.setEnd(node, start + Math.min(offset, word.length));
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    (document.querySelector('.cm-content') as HTMLElement).focus();
  }, offset);

  await placeCursor(5);
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('ب');
  await expect(page.locator('.cm-content')).toContainText('مرحب');
  await expect(page.locator('.cm-content')).not.toContainText('مرحبا');

  await placeCursor(0);
  await page.keyboard.press('Delete');
  await page.keyboard.type('ل');
  await expect(page.locator('.cm-content')).toContainText('لرحب');
  expect(pageErrors, pageErrors.join('\n')).toEqual([]);
});

test('first tour run shows the real output instead of a prediction card', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'tour');
  for (let index = 0; index < 6; index += 1) {
    if (await page.locator('.cm-content').getAttribute('contenteditable') === 'true') break;
    const next = page.locator('.teacher-next');
    if (await next.isEnabled()) await next.click();
    await page.waitForTimeout(500);
  }
  await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable', 'true', { timeout: 15_000 });
  await expect(page.locator('[data-learning-card="prediction"]')).toHaveCount(0);
  await page.locator('.run-button').click();
  await expect(page.locator('.output-panel')).toContainText('مرحبا', { timeout: 15_000 });
  await expect(page.locator('[data-learning-card="prediction"]')).toHaveCount(0);
  await expect(page.locator('.lesson-heading span')).toContainText('لحظة الانتصار');
});

test('student code is restored after leaving and reopening mid-challenge', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript(({ starter }) => {
    if (!localStorage.getItem('codeplay-progress-v1')) {
      const session = { challengeId: 'first-word', sceneId: 'task-name', stepIndex: 0, code: starter, updatedAt: new Date().toISOString() };
      localStorage.setItem('codeplay-progress-v1', JSON.stringify({
        state: { session, sessions: { 'first-word': session } },
        version: 3,
      }));
    }
    localStorage.setItem('codeplay-welcome-seen', 'true');
  }, { starter });
  await page.goto('/#lesson');
  const content = page.locator('.cm-content');
  await expect(content).toBeVisible();
  await content.locator('.cm-line').nth(4).click();
  await page.keyboard.press('End');
  await page.keyboard.type(' //restore-check');
  await page.waitForTimeout(500);
  await expect(content).toContainText('restore-check');
  await page.reload();
  await expect(page.locator('.cm-content')).toContainText('restore-check', { timeout: 15_000 });
});

test('teacher explanation survives leaving and reopening the challenge', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'task-name');
  const message = page.locator('.teacher-message');
  await expect(message).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 });
  const explanation = (await message.innerText()).trim();
  expect(explanation.length).toBeGreaterThan(0);

  await page.goto('/');
  await page.goto('/#lesson');
  await expect(page.locator('.teacher-message')).toHaveText(explanation, { timeout: 15_000 });
});

test('resuming restores the exact scene step, not the scene beginning', async ({ page }) => {
  await page.addInitScript(() => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو" << endl;\n    cout << "أتعلم C++" ;\n    return 0;\n}\n';
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'more-success', stepIndex: 5, code, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  });
  await page.goto('/#lesson');
  await expect(page.locator('[data-learning-card="tap-line"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable', 'true');
});

test('the line-number field advances the tap-line question', async ({ page }) => {
  await page.addInitScript(() => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو" << endl;\n    cout << "أتعلم C++" ;\n    return 0;\n}\n';
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'more-success', stepIndex: 5, code, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  });
  await page.goto('/#lesson');
  const input = page.locator('#ramez-question');
  await expect(input).toBeVisible();
  await input.fill('6');
  await input.press('Enter');
  await expect(page.locator('[data-learning-card="tap-line"]')).toHaveCount(0);
});

test('teacher question field still accepts text while a line question is waiting', async ({ page }) => {
  await page.addInitScript(() => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو" << endl;\n    cout << "أتعلم C++" ;\n    return 0;\n}\n';
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'more-success', stepIndex: 5, code, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  });
  await page.goto('/#lesson');
  const card = page.locator('[data-learning-card="tap-line"]');
  await expect(card).toBeVisible({ timeout: 15_000 });
  const input = page.locator('#ramez-question');
  await expect(input).toHaveAttribute('placeholder', 'اسأل عمرو عن الكود…');
  await input.fill('لماذا هذا السطر يطبع النص؟');
  await expect(input).toHaveValue('لماذا هذا السطر يطبع النص؟');
  await input.press('Enter');
  await expect(card).toBeVisible();
  await input.fill('6');
  await input.press('Enter');
  await expect(card).toHaveCount(0);
});

test('teacher can write a demo, blur it, run it, then restore the student code', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 760 });
  const starter = '#include <iostream>\nusing namespace std;\n\nint main() {\n    // اكتب برنامجك هنا\n    return 0;\n}\n';
  const demo = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';
  await page.addInitScript((code) => {
    localStorage.setItem('codeplay-welcome-seen', 'true');
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'finale', stepIndex: 0, code, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
  }, starter);
  let directorCalls = 0;
  await page.route('**/api/director', async (route) => {
    directorCalls += 1;
    const events = directorCalls === 1
      ? [
          `event: message\ndata: ${JSON.stringify({ delta: 'سأعرض مثالاً عملياً.', emotion: 'encouraging' })}\n\n`,
          `event: tool\ndata: ${JSON.stringify({ action: { type: 'write_code', text: demo, mode: 'instant' } })}\n\n`,
          `event: tool\ndata: ${JSON.stringify({ action: { type: 'blur', target: 'editor' } })}\n\n`,
          `event: tool\ndata: ${JSON.stringify({ action: { type: 'run_code' } })}\n\n`,
        ]
      : [
          `event: message\ndata: ${JSON.stringify({ delta: 'أعدت كودك، جرّب كتابته الآن.', emotion: 'encouraging' })}\n\n`,
          `event: tool\ndata: ${JSON.stringify({ action: { type: 'unblur', target: 'editor' } })}\n\n`,
          `event: tool\ndata: ${JSON.stringify({ action: { type: 'restore_code' } })}\n\n`,
        ];
    await route.fulfill({
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
      body: `${events.join('')}event: done\ndata: ${JSON.stringify({ mode: 'live' })}\n\n`,
    });
  });

  await page.goto('/#lesson');
  const editor = page.locator('.cm-content');
  await expect(page.locator('.reference-output-panel .program-output')).toContainText('***', { timeout: 20_000 });
  await page.locator('.teacher-next').click();
  await expect(editor).toContainText('اكتب ثلاثة أوامر cout هنا', { timeout: 15_000 });
  const beforeDemo = await editor.innerText();
  const input = page.locator('#ramez-question');
  await input.fill('اكتب الكود ثم أخفه وأظهر لي الناتج');
  await input.press('Enter');

  await expect(page.locator('.cm-whole-editor-blurred')).toHaveCount(1, { timeout: 15_000 });
  await expect(editor).toContainText('cout << "مرحبا" << endl');
  await expect(page.locator('.output-panel:not(.reference-output-panel) .program-output')).toContainText('مرحبا', { timeout: 20_000 });
  expect(directorCalls).toBe(1);

  await input.fill('أظهر الكود وأعده لي');
  await input.press('Enter');
  await expect(page.locator('.cm-whole-editor-blurred')).toHaveCount(0, { timeout: 15_000 });
  await expect.poll(() => editor.innerText()).toBe(beforeDemo);
  expect(directorCalls).toBe(2);
});

test('Enter keeps the previous line indentation and leaves it editable', async ({ page }) => {
  await page.addInitScript(() => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو" ;\n    return 0;\n}\n';
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'task-more', stepIndex: 0, code, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  });
  await page.goto('/#lesson');
  const line = page.locator('.cm-line').nth(4);
  await line.click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('cout << "سطر";');
  await expect(page.locator('.cm-line').nth(5)).toHaveText(/^\s{4}cout/);
});

test('deletes punctuation after an Arabic string without bidi cursor drift', async ({ page }) => {
  await page.addInitScript(() => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو" ;;\n    return 0;\n}\n';
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'task-more', stepIndex: 0, code, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  });
  await page.goto('/#lesson');
  const line = page.locator('.cm-line').nth(4);
  await expect(line).toContainText('عمرو');
  await line.click();
  await page.keyboard.press('End');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await expect(line).not.toContainText(';;');
  await expect(line).toContainText('عمرو');
});

test('asking Ramez returns focus to the code so Backspace edits the editor', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'task-name');
  const input = page.locator('#ramez-question');
  await expect(input).toBeVisible();
  await input.fill('لماذا فاصلتان؟');
  await input.press('Enter');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('.cm-content')))).toBe(true);
});

test('a successful run that misses the task gets an immediate explanation', async ({ page }) => {
  await page.addInitScript(() => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو" ;\n    cout << "أتعلم C++" ;\n    return 0;\n}\n';
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'task-more', stepIndex: 0, code, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  });
  await page.goto('/#lesson');
  await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable', 'true');
  await page.locator('.run-button').click();
  await expect(page.locator('.teacher-message')).toContainText('endl', { timeout: 10_000 });
  await expect(page.locator('.teacher-message')).toContainText('سطر');
});

test('resuming a task scene keeps the editor editable', async ({ page }) => {
  await page.addInitScript(() => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'task-endl', stepIndex: 0, code, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  });
  await page.goto('/#lesson');
  await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable', 'true');
});

test('does not add semicolons when the real mistake is a stray stream operator', async ({ page }) => {
  await page.addInitScript(() => {
    const broken = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" <;\n    return 0;\n}\n';
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'task-name', stepIndex: 0, code: broken, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  });
  await page.goto('/#lesson');
  await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable', 'true');
  await page.locator('.run-button').click();
  await expect(page.locator('.teacher-message')).toContainText('سهم');
  await page.locator('.run-button').click();
  const consent = page.locator('[data-teacher-intervention="consent"]');
  await expect(consent).toBeVisible({ timeout: 10_000 });
  await consent.getByRole('button', { name: 'نعم، ابدأ' }).click();
  await expect(page.locator('.teacher-message')).toContainText('سأتدخل', { timeout: 10_000 });
  await expect(page.locator('.cm-content')).not.toContainText('<;', { timeout: 20_000 });
  await expect(page.locator('.teacher-message')).toContainText('اكتمل الإصلاح', { timeout: 20_000 });
});

test('teacher fixes the same compile error by himself after two failed runs', async ({ page }) => {
  await page.addInitScript(() => {
    const broken = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl\n    return 0;\n}\n';
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'task-name', stepIndex: 0, code: broken, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  });
  await page.goto('/#lesson');
  await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable', 'true');
  await page.locator('.run-button').click();
  await expect(page.locator('.teacher-message')).toContainText('فاصلة منقوطة');
  await page.locator('.run-button').click();
  const message = page.locator('.teacher-message');
  const consent = page.locator('[data-teacher-intervention="consent"]');
  await expect(consent).toBeVisible({ timeout: 10_000 });
  await consent.getByRole('button', { name: 'نعم، ابدأ' }).click();
  await expect(page.locator('.cm-content')).toContainText('endl;', { timeout: 20_000 });
  await expect(message).toContainText('اكتمل الإصلاح', { timeout: 20_000 });
  await expect(message).toContainText('اضغط «شغّل»');
  await expect(page.locator('.teacher-next')).toBeDisabled();
});

test('every bug-bank pair is verified by the isolated compiler and runner', async ({ request }) => {
  test.setTimeout(90_000);
  for (const bug of bugs) {
    const broken = await request.post('/api/execute', { data: { code: bug.buggyCode, stdin: '' } });
    expect(broken.ok(), `${bug.id} request`).toBe(true);
    const brokenResult = await broken.json() as { ok: boolean; stdout: string };
    expect(bug.failure === 'compile' ? brokenResult.ok : brokenResult.stdout.trimEnd() === bug.expectedOutput.trimEnd(), `${bug.id} must fail as documented`).toBe(false);
    const fixed = await request.post('/api/execute', { data: { code: bug.fixedCode, stdin: '' } });
    const fixedResult = await fixed.json() as { ok: boolean; stdout: string };
    expect(fixedResult.ok, `${bug.id} fixed code compiles`).toBe(true);
    expect(fixedResult.stdout.trimEnd(), `${bug.id} fixed output`).toBe(bug.expectedOutput.trimEnd());
  }
});

test('every output question is verified by actually running its code', async ({ request }) => {
  test.setTimeout(60_000);
  for (const question of questions.filter((item) => item.type === 'output')) {
    const response = await request.post('/api/execute', { data: { code: question.code, stdin: '' } });
    const result = await response.json() as { ok: boolean; stdout: string };
    expect(result.ok, question.id).toBe(true);
    expect(result.stdout.trimEnd(), question.id).toBe(question.expectedOutput?.trimEnd());
  }
});

test('style guide exposes both themes and the tokenized components', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#styleguide');
  await expect(page.getByRole('heading', { name: 'دليل أنماط CodePlay' })).toBeVisible();
  await expect(page.getByText('الألوان الدلالية')).toBeVisible();
  await page.getByRole('button', { name: /الوضع الداكن|الوضع الفاتح/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', /dark|light/);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  expect(overflow).toBe(false);
});
