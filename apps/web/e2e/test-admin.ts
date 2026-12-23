import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from './admin-session';

/*
 * The Playwright flows sign in as their own admin, never as a person's dev
 * account: changing your own admin password (for example by trying "Forgot
 * password?") must not break the tests, and the tests must not change it.
 *
 * Before each run this makes sure ADMIN_EMAIL exists, is active, is not
 * locked and has ADMIN_PASSWORD. The web app has no database access, so it
 * borrows the API's `pg` and `argon2` and reads its DATABASE_URL.
 */
const apiDir = path.join(__dirname, '../../api');
const fromApi = createRequire(path.join(apiDir, 'package.json'));

/** The few parts of `pg` and `argon2` used here (their types live in the API). */
type Db = {
  connect(): Promise<void>;
  query<Row>(sql: string, values?: unknown[]): Promise<{ rows: Row[] }>;
  end(): Promise<void>;
};
const { Client } = fromApi('pg') as { Client: new (config: { connectionString: string }) => Db };
const argon2 = fromApi('argon2') as {
  argon2id: number;
  hash(password: string, options: { type: number }): Promise<string>;
};

function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const env = parseEnv(readFileSync(path.join(apiDir, '.env'), 'utf8'));
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set in apps/api/.env');
  return env.DATABASE_URL;
}

export async function ensureTestAdmin(): Promise<void> {
  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  try {
    // Same settings as the API's hashPassword (src/modules/auth/crypto.ts).
    const hash = await argon2.hash(ADMIN_PASSWORD, { type: argon2.argon2id });
    const { rows } = await db.query<{ role: string }>('SELECT role FROM users WHERE email = $1', [
      ADMIN_EMAIL,
    ]);
    if (rows[0] && rows[0].role !== 'ADMIN') {
      throw new Error(`${ADMIN_EMAIL} belongs to a ${rows[0].role} account; set E2E_ADMIN_EMAIL.`);
    }
    if (rows[0]) {
      await db.query(
        `UPDATE users SET password_hash = $2, status = 'ACTIVE', must_change_password = false,
           updated_at = now() WHERE email = $1`,
        [ADMIN_EMAIL, hash],
      );
    } else {
      await db.query(
        `INSERT INTO users (role, email, password_hash, status, must_change_password)
         VALUES ('ADMIN', $1, $2, 'ACTIVE', false)`,
        [ADMIN_EMAIL, hash],
      );
    }
    // A previous run's wrong-password tests must not leave it locked (FR-AUTH-07).
    await db.query('DELETE FROM login_attempts WHERE identifier = $1', [`ADMIN:${ADMIN_EMAIL}`]);
  } finally {
    await db.end();
  }
}
