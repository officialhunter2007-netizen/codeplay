import { test, expect, type Locator, type Page } from '@playwright/test';

const starter = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';

async function seedScene(page: Page, sceneId: string, code = starter) {
  await page.addInitScript(({ sceneId, code }) => {
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId, stepIndex: 0, code, updatedAt: new Date().toISOString() } },
      version: 1,
    }));
    if (sceneId !== 'welcome') localStorage.setItem('codeplay-welcome-seen', 'true');
  }, { sceneId, code });
}

async function openScene(page: Page, sceneId: string, code?: string) {
  await seedScene(page, sceneId, code);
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

test('repeated quote errors keep their diagnosis after retries and requested hints', async ({ page }) => {
  const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا << endl;\n    return 0;\n}\n';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-01-01T08:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T10:00:00Z'));
  await page.route('**/api/execute', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: false,
        stdout: '',
        stderr: '',
        compileOutput: 'main.cpp:5:20: error: missing terminating " character',
        exitCode: 1,
        timedOut: false,
        durationMs: 1,
      }),
    });
  });
  await openScene(page, 'task-name', code);
  const message = page.locator('.coach-message');
  const run = page.locator('.run-button');
  await page.clock.runFor(3_000);
  await expect(page.locator('.lesson-toast')).toHaveCount(0);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    await expect(run).toBeEnabled();
    await run.click();
    await expect(message).toContainText('علامة التنصيص');
    await expect(message).toContainText('السطر 5');
    await expect(message).not.toContainText('ضع المؤشر على كلمة');
    await expect(message).not.toContainText('حاول مجدداً');
  }

  await page.clock.runFor(42_000);
  const hint = page.locator('.coach-hint-action');
  await expect(hint).toBeVisible();
  await hint.click();
  await expect(message).toContainText('علامة التنصيص');
  await expect(message).toContainText('السطر 5');
  await expect(message).not.toContainText('ضع المؤشر على كلمة');
});

test('compiler-only quote diagnostics do not become generic scene guidance', async ({ page }) => {
  // Keep the source balanced to cover a compiler/source diagnostic mismatch:
  // the terminal can still identify the compiler line while static scanning
  // has no local finding to offer the teacher.
  const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عم ر و";\n    return 0;\n}\n';
  await page.route('**/api/execute', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: false,
        stdout: '',
        stderr: '',
        compileOutput: 'main.cpp:5:20: error: missing terminating " character',
        exitCode: 1,
        timedOut: false,
        durationMs: 1,
      }),
    });
  });
  await openScene(page, 'task-name', code);
  await expect(page.locator('.run-button')).toBeEnabled();
  await page.locator('.run-button').click();

  const message = page.locator('.coach-message');
  await expect(message).toContainText('السطر 5');
  await expect(message).toContainText('النص الذي بدأ');
  await expect(message).not.toContainText('أكمل وفق خطوة المشهد الحالية');
  await expect(page.locator('.compile-error-content')).toContainText(/فيه خطأ|السطر 5/);
  await expect(page.locator('.compile-error-content')).not.toContainText('أكمل وفق خطوة المشهد الحالية');
});

