import { describe, expect, it } from 'vitest';
import { changePasswordFormSchema, changePasswordSchema } from '../auth/index.js';
import { inviteAdminSchema, updateAdminAccountSchema } from './index.js';

describe('inviteAdminSchema (FR-ADM-10)', () => {
  it('trims the name and normalises the email', () => {
    expect(
      inviteAdminSchema.parse({ name: '  Grace Mukamana ', email: ' Grace@UpSkillsHub.rw' }),
    ).toEqual({ name: 'Grace Mukamana', email: 'grace@upskillshub.rw' });
  });

  it('needs a name and a valid email', () => {
    const result = inviteAdminSchema.safeParse({ name: 'G', email: 'not-an-email' });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0]).sort()).toEqual(['email', 'name']);
  });
});

describe('updateAdminAccountSchema', () => {
  it('limits the name length', () => {
    expect(updateAdminAccountSchema.safeParse({ name: 'x'.repeat(121) }).success).toBe(false);
    expect(updateAdminAccountSchema.parse({ name: ' Diane ' })).toEqual({ name: 'Diane' });
  });
});

describe('changePasswordSchema', () => {
  it('needs the current password and a strong, different new one', () => {
    expect(
      changePasswordSchema.safeParse({ currentPassword: 'Old2026x', newPassword: 'New2026x' })
        .success,
    ).toBe(true);
    const same = changePasswordSchema.safeParse({
      currentPassword: 'Same2026x',
      newPassword: 'Same2026x',
    });
    expect(same.error?.issues[0]?.path).toEqual(['newPassword']);
    expect(
      changePasswordSchema.safeParse({ currentPassword: '', newPassword: 'New2026x' }).success,
    ).toBe(false);
  });

  it('the form also checks the confirmation', () => {
    const result = changePasswordFormSchema.safeParse({
      currentPassword: 'Old2026x',
      newPassword: 'New2026x',
      confirmPassword: 'New2026y',
    });
    expect(result.error?.issues[0]?.path).toEqual(['confirmPassword']);
  });
});
