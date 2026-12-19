import { test, expect, type Page } from '@playwright/test';

const referenceCode = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عم"رو";;\n    return 0;\n}\n';
const correctedReference = referenceCode.replace('cout << "عم"رو";;', 'cout << "عمرو";;');
const hiddenPlan = {
  accepted: true,
  source: 'local_template',
  rounds: 1,
  planToken: 'e2e-plan',
  correctedCode: correctedReference,
  corrections: [
    'السطر 5 — علامة تنصيص زائدة في منتصف الكلمة\nاجعلها من `"عم"رو"` إلى `"عمرو"`.\nاحذف علامة التنصيص الزائدة من منتصف الكلمة حتى يصبح النص كلمة واحدة.',
  ],
  edits: [{ line: 5, from: 13, to: 20, replacement: '"عمرو"' }],
  plan: {
    issues: [{ id: 'stray_quote_inside_string', group: 'stray_quote_inside_string:5:13:20:5', cls: 'lexical', ranges: [{ line: 5, from: 13, to: 20 }], token: 'رو', hasFix: true }],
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
  await expect(message).toContainText('السطر 5 — علامة تنصيص زائدة في منتصف الكلمة');
  await expect(message).toContainText('اجعلها من');
  await expect(message).toContainText('إلى');
  await expect(message).not.toContainText('قبل:');
  await expect(message).not.toContainText('بعد:');
  await expect(message).not.toContainText('الكود بعد التصحيح');
  await expect(message).not.toContainText('#include <iostream>');
  await expect(message).not.toContainText('cout << "عمرو";;');
  const chipTexts = await message.locator('.teacher-code-token code').allTextContents();
  expect(chipTexts).toContain('"عم"رو"');
  expect(chipTexts).toContain('"عمرو"');
  expect(chipTexts).not.toContain(';');
  expect(chipTexts).not.toContain('"');
  expect(chipTexts).not.toContain('.');
  const correctionText = await message.locator('.coach-text-list li').first().evaluate((element) => {
    const visible = element.cloneNode(true) as Element;
    visible.querySelectorAll('.sr-only').forEach((speech) => speech.remove());
    return visible.textContent ?? '';
  });
  expect(correctionText).toMatch(/اجعلها من\s*"عم"رو"\s*إلى\s*"عمرو"\./);
  await ensureTeacherVisible(page);
  const tokenMeta = await message.locator('.teacher-code-token').evaluateAll((elements) => elements.map((element) => {
    const rect = element.getBoundingClientRect();
    return {
      dir: element.getAttribute('dir'),
      codeDir: element.querySelector('code')?.getAttribute('dir') ?? null,
      text: element.querySelector('code')?.textContent ?? '',
      x: rect.x,
      y: rect.y,
    };
  }));
  const beforeToken = tokenMeta.find((token) => token.text === '"عم"رو"');
  const afterToken = tokenMeta.find((token) => token.text === '"عمرو"');
  expect(beforeToken).toBeTruthy();
  expect(afterToken).toBeTruthy();
  for (const token of [beforeToken!, afterToken!]) {
    expect(token.dir).toBe('ltr');
    expect(token.codeDir).toBe('ltr');
  }
  if (Math.abs(beforeToken!.y - afterToken!.y) < 2) {
    expect(beforeToken!.x).toBeGreaterThan(afterToken!.x);
  }
  await expect(message).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  await expect(message).not.toContainText('المواضع التي تحتاج إصلاحاً');
  await expect(message).not.toContainText('شغّل البرنامج بعد إكمال المهمة');
  const teacherMessage = await message.getAttribute('data-decision-message');
  expect(teacherMessage).toBeTruthy();
  const panelError = page.locator('.compile-error-content');
  await expect(panelError).toHaveAttribute('data-diagnostic-source', 'teacher-decision');
  await expect(panelError).toHaveAttribute('data-diagnostic-message', teacherMessage!, { timeout: 5_000 });
  expect(await panelError.getAttribute('data-diagnostic-message')).toBe(teacherMessage);
  await expect(panelError).toContainText('فيه خطأ في السطر 5.');
  await expect(panelError.locator('p')).toHaveText('فيه خطأ في السطر 5.');
  await expect(panelError).not.toContainText('الكود فيه خطأ صغير واحد');
  await expect(panelError).not.toContainText('الكود بعد التصحيح');
  const technical = page.locator('[data-technical-details]');
  await expect(technical).toBeVisible();
  expect(await technical.evaluate((element) => (element as HTMLDetailsElement).open)).toBe(false);
  await expect(technical.locator('.technical-output')).toContainText('missing terminating');
  await expect(panelError).not.toContainText('missing terminating');
  expect((await page.locator('.cm-teacher-highlight').allTextContents()).join('')).toBe('"عم"رو"');
}

async function expectOutputHeaderLayout(page: Page) {
  const layout = await page.evaluate(() => {
    const query = (selector: string) => {
      const panel = document.querySelector('.output-panel:not(.reference-output-panel)') ?? document.querySelector('.output-panel');
      return panel?.querySelector(selector) ?? document.querySelector(selector);
    };
    const box = (selector: string) => {
      const element = query(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
    };
    const title = box('.output-title');
    const status = box('.output-status');
    const header = box('.output-header');
    const time = box('.output-time');
    const clear = box('.output-clear');
    const overlap = (a: typeof title, b: typeof title) => Boolean(a && b
      && a.left < b.right - 0.5 && a.right > b.left + 0.5
      && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
    const inside = (child: typeof title, parent: typeof title) => Boolean(child && parent
      && child.left >= parent.left - 1 && child.right <= parent.right + 1
      && child.top >= parent.top - 1 && child.bottom <= parent.bottom + 1);
    return {
      title, status, header, time, clear,
      titleStatusOverlap: overlap(title, status),
      titleClearOverlap: overlap(title, clear),
      titleTimeOverlap: overlap(title, time),
      timeClearOverlap: overlap(time, clear),
      headerWraps: Boolean(header && title && status && (status.top >= title.bottom - 0.5 || title.top >= status.bottom - 0.5 || Math.abs(title.top - status.top) < 2)),
      titleInsideHeader: inside(title, header),
      statusInsideHeader: inside(status, header),
      clearInsideHeader: inside(clear, header),
      timeInsideHeader: inside(time, header),
      horizontalOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  expect(layout.title, 'output title box').toBeTruthy();
  expect(layout.status, 'output status box').toBeTruthy();
  expect(layout.header, 'output header box').toBeTruthy();
  expect(layout.clear, 'clear button box').toBeTruthy();
  expect(layout.time, 'execution time box').toBeTruthy();
  expect(layout.titleStatusOverlap, 'title/status overlap').toBe(false);
  expect(layout.titleClearOverlap, 'title/clear overlap').toBe(false);
  expect(layout.titleTimeOverlap, 'title/time overlap').toBe(false);
  expect(layout.timeClearOverlap, 'time/clear overlap').toBe(false);
  expect(layout.titleInsideHeader, 'title inside header').toBe(true);
  expect(layout.statusInsideHeader, 'status inside header').toBe(true);
  expect(layout.clearInsideHeader, 'clear inside header').toBe(true);
  expect(layout.timeInsideHeader, 'time inside header').toBe(true);
  expect(layout.horizontalOverflow).toBeLessThanOrEqual(1);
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
    await expectOutputHeaderLayout(page);
    await expect(page.locator('.teacher-message')).toBeVisible();
    await expect(page.locator('.cm-teacher-highlight').first()).toBeVisible();
    await expect(page.locator('.compile-error-content')).toContainText('فيه خطأ في السطر 5.');
    await expect(page.locator('.compile-error-content')).not.toContainText('الكود فيه خطأ صغير واحد');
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
  await consent.getByRole('button', { name: 'نعم، ابدأ' }).click();
  const message = page.locator('.teacher-message');
  await expect(message).toContainText('سأتدخل', { timeout: 10_000 });
  await expect(message).toContainText('اكتمل الإصلاح', { timeout: 20_000 });
  const editorLines = await page.locator('.cm-line').allTextContents();
  expect(editorLines[4]).toBe('    cout << "عمرو";;');
  const codeText = editorLines.join('\n');
  expect(codeText).toContain('#include <iostream>');
  expect(codeText).toContain('using namespace std;');
  expect(codeText).toContain('int main() {');
  expect(codeText).toContain('return 0;');
  expect(codeText).not.toContain('"عم"رو"');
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

test('failed hidden plan fallback lists every error and highlights every range', async ({ page }) => {
  const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    Cout << "مرحبا";\n    cout >> "عمرو";\n    return 0;\n}\n';
  await seedScene(page, code);
  await page.route('**/api/flags', (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ flags: {
      TEACHER_V2: true, LEXER_V2: true, ARABIC_GUARD: true, RUNTIME_CLASSIFY: true,
      LEVEL_GATE: true, FIX_COMPILE_VERIFY: false, HIDDEN_FIX: true, MODEL_EXPLAINER: false, PROGRESS_MSG: false,
    } }),
  }));
  await page.route('**/api/execute', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      ok: false,
      stdout: '',
      stderr: '',
      compileOutput: "main.cpp:5:5: error: 'Cout' was not declared in this scope\nmain.cpp:6:10: error: no match for 'operator>>' (operand types are 'std::ostream' and 'const char [9]')",
      exitCode: 1,
      timedOut: false,
      durationMs: 1,
    }),
  }));
  await page.route('**/api/teacher/hidden-fix', (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      accepted: false,
      source: 'fallback',
      rounds: 1,
      reasons: ['unhandled_diagnostics'],
      remainingDiagnostics: [
        { id: 'cout_not_declared', line: 5, range: { line: 5, from: 5, to: 9 }, title: 'كلمة Cout غير معروفة', description: 'اسم أمر الطباعة يحتاج حروفاً صغيرة', fixable: true },
        { id: 'wrong_stream_direction', line: 6, range: { line: 6, from: 10, to: 12 }, title: 'اتجاه السهمين معكوس', description: 'اتجاه السهمين في أمر الطباعة معكوس', fixable: true },
      ],
    }),
  }));
  const flagsLoaded = page.waitForResponse((response) => response.url().endsWith('/api/flags'), { timeout: 15_000 }).catch(() => null);
  await page.goto('/#lesson');
  await flagsLoaded;
  await expect(page.locator('.cm-content')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(300);
  await page.locator('.run-button').click();

  const message = page.locator('.teacher-message');
  await expect(message).toContainText('الكود فيه خطآن صغيران، تعال نصلحهما:', { timeout: 20_000 });
  await expect(message).toContainText('السطر 5 — اسم أمر الطباعة يحتاج حروفاً صغيرة');
  await expect(message).toContainText('السطر 6 — اتجاه السهمين في أمر الطباعة معكوس');
  await expect(message).not.toContainText('الكود بعد التصحيح');
  await expect(message).not.toContainText('#include <iostream>');
  await expect.poll(async () => (await page.locator('.cm-teacher-highlight').allTextContents()).join('|'), { timeout: 20_000 })
    .toContain('Cout');
  const highlights = await page.locator('.cm-teacher-highlight').allTextContents();
  expect(highlights.join('|')).toContain('>>');
  expect(highlights).toHaveLength(2);
  const teacherMessage = await message.getAttribute('data-decision-message');
  expect(teacherMessage).toBeTruthy();
  await expect(page.locator('.compile-error-content')).toHaveAttribute('data-diagnostic-message', teacherMessage!);
});
