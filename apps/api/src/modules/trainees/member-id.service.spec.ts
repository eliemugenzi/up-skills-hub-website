import { MemberKind, nextMemberIdAfter } from '@up-skills-hub/shared';
import { idBasis } from './trainee-accounts.service';
import { kigaliYear } from './member-id.service';

describe('nextMemberIdAfter (SRD 5.1, FR-ID-01..02)', () => {
  it('starts each series at 0001', () => {
    expect(nextMemberIdAfter(MemberKind.TRAINEE, 'FD', 2026, null)).toBe('USH-2026-TRA-FD-0001');
    expect(nextMemberIdAfter(MemberKind.INTERN, 'ICT', 2026, null)).toBe('USH-2026-INT-ICT-0001');
  });

  it('follows the last ID in the same series', () => {
    expect(nextMemberIdAfter(MemberKind.TRAINEE, 'FD', 2026, 'USH-2026-TRA-FD-0041')).toBe(
      'USH-2026-TRA-FD-0042',
    );
    expect(nextMemberIdAfter(MemberKind.INTERN, 'BM', 2026, 'USH-2026-INT-BM-0009')).toBe(
      'USH-2026-INT-BM-0010',
    );
  });

  it('counts each year, type and code on its own', () => {
    expect(nextMemberIdAfter(MemberKind.TRAINEE, 'FD', 2027, 'USH-2026-TRA-FD-0412')).toBe(
      'USH-2027-TRA-FD-0001',
    );
    expect(nextMemberIdAfter(MemberKind.TRAINEE, 'WD', 2026, 'USH-2026-TRA-FD-0412')).toBe(
      'USH-2026-TRA-WD-0001',
    );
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
