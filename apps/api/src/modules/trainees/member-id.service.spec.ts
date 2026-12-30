import { MemberKind, memberIdNumber, nextMemberIdAfter } from '@up-skills-hub/shared';
import { idBasis } from './trainee-accounts.service';
import { kigaliYear } from './member-id.service';

describe('nextMemberIdAfter (SRD 5.1, decided 30 Dec 2026)', () => {
  it('starts at 000500, above the IDs people held before the system', () => {
    expect(nextMemberIdAfter(MemberKind.TRAINEE, 'FD', 2026, null)).toBe('USH-2026-TRA-FD-000500');
    expect(nextMemberIdAfter(MemberKind.INTERN, 'ICT', 2026, null)).toBe('USH-2026-INT-ICT-000500');
  });

  it('follows the highest number used, never dropping below 500', () => {
    expect(nextMemberIdAfter(MemberKind.TRAINEE, 'FD', 2026, 541)).toBe('USH-2026-TRA-FD-000542');
    // The first new-format IDs (4 digits, below 500) are kept; new ones start at 500.
    expect(nextMemberIdAfter(MemberKind.INTERN, 'BM', 2026, 9)).toBe('USH-2026-INT-BM-000500');
  });

  it('keeps counting into a new year; the year only says when the account was made', () => {
    expect(nextMemberIdAfter(MemberKind.TRAINEE, 'FD', 2027, 912)).toBe('USH-2027-TRA-FD-000913');
  });
});

describe('memberIdNumber and MEMBER_ID_PATTERN', () => {
  it('reads 6-digit IDs and the first 4-digit ones, nothing else', () => {
    expect(memberIdNumber('USH-2026-TRA-FD-000542')).toBe(542);
    expect(memberIdNumber('USH-2026-TRA-FD-0002')).toBe(2);
    expect(memberIdNumber('USH-2026-TRA-FD-00542')).toBeNull();
    expect(memberIdNumber('USH-2026-0042')).toBeNull();
  });
});

describe('kigaliYear', () => {
  it('uses the Kigali date, two hours ahead of UTC', () => {
    expect(kigaliYear(new Date('2026-12-31T21:59:00Z'))).toBe(2026);
    expect(kigaliYear(new Date('2026-12-31T22:30:00Z'))).toBe(2027);
  });
});

describe('idBasis (FR-ID-03)', () => {
  const fd = { programId: 'p-fd', programOptionId: null };
  const english = { programId: 'p-lang', programOptionId: 'o-en-b1' };

  it('uses the first program for trainees', () => {
    expect(idBasis(MemberKind.TRAINEE, [english, fd], null)).toEqual({
      kind: MemberKind.TRAINEE,
      ...english,
    });
  });

  it('uses the internship area for interns, Other Fields when unknown', () => {
    expect(idBasis(MemberKind.INTERN, [fd], 'BM')).toEqual({
      kind: MemberKind.INTERN,
      track: 'BM',
    });
    expect(idBasis(MemberKind.INTERN, [], null)).toEqual({ kind: MemberKind.INTERN, track: 'OF' });
  });

  it('refuses a trainee without a program', () => {
    expect(() => idBasis(MemberKind.TRAINEE, [], null)).toThrow('Choose at least one program.');
  });
});
