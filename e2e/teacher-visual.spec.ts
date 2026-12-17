import { test, expect, type Page } from '@playwright/test';

const referenceCode = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عم"رو";;\n    return 0;\n}\n';
const correctedReference = referenceCode.replace('cout << "عم"رو";;', 'cout << "عمرو";;');
const hiddenPlan = {
  accepted: true,
  source: 'local_template',
  rounds: 1,
  planToken: 'e2e-plan',
  correctedCode: correctedReference,
  corrections: ['`"عم"رو"` ← علامة " زائدة في المنتصف، اجعلها `"عمرو"`.'],
  plan: {
    issues: [{ id: 'stray_quote_inside_string', group: 'stray_quote_inside_string:5', cls: 'lexical', ranges: [{ line: 5, from: 13, to: 20 }], token: 'رو', hasFix: true }],
    batch: [0], totalCount: 1, round: 1,
  },
};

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
      LEVEL_GATE: true, FIX_COMPILE_VERIFY: false, HIDDEN_FIX: true, MODEL_EXPLAINER: false, PROGRESS_MSG: false,
    } }),
  }));
  await page.route('**/api/teacher/hidden-fix', (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(hiddenPlan),
  }));
  const flagsLoaded = page.waitForResponse((response) => response.url().endsWith('/api/flags'), { timeout: 15_000 }).catch(() => null);
  await page.goto('/#lesson');
  await flagsLoaded;
  await expect(page.locator('.cm-content')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(300);
}

async function ensureTeacherVisible(page: Page) {
  const dock = page.locator('[data-coach-dock]');
  if (await dock.evaluate((element) => element.classList.contains('is-sheet-collapsed'))) {
    await page.locator('.coach-collapsed-copy').click();
  }
  const toggle = page.locator('.coach-sheet-toggle');
  if (await toggle.isVisible()) await toggle.click();
}

async function runFirstDiagnosis(page: Page) {
  const message = page.locator('.teacher-message');
  const before = await message.getAttribute('data-decision-message').catch(() => null);
  await page.locator('.run-button').click();
  if (before) {
    await expect.poll(async () => await message.getAttribute('data-decision-message'), { timeout: 20_000 }).not.toBe(before);
  }
  await expect(message).toContainText('الكود فيه خطأ صغير واحد، تعال نصلحه:', { timeout: 20_000 });
  await expect(message).toContainText('الكود بعد التصحيح:', { timeout: 20_000 });
  await expect(message).toContainText('cout << "عمرو";;');
  await expect(message).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  await expect(message).not.toContainText('المواضع التي تحتاج إصلاحاً');
  await expect(message).not.toContainText('شغّل البرنامج بعد إكمال المهمة');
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
  expect((await page.locator('.cm-teacher-highlight').allTextContents()).join('')).toBe('"عم"رو"');
  await ensureTeacherVisible(page);
}

for (const viewport of [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
]) {
  test(`reference full diagnosis visual ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openReference(page);
    await runFirstDiagnosis(page);
    await expect(page.locator('.teacher-message')).toBeVisible();
    await expect(page.locator('.cm-teacher-highlight').first()).toBeVisible();
    await expect(page.locator('.compile-error-content')).toContainText('الكود فيه خطأ صغير واحد');
    await expect(page.locator('.compile-error-content')).not.toContainText('missing terminating');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page).toHaveScreenshot(`teacher-reference-${viewport.width}x${viewport.height}.png`, { maxDiffPixelRatio: 0.003 });
  });
}

test('second failed attempt offers teacher intervention on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openReference(page);
  await runFirstDiagnosis(page);
  await expect(page.locator('[data-teacher-intervention="consent"]')).toHaveCount(0);
  await page.locator('.run-button').click();
  const consent = page.locator('[data-teacher-intervention="consent"]');
  await expect(consent).toBeVisible({ timeout: 25_000 });
  await expect(consent).toContainText('هل تسمح لي أن أتدخل؟');
  await expect(consent.getByRole('button', { name: 'نعم، ابدأ' })).toBeVisible();
  await expect(page).toHaveScreenshot('teacher-intervention-second-attempt-mobile.png', { maxDiffPixelRatio: 0.003 });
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
  await expect(page).toHaveScreenshot('teacher-invisible-paste-mobile.png', { maxDiffPixelRatio: 0.003 });
});
