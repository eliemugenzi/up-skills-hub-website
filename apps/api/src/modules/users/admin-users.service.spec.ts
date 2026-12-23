import { AdminUserStatus, UserStatus } from '@up-skills-hub/shared';
import { adminUserStatus } from './admin-users.service';

describe('adminUserStatus (AD11)', () => {
  it('is INVITED until the first sign-in, then ACTIVE', () => {
    expect(adminUserStatus({ status: UserStatus.ACTIVE, lastLoginAt: null })).toBe(
      AdminUserStatus.INVITED,
    );
    expect(adminUserStatus({ status: UserStatus.ACTIVE, lastLoginAt: new Date() })).toBe(
      AdminUserStatus.ACTIVE,
    );
  });

  it('is DEACTIVATED whatever the sign-in history', () => {
    expect(adminUserStatus({ status: UserStatus.DEACTIVATED, lastLoginAt: new Date() })).toBe(
      AdminUserStatus.DEACTIVATED,
    );
  });
});
