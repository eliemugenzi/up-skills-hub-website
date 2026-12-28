import { codeOf, suggestTrainer, teaches } from './trainer-assignments.service';

const FD = 'aaaaaaaa-0000-4000-8000-000000000001';
const LANG = 'aaaaaaaa-0000-4000-8000-000000000002';
const INTERNSHIP = 'aaaaaaaa-0000-4000-8000-000000000003';

const program = (programId: string, levelCode: string | null = null) => ({
  programId,
  levelCode,
  internshipTrack: null,
});
const area = (track: 'ICT' | 'BM' | 'OF') => ({
  programId: null,
  levelCode: null,
  internshipTrack: track,
});

const fd = { programId: FD, internship: false, levelCode: null, track: null };
const english = { programId: LANG, internship: false, levelCode: 'EN', track: null };
const ictIntern = {
  programId: INTERNSHIP,
  internship: true,
  levelCode: null,
  track: 'ICT' as const,
};

describe('teaches (FR-TRA-02)', () => {
  it('matches a program, whatever level when no level code is set', () => {
    expect(teaches(program(FD), fd)).toBe(true);
    expect(teaches(program(LANG), english)).toBe(true);
    expect(teaches(program(LANG, 'EN'), english)).toBe(true);
    expect(teaches(program(LANG, 'FR'), english)).toBe(false);
    expect(teaches(program(LANG), fd)).toBe(false);
  });

  it('matches interns by area only', () => {
    expect(teaches(area('ICT'), ictIntern)).toBe(true);
    expect(teaches(area('BM'), ictIntern)).toBe(false);
    expect(teaches(area('ICT'), fd)).toBe(false);
    expect(teaches(program(INTERNSHIP), ictIntern)).toBe(false);
  });
});

describe('suggestTrainer (FR-TRA-02)', () => {
  const trainers = [
    { id: 't-busy', name: 'Busy', activeCount: 14, subjects: [program(FD)] },
    { id: 't-free', name: 'Free', activeCount: 3, subjects: [program(FD), area('ICT')] },
    { id: 't-zed', name: 'Zed', activeCount: 3, subjects: [program(FD)] },
    { id: 't-lang', name: 'Lang', activeCount: 0, subjects: [program(LANG, 'FR')] },
  ];

  it('picks the trainer with the fewest active trainees, then by name', () => {
    expect(suggestTrainer(fd, trainers)).toBe('t-free');
  });

  it('returns null when nobody teaches it (Unassigned, FR-TRA-04)', () => {
    expect(suggestTrainer(english, trainers)).toBeNull();
  });

  it('suggests area mentors for interns', () => {
    expect(suggestTrainer(ictIntern, trainers)).toBe('t-free');
  });
});

describe('codeOf', () => {
  it('shows the level code, the program code or the area', () => {
    expect(codeOf({ ...fd, programCode: 'FD' })).toBe('FD');
    expect(codeOf({ ...english, programCode: null })).toBe('EN');
    expect(codeOf({ ...ictIntern, programCode: null })).toBe('ICT');
  });
});
