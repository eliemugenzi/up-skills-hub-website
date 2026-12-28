import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

// Load apps/api/.env into Jest's process.env (process.loadEnvFile would write
// outside Jest's sandbox), then point the app at the test database so e2e
// runs never touch development data. Real environment variables win.
const envFile = resolve(__dirname, '../.env');
if (existsSync(envFile)) {
  for (const [key, value] of Object.entries(parseEnv(readFileSync(envFile, 'utf8')))) {
    process.env[key] ??= value;
  }
}

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL must be set to run API e2e tests (see .env.example).');
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.NODE_ENV = 'test';
// The suite expects the emailed staff code; a local ADMIN_LOGIN_CODE=OFF must not leak in.
process.env.ADMIN_LOGIN_CODE = 'ON';
// Many logins run from one address in the e2e suite; keep the auth limit out of the way.
process.env.AUTH_THROTTLE_LIMIT = '1000';
process.env.VERIFY_THROTTLE_LIMIT = '1000';
process.env.THROTTLE_LIMIT = '10000';
