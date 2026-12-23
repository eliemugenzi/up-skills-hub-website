import { describe, expect, it } from 'vitest';
import { UserStatus } from '../enums/index.js';
import {
  EmployerAccountStatus,
  employerAccountStatus,
  employerListQuerySchema,
  rejectEmployerSchema,
} from './index.js';

describe('employerAccountStatus', () => {
  it('maps each account status to its review status', () => {
    expect(employerAccountStatus(UserStatus.PENDING)).toBe(EmployerAccountStatus.PENDING);
    expect(employerAccountStatus(UserStatus.ACTIVE)).toBe(EmployerAccountStatus.APPROVED);
    expect(employerAccountStatus(UserStatus.REJECTED)).toBe(EmployerAccountStatus.REJECTED);
    expect(employerAccountStatus(UserStatus.DEACTIVATED)).toBe(EmployerAccountStatus.DEACTIVATED);
  });
});

describe('employerListQuerySchema', () => {
  it('shows pending requests first by default', () => {
    expect(employerListQuerySchema.parse({})).toEqual({ status: 'PENDING', page: 1 });
  });

  it('refuses an unknown status', () => {
    expect(employerListQuerySchema.safeParse({ status: 'ACTIVE' }).success).toBe(false);
  });
});

describe('rejectEmployerSchema', () => {
  it('needs a reason of at least 10 characters, trimmed', () => {
    expect(rejectEmployerSchema.safeParse({ reason: '   too short ' }).success).toBe(false);
    expect(rejectEmployerSchema.parse({ reason: '  No TIN was given for the company.  ' })).toEqual(
      {
        reason: 'No TIN was given for the company.',
      },
    );
  });

  it('caps the reason at 500 characters', () => {
    expect(rejectEmployerSchema.safeParse({ reason: 'x'.repeat(501) }).success).toBe(false);
  });
});
