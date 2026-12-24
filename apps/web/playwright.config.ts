import { defineConfig, devices } from '@playwright/test';

// PLAYWRIGHT_PORT lets the tests reuse a dev server that is already running.
const port = Number(process.env.PLAYWRIGHT_PORT ?? 3100);

/** Specs that change the published catalogue; see the `catalogue` project. */
const CATALOGUE_WRITES = /admin-programs\.spec\.ts/;

/**
 * Full user flows. Starts its own Next.js server; the API and Docker services
 * must already be running for flows that need data.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
  },
  projects: [
    // Signs the admin in once; see e2e/admin.setup.ts.
    { name: 'admin-setup', testMatch: /admin\.setup\.ts/ },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['admin-setup'],
      testIgnore: CATALOGUE_WRITES,
    },
    // DESIGN.md / NFR-02: everything must work from 360px wide.
    {
      name: 'mobile-360',
      use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 740 } },
      dependencies: ['admin-setup'],
      testIgnore: CATALOGUE_WRITES,
    },
    // AD5 adds and publishes programs, which would change the counts other
    // specs check (42 programs, 37 checkboxes…), so it runs after them.
    {
      name: 'catalogue',
      testMatch: CATALOGUE_WRITES,
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['desktop', 'mobile-360'],
    },
  ],
  webServer: {
    command: `node_modules/.bin/next dev --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
