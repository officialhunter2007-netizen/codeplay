import { expect, test } from '@playwright/test';

test('the C++ world card presents the cpp artwork as a loaded 3D centerpiece', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/#codeplay');
  const art = page.locator('.cpp-world-card .cpp-world-art');
  await expect(art).toBeVisible({ timeout: 20_000 });
  const details = await art.evaluate((image) => {
    const style = getComputedStyle(image);
    const visual = image.closest('.cpp-visual');
    return {
      loaded: (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0,
      src: (image as HTMLImageElement).currentSrc,
      radius: style.borderRadius,
      fit: style.objectFit,
      transform: style.transform,
      perspective: visual ? getComputedStyle(visual).perspective : 'none',
      alt: image.getAttribute('alt'),
    };
  });
  expect(details.loaded).toBe(true);
  expect(details.src).toContain('cpp-world');
  expect(details.radius).not.toBe('0px');
  expect(details.fit).toBe('cover');
  expect(details.transform).toMatch(/^matrix3d/);
  expect(details.perspective).not.toBe('none');
  expect(details.alt).toBe('');

  const card = await page.locator('.cpp-world-card').boundingBox();
  const image = await art.boundingBox();
  expect(card && image).toBeTruthy();
  expect(card!.width).toBeGreaterThan(400);
  expect(Math.abs(card!.width - card!.height)).toBeLessThanOrEqual(2);
  const cardStyle = await page.locator('.cpp-world-card').evaluate((element) => {
    const style = getComputedStyle(element);
    return { radius: style.borderRadius, border: style.borderTopColor, shadow: style.boxShadow };
  });
  expect(cardStyle.radius).toBe('50%');
  expect(cardStyle.border).not.toBe('rgba(0, 0, 0, 0)');
  expect(cardStyle.shadow).not.toBe('none');
  expect(image!.x).toBeGreaterThanOrEqual(card!.x);
  expect(image!.y).toBeGreaterThanOrEqual(card!.y);
  expect(image!.x + image!.width).toBeLessThanOrEqual(card!.x + card!.width + 1);
  expect(image!.y + image!.height).toBeLessThanOrEqual(card!.y + card!.height + 1);
  expect(image!.width).toBeGreaterThan(card!.width * 0.6);
});
