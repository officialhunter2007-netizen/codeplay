import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const starter = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';

test('lesson and coach panel have no WCAG A/AA violations', async ({ page }) => {
  await page.addInitScript(({ starter }) => {
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({ state: { session: { challengeId: 'first-word', sceneId: 'task-name', stepIndex: 0, code: starter, updatedAt: new Date().toISOString() } }, version: 2 }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  }, { starter });
  await page.goto('/#lesson');
  await expect(page.locator('.lesson-screen')).toBeVisible();
  await expect(page.locator('.teacher-message')).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  const results = await new AxeBuilder({ page })
    .include('.lesson-screen')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map(({ id, impact, nodes }) => ({
    id,
    impact,
    nodes: nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
  }))).toEqual([]);
});
