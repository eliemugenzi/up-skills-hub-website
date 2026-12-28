import { MemberKind } from '@up-skills-hub/shared';
import { checkImport, type ImportProgram, parseCsv } from './trainees-import';

const excel: ImportProgram = {
  id: 'p1',
  slug: 'microsoft-excel-for-business',
  name: 'Microsoft Excel for Business',
  modes: ['ONSITE', 'ONLINE'],
  code: 'MEB',
};
const design: ImportProgram = {
  id: 'p2',
  slug: 'ui-ux-design',
  name: 'UI/UX Design',
  modes: ['ONSITE'],
  code: null,
};
const catalogue = { programs: [excel, design], internshipOpen: true };
const HEADER = 'full_name,email,phone,kind,programs,mode,internship_area';

describe('parseCsv', () => {
  it('reads quotes, doubled quotes, CRLF, a BOM and blank lines', () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\r\n\r\n3,4')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['3', '4'],
    ]);
  });

  it('reads semicolon-separated files', () => {
    expect(parseCsv('a;b\n1;2\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
});

describe('checkImport', () => {
  const check = (lines: string[], existing: string[] = []) =>
    checkImport(parseCsv([HEADER, ...lines].join('\n')), catalogue, new Set(existing));

  it('accepts trainees by program name or slug, and interns without programs', () => {
    const { rows, fileErrors } = check([
      'Aline Uwase,ALINE@example.com,0788 123 456,trainee,Microsoft Excel for Business; ui-ux-design,onsite,',
      'Eric Intern,eric@example.com,+33 6 12 34 56 78,INTERN,,,ict',
    ]);
    expect(fileErrors).toEqual([]);
    expect(rows[0]).toMatchObject({
      line: 2,
      email: 'aline@example.com',
      kind: MemberKind.TRAINEE,
      errors: [],
    });
    expect(rows[0]!.programs.map((p) => p.program.id)).toEqual(['p1', 'p2']);
    expect(rows[1]).toMatchObject({
      kind: MemberKind.INTERN,
      programs: [],
      internshipTrack: 'ICT',
      errors: [],
    });
  });

  it('needs an internship area for interns and a coded first program for trainees (SRD 5.1)', () => {
    const { rows } = check([
      'Eric Intern,eric@example.com,0788123456,INTERN,,,',
      'Aline Uwase,aline@example.com,0788123457,TRAINEE,UI/UX Design,ONSITE,',
      'Old Template,old@example.com,0788123458,TRAINEE,UI/UX Design; Microsoft Excel for Business,ONSITE,',
    ]);
    expect(rows[0]!.errors).toEqual(['Internship area must be ICT, BM or OF.']);
    expect(rows[1]!.errors).toEqual(['UI/UX Design has no program code yet; add one in Programs.']);
    expect(rows[2]!.errors).toEqual(['UI/UX Design has no program code yet; add one in Programs.']);
  });

  it('still reads files from the template without internship_area', () => {
    const { rows, fileErrors } = checkImport(
      parseCsv(
        'full_name,email,phone,kind,programs,mode\nAline,aline@example.com,0788123456,TRAINEE,microsoft-excel-for-business,ONLINE',
      ),
      catalogue,
      new Set(),
    );
    expect(fileErrors).toEqual([]);
    expect(rows[0]!.errors).toEqual([]);
  });

  it('explains every problem on a row', () => {
    const { rows } = check(
      [
        ',not-an-email,123,student,Cooking,',
        'Jo,taken@example.com,0788123456,TRAINEE,UI/UX Design,ONLINE',
        'Dup,dup@example.com,0788123456,TRAINEE,,',
        'Dup Again,dup@example.com,0788123456,INTERN,,,BM',
      ],
      ['taken@example.com'],
    );
    expect(rows[0]!.errors).toEqual([
      'Full name is missing.',
      'Email is not valid.',
      'Phone must be a Rwandan mobile number or start with +.',
      'Kind must be TRAINEE or INTERN.',
      'No program called "Cooking".',
    ]);
    expect(rows[1]!.errors).toEqual([
      'An account already uses this email.',
      'UI/UX Design is not offered online.',
    ]);
    expect(rows[2]!.errors).toEqual(['Trainees need at least one program.']);
    expect(rows[3]!.errors).toEqual(['The same email is on line 4.']);
  });

  it('rejects a file without the expected columns or with too many rows', () => {
    expect(checkImport([['name', 'email']], catalogue, new Set()).fileErrors[0]).toMatch(
      /Missing: full_name, phone, kind, programs, mode/,
    );
    const many = Array.from(
      { length: 301 },
      (_, i) => `P${i},p${i}@example.com,0788123456,INTERN,,,OF`,
    );
    expect(check(many).fileErrors[0]).toMatch(/at most 300/);
  });
});