test('next keeps lesson guidance while using the full code as silent narration context', async ({ page }, testInfo) => {
  const review = `**الأخطاء في كودك:**
- **السطر 5:** الرمز << غير مكتمل؛ أعد بناء أمر \`cout\` في سطر واحد.
- **السطر 6:** احذف هذا السطر الزائد بدلاً من تركه منفصلاً.

**الإصلاح المطلوب:**
1. أعد كتابة السطر الخامس كاملاً.
2. احذف السطر السادس، ثم شغّل البرنامج.

\`\`\`cpp
cout << "علي" << endl;
\`\`\`

بعد التعديل ستكون علامة التنصيص والفاصلة المنقوطة في موضعهما.`;

  const requests: Array<{
    context?: { code?: string };
    beats?: Array<{ id?: string; kind?: string; text?: string }>;
  }> = [];
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.route('**/api/narrate', async (route) => {
    const body = route.request().postDataJSON() as typeof requests[number];
    requests.push(body);
    const lines = (body.beats ?? []).map((beat) => ({
      id: beat.id,
      text: beat.id === 's0' ? review : beat.text,
    }));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ mode: 'live', lines }),
    });
  });
  await openScene(page, 'welcome');

  const message = page.locator('.coach-message');
  await expect(message.locator('.coach-text-heading').first()).toHaveText('الأخطاء في كودك:');
  await expect(message).toHaveAttribute('aria-busy', 'false');
  await expect(message.locator('ul.coach-text-list li')).toHaveCount(2);
  await expect(message.locator('ol.coach-text-list li')).toHaveCount(2);
  await expect(message.locator('pre.coach-code-block')).toHaveCount(1);
  await expect(message.locator('pre.coach-code-block')).toHaveAttribute('dir', 'ltr');
  await expect(message.locator('pre.coach-code-block code')).toHaveText('cout << "علي" << endl;');
  await expect(message.locator('.coach-text-heading .teacher-code-token')).toHaveCount(0);
  await expect(message.locator('[data-teacher-code-pending="true"]')).toHaveCount(0);
  const inlineToken = message.locator('.teacher-code-token').first();
  await expect(inlineToken).toBeVisible();
  await expect(inlineToken).toHaveAttribute('dir', 'ltr');
  await expect(inlineToken.locator('..')).toHaveAttribute('dir', 'ltr');
  await expect(inlineToken.locator('../..')).toHaveAttribute('dir', 'rtl');
  expect(await inlineToken.evaluate((element) => getComputedStyle(element).display)).toBe('inline-block');
  expect(await inlineToken.locator('code').evaluate((element) => getComputedStyle(element).overflowWrap)).toBe('break-word');
  expect(await inlineToken.locator('code').evaluate((element) => getComputedStyle(element).wordBreak)).toBe('normal');
  await expect(message).not.toContainText('**');
  await expect(message).not.toContainText('```');
  const cardBackground = await message.locator('..').evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(cardBackground).toBe('rgba(0, 0, 0, 0)');
  await page.screenshot({ path: testInfo.outputPath('lesson-narration-formatted.png') });

  await page.locator('.teacher-next:visible').click();
  await expect(message).toContainText('مهمتك الوحيدة الآن أن تتبع تعليماتي وتقرأ بهدوء');
  await expect(message).not.toContainText('قرأت الكود');
  await expect(message).not.toContainText('فحص ساكن');
  await expect(message).not.toContainText('لا يحتاج الكود');
  expect(requests.length).toBeGreaterThan(0);
  for (const request of requests) {
    expect(request.context?.code).toBe(starter);
    expect(request.beats?.some((beat) => beat.kind === 'action_review')).toBe(false);
  }

  await page.getByRole('button', { name: 'خيارات عمرو' }).click();
  await page.getByRole('menuitem', { name: 'سجل الرسائل' }).click();
  const historyListItem = page.locator('.coach-history-dialog .coach-text-list li').first();
  await expect(historyListItem).toBeVisible();
  expect(await historyListItem.evaluate((element) => getComputedStyle(element).display)).toBe('list-item');
  expect(await historyListItem.evaluate((element) => getComputedStyle(element).borderBlockEndWidth)).toBe('0px');
});

