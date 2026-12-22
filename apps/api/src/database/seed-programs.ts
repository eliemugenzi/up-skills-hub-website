import { importCatalogue } from '../modules/programs/catalogue-import';
import dataSource from './data-source';
import { loadCatalogue } from './seed-data/catalogue';

/**
 * Loads the client's program catalogue (seed-data/programs.json) into any
 * database, production included: `pnpm --filter api db:seed:programs`.
 * Only programs that do not exist yet (by slug) are added; programs already
 * there are left exactly as the Admin edited them.
 */
async function seedPrograms(): Promise<void> {
  await dataSource.initialize();
  try {
    const result = await dataSource.transaction((manager) =>
      importCatalogue(manager, loadCatalogue(), { updateExisting: false }),
    );
    console.warn(
      `Programs: ${result.created.length} added, ${result.skipped.length} already there (left unchanged).`,
    );
  } finally {
    await dataSource.destroy();
  }
}

seedPrograms().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
