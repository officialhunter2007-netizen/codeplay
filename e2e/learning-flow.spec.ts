import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const bugs = JSON.parse(readFileSync(new URL('../src/packs/cpp/curriculum/checks/bugs.json', import.meta.url), 'utf8')) as Array<{ id: string; buggyCode: string; fixedCode: string; expectedOutput: string; failure: string }>;
const questions = JSON.parse(readFileSync(new URL('../src/packs/cpp/curriculum/checks/questions.json', import.meta.url), 'utf8')) as Array<{ id: string; type: string; code?: string; expectedOutput?: string }>;

const starter = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';
const triangleCode = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "  *" << endl;\n    cout << " ***" << endl;\n    cout << "*****" << endl;\n    return 0;\n}\n';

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
}

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
}

test('challenge opens with Ramez introduction and keeps his message visible beside the highlight', async ({ page, browser }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'welcome');
  const message = page.locator('.teacher-message');
  await expect(message).toContainText('مرحباً! أنا المعلم رامز');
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
  await expect(explainPage.locator('.teacher-message')).toContainText('هذه الكلمة تعني');
  const coach = await explainPage.locator('[data-coach-dock]').boundingBox();
  expect(coach?.height).toBeGreaterThan(100);
  const overlay = explainPage.locator('.spotlight-overlay.is-explain');
  await expect(overlay).toHaveCount(0);
  await explainContext.close();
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
  await openScene(page, 'tour');
  for (let index = 0; index < 8 && !(await page.locator('.teacher-message').textContent())?.includes('هذا الكود'); index += 1) {
    await page.locator('.teacher-next').click();
    await page.waitForTimeout(150);
  }
  await page.locator('.run-button').click();
  const card = page.locator('[data-learning-card="prediction"]');
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.program-output')).toHaveCount(0);
  const coach = await page.locator('[data-coach-dock]').boundingBox();
  const editor = await page.locator('.editor-panel').boundingBox();
  expect(coach && editor ? overlaps(coach, editor) : 1).toBe(0);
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
  const coach = await page.locator('[data-coach-dock]').boundingBox();
  const editor = await page.locator('.editor-panel').boundingBox();
  expect(coach && editor ? overlaps(coach, editor) : 1).toBe(0);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state);
  expect(stored.studentCard.misconceptions).toContain('cout_reads_input');
});

test('interest card appears once after first success and can be skipped to neutral examples', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'victory');
  const card = page.locator('[data-learning-card="interests"]');
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'الفضاء' }).click();
  await card.getByRole('button', { name: 'حفظ الاختيار' }).click();
  await expect(card).toBeHidden();
  const interests = await page.evaluate(() => JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state.studentCard.interests);
  expect(interests).toEqual(['space']);
  await page.reload();
  await expect(page.locator('[data-learning-card="interests"]')).toBeHidden();
});

test('bug hunt accepts a line tap and gives a closer hint for a wrong suspect', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'bug-round');
  const card = page.locator('[data-learning-card="bug-hunt"]');
  await expect(card).toBeVisible({ timeout: 10_000 });
  const gutter = page.locator('.cm-lineNumbers .cm-gutterElement').filter({ hasText: /^1$/ }).first();
  await gutter.click();
  await expect(page.locator('.teacher-message')).toContainText('ليس هذا السطر');
  await expect(card).toContainText('تلميح');
  const lineFive = page.locator('.cm-lineNumbers .cm-gutterElement').filter({ hasText: /^5$/ }).first();
  await lineFive.click();
  await expect(card).toContainText('أصبت موضع الخلل');
  await expect(page.locator('.cm-content')).toBeVisible();
});

test('triangle finale verifies exact spaces and new output, then reaches the close', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openScene(page, 'finale');
  await expect(page.locator('[data-target-output]')).toContainText('***');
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

test('director chat answers without breaking the lesson', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-name');
  await page.getByRole('button', { name: 'اسأل رامز' }).click();
  const input = page.locator('#ramez-question');
  await input.fill('لماذا يظهر الخطأ في السطر الخامس؟');
  await input.press('Enter');
  await expect(page.locator('.teacher-message')).toContainText('السطر', { timeout: 20_000 });
  await expect.poll(async () => page.evaluate(() => {
    const events = JSON.parse(localStorage.getItem('codeplay-progress-v1') ?? '{}').state.learningEvents ?? [];
    return events.some((event: { type: string }) => event.type === 'director_done');
  }), { timeout: 20_000 }).toBe(true);
});

test('director network failure keeps the lesson alive with an immediate fallback', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScene(page, 'task-name');
  await page.route('**/api/director', (route) => route.abort());
  await page.getByRole('button', { name: 'اسأل رامز' }).click();
  await page.locator('#ramez-question').fill('لماذا لا يعمل الكود؟');
  await page.locator('#ramez-question').press('Enter');
  await expect(page.locator('.teacher-message')).toContainText('الاتصال غير متاح', { timeout: 10_000 });
  await expect(page.locator('.cm-content')).toBeVisible();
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
