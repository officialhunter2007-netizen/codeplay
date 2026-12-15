import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const credentials = {
  alham: 'test-alham',
  azzam: 'test-azzam',
  amr: 'test-amr',
  admin: 'test-admin',
} as const;

async function expandCoach(page: import('@playwright/test').Page) {
  const input = page.locator('#ramez-question');
  if (await input.isVisible()) return;
  if (await page.locator('.coach-collapsed-copy').isVisible()) await page.locator('.coach-collapsed-copy').click();
  if (await page.locator('.coach-sheet-toggle').isVisible()) await page.locator('.coach-sheet-toggle').click();
  await expect(input).toBeVisible({ timeout: 10_000 });
}

async function login(page: import('@playwright/test').Page, reviewerId: keyof typeof credentials) {
  const response = await page.request.post('/api/auth/login', {
    data: { reviewerId, password: credentials[reviewerId] },
  });
  expect(response.ok()).toBe(true);
  return response;
}

test('reviewer passwords, cookie identity and founder-only access', async ({ page }) => {
  for (const [reviewerId, password] of Object.entries(credentials)) {
    const response = await page.request.post('/api/auth/login', {
      data: { reviewerId, password: reviewerId === 'admin' ? credentials.admin : password },
    });
    expect(response.ok(), reviewerId).toBe(true);
    const body = await response.json() as { user: { id: string; role: string } };
    expect(body.user).toMatchObject({ id: reviewerId, role: reviewerId === 'admin' ? 'admin' : 'reviewer' });
  }

  const wrong = await page.request.post('/api/auth/login', { data: { reviewerId: 'alham', password: 'wrong-password' } });
  expect(wrong.status()).toBe(401);

  await login(page, 'alham');
  const forbidden = await page.request.get('/api/admin/overview');
  expect(forbidden.status()).toBe(403);

  await login(page, 'admin');
  const overview = await page.request.get('/api/admin/overview?refresh=1');
  expect(overview.ok()).toBe(true);
  const body = await overview.json() as { reviewers: Array<{ id: string; name: string }> };
  expect(body.reviewers.map((reviewer) => reviewer.name)).toEqual(['الهام عبد الناصر', 'عزام هشام', 'عمرو خالد']);
});

test('mobile login starts at the top and exposes only the password field', async ({ page }) => {
  await page.setViewportSize({ width: 331, height: 548 });
  await page.route('**/api/auth/me', (route) => route.fulfill({
    status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'auth_required' }),
  }));
  await page.goto('/');
  await expect(page.locator('.reviewer-login')).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('.reviewer-account-option')).toHaveCount(0);
  await expect(page.locator('.reviewer-admin-option')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'كلمة المرور' })).toBeVisible();
  await expect(page.locator('.reviewer-password-field input')).toBeVisible();
  const text = await page.locator('.reviewer-login').innerText();
  expect(text).not.toContain('الهام');
  expect(text).not.toContain('عزام');
  expect(text).not.toContain('عمرو');
  expect(text).not.toContain('مؤسس');
});

test('login screen accepts a reviewer password and opens their isolated workspace', async ({ page }) => {
  let authChecks = 0;
  await page.route('**/api/auth/me', async (route) => {
    authChecks += 1;
    if (authChecks === 1) {
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'auth_required' }) });
      return;
    }
    await route.continue();
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'كلمة المرور' })).toBeVisible({ timeout: 20_000 });
  await page.locator('.reviewer-password-field input').fill(credentials.azzam);
  await page.getByRole('button', { name: 'دخول', exact: true }).click();
  await expect(page.locator('.reviewer-session-bar')).toContainText('عزام هشام', { timeout: 20_000 });
  expect(authChecks).toBeGreaterThanOrEqual(2);
});

