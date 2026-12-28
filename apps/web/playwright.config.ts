import { defineConfig, devices } from '@playwright/test';

/*
 * Full user flows, against the TEST database only (never the dev database):
 * Playwright starts its own API (e2e/start-api.mjs rebuilds up_skills_hub_test,
 * then serves it on :4100) and its own Next.js server on :3100 that talks to
 * it. Only the Docker services must be running. Never point these tests at
 * the dev servers on :3000/:4000.
 */
const port = Number(process.env.E2E_WEB_PORT ?? 3100);
const apiPort = Number(process.env.E2E_API_PORT ?? 4100);

/** Specs that change the published catalogue; see the `catalogue` project. */
// admin-marketplace changes the posting fee for a moment, which other specs read.
const CATALOGUE_WRITES = /(admin-programs|admin-marketplace)\.spec\.ts/;
// `test:e2e:headed` (E2E_WATCH=1): the user watches a few specs in a visible
// browser. Then the desktop project runs the catalogue specs as well, so a
// watched spec doesn't wait for the whole suite to run first.
/** Turns maintenance mode on, which would shut every other spec out: runs last, alone. */
const MAINTENANCE = /maintenance\.spec\.ts/;
const watching = process.env.E2E_WATCH === '1';

export default defineConfig({
  testDir: './e2e',
  // Clears this run's emails from the shared Mailpit.
  globalTeardown: './e2e/global-teardown.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Locally also an HTML report (`pnpm --filter web test:e2e:report`) with each
  // failed test's steps, screenshot and trace.
  reporter: process.env.CI ? 'github' : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
  },
  projects: [
    // Signs the admin in once; see e2e/admin.setup.ts.
    { name: 'admin-setup', testMatch: /admin\.setup\.ts/ },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['admin-setup'],
      testIgnore: watching ? MAINTENANCE : [CATALOGUE_WRITES, MAINTENANCE],
    },
    // DESIGN.md / NFR-02: everything must work from 360px wide.
    {
      name: 'mobile-360',
      use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 740 } },
      dependencies: ['admin-setup'],
      testIgnore: [CATALOGUE_WRITES, MAINTENANCE],
    },
    // AD5 adds and publishes programs, which would change the counts other
    // specs check (42 programs, 37 checkboxes…), so it runs after them.
    {
      name: 'catalogue',
      testMatch: CATALOGUE_WRITES,
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['desktop', 'mobile-360'],
    },
    {
      name: 'maintenance',
      testMatch: MAINTENANCE,
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['catalogue'],
    },
  ],
  // Fresh servers every run (never reused), so the test database is always rebuilt.
  webServer: [
    {
      command: 'node e2e/start-api.mjs',
      url: `http://localhost:${apiPort}/api/health`,
      env: { E2E_API_PORT: String(apiPort), E2E_WEB_PORT: String(port) },
      reuseExistingServer: false,
      timeout: 240_000,
    },
    {
      command: `node_modules/.bin/next dev --port ${port}`,
      url: `http://localhost:${port}`,
      env: { API_URL: `http://localhost:${apiPort}`, NEXT_DIST_DIR: '.next-e2e' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
