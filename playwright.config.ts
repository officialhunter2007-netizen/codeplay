import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3107',
    browserName: 'chromium',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'PORT=3107 NODE_ENV=production PISTON_API_URL=http://127.0.0.1:2000/api/v2 npm start',
    url: 'http://127.0.0.1:3107/api/health',
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
