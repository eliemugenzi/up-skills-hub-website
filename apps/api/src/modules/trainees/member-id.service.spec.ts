import { MemberKind } from '@up-skills-hub/shared';
import { nextMemberId } from './member-id.service';

describe('nextMemberId (FR-AUTH-01)', () => {
  it('starts each series at 0001', () => {
    expect(nextMemberId(MemberKind.TRAINEE, 2026, null)).toBe('USH-2026-0001');
    expect(nextMemberId(MemberKind.INTERN, 2026, null)).toBe('USH-INT-2026-0001');
  });

  it('follows the last ID in the same series', () => {
    expect(nextMemberId(MemberKind.TRAINEE, 2026, 'USH-2026-0041')).toBe('USH-2026-0042');
    expect(nextMemberId(MemberKind.INTERN, 2026, 'USH-INT-2026-0009')).toBe('USH-INT-2026-0010');
  });

  it('restarts in a new year', () => {
    expect(nextMemberId(MemberKind.TRAINEE, 2027, 'USH-2026-0412')).toBe('USH-2027-0001');
  });
});
