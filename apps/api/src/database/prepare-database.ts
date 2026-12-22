import { Role } from '@up-skills-hub/shared';
import { type DataSource } from 'typeorm';
import { importCatalogue } from '../modules/programs/catalogue-import';
import { type EmailMessage } from '../modules/mailer/templates';
import { createAdmin } from '../modules/users/create-admin';
import { loadCatalogue } from './seed-data/catalogue';

/** Any fixed number: the Postgres advisory lock that lets one API instance prepare at a time. */
const PREPARE_LOCK_KEY = 482_910_337;

export interface PrepareDatabaseOptions {
  /** Creates this admin (with an emailed temporary password) if no account uses it yet. */
  bootstrapAdminEmail: string;
  /** Link to the admin login page, put in that email. */
  adminLoginUrl: string;
  send: (to: string, message: EmailMessage) => Promise<void>;
  log: (message: string) => void;
}

/**
 * Brings a database up to date, in the same order on every start:
 * 1. pending migrations (a failed one throws, so the API does not start),
 * 2. programs from seed-data/programs.json that are not there yet; existing
 *    ones are left exactly as the Admin edited them,
 * 3. the first admin from BOOTSTRAP_ADMIN_EMAIL, if set and missing. A
 *    problem here is logged and does not stop the API, because the site
 *    works without it and the step runs again on the next start.
 *
 * Every step is safe to repeat. A Postgres advisory lock makes a second API
 * instance starting at the same moment wait instead of migrating twice.
 */
export async function prepareDatabase(
  dataSource: DataSource,
  options: PrepareDatabaseOptions,
): Promise<void> {
  const lock = dataSource.createQueryRunner();
  await lock.connect();
  try {
    await lock.query('SELECT pg_advisory_lock($1)', [PREPARE_LOCK_KEY]);

    const applied = await dataSource.runMigrations({ transaction: 'each' });
    options.log(
      applied.length
        ? `Migrations: applied ${applied.map((migration) => migration.name).join(', ')}.`
        : 'Migrations: database already up to date.',
    );

    const programs = await dataSource.transaction((manager) =>
      importCatalogue(manager, loadCatalogue(), { updateExisting: false }),
    );
    options.log(
      `Programs: ${programs.created.length} added, ${programs.skipped.length} already there.`,
    );

    await bootstrapAdmin(dataSource, options);
  } finally {
    await lock.query('SELECT pg_advisory_unlock($1)', [PREPARE_LOCK_KEY]).catch(() => undefined);
    await lock.release();
  }
}

async function bootstrapAdmin(
  dataSource: DataSource,
  { bootstrapAdminEmail: email, adminLoginUrl, send, log }: PrepareDatabaseOptions,
): Promise<void> {
  if (!email) return;
  try {
    const result = await createAdmin(dataSource, send, { email, loginUrl: adminLoginUrl });
    if (result.status === 'CREATED') {
      log(`Admin: created ${email} and emailed the temporary password.`);
    } else if (result.status === 'EXISTS') {
      log(`Admin: ${email} already exists; nothing changed.`);
    } else {
      log(
        `Admin: NOT created. ${email} already belongs to ${result.role === Role.EMPLOYER ? 'an employer' : 'a trainee'} account; set BOOTSTRAP_ADMIN_EMAIL to another email.`,
      );
    }
  } catch (error) {
    // Usually the email could not be sent (e.g. the sending domain is not
    // verified). createAdmin saved nothing, so the next start tries again.
    log(`Admin: NOT created, because ${(error as Error).message}`);
  }
}
