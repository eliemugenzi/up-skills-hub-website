import {
  COURSE_MODES,
  type CourseMode,
  INTERNSHIP_TRACKS,
  type InternshipTrack,
  MemberKind,
  staffPhoneSchema,
  TRAINEE_IMPORT_COLUMNS,
  TRAINEE_IMPORT_MAX_ROWS,
  TRAINEE_IMPORT_OPTIONAL_COLUMNS,
} from '@up-skills-hub/shared';
import { z } from 'zod';

/**
 * CSV import for Ad2 (FR-ADM-01 bulk creation): reading the file and
 * checking each row. Creating the accounts is AdminTraineesService's job.
 */

/** RFC 4180 CSV: quoted fields, doubled quotes, commas or semicolons, CRLF or LF, a BOM. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '');
  const firstLine = source.split(/\r?\n/, 1)[0] ?? '';
  // Excel in many locales saves with ";" when "," is the decimal separator.
  const delimiter = firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]!;
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
}

export type ImportProgram = {
  id: string;
  slug: string;
  name: string;
  modes: CourseMode[];
  /** SRD 5.1 program code; a trainee's first program needs one for their ID. */
  code: string | null;
};

export type CheckedRow = {
  line: number;
  fullName: string;
  email: string;
  phone: string;
  kind: MemberKind | null;
  programs: { program: ImportProgram; mode: CourseMode }[];
  /** Interns only: ICT, BM or OF (SRD 5.1). */
  internshipTrack: InternshipTrack | null;
  errors: string[];
};

const normalise = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');
const emailSchema = z.email();

/**
 * Checks the header and every row. `existingEmails` are emails that already
 * have an account (any role). Returns file-level problems separately.
 */
export function checkImport(
  table: string[][],
  catalogue: { programs: ImportProgram[]; internshipOpen: boolean },
  existingEmails: ReadonlySet<string>,
): { rows: CheckedRow[]; fileErrors: string[] } {
  const [header = [], ...body] = table;
  const columns = header.map((cell) => normalise(cell).replace(/ /g, '_'));
  const missing = TRAINEE_IMPORT_COLUMNS.filter((name) => !columns.includes(name));
  if (missing.length) {
    return {
      rows: [],
      fileErrors: [
        `The first line must name the columns: ${TRAINEE_IMPORT_COLUMNS.join(', ')}. Missing: ${missing.join(', ')}.`,
      ],
    };
  }
  if (body.length === 0)
    return { rows: [], fileErrors: ['The file has no rows under the header.'] };
  if (body.length > TRAINEE_IMPORT_MAX_ROWS) {
    return {
      rows: [],
      fileErrors: [
        `Import at most ${TRAINEE_IMPORT_MAX_ROWS} people per file; this one has ${body.length}.`,
      ],
    };
  }

  type Column =
    (typeof TRAINEE_IMPORT_COLUMNS)[number] | (typeof TRAINEE_IMPORT_OPTIONAL_COLUMNS)[number];
  const cell = (cells: string[], name: Column) => (cells[columns.indexOf(name)] ?? '').trim();
  const findProgram = (value: string) =>
    catalogue.programs.find(
      (program) =>
        program.slug === value.trim().toLowerCase() || normalise(program.name) === normalise(value),
    );
  const seen = new Map<string, number>();

  const rows = body.map((cells, index): CheckedRow => {
    const line = index + 2;
    const errors: string[] = [];
    const fullName = cell(cells, 'full_name');
    const email = cell(cells, 'email').toLowerCase();
    const phone = cell(cells, 'phone');
    const kindText = cell(cells, 'kind').toUpperCase();
    const modeText = cell(cells, 'mode').toUpperCase();
    const programNames = cell(cells, 'programs')
      .split(/[;|]/)
      .map((name) => name.trim())
      .filter(Boolean);

    if (!fullName) errors.push('Full name is missing.');
    else if (fullName.length > 120) errors.push('Full name is longer than 120 characters.');
    if (!emailSchema.safeParse(email).success) errors.push('Email is not valid.');
    else if (existingEmails.has(email)) errors.push('An account already uses this email.');
    else if (seen.has(email)) errors.push(`The same email is on line ${seen.get(email)}.`);
    if (email) seen.set(email, seen.get(email) ?? line);
    if (!staffPhoneSchema.safeParse(phone).success) {
      errors.push('Phone must be a Rwandan mobile number or start with +.');
    }

    const kind =
      kindText === MemberKind.TRAINEE || kindText === MemberKind.INTERN
        ? (kindText as MemberKind)
        : null;
    if (!kind) errors.push('Kind must be TRAINEE or INTERN.');
    if (kind === MemberKind.INTERN && !catalogue.internshipOpen) {
      errors.push('The internship is not open at the moment.');
    }

    const mode = (COURSE_MODES as readonly string[]).includes(modeText)
      ? (modeText as CourseMode)
      : null;
    const programs: CheckedRow['programs'] = [];
    for (const name of programNames) {
      const program = findProgram(name);
      if (!program) errors.push(`No program called "${name}".`);
      else if (programs.some((chosen) => chosen.program.id === program.id)) {
        errors.push(`${program.name} is listed twice.`);
      } else if (!mode) errors.push('Mode must be ONSITE or ONLINE.');
      else if (!program.modes.includes(mode)) {
        errors.push(`${program.name} is not offered ${mode === 'ONLINE' ? 'online' : 'onsite'}.`);
      } else programs.push({ program, mode });
    }
    if (kind === MemberKind.TRAINEE && programNames.length === 0) {
      errors.push('Trainees need at least one program.');
    }
    const first = programs[0]?.program;
    if (kind === MemberKind.TRAINEE && first && !first.code) {
      errors.push(`${first.name} has no program code yet; add one in Programs.`);
    }
    const trackText = cell(cells, 'internship_area').toUpperCase();
    const internshipTrack = (INTERNSHIP_TRACKS as readonly string[]).includes(trackText)
      ? (trackText as InternshipTrack)
      : null;
    if (kind === MemberKind.INTERN && !internshipTrack) {
      errors.push('Internship area must be ICT, BM or OF.');
    }

    return {
      line,
      fullName,
      email,
      phone,
      kind,
      programs,
      internshipTrack: kind === MemberKind.INTERN ? internshipTrack : null,
      // One message per problem, in the order found.
      errors: [...new Set(errors)],
    };
  });
  return { rows, fileErrors: [] };
}