test('login and founder dashboard have no WCAG A/AA violations', async ({ page }) => {
  let checks = 0;
  await page.route('**/api/auth/me', async (route) => {
    checks += 1;
    if (checks === 1) {
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'auth_required' }) });
      return;
    }
    await route.continue();
  });
  await page.goto('/');
  await expect(page.locator('.reviewer-login')).toBeVisible({ timeout: 20_000 });
  const loginViolations = await new AxeBuilder({ page })
    .include('.reviewer-login')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(loginViolations.violations.map(({ id, impact, nodes }) => ({
    id, impact, nodes: nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
  }))).toEqual([]);

  await login(page, 'admin');
  await page.goto('/');
  await expect(page.locator('.review-admin')).toBeVisible({ timeout: 20_000 });
  const dashboardViolations = await new AxeBuilder({ page })
    .include('.review-admin')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(dashboardViolations.violations.map(({ id, impact, nodes }) => ({
    id, impact, nodes: nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
  }))).toEqual([]);
});

test('reviewer can report a defect and delete only their own progress', async ({ page }) => {
  await login(page, 'azzam');
  await page.goto('/');
  const bar = page.locator('.reviewer-session-bar');
  await expect(bar).toContainText('عزام هشام', { timeout: 20_000 });
  const barBox = await bar.boundingBox();
  const viewport = page.viewportSize();
  expect(barBox && viewport).toBeTruthy();
  expect(barBox!.y).toBeLessThanOrEqual(24);
  expect(barBox!.x + barBox!.width).toBeGreaterThanOrEqual(viewport!.width - 24);

  await page.evaluate(() => {
    localStorage.setItem('codeplay-progress-v1::azzam', JSON.stringify({
      state: { studentName: 'AZZAM_TEST', completions: { 'first-word': { stars: 3, completedAt: new Date().toISOString(), output: '' } } },
      version: 3,
    }));
  });

  await page.getByRole('button', { name: 'إبلاغ عن عيب' }).click();
  await page.getByRole('dialog').locator('select').selectOption('شرح المعلم');
  const message = `E2E-${Date.now()}: الشرح يحتاج مثالاً أوضح في مشهد الحلقة.`;
  await page.getByRole('dialog').locator('textarea').fill(message);
  await page.getByRole('button', { name: 'أرسل البلاغ' }).click();
  await expect(page.getByRole('dialog')).toContainText('وصل البلاغ إلى المؤسس');

  await page.getByRole('button', { name: 'إغلاق' }).click();
  await page.getByRole('button', { name: 'حذف تقدمي' }).click();
  await page.getByRole('button', { name: /احذف تقدمي وابدأ من جديد/ }).click();
  await expect(page.locator('.reviewer-session-bar')).toContainText('عزام هشام', { timeout: 20_000 });
  const progress = await page.evaluate(() => localStorage.getItem('codeplay-progress-v1::azzam'));
  expect(progress).toBeNull();
});

test('a live browser session emits real heartbeat time to the founder overview', async ({ page, request }) => {
  await login(page, 'amr');
  await page.goto('/');
  await expect(page.locator('.reviewer-session-bar')).toContainText('عمرو خالد', { timeout: 20_000 });
  const sessionId = await page.evaluate(() => sessionStorage.getItem('codeplay-session-id'));
  expect(sessionId).toBeTruthy();
  await page.mouse.move(8, 8);
  await page.mouse.click(8, 8);
  await page.waitForTimeout(16_500);

  const adminLogin = await request.post('/api/auth/login', {
    data: { reviewerId: 'admin', password: credentials.admin },
  });
  expect(adminLogin.ok()).toBe(true);
  await expect.poll(async () => {
    const response = await request.get('/api/admin/overview?refresh=1');
    if (!response.ok()) return false;
    const overview = await response.json() as {
      reviewers: Array<{ id: string; sessions: Array<{ id: string; activeSeconds: number; segments: string[] }> }>;
    };
    const session = overview.reviewers.find((reviewer) => reviewer.id === 'amr')?.sessions.find((item) => item.id === sessionId);
    return Boolean(session && session.activeSeconds >= 15 && session.segments.includes('active'));
  }, { timeout: 10_000 }).toBe(true);
});