test('run shares only the current source with the teacher, never the execution result', async ({ page }) => {
  const requests: Array<{
    context?: {
      code?: string;
      output?: string;
      lastRunOk?: boolean;
      last_run?: { stdout?: string } | null;
      errors?: unknown[];
    };
    beats?: Array<{ id?: string; kind?: string; text?: string }>;
  }> = [];
  await page.route('**/api/narrate', async (route) => {
    const body = route.request().postDataJSON() as typeof requests[number];
    requests.push(body);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        mode: 'live',
        lines: (body.beats ?? []).map((beat) => ({ id: beat.id, text: beat.text })),
      }),
    });
  });
  await page.route('**/api/execute', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        stdout: 'مرحبا\n',
        stderr: 'RUNTIME_STDERR_SECRET',
        compileOutput: 'RUNTIME_COMPILE_OUTPUT_SECRET',
        exitCode: 0,
        timedOut: false,
        durationMs: 1,
      }),
    });
  });
  await openScene(page, 'task-name');
  await expect(page.locator('.run-button')).toBeEnabled();
  const requestsBeforeRun = requests.length;
  await page.locator('.run-button').click();

  const message = page.locator('.coach-message');
  await expect(message).toContainText('كلمة «مرحبا» ما زالت داخل علامتي التنصيص');
  await expect(message).not.toContainText('الكود يعمل');
  await expect(message).not.toContainText(/RUNTIME_STDERR_SECRET|RUNTIME_COMPILE_OUTPUT_SECRET/);
  await expect(message).not.toContainText('قرأت الكود');
  await expect(message).not.toContainText('فحص ساكن');
  await expect.poll(() => requests.length).toBeGreaterThan(requestsBeforeRun);
  for (const request of requests.slice(requestsBeforeRun)) {
    expect(request.context?.code).toBe(starter);
    expect(request.context).not.toHaveProperty('last_run');
    expect(request.context).not.toHaveProperty('output');
    expect(request.context).not.toHaveProperty('lastRunOk');
    expect(request.context).not.toHaveProperty('errors');
    expect(JSON.stringify(request.context)).not.toMatch(/RUNTIME_STDERR_SECRET|RUNTIME_COMPILE_OUTPUT_SECRET/);
    expect(JSON.stringify(request)).not.toMatch(/RUNTIME_STDERR_SECRET|RUNTIME_COMPILE_OUTPUT_SECRET/);
    expect(request.beats?.some((beat) => beat.kind === 'action_review')).toBe(false);
  }
});

test('director receives only source and static findings after a run with runtime secrets', async ({ page }) => {
  const brokenCode = [
    '#include <iostream>',
    'using namespace std;',
    '',
    'int main() {',
    '    cout < "أول" << endl;',
    '    cout << ;',
    '    cout << "ثالث" endl;',
    '    Cout << "رابع";',
    '    return 0;',
    '}',
    '// LAST_LINE_SENTINEL',
  ].join('\n');
  const requests: Array<{
    snapshot?: {
      code?: string;
      static_findings?: unknown[];
      last_run?: unknown;
      structured_errors?: unknown[];
      expected_output?: string;
    };
  }> = [];
  const narrationRequests: unknown[] = [];
  await page.route('**/api/narrate', async (route) => {
    const body = route.request().postDataJSON() as { beats?: Array<{ id?: string; text?: string }> };
    narrationRequests.push(body);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        mode: 'live',
        lines: (body.beats ?? []).map((beat) => ({ id: beat.id, text: beat.text })),
      }),
    });
  });
  await page.route('**/api/execute', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        stdout: 'RUNTIME_STDOUT_SECRET\n',
        stderr: 'RUNTIME_STDERR_SECRET',
        compileOutput: 'RUNTIME_COMPILE_OUTPUT_SECRET',
        exitCode: 0,
        timedOut: false,
        durationMs: 1,
      }),
    });
  });
  await page.route('**/api/director', async (route) => {
    requests.push(route.request().postDataJSON() as typeof requests[number]);
    await route.fulfill({
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
      body: [
        `event: message\ndata: ${JSON.stringify({ delta: 'راجع السطر المضاء وعدّل رمزاً واحداً.', emotion: 'encouraging' })}\n\n`,
        `event: done\ndata: ${JSON.stringify({ mode: 'mock' })}\n\n`,
      ].join(''),
    });
  });
  await openScene(page, 'task-name', brokenCode);
  await expect(page.locator('.run-button')).toBeEnabled();
  await page.locator('.run-button').click();
  await expect(page.locator('.program-output')).toContainText('RUNTIME_STDOUT_SECRET');

  await expandCoach(page);
  const input = page.locator('#ramez-question');
  await input.fill('ما الخطوة التالية؟');
  await input.press('Enter');
  await expect.poll(() => requests.length).toBe(1);
  await expect(page.locator('[data-director-chat]')).toHaveAttribute('aria-busy', 'false');

  const snapshot = requests[0].snapshot;
  expect(snapshot?.code).toBe(brokenCode);
  expect(snapshot?.static_findings?.length).toBeGreaterThanOrEqual(4);
  expect(snapshot).not.toHaveProperty('last_run');
  expect(snapshot).not.toHaveProperty('structured_errors');
  expect(snapshot).not.toHaveProperty('expected_output');
  const runtimeSecrets = /RUNTIME_STDOUT_SECRET|RUNTIME_STDERR_SECRET|RUNTIME_COMPILE_OUTPUT_SECRET/;
  expect(JSON.stringify(requests[0])).not.toMatch(runtimeSecrets);
  expect(narrationRequests.length).toBeGreaterThan(0);
  for (const request of narrationRequests) expect(JSON.stringify(request)).not.toMatch(runtimeSecrets);
});

