// Starts the API that the Playwright flows use, on the TEST database.
//
// Browser tests must never touch the dev database (up_skills_hub): earlier
// runs filled it with hundreds of test accounts. Playwright runs this script
// as a webServer (see playwright.config.ts). It:
//   1. reads TEST_DATABASE_URL from apps/api/.env and refuses anything that is
//      not a separate *_test database,
//   2. rebuilds that database from scratch (empty schema, migrations, then
//      the dev seed), so every run starts from the same known data,
//   3. starts the API on E2E_API_PORT (4100) with the test database, its own
//      storage bucket and Mailpit for email.
//
// The Jest API e2e tests use the same test database, so `pnpm test:e2e`
// runs them first and Playwright after (turbo.json); don't run both by hand
// at the same time.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const apiDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../api');
const envFile = path.join(apiDir, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

/** @param {string} message @returns {never} */
const fail = (message) => {
  console.error(`\n[e2e api] ${message}\n`);
  process.exit(1);
};

const testUrl =
  process.env.TEST_DATABASE_URL ??
  fail('TEST_DATABASE_URL is not set in apps/api/.env (see .env.example).');
const databaseName = new URL(testUrl).pathname.slice(1);
if (!databaseName.endsWith('_test')) {
  fail(`TEST_DATABASE_URL must name a database ending in "_test", not "${databaseName}".`);
}
if (process.env.DATABASE_URL && new URL(process.env.DATABASE_URL).pathname === `/${databaseName}`) {
  fail('TEST_DATABASE_URL points at the same database as DATABASE_URL (the dev database).');
}

const E2E_API_PORT = Number(process.env.E2E_API_PORT ?? 4100);
/** Keep in step with e2e/global-teardown.ts. */
const E2E_MAIL_SENDER = 'e2e-tests@upskillshub.test';
const webPort = Number(process.env.E2E_WEB_PORT ?? 3100);

/** What every step and the API itself run with: the test database, never the dev one. */
const env = {
  ...process.env,
  NODE_ENV: 'development',
  DATABASE_URL: testUrl,
  PORT: String(E2E_API_PORT),
  WEB_ORIGIN: `http://localhost:${webPort}`,
  // Uploads go to their own bucket (created on first use outside production).
  S3_BUCKET: process.env.E2E_S3_BUCKET ?? 'up-skills-hub-test',
  // Always Mailpit, even if the dev .env tries a real provider; the flows read it.
  MAIL_TRANSPORT: 'SMTP',
  // Its own sender, so global-teardown.ts can clear this run's mail from Mailpit.
  MAIL_FROM: `Up Skills Hub (tests) <${E2E_MAIL_SENDER}>`,
  ADMIN_LOGIN_CODE: 'ON',
  // Rate limits apply per visitor, but every test comes from this one machine
  // (the Jest e2e suite raises them too).
  THROTTLE_LIMIT: '100000',
  AUTH_THROTTLE_LIMIT: '100000',
  VERIFY_THROTTLE_LIMIT: '100000',
  PREPARE_DATABASE_ON_START: 'false',
  DATABASE_LOGGING: 'false',
};

/** @param {string} label @param {string} command @param {string[]} args */
const run = (label, command, args) => {
  console.log(`[e2e api] ${label}…`);
  const result = spawnSync(command, args, { cwd: apiDir, env, stdio: 'inherit' });
  if (result.status !== 0) fail(`${label} failed.`);
};

// 1. Empty the test database (it holds only test data, rebuilt every run).
const { Client } = createRequire(path.join(apiDir, 'package.json'))('pg');
const db = new Client({ connectionString: testUrl });
try {
  await db.connect();
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  fail(`Cannot reach the test database (${reason}). Is Postgres running? See run-project.`);
}
console.log(`[e2e api] Resetting ${databaseName}…`);
await db.query('DROP SCHEMA public CASCADE');
await db.query('CREATE SCHEMA public');
await db.end();

// 2. Build, migrate and seed it exactly like a fresh dev database.
/** @param {string} name */
const bin = (name) => path.join(apiDir, 'node_modules', '.bin', name);
run('Building the API', bin('nest'), ['build']);
run('Running migrations', bin('typeorm'), ['-d', 'dist/database/data-source.js', 'migration:run']);
run('Seeding', process.execPath, ['dist/database/seed.js']);

// 3. Serve it until Playwright stops us.
console.log(`[e2e api] Starting on :${E2E_API_PORT} with ${databaseName}.`);
const api = spawn(process.execPath, ['dist/main.js'], { cwd: apiDir, env, stdio: 'inherit' });
for (const signal of /** @type {const} */ (['SIGINT', 'SIGTERM'])) {
  process.on(signal, () => api.kill(signal));
}
api.on('exit', (code) => process.exit(code ?? 0));
