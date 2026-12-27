import { expect, test } from '@playwright/test';

test('the CodePlay page shows the worlds and enters the C++ one', async ({ page }) => {
  await page.goto('/#codeplay');
  const art = page.locator('.planet-card--cpp .planet__art');
  await expect(art).toBeVisible({ timeout: 20_000 });
  expect(await art.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('.planet-card')).toHaveCount(3);
  await page.locator('.planet-card--cpp button').click();
  await expect(page).toHaveURL(/#map$/);
});