test('failed run keeps the entire source and guides through every source-confirmed error', async ({ page }) => {
  const brokenCode = [
    '#include <iostream>',
    'using namespace std;',
    '',
    'int main() {',
    '    cout < "أول" << endl;',
    '    cout << ;',
    '    cout << "ثالث" endl;',
    '    Cout << "رابع";',
    '    return 0;',
    '}',
    '// LAST_LINE_SENTINEL',
  ].join('\n');
  const requests: Array<{
    context?: {
      code?: string;
      source_findings?: Array<{ error_id?: string; line?: number }>;
      last_run?: { ok?: boolean } | null;
      output?: string;
      lastRunOk?: boolean;
      errors?: unknown[];
    };
    beats?: Array<{ id?: string; kind?: string; text?: string }>;
  }> = [];
  await page.route('**/api/narrate', async (route) => {
    const body = route.request().postDataJSON() as typeof requests[number];
    requests.push(body);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        mode: 'live',
        lines: (body.beats ?? []).map((beat) => ({ id: beat.id, text: beat.text })),
      }),
    });
  });
  await page.route('**/api/execute', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: false,
        stdout: '',
        stderr: '',
        compileOutput: [
          "main.cpp:5:10: error: no match for 'operator<'",
          "main.cpp:6:15: error: expected primary-expression before ';' token",
          "main.cpp:7:25: error: expected ';' before 'endl'",
          "main.cpp:8:5: error: 'Cout' was not declared in this scope",
        ].join('\n'),
        exitCode: 1,
        timedOut: false,
        durationMs: 1,
      }),
    });
  });
  await openScene(page, 'task-name', brokenCode);
  await expect(page.locator('.run-button')).toBeEnabled();
  const requestsBeforeRun = requests.length;
  await page.locator('.run-button').click();

  const message = page.locator('.coach-message');
  await expect(message).toContainText('المواضع التي تحتاج إصلاحاً');
  for (const line of [5, 6, 7, 8]) await expect(message).toContainText(`السطر ${line}`);
  await expect(message).not.toContainText('قرأت الكود');
  await expect.poll(() => requests.slice(requestsBeforeRun).some((request) =>
    (request.context?.source_findings?.length ?? 0) >= 4)).toBe(true);
  for (const request of requests.slice(requestsBeforeRun)) {
    expect(request.context?.code).toBe(brokenCode);
    expect(request.context?.code?.split('\n')[0]).toBe('#include <iostream>');
    expect(request.context?.code?.split('\n').at(-1)).toBe('// LAST_LINE_SENTINEL');
    expect(request.context).not.toHaveProperty('last_run');
    expect(request.context).not.toHaveProperty('output');
    expect(request.context).not.toHaveProperty('lastRunOk');
    expect(request.context).not.toHaveProperty('errors');
  }
});

test('stray empty literal after a complete cout statement gets one exact deletion instruction', async ({ page }) => {
  const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عمرو";\n    "":\n    return 0;\n}\n';
  await page.route('**/api/execute', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: false,
        stdout: '',
        stderr: '',
        compileOutput: "main.cpp:6:8: error: expected ';' before ':' token",
        exitCode: 1,
        timedOut: false,
        durationMs: 1,
      }),
    });
  });
  await openScene(page, 'task-name', code);
  await expect(page.locator('.run-button')).toBeEnabled();
  await page.locator('.run-button').click();

  const message = page.locator('.coach-message');
  const terminal = page.locator('.compile-error-content');
  await expect(message).toContainText('احذف السطر 6 كاملاً');
  await expect(message).toContainText('السطر السابق مكتمل');
  await expect(message).not.toContainText('راجع النص أو الرمز المستقل');
  await expect(terminal).toContainText(/فيه خطأ|السطر 6/);
  await expect(terminal).not.toContainText('يبدو أن فاصلة منقوطة');
});
