import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD } from './admin-session';

/*
 * The Playwright flows sign in as their own admin, never as a person's dev
 * account: changing your own admin password (for example by trying "Forgot
 * password?") must not break the tests, and the tests must not change it.
 *
 * Before each run this makes sure ADMIN_EMAIL exists, is active, is not
 * locked and has ADMIN_PASSWORD and ADMIN_NAME. The web app has no database access, so it
 * borrows the API's `pg` and `argon2` and reads its TEST_DATABASE_URL: the
 * browser tests only ever use the test database, never the dev one.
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

/**
 * The TEST database (TEST_DATABASE_URL in apps/api/.env), the one the e2e API
 * serves (e2e/start-api.mjs). Never the dev database: anything else throws.
 */
function databaseUrl(): string {
  const env = parseEnv(readFileSync(path.join(apiDir, '.env'), 'utf8'));
  const url = process.env.TEST_DATABASE_URL ?? env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL is not set in apps/api/.env');
  const name = new URL(url).pathname.slice(1);
  if (!name.endsWith('_test')) {
    throw new Error(`Browser tests only use a *_test database, not "${name}" (TEST_DATABASE_URL).`);
  }
  return url;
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
           name = $3, updated_at = now() WHERE email = $1`,
        [ADMIN_EMAIL, hash, ADMIN_NAME],
      );
    } else {
      await db.query(
        `INSERT INTO users (role, email, password_hash, status, must_change_password, name)
         VALUES ('ADMIN', $1, $2, 'ACTIVE', false, $3)`,
        [ADMIN_EMAIL, hash, ADMIN_NAME],
      );
    }
    // A previous run's wrong-password tests must not leave it locked (FR-AUTH-07).
    await db.query('DELETE FROM login_attempts WHERE identifier = $1', [`ADMIN:${ADMIN_EMAIL}`]);
  } finally {
    await db.end();
  }
}

/** Throwaway admins the AD11 invite test creates; removed before and after it. */
export const INVITED_PREFIX = 'e2e-invite-';

export async function removeInvitedAdmins(): Promise<void> {
  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  try {
    const pattern = `${INVITED_PREFIX}%@example.com`;
    await db.query(
      `DELETE FROM audit_logs WHERE entity_id IN
         (SELECT id FROM users WHERE role = 'ADMIN' AND email LIKE $1)`,
      [pattern],
    );
    // Sessions, sign-in codes and reset links go with the account (ON DELETE CASCADE).
    await db.query(`DELETE FROM users WHERE role = 'ADMIN' AND email LIKE $1`, [pattern]);
  } finally {
    await db.end();
  }
}

/**
 * Inbox items a browser test sent through the public Contact or Services form
 * (FR-CNT-02, FR-SRV-02), removed with their audit lines. Each spec passes
 * its own sender pattern, so parallel specs never delete each other's items.
 */
export function removeInboxMessagesFrom(emailPattern: string): () => Promise<void> {
  return async () => {
    const db = new Client({ connectionString: databaseUrl() });
    await db.connect();
    try {
      await db.query(
        `DELETE FROM audit_logs WHERE entity = 'inbox_message' AND entity_id IN
           (SELECT id FROM inbox_messages WHERE email LIKE $1)`,
        [emailPattern],
      );
      // Notes go with the message (ON DELETE CASCADE).
      await db.query(`DELETE FROM inbox_messages WHERE email LIKE $1`, [emailPattern]);
    } finally {
      await db.end();
    }
  };
}

/** Partners the AD13 flow adds are named with this prefix and removed afterwards. */
export const E2E_PARTNER_PREFIX = 'E2E Partner';

/**
 * AD13 edits the services and partners of the test database. This keeps
 * a copy of every service and of the partners' order and visibility, and
 * returns a function that puts them back and deletes the partners the test
 * added, so a run leaves the site as it found it.
 */
export async function snapshotSiteContent(): Promise<() => Promise<void>> {
  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  const { rows: services } = await db.query<Record<string, unknown>>(
    `SELECT slug, name, icon, summary, description, benefits, image_url, visible, sort_order FROM services`,
  );
  const { rows: partners } = await db.query<{ id: string; visible: boolean; sort_order: number }>(
    `SELECT id, visible, sort_order FROM partners`,
  );
  await db.end();
  return async () => {
    const restore = new Client({ connectionString: databaseUrl() });
    await restore.connect();
    try {
      for (const row of services) {
        await restore.query(
          `UPDATE services SET name = $2, icon = $3, summary = $4, description = $5,
             benefits = $6, image_url = $7, visible = $8, sort_order = $9 WHERE slug = $1`,
          [
            row.slug,
            row.name,
            row.icon,
            row.summary,
            row.description,
            JSON.stringify(row.benefits),
            row.image_url,
            row.visible,
            row.sort_order,
          ],
        );
      }
      for (const row of partners) {
        await restore.query(`UPDATE partners SET visible = $2, sort_order = $3 WHERE id = $1`, [
          row.id,
          row.visible,
          row.sort_order,
        ]);
      }
      await restore.query(`DELETE FROM partners WHERE name LIKE $1`, [`${E2E_PARTNER_PREFIX}%`]);
    } finally {
      await restore.end();
    }
  };
}

export const E2E_TEAM_PREFIX = 'E2E Team';

/**
 * AD9: saves every site section and the team, and returns a function that
 * puts them back (values, who published them, and deletes E2E team members).
 */
export async function snapshotSiteSections(): Promise<() => Promise<void>> {
  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  const { rows } = await db.query<{
    key: string;
    value: unknown;
    updated_by_id: string | null;
    updated_at: Date;
  }>(
    // The CEO message (AD12) and the Internship texts (AD5) are left to their own
    // snapshots, so parallel specs never undo each other.
    `SELECT key, value, updated_by_id, updated_at FROM site_sections
     WHERE key NOT IN ('LEADERSHIP', 'INTERNSHIP')`,
  );
  await db.end();
  return async () => {
    const restore = new Client({ connectionString: databaseUrl() });
    await restore.connect();
    try {
      for (const row of rows) {
        await restore.query(
          `UPDATE site_sections SET value = $2, updated_by_id = $3, updated_at = $4 WHERE key = $1`,
          [row.key, JSON.stringify(row.value), row.updated_by_id, row.updated_at],
        );
      }
      await restore.query(`DELETE FROM team_members WHERE name LIKE $1`, [`${E2E_TEAM_PREFIX}%`]);
    } finally {
      await restore.end();
    }
  };
}

export const E2E_STORY_PREFIX = 'E2E Story';

/**
 * AD12: saves the CEO message (its site_sections row, and only that row, so
 * this never undoes another spec's AD9 changes when they run in parallel) and
 * returns a function that puts it back and deletes E2E stories and projects.
 */
export async function snapshotStories(): Promise<() => Promise<void>> {
  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  const { rows } = await db.query<{
    value: unknown;
    updated_by_id: string | null;
    updated_at: Date;
  }>(`SELECT value, updated_by_id, updated_at FROM site_sections WHERE key = 'LEADERSHIP'`);
  await db.end();
  return async () => {
    const restore = new Client({ connectionString: databaseUrl() });
    await restore.connect();
    try {
      const [row] = rows;
      if (row) {
        await restore.query(
          `UPDATE site_sections SET value = $1, updated_by_id = $2, updated_at = $3
           WHERE key = 'LEADERSHIP'`,
          [JSON.stringify(row.value), row.updated_by_id, row.updated_at],
        );
      }
      await restore.query(`DELETE FROM stories WHERE name LIKE $1`, [`${E2E_STORY_PREFIX}%`]);
      await restore.query(`DELETE FROM success_projects WHERE title LIKE $1`, [
        `${E2E_STORY_PREFIX}%`,
      ]);
    } finally {
      await restore.end();
    }
  };
}

export const E2E_PROGRAM_PREFIX = 'E2E Program';

/**
 * AD5: saves the Academic Internship (its program row, levels and the
 * INTERNSHIP site section, nothing else) and every training program's order
 * and visibility, and returns a function that puts them back and deletes the
 * E2E programs.
 */
export async function snapshotPrograms(): Promise<() => Promise<void>> {
  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  const [section] = (
    await db.query<{ value: unknown; updated_by_id: string | null; updated_at: Date }>(
      `SELECT value, updated_by_id, updated_at FROM site_sections WHERE key = 'INTERNSHIP'`,
    )
  ).rows;
  const [internship] = (
    await db.query<{ id: string; name: string; short_description: string; duration_note: string }>(
      `SELECT id, name, short_description, duration_note FROM programs WHERE kind = 'INTERNSHIP'`,
    )
  ).rows;
  const levels = internship
    ? (
        await db.query<Record<string, unknown>>(
          `SELECT * FROM internship_levels WHERE program_id = $1`,
          [internship.id],
        )
      ).rows
    : [];
  const programs = (
    await db.query<{ id: string; sort_order: number; is_published: boolean }>(
      `SELECT id, sort_order, is_published FROM programs WHERE kind = 'TRAINING'`,
    )
  ).rows;
  await db.end();

  return async () => {
    const restore = new Client({ connectionString: databaseUrl() });
    await restore.connect();
    try {
      await restore.query('BEGIN');
      await restore.query(`DELETE FROM programs WHERE name LIKE $1`, [`${E2E_PROGRAM_PREFIX}%`]);
      for (const program of programs) {
        await restore.query(
          `UPDATE programs SET sort_order = $2, is_published = $3 WHERE id = $1`,
          [program.id, program.sort_order, program.is_published],
        );
      }
      if (section) {
        await restore.query(
          `UPDATE site_sections SET value = $1, updated_by_id = $2, updated_at = $3
           WHERE key = 'INTERNSHIP'`,
          [JSON.stringify(section.value), section.updated_by_id, section.updated_at],
        );
      }
      if (internship) {
        await restore.query(
          `UPDATE programs SET name = $2, short_description = $3, duration_note = $4 WHERE id = $1`,
          [internship.id, internship.name, internship.short_description, internship.duration_note],
        );
        await restore.query(`DELETE FROM internship_levels WHERE program_id = $1`, [internship.id]);
        for (const level of levels) {
          const columns = Object.keys(level);
          await restore.query(
            `INSERT INTO internship_levels (${columns.join(', ')})
             VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})`,
            columns.map((column) => level[column]),
          );
        }
      }
      await restore.query('COMMIT');
    } catch (error) {
      await restore.query('ROLLBACK');
      throw error;
    } finally {
      await restore.end();
    }
  };
}

/** Trainers and walk-ins the trainer flow creates; removed before and after it. */
export const E2E_TRAINER_PREFIX = 'e2e-trainer-';

export async function removeTestTrainers(): Promise<void> {
  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  try {
    const pattern = `${E2E_TRAINER_PREFIX}%@example.com`;
    await db.query(
      `DELETE FROM audit_logs WHERE entity_id IN (SELECT id FROM users WHERE email LIKE $1)
          OR entity_id IN (SELECT tp.id FROM trainee_profiles tp JOIN users u ON u.id = tp.user_id
                            WHERE u.email LIKE $1)`,
      [pattern],
    );
    // Profiles, enrolments, assignments, subjects and sessions go with the users (ON DELETE CASCADE).
    await db.query(
      `DELETE FROM trainee_profiles WHERE user_id IN (SELECT id FROM users WHERE email LIKE $1)`,
      [pattern],
    );
    await db.query(`DELETE FROM users WHERE email LIKE $1`, [pattern]);
  } finally {
    await db.end();
  }
}

/** Walk-ins the AD15 flow creates (and their certificates); removed before and after it. */
export const E2E_CERTIFICATE_PREFIX = 'e2e-certificate-';

export async function removeCertificateTestData(): Promise<void> {
  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  try {
    const people = `SELECT tp.id FROM trainee_profiles tp JOIN users u ON u.id = tp.user_id
                     WHERE u.email LIKE $1`;
    const pattern = `${E2E_CERTIFICATE_PREFIX}%@example.com`;
    // Requests and their events go with the profiles (ON DELETE CASCADE); their audit rows don't.
    await db.query(
      `DELETE FROM audit_logs WHERE entity_id IN (SELECT id FROM certificate_requests
         WHERE trainee_profile_id IN (${people}))
          OR entity_id IN (SELECT id FROM users WHERE email LIKE $1)`,
      [pattern],
    );
    await db.query(
      `DELETE FROM audit_logs WHERE entity_id IN (SELECT id FROM certificates
         WHERE trainee_profile_id IN (${people}))`,
      [pattern],
    );
    // Certificates are never deleted by the app (RESTRICT); a test removes its own.
    await db.query(`DELETE FROM certificates WHERE trainee_profile_id IN (${people})`, [pattern]);
    await db.query(`DELETE FROM audit_logs WHERE entity_id IN (${people})`, [pattern]);
    await db.query(`DELETE FROM trainee_profiles WHERE id IN (${people})`, [pattern]);
    await db.query(`DELETE FROM users WHERE email LIKE $1`, [pattern]);
  } finally {
    await db.end();
  }
}

/** A program's id by slug, for API calls that need it (inviting a trainer). */
export async function programIdBySlug(slug: string): Promise<string> {
  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  try {
    const { rows } = await db.query<{ id: string }>(`SELECT id FROM programs WHERE slug = $1`, [
      slug,
    ]);
    if (!rows[0]) throw new Error(`No program "${slug}" in the test database`);
    return rows[0].id;
  } finally {
    await db.end();
  }
}
