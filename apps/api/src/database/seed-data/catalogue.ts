import { type Program, programCatalogueSchema } from '@up-skills-hub/shared';
import internshipSeed from './internship.json';
import programsSeed from './programs.json';

/**
 * The client's program catalogue (Professional Course & Career Guide,
 * November 2026): 41 numbered training programs plus the Academic
 * Internship. Each program in programs.json is merged over `defaults`. The
 * shared schema rejects a broken catalogue (wrong count, repeated numbers or
 * slugs, a missing fee, an exam preparation not paid once…).
 */
export function loadCatalogue(): Program[] {
  const { defaults, programs } = programsSeed;
  return programCatalogueSchema.parse([
    ...programs.map((program) => ({ kind: 'TRAINING', ...defaults, ...program })),
    internshipSeed,
  ]);
}
