import { test, expect, type Page } from '@playwright/test';

const referenceCode = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عم"رو";;\n    return 0;\n}\n';

async function seedScene(page: Page, code = referenceCode) {
  await page.addInitScript(({ code }) => {
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'task-name', stepIndex: 0, code, updatedAt: new Date().toISOString() } },
      version: 1,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  }, { code });
}

async function openReference(page: Page) {
  await seedScene(page);
  await page.route('**/api/flags', (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ flags: {
      TEACHER_V2: true, LEXER_V2: true, ARABIC_GUARD: true, RUNTIME_CLASSIFY: true,
      LEVEL_GATE: true, FIX_COMPILE_VERIFY: false, HIDDEN_FIX: false, MODEL_EXPLAINER: false, PROGRESS_MSG: false,
    } }),
  }));
  await page.goto('/#lesson');
  await expect(page.locator('.cm-content')).toBeVisible({ timeout: 20_000 });
}

async function ensureTeacherVisible(page: Page) {
  const dock = page.locator('[data-coach-dock]');
  if (await dock.evaluate((element) => element.classList.contains('is-sheet-collapsed'))) {
    await page.locator('.coach-collapsed-copy').click();
  }
  const toggle = page.locator('.coach-sheet-toggle');
  if (await toggle.isVisible()) await toggle.click();
}

async function runCode(page: Page, assertLevelOne = true) {
  const message = page.locator('.teacher-message');
  const before = await message.getAttribute('data-decision-message').catch(() => null);
  await page.locator('.run-button').click();
  if (before) {
    await expect.poll(async () => await message.getAttribute('data-decision-message'), { timeout: 20_000 }).not.toBe(before);
  }
  await expect(message).toContainText('تنصيص', { timeout: 20_000 });
  await expect(message).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  await expect(message).not.toContainText('المواضع التي تحتاج إصلاحاً');
  await expect(message).not.toContainText('شغّل البرنامج بعد إكمال المهمة');
  if (assertLevelOne) await expect(message).toContainText('كم علامة تنصيص');
  const teacherMessage = await message.getAttribute('data-decision-message');
  expect(teacherMessage).toBeTruthy();
  const panelError = page.locator('.compile-error-content');
  await expect(panelError).toHaveAttribute('data-diagnostic-source', 'teacher-decision');
  await expect(panelError).toHaveAttribute('data-diagnostic-message', teacherMessage!, { timeout: 5_000 });
  expect(await panelError.getAttribute('data-diagnostic-message')).toBe(teacherMessage);
  const technical = page.locator('[data-technical-details]');
  await expect(technical).toBeVisible();
  expect(await technical.evaluate((element) => (element as HTMLDetailsElement).open)).toBe(false);
  await expect(technical.locator('.technical-output')).toContainText('missing terminating');
  await expect(panelError).not.toContainText('missing terminating');
  expect((await page.locator('.cm-teacher-error').allTextContents()).join('')).toBe('"عم"رو"');
  await ensureTeacherVisible(page);
}

for (const viewport of [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
]) {
  test(`reference quote visual ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openReference(page);
    await runCode(page);
    await expect(page.locator('.teacher-message')).toBeVisible();
    await expect(page.locator('.cm-teacher-error').first()).toBeVisible();
    await expect(page.locator('.compile-error-content')).toContainText('تنصيص');
    await expect(page.locator('.compile-error-content')).not.toContainText('missing terminating');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page).toHaveScreenshot(`teacher-reference-${viewport.width}x${viewport.height}.png`, { maxDiffPixelRatio: 0.001 });
  });
}

test('three failed runs never offer an early ghost on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openReference(page);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await runCode(page, attempt === 0);
    await expect(page.locator('[data-teacher-fix-offer]')).toHaveCount(0);
  }
  await expect(page).toHaveScreenshot('teacher-level-three-mobile.png', { maxDiffPixelRatio: 0.001 });
});

test('paste with invisible characters shows a visible Arabic notice', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openReference(page);
  await page.evaluate(() => {
    const event = new ClipboardEvent('paste', { clipboardData: new DataTransfer() });
    event.clipboardData?.setData('text/plain', 'cout << "مرحبا";\u200f');
    document.querySelector('.cm-content')?.dispatchEvent(event);
  });
  await expect(page.locator('.teacher-message')).toContainText('غير مرئي', { timeout: 5_000 });
  await expect(page).toHaveScreenshot('teacher-invisible-paste-mobile.png', { maxDiffPixelRatio: 0.001 });
});
