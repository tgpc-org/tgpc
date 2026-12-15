import { defineConfig, devices } from '@playwright/test';

/**
 * E2E suite for the React rebuild. Runs against the Vite dev server, which
 * proxies /api/* read-only to the deployed portal — so these tests exercise
 * real registry data without deploying anything.
 *
 * On-demand (`npm run test:e2e`), not part of the production gate: the live
 * API is a shared resource and these tests intentionally make real searches.
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: 'line',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5199',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:5199',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
