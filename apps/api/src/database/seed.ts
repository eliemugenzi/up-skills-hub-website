import dataSource from './data-source';

/**
 * Development seed data. Run with `pnpm --filter api db:seed` after
 * `db:migrate`. Seeds must be idempotent: running twice changes nothing.
 */
async function seed(): Promise<void> {
  await dataSource.initialize();
  try {
    // Phase 1 adds the first admin user and default settings here.
    console.warn('Nothing to seed yet.');
  } finally {
    await dataSource.destroy();
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
