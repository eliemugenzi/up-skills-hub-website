import { type Program as ProgramView } from '@up-skills-hub/shared';
import { type EntityManager, In, Not } from 'typeorm';
import { InternshipLevel, Program, ProgramOption } from './program.entity';
import { levelRows, optionRows, programColumns } from './program.mapper';

export interface CatalogueImportResult {
  created: string[];
  updated: string[];
  skipped: string[];
}

/**
 * Loads catalogue entries into the database, matched by slug. New programs
 * are always created. Existing ones are overwritten only with
 * `updateExisting` (the development seed); otherwise they are left as the
 * Admin edited them. Publishing and display order are never overwritten.
 */
export async function importCatalogue(
  manager: EntityManager,
  views: ProgramView[],
  { updateExisting }: { updateExisting: boolean },
): Promise<CatalogueImportResult> {
  const programs = manager.getRepository(Program);
  const result: CatalogueImportResult = { created: [], updated: [], skipped: [] };

  for (const view of views) {
    const existing = await programs.findOneBy({ slug: view.slug });
    if (existing && !updateExisting) {
      result.skipped.push(view.slug);
      continue;
    }
    const columns = programColumns(view);
    let programId: string;
    if (existing) {
      const { sortOrder: _sortOrder, ...rest } = columns;
      await programs.update(existing.id, rest);
      programId = existing.id;
      result.updated.push(view.slug);
    } else {
      const saved = await programs.save(
        programs.create({ ...columns, isPublished: true, slugLockedAt: new Date() }),
      );
      programId = saved.id;
      result.created.push(view.slug);
    }
    await syncOptions(manager, programId, optionRows(view));
    await syncLevels(manager, programId, levelRows(view));
  }
  return result;
}

/** Updates options in place by slug, so registrations that point at them stay valid. */
async function syncOptions(
  manager: EntityManager,
  programId: string,
  rows: ReturnType<typeof optionRows>,
): Promise<void> {
  const options = manager.getRepository(ProgramOption);
  const slugs = rows.map((row) => row.slug);
  await options.delete(slugs.length ? { programId, slug: Not(In(slugs)) } : { programId });
  for (const row of rows) {
    const existing = await options.findOneBy({ slug: row.slug });
    if (existing) await options.update(existing.id, { ...row, programId });
    else await options.insert({ ...row, programId });
  }
}

async function syncLevels(
  manager: EntityManager,
  programId: string,
  rows: ReturnType<typeof levelRows>,
): Promise<void> {
  const levels = manager.getRepository(InternshipLevel);
  await levels.delete({ programId });
  if (rows.length) await levels.insert(rows.map((row) => ({ ...row, programId })));
}
