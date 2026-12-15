import { test, expect, type Locator, type Page } from '@playwright/test';

const starter = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';

async function seedScene(page: Page, sceneId: string) {
  await page.addInitScript(({ sceneId, starter }) => {
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId, stepIndex: 0, code: starter, updatedAt: new Date().toISOString() } },
      version: 1,
    }));
    if (sceneId !== 'welcome') localStorage.setItem('codeplay-welcome-seen', 'true');
  }, { sceneId, starter });
}

async function openScene(page: Page, sceneId: string) {
  await seedScene(page, sceneId);
  await page.goto('/#lesson');
  await expect(page.locator('.cm-content')).toBeVisible({ timeout: 20_000 });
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

type Box = { x: number; y: number; width: number; height: number };
type LayoutBoxes = { teacher: Box; editor: Box; input: Box };
type InteractionBoxes = LayoutBoxes & { message: Box; primary: Box };

async function requiredBox(locator: Locator, label: string): Promise<Box> {
  const box = await locator.boundingBox();
  expect(box, `${label} box`).not.toBeNull();
  return box!;
}

async function layoutBoxes(page: Page, inputSelector: string): Promise<LayoutBoxes> {
  const teacher = await page.locator('[data-coach-dock]').boundingBox();
  const editor = await page.locator('.editor-panel').boundingBox();
  const input = await page.locator(inputSelector).boundingBox();
  expect(teacher, 'teacher layer box').not.toBeNull();
  expect(editor, 'editor box').not.toBeNull();
  expect(input, `${inputSelector} box`).not.toBeNull();
  return { teacher: teacher!, editor: editor!, input: input! };
}

function expectLayoutClose(actual: LayoutBoxes, expected: LayoutBoxes, sample: string) {
  for (const region of ['teacher', 'editor', 'input'] as const) {
    for (const dimension of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(actual[region][dimension] - expected[region][dimension]), `${sample}: ${region}.${dimension}`).toBeLessThanOrEqual(1);
    }
  }
}

async function interactionBoxes(page: Page): Promise<InteractionBoxes> {
  const layout = await layoutBoxes(page, '#ramez-question');
  const message = await requiredBox(page.locator('[data-coach-message]'), 'coach message');
  const primary = await requiredBox(page.locator('[data-coach-dock] .teacher-next'), 'primary coach action');
  return { ...layout, message, primary };
}

function expectInteractionLayoutClose(actual: InteractionBoxes, expected: InteractionBoxes, sample: string) {
  expectLayoutClose(actual, expected, sample);
  for (const region of ['message', 'primary'] as const) {
    for (const dimension of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(actual[region][dimension] - expected[region][dimension]), `${sample}: ${region}.${dimension}`).toBeLessThanOrEqual(1);
    }
  }
}

const viewports = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
];

