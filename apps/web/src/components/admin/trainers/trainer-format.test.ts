import { describe, expect, it } from 'vitest';
import { sortForTarget, targetKey, teachesTarget } from './trainer-format';

const FD = '00000000-0000-4000-8000-0000000000fd';
const LANG = '00000000-0000-4000-8000-00000000001a';
const subject = (
  programId: string | null,
  levelCode: string | null,
  track: 'ICT' | null = null,
) => ({
  programId,
  levelCode,
  track,
  programName: null,
  code: null,
});

describe('trainer matching (FR-TRA-02)', () => {
  it('matches programs, language levels and internship areas', () => {
    expect(teachesTarget(subject(FD, null), { enrolmentId: 'e', programId: FD, code: 'FD' })).toBe(
      true,
    );
    expect(
      teachesTarget(subject(LANG, 'FR'), { enrolmentId: 'e', programId: LANG, code: 'EN' }),
    ).toBe(false);
    expect(
      teachesTarget(subject(LANG, null), { enrolmentId: 'e', programId: LANG, code: 'EN' }),
    ).toBe(true);
    expect(
      teachesTarget(subject(null, null, 'ICT'), { enrolmentId: 'e', programId: 'x', code: 'ICT' }),
    ).toBe(true);
    expect(
      teachesTarget(subject(null, null, 'ICT'), { enrolmentId: 'e', programId: FD, code: 'FD' }),
    ).toBe(false);
  });

  it('puts trainers who teach it first, then the less busy', () => {
    const sorted = sortForTarget(
      [
        { id: 'a', name: 'Busy', activeCount: 20, subjects: [subject(FD, null)] },
        { id: 'b', name: 'Other', activeCount: 0, subjects: [] },
        { id: 'c', name: 'Free', activeCount: 2, subjects: [subject(FD, null)] },
      ],
      { enrolmentId: 'e', programId: FD, code: 'FD' },
    );
    expect(sorted.map((trainer) => trainer.id)).toEqual(['c', 'a', 'b']);
    expect(sorted[2]!.teaches).toBe(false);
  });

  it('groups bulk changes by program and language, or by area', () => {
    expect(targetKey({ programId: LANG, code: 'EN' })).not.toBe(
      targetKey({ programId: LANG, code: 'FR' }),
    );
    expect(targetKey({ programId: 'internship', code: 'ICT' })).toBe('T:ICT');
  });
});
