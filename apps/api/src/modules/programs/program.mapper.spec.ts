import { loadCatalogue } from '../../database/seed-data/catalogue';
import { InternshipLevel, Program, ProgramOption } from './program.entity';
import { levelRows, optionRows, programColumns, toProgramView } from './program.mapper';

/** What the database would hold for a catalogue entry, without a database. */
function asStored(view: ReturnType<typeof loadCatalogue>[number]): Program {
  const program = Object.assign(new Program(), programColumns(view), { isPublished: true });
  program.options = optionRows(view).map((row) => Object.assign(new ProgramOption(), row));
  program.internshipLevels = levelRows(view).map((row) =>
    Object.assign(new InternshipLevel(), row),
  );
  return program;
}

describe('program mapper', () => {
  it('stores and reads back every catalogue program unchanged', () => {
    for (const view of loadCatalogue()) {
      expect(toProgramView(asStored(view))).toEqual(view);
    }
  });

  it('orders options and internship levels by their sort order', () => {
    const view = loadCatalogue().find((p) => p.slug === 'english-french-a1-a2')!;
    const stored = asStored(view);
    stored.options = stored.options?.toReversed();
    expect(toProgramView(stored)).toEqual(view);
  });

  it('defaults the display order to the guide number', () => {
    const view = loadCatalogue()[4]!;
    expect(programColumns(view).sortOrder).toBe(view.number);
  });
});