for (const viewport of viewports) {
  for (const scene of ['welcome', 'task-name']) {
    test(`no-cover ${scene} ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      await openScene(page, scene);
      const coach = await page.locator('[data-coach-dock]').boundingBox();
      expect(coach).not.toBeNull();
      for (const selector of ['.editor-panel', '.output-panel', '.run-button', '.symbols-bar', '.lesson-topbar']) {
        const protectedLocator = page.locator(selector);
        if (selector === '.symbols-bar' && await protectedLocator.count() === 0) continue;
        const protectedRect = await protectedLocator.boundingBox();
        expect(protectedRect, selector).not.toBeNull();
        expect(overlaps(coach!, protectedRect!), `${scene}: coach intersects ${selector}`).toBe(0);
      }
      const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      expect(horizontalOverflow).toBe(false);
      await page.screenshot({ path: testInfo.outputPath(`${scene}-${viewport.width}x${viewport.height}.png`) });
    });
  }
}

test('student keeps focus through Arabic editing and fifty continuous characters', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-more');
  const line = page.locator('.cm-line').nth(4);
  await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable', 'true');
  await line.click();
  await page.keyboard.press('Home');
  await page.keyboard.press('Shift+End');
  await page.keyboard.type('    cout << "ليان" << endl;');
  await expect(page.locator('.cm-content')).toContainText('ليان');
  await page.waitForTimeout(300);
  const coachBefore = await page.locator('[data-coach-dock]').boundingBox();
  await page.keyboard.press('End');
  const text = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwx';
  await page.keyboard.type(text, { delay: 8 });
  await expect(page.locator('.cm-content')).toContainText(text);
  await expect(page.locator('.cm-content')).toBeFocused();
  expect(await page.locator('[data-coach-dock]').boundingBox()).toEqual(coachBefore);
  await expect(page.locator('.teacher-message')).toBeVisible();
});

test('editor and coach geometry stay fixed while typing thirty Arabic characters', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-more');
  const content = page.locator('.cm-content');
  const teacher = page.locator('[data-coach-dock]');
  await expect(content).toHaveAttribute('contenteditable', 'true');
  await expect(page.locator('.teacher-message')).toHaveAttribute('aria-busy', 'false');
  await page.locator('.cm-line').nth(4).click();
  await page.keyboard.press('End');
  // The sheet intentionally collapses once when typing starts; sample after that transition settles.
  await page.keyboard.type('a');
  await page.waitForTimeout(400);
  // The content document may grow when a long line wraps; the visible editor viewport must not jump.
  const before = await layoutBoxes(page, '.cm-editor');
  const compactBefore = await teacher.evaluate((element) => element.classList.contains('is-compact'));
  const arabic = 'مرحبا'.repeat(6);
  const characters = Array.from(arabic);
  expect(characters).toHaveLength(30);

  await page.keyboard.type(characters.slice(0, 15).join(''), { delay: 10 });
  const during = await layoutBoxes(page, '.cm-editor');
  expectLayoutClose(during, before, 'after fifteen Arabic characters');
  expect(await teacher.evaluate((element) => element.classList.contains('is-compact'))).toBe(compactBefore);

  await page.keyboard.type(characters.slice(15).join(''), { delay: 10 });
  const after = await layoutBoxes(page, '.cm-editor');
  expectLayoutClose(after, before, 'after thirty Arabic characters');
  expect(await teacher.evaluate((element) => element.classList.contains('is-compact'))).toBe(compactBefore);
  await expect(content).toContainText(arabic);
  await expect(content).toBeFocused();
});

test('DirectorChat keeps its input, editor and coach geometry stable during Arabic typing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-name');
  await expandCoach(page);
  const input = page.locator('#ramez-question');
  const teacher = page.locator('[data-coach-dock]');
  await expect(input).toBeVisible();
  // Sample settled states, not individual animation frames from legacy CSS.
  await page.waitForTimeout(400);
  const before = await layoutBoxes(page, '#ramez-question');
  const compactBefore = await teacher.evaluate((element) => element.classList.contains('is-compact'));
  const arabic = 'مرحبا'.repeat(6);
  const characters = Array.from(arabic);
  expect(characters).toHaveLength(30);

  await input.pressSequentially(characters.slice(0, 15).join(''), { delay: 10 });
  const during = await layoutBoxes(page, '#ramez-question');
  expectLayoutClose(during, before, 'DirectorChat after fifteen Arabic characters');
  expect(await teacher.evaluate((element) => element.classList.contains('is-compact'))).toBe(compactBefore);

  await input.pressSequentially(characters.slice(15).join(''), { delay: 10 });
  const after = await layoutBoxes(page, '#ramez-question');
  expectLayoutClose(after, before, 'DirectorChat after thirty Arabic characters');
  expect(await teacher.evaluate((element) => element.classList.contains('is-compact'))).toBe(compactBefore);
  await expect(input).toHaveValue(arabic);
  await expect(input).toBeVisible();
});

test('331x548 bottom sheet keeps identity, actions and ordering clear', async ({ page }) => {
  await page.setViewportSize({ width: 331, height: 548 });
  await openScene(page, 'welcome');

  const coach = page.locator('[data-coach-dock]');
  await expect(coach).toHaveClass(/is-sheet-peek/);
  const collapsedPreview = coach.locator('.coach-collapsed-preview');
  await expect(collapsedPreview).toBeVisible();
  const teacherPortrait = coach.getByRole('img', { name: 'المعلم عمرو', exact: true });
  await expect(teacherPortrait).toBeVisible();
  const portraitStyle = await teacherPortrait.evaluate((image) => {
    const style = getComputedStyle(image);
    return {
      tag: image.tagName,
      loaded: (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0,
      radius: style.borderRadius,
      clip: style.clipPath,
      fit: style.objectFit,
    };
  });
  expect(portraitStyle).toMatchObject({ tag: 'IMG', loaded: true, radius: '999px', fit: 'cover' });
  expect(portraitStyle.clip).toContain('circle');
  await expect(coach.locator('.coach-collapsed-copy strong')).toHaveText('عمرو');
  await expect(coach.locator('.coach-collapsed-copy')).toContainText('مرحب');

  const coachBox = await requiredBox(coach, 'coach');
  for (const selector of ['.editor-panel', '.output-panel', '.run-button', '.lesson-topbar']) {
    const protectedRect = await requiredBox(page.locator(selector), selector);
    expect(overlaps(coachBox, protectedRect), `coach intersects ${selector}`).toBe(0);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), 'page horizontal overflow').toBe(false);
  for (const target of await coach.locator('button:visible').all()) {
    const box = await requiredBox(target, 'sheet action');
    expect(box.width).toBeGreaterThanOrEqual(40);
    expect(box.height).toBeGreaterThanOrEqual(40);
  }

  await page.locator('.coach-sheet-toggle').click();
  await expect(coach).toHaveClass(/is-sheet-expanded/);
  await expect(page.locator('.coach-sheet-backdrop')).toBeVisible();
  const message = coach.locator('[data-coach-message]');
  const primary = coach.locator('.teacher-next');
  const chat = coach.locator('[data-director-chat]');
  const input = chat.getByRole('textbox');
  await expect(message).toBeVisible();
  await expect(primary).toBeVisible();
  await expect(input).toBeVisible();
  await expect(input).toBeInViewport({ ratio: 1 });
  const order = await coach.evaluate((root) => {
    const messageElement = root.querySelector('[data-coach-message]');
    const actionElement = root.querySelector('.teacher-next');
    const chatElement = root.querySelector('[data-director-chat]');
    const precedes = (a: Element | null, b: Element | null) => Boolean(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
    return { messageBeforeAction: precedes(messageElement, actionElement), actionBeforeChat: precedes(actionElement, chatElement) };
  });
  expect(order).toEqual({ messageBeforeAction: true, actionBeforeChat: true });
});

test('question input stays compact and the primary action remains visible', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await openScene(page, 'welcome');
  await expandCoach(page);

  const coach = page.locator('[data-coach-dock]');
  const message = coach.locator('[data-coach-message]');
  const primary = coach.locator('.teacher-next');
  const chat = coach.locator('[data-director-chat]');
  const input = chat.getByRole('textbox');
  await expect(message).toHaveAttribute('aria-busy', 'false');
  await expect(input).toBeVisible();
  await expect(chat.locator('.director-chat-head')).toHaveCount(0);
  await expect(coach.getByRole('group', { name: 'اقتراحات لسؤال عمرو' })).toHaveCount(0);
  await expect(primary).toBeVisible();
  await expect(primary).toBeInViewport({ ratio: 1 });

  await input.focus();
  const privacy = coach.locator('.director-chat-privacy');
  await expect(privacy).toBeVisible();
  await expect(privacy).toContainText('لا تكتب بيانات شخصية');
  await input.evaluate((element) => element.blur());
  await expect(privacy).toBeHidden();

  await page.waitForTimeout(300);
  const before = await interactionBoxes(page);
  const arabic = 'مرحبا'.repeat(6);
  await input.pressSequentially(arabic, { delay: 5 });
  await expect(input).toHaveValue(arabic);
  const afterTyping = await interactionBoxes(page);
  expectInteractionLayoutClose(afterTyping, before, 'after typing a question');

  const beforeMessage = await message.textContent();
  await primary.click();
  await expect(message).not.toHaveText(beforeMessage ?? '');
});

test('act spotlight has no dimming layer and never intercepts input', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'welcome');
  for (let index = 0; index < 16; index += 1) {
    const text = await page.locator('.teacher-message').textContent();
    if (text?.includes('هذا الكود')) break;
    const message = page.locator('.teacher-message');
    if (await message.getAttribute('aria-busy') === 'true') {
      const reveal = page.getByRole('button', { name: 'أظهر الكل' });
      if (await reveal.isVisible()) await reveal.click();
    }
    const next = page.locator('.teacher-next');
    if (await next.isVisible() && await next.isEnabled()) await next.click();
    await page.waitForTimeout(220);
  }
  const act = page.locator('.spotlight-overlay.is-act');
  await expect(act).toBeVisible();
  await expect(act).toHaveCSS('pointer-events', 'none');
  expect(await act.locator('rect[mask]').count()).toBe(0);
  await expect(page.locator('.teacher-message')).toBeVisible();
});

test('coach collapses when the visual viewport shrinks', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-name');
  const messageBefore = await page.locator('.teacher-message').textContent();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 500, deviceScaleFactor: 1, mobile: true, screenHeight: 844 });
  await expect(page.locator('.lesson-screen')).toHaveClass(/is-keyboard-open/);
  await expect(page.locator('.teacher-task-copy')).toContainText(messageBefore?.slice(0, 24) ?? '');
  await expect(page.locator('[data-coach-dock]')).toHaveClass(/is-sheet-collapsed/);
  const coach = await page.locator('[data-coach-dock]').boundingBox();
  expect(coach!.height).toBeLessThanOrEqual(74);

  await page.locator('.coach-sheet-toggle').click();
  await expect(page.locator('[data-coach-dock]')).toHaveClass(/is-sheet-expanded/);
  await expect(page.locator('#ramez-question')).toBeVisible();
  await page.locator('.coach-sheet-toggle').click();
  await expect(page.locator('[data-coach-dock]')).toHaveClass(/is-sheet-peek/);
});

test('welcome run stays locked until the first challenge teacher requests it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const executeRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/execute') executeRequests.push(request.url());
  });
  await openScene(page, 'welcome');

  const message = page.locator('.teacher-message');
  await expect(message).toContainText('مرحباً! أنا المعلم عمرو');
  const run = page.locator('.run-button');
  await expect(run).toBeDisabled();
  await expect(run).toHaveAttribute('title', 'انتظر حتى يطلب المعلم التشغيل');
  await page.keyboard.press('Meta+Enter');
  await expect(message).toContainText('مرحباً! أنا المعلم عمرو');
  await expect(page.locator('.early-run-note')).toHaveCount(0);
  expect(executeRequests).toHaveLength(0);

  await expect(page.locator('.reset-code-button')).toBeDisabled();
  expect(await page.locator('.symbols-bar').count()).toBe(0);
  await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable', 'false');

  const next = page.locator('.teacher-next:visible');
  await expect(next).toBeEnabled();
  const nextRect = await next.boundingBox();
  expect(nextRect?.width).toBeGreaterThanOrEqual(44);
  expect(nextRect?.height).toBeGreaterThanOrEqual(44);
  const beforeNext = await message.textContent();
  await next.click();
  await expect(message).not.toHaveText(beforeNext ?? '');
  await expect(message).toHaveAttribute('aria-busy', 'false');
  const afterNext = await message.textContent();
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
  await expect(message).toHaveText(afterNext ?? '');
  expect(executeRequests).toHaveLength(0);
});

test('timed hint waits for typewriter and never replaces the lesson without a request', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: new Date('2026-01-01T08:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T10:00:00Z'));
  await openScene(page, 'task-name');

  const message = page.locator('.teacher-message');
  const hint = page.locator('.coach-hint-action');
  const pending = page.locator('.teacher-pending-message');
  const sceneBefore = await page.locator('.lesson-heading span').textContent();
  await expect(message).toHaveAttribute('aria-busy', 'true');
  await expect(hint).toHaveCount(0);
  await expect(pending).toHaveCount(0);

  await page.clock.runFor(44_000);
  await expect(message).toHaveAttribute('aria-busy', 'false');
  await expect(hint).toBeVisible();
  const textAtAvailability = await message.textContent();
  expect(textAtAvailability).toContain('دورك الآن');

  await page.clock.runFor(1_000);
  await expect(message).toHaveText(textAtAvailability ?? '');
  await expect(hint).toHaveCount(1);
  await expect(pending).toHaveCount(0);
  await expect(page.locator('.lesson-heading span')).toHaveText(sceneBefore ?? '');
  await hint.click();
  await page.clock.runFor(5_000);
  await expect(message).toContainText('ضع المؤشر');
  await expect(page.locator('.lesson-heading span')).toHaveText(sceneBefore ?? '');
  await expect(pending).toHaveCount(0);
});
