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
    command: 'npm run build && PORT=3107 NODE_ENV=production AI_MOCK=true CODEPLAY_ALLOW_GUEST=true CODEPLAY_FLAGS_FILE=config/flags.e2e.json CODEPLAY_ALHAM_PASSWORD=test-alham CODEPLAY_AZZAM_PASSWORD=test-azzam CODEPLAY_AMR_PASSWORD=test-amr CODEPLAY_ADMIN_PASSWORD=test-admin SESSION_LOG_DIR=/tmp/codeplay-e2e-logs PISTON_API_URL=http://127.0.0.1:2000/api/v2 npm start',
    url: 'http://127.0.0.1:3107/api/health',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