test('reviewer questions in the lesson chat are stored in the founder dashboard', async ({ page, request }) => {
  await login(page, 'amr');
  await page.goto('/');
  await expect(page.locator('.reviewer-session-bar')).toContainText('عمرو خالد', { timeout: 20_000 });
  const starter = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';
  await page.evaluate(({ starter }) => {
    localStorage.setItem('codeplay-progress-v1::amr', JSON.stringify({
      state: {
        session: {
          challengeId: 'first-word', sceneId: 'task-name', stepIndex: 0,
          code: starter, updatedAt: new Date().toISOString(),
        },
      },
      version: 1,
    }));
    localStorage.setItem('codeplay-welcome-seen::amr', 'true');
    window.location.hash = 'lesson';
  }, { starter });
  await page.reload();
  await expect(page.locator('.cm-content')).toBeVisible({ timeout: 20_000 });
  await expandCoach(page);

  const marker = `E2E-question-${Date.now()}: لماذا لا تظهر رسالة المعلم بعد الخطأ؟`;
  const stored = page.waitForResponse((response) => (
    response.url().includes('/api/reviewer/question') && response.ok()
  ));
  const input = page.locator('#ramez-question');
  await input.fill(marker);
  await input.press('Enter');
  await stored;

  const adminLogin = await request.post('/api/auth/login', {
    data: { reviewerId: 'admin', password: credentials.admin },
  });
  expect(adminLogin.ok()).toBe(true);
  await expect.poll(async () => {
    const response = await request.get('/api/admin/overview?refresh=1');
    if (!response.ok()) return false;
    const overview = await response.json() as {
      reviewers: Array<{ id: string; messagesCount: number }>;
      messages: Array<{ message: string }>;
    };
    return (overview.reviewers.find((reviewer) => reviewer.id === 'amr')?.messagesCount ?? 0) >= 1
      && overview.messages.some((item) => item.message === marker);
  }, { timeout: 10_000 }).toBe(true);
});

test('founder dashboard reconstructs reviewer time and shows submitted defects', async ({ page }) => {
  const marker = `E2E-admin-${Date.now()}`;
  await login(page, 'amr');
  const feedback = await page.request.post('/api/feedback', {
    data: {
      category: 'أداء',
      message: `${marker}: بطء واضح عند تشغيل برنامج يحوي إدخالاً متتابعاً.`,
      page: 'lesson',
      scene: 'try-catch-project',
    },
  });
  expect(feedback.ok()).toBe(true);

  const session = `e2e-review-${Date.now()}`;
  const logged = await page.request.post('/api/log', {
    headers: { 'x-codeplay-session': session },
    data: {
      sessionId: session,
      events: [
        { type: 'reviewer.session_start', data: { page: 'home', scene: 'welcome', visible: true, focused: true } },
        { type: 'reviewer.heartbeat', data: { page: 'lesson', scene: 'try-catch-project', visible: true, focused: true, activeSeconds: 30, idleWindowSeconds: 0, hiddenSeconds: 0, idleSeconds: 3 } },
        { type: 'editor.student_edit', data: { scene: 'try-catch-project' } },
        { type: 'run.result', data: { ok: true, scene: 'try-catch-project' } },
      ],
    },
  });
  expect(logged.ok()).toBe(true);

  await login(page, 'admin');
  await expect.poll(async () => {
    const response = await page.request.get('/api/admin/overview?refresh=1');
    if (!response.ok()) return false;
    const body = await response.json() as {
      reviewers: Array<{ id: string; activeSeconds: number }>;
      feedback: Array<{ message: string }>;
    };
    return (body.reviewers.find((reviewer) => reviewer.id === 'amr')?.activeSeconds ?? 0) >= 30
      && body.feedback.some((item) => item.message.includes(marker));
  }, { timeout: 15_000 }).toBe(true);

  await page.goto('/');
  await expect(page.locator('.review-admin')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.review-admin-reviewer')).toHaveCount(3);
  await page.locator('.review-admin-reviewer').filter({ hasText: 'عمرو خالد' }).click();
  await expect(page.locator('.review-admin-detail')).toContainText('عمرو خالد');
  await expect(page.locator('.review-admin-metrics')).toContainText('تشغيلات ناجحة');
  await expect(page.getByRole('region', { name: 'بلاغات المراجعين' }).locator('.review-feedback-list')).toContainText(marker);
  await expect(page.locator('.review-session-row')).not.toHaveCount(0);
});
