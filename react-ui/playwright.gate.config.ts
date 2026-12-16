import { defineConfig, devices } from '@playwright/test';

/**
 * Public gate contract, run against a deployed origin.
 *
 * Separate from `playwright.config.ts` on purpose: the UI suite starts a local
 * dev server, while these assertions must observe the real Pages deployment
 * (static route serving, the `/api/*` Worker, and the unauthenticated denial).
 */
export default defineConfig({
  testDir: './tests/gate',
  timeout: 60_000,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.PROD_URL ?? 'https://tgpc.pages.dev',
    ...devices['Desktop Chrome'],
    trace: 'retain-on-failure',
  },
});
