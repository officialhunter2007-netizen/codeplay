import { expect, test, type Page } from '@playwright/test';

const starter = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';

async function openLesson(page: Page, sceneId = 'welcome') {
  await page.addInitScript(({ sceneId, starter }) => {
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({ state: { session: { challengeId: 'first-word', sceneId, stepIndex: 0, code: starter, updatedAt: new Date().toISOString() } }, version: 2 }));
    if (sceneId !== 'welcome') localStorage.setItem('codeplay-welcome-seen', 'true');
  }, { sceneId, starter });
  await page.goto('/#lesson');
  await expect(page.locator('.lesson-screen')).toBeVisible();
}

async function editorLines(page: Page) {
  return page.locator('.cm-editor').evaluate((element) => {
    const style = getComputedStyle(element.querySelector('.cm-content') ?? element);
    return element.clientHeight / (parseFloat(style.lineHeight) || 1);
  });
}

test('mobile and keyboard layouts keep at least six editor lines', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openLesson(page);
  await expect(page.locator('.teacher-message')).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  expect(await editorLines(page)).toBeGreaterThanOrEqual(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);

  await page.setViewportSize({ width: 360, height: 360 });
  await expect(page.locator('.lesson-screen')).toHaveClass(/is-keyboard-open/);
  await expect(page.locator('.teacher-layer')).toHaveClass(/is-sheet-collapsed/);
  expect(await editorLines(page)).toBeGreaterThanOrEqual(6);
  await expect(page.locator('.symbols-bar')).toHaveCount(0);
});

test('teacher sheet contains exactly one vertical scroll region', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLesson(page, 'task-more');
  await page.locator('.coach-sheet-toggle').click();
  await expect(page.locator('.teacher-layer')).toHaveClass(/is-sheet-expanded/);
  const scrolling = await page.locator('.teacher-layer *').evaluateAll((elements) => elements
    .filter((element) => {
      const style = getComputedStyle(element);
      return element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(style.overflowY);
    })
    .map((element) => element.className));
  expect(scrolling.length).toBeLessThanOrEqual(1);
  if (scrolling.length === 1) expect(scrolling[0]).toContain('coach-conversation');
});

test('sheet snaps collapsed by swipe and closes expanded state with browser back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLesson(page);
  await page.locator('.coach-sheet-toggle').click();
  await expect(page.locator('.teacher-layer')).toHaveClass(/is-sheet-expanded/);
  await page.waitForTimeout(250);

  const grip = page.locator('.coach-sheet-grip');
  const box = await grip.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + 90, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('.teacher-layer')).toHaveClass(/is-sheet-collapsed/);

  await page.locator('.coach-sheet-toggle').click();
  await expect(page.locator('.teacher-layer')).toHaveClass(/is-sheet-expanded/);
  await page.evaluate(() => window.history.back());
  await expect(page.locator('.teacher-layer')).toHaveClass(/is-sheet-peek/);
});

test('typing in the editor collapses the sheet without further layout movement', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLesson(page, 'task-more');
  const teacher = page.locator('.teacher-layer');
  await expect(teacher).toHaveClass(/is-sheet-peek/);
  await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable', 'true');
  const collapsedHeight = await teacher.evaluate((element) => element.getBoundingClientRect().height);
  await page.locator('.cm-line').nth(4).click();
  await page.keyboard.press('End');
  await page.keyboard.type('a');
  await expect(page.locator('.lesson-screen')).toHaveClass(/is-student-typing/);
  await page.waitForTimeout(260);
  expect(await teacher.evaluate((element) => element.getBoundingClientRect().height)).toBeLessThan(collapsedHeight);
  expect(await teacher.evaluate((element) => element.getBoundingClientRect().height)).toBeLessThanOrEqual(74);
  const beforeMore = await page.locator('.editor-panel').boundingBox();
  await page.keyboard.type('bcdefghij');
  expect(await page.locator('.editor-panel').boundingBox()).toEqual(beforeMore);
});

test('fonts are self-hosted and no Google font requests occur', async ({ page }) => {
  const fontRequests: string[] = [];
  page.on('request', (request) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) fontRequests.push(request.url());
  });
  await openLesson(page);
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.evaluate(() => document.fonts.check('16px "IBM Plex Sans Arabic"'))).toBe(true);
  expect(fontRequests).toEqual([]);
});

test('service worker activates a build-versioned cache', async ({ page }) => {
  await openLesson(page);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 20_000 });
  await page.reload();
  const keys = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    await registration.update();
    return caches.keys();
  });
  expect(keys.some((key) => /^codeplay-shell-[a-z0-9]+$/.test(key))).toBe(true);
  expect(keys).not.toContain('codeplay-shell-v1');
  expect(keys).not.toContain('codeplay-shell-__BUILD_ID__');
});

test('quick symbols bar is removed on desktop, touch, and keyboard layouts', async ({ browser, page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openLesson(page);
  await expect(page.locator('.symbols-bar')).toHaveCount(0);

  const touchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const touchPage = await touchContext.newPage();
  await openLesson(touchPage);
  await expect(touchPage.locator('.symbols-bar')).toHaveCount(0);
  await touchContext.close();
});

test('service worker cache carries a concrete build id', async ({ request }) => {
  const response = await request.get('/sw.js');
  expect(response.ok()).toBe(true);
  const source = await response.text();
  expect(source).not.toContain('__BUILD_ID__');
  expect(source).toMatch(/codeplay-shell-[a-z0-9]+/);
});
