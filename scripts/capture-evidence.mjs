import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const output = path.resolve('reports/evidence-v1.3-after');
mkdirSync(output, { recursive: true });
const starter = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';
const screens = [
  ['home', '/#home'],
  ['map', '/#map'],
  ['lesson', '/#lesson'],
  ['profile', '/#profile'],
  ['styleguide', '/#styleguide'],
];
const sizes = [['mobile', 390, 844], ['desktop', 1440, 900]];
const browser = await chromium.launch({ headless: true });
const measurements = [];
for (const theme of ['light', 'dark']) {
  for (const [size, width, height] of sizes) {
    const context = await browser.newContext({ baseURL: 'http://127.0.0.1:3107', viewport: { width, height }, reducedMotion: 'reduce', colorScheme: theme });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    for (const [name, url] of screens) {
      await page.addInitScript(({ theme, starter }) => {
        localStorage.setItem('codeplay-progress-v1', JSON.stringify({
          version: 1,
          state: {
            theme,
            session: { challengeId: 'first-word', sceneId: 'welcome', stepIndex: 0, code: starter, updatedAt: new Date().toISOString() },
            studentCard: { level: 'steady', tasksObserved: 2, consecutiveFirstTry: 0, strengths: [], recurringErrors: [], misconceptions: [], interests: ['space'], predictionAccuracy: {}, conceptMastery: {}, bugHuntLevel: 1 },
          },
        }));
        sessionStorage.setItem('codeplay-map-greeted', '1');
      }, { theme, starter });
      await page.goto(url);
      await page.waitForTimeout(name === 'lesson' ? 1400 : 500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      measurements.push({ theme, size, screen: name, horizontalOverflow: overflow, errors: [...errors] });
      await page.screenshot({ path: path.join(output, `${name}-${theme}-${size}.png`), fullPage: true });
    }
    await context.close();
  }
}
await browser.close();
writeFileSync(path.join(output, 'evidence.json'), JSON.stringify({ generatedAt: new Date().toISOString(), measurements }, null, 2));
console.log(`captured ${measurements.length} screenshots`);
