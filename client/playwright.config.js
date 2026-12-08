import { defineConfig } from '@playwright/test';

/**
 * The browser tests.
 *
 * They run against the built client, served the way it ships, with the API
 * answered by the test itself: an end-to-end test that needs a database and a
 * seeded catalogue fails for reasons that have nothing to do with the screen,
 * and a screen is what this covers. The installed Chrome is used rather than a
 * downloaded browser, so the suite runs on the same engine the user sees.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    channel: 'chrome',
    trace: 'off',
    video: 'off',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
