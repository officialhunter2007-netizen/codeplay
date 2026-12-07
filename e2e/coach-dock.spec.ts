import { test, expect, type Page } from '@playwright/test';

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

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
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
        const protectedRect = await page.locator(selector).boundingBox();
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
  await openScene(page, 'task-name');
  const line = page.locator('.cm-line').nth(4);
  await line.click();
  await page.keyboard.press('Home');
  for (let index = 0; index < 13; index += 1) await page.keyboard.press('ArrowRight');
  for (let index = 0; index < 5; index += 1) await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.type('سارة');
  await expect(page.locator('.cm-content')).toContainText('سارة');
  for (let index = 0; index < 3; index += 1) await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('ليان');
  await expect(page.locator('.cm-content')).toContainText('ليان');
  const coachBefore = await page.locator('[data-coach-dock]').boundingBox();
  await page.keyboard.press('End');
  const text = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwx';
  await page.keyboard.type(text, { delay: 8 });
  await expect(page.locator('.cm-content')).toContainText(text);
  await expect(page.locator('.cm-content')).toBeFocused();
  expect(await page.locator('[data-coach-dock]').boundingBox()).toEqual(coachBefore);
  await expect(page.locator('.teacher-message')).toBeVisible();
});

test('act spotlight has no dimming layer and never intercepts input', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'welcome');
  for (let index = 0; index < 16; index += 1) {
    const text = await page.locator('.teacher-task-copy, .teacher-message').textContent();
    if (text?.includes('هذا الكود')) break;
    const next = page.locator('.teacher-next');
    if (await next.isVisible()) await next.click();
    await page.waitForTimeout(120);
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
  const coach = await page.locator('[data-coach-dock]').boundingBox();
  expect(coach!.height).toBeLessThanOrEqual(74);
});
