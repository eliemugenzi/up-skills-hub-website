import { describe, expect, it } from 'vitest';
import {
  employerRegistrationSchema,
  forgotPasswordSchema,
  maskEmail,
  memberIdSchema,
  memberKindOf,
  newPasswordFormSchema,
  newPasswordSchema,
  passwordStrength,
  traineeLoginSchema,
} from './index.js';

describe('memberIdSchema (FR-AUTH-01, FR-ID-04/05)', () => {
  it.each([
    'USH-2026-TRA-FD-0001',
    'ush-2026-int-ict-0001 ',
    'USH-2026-TRA-API-0042',
    'USH-2026-0042',
    'USH-INT-2026-0007',
  ])('accepts %s', (id) => {
    expect(memberIdSchema.safeParse(id).success).toBe(true);
  });

  it.each([
    'USH-26-42',
    'USH-INT-2026-07',
    'USH-2026-XYZ-FD-0001',
    'USH-2026-TRA-F-0001',
    'jane@example.com',
    '',
  ])('rejects %s', (id) => {
    expect(memberIdSchema.safeParse(id).success).toBe(false);
  });

  it('normalises case and spaces', () => {
    expect(memberIdSchema.parse(' ush-int-2026-0007 ')).toBe('USH-INT-2026-0007');
  });

  it('tells trainees and interns apart', () => {
    expect(memberKindOf('USH-2026-0042')).toBe('TRAINEE');
    expect(memberKindOf('USH-INT-2026-0007')).toBe('INTERN');
    expect(memberKindOf('USH-2026-TRA-FD-0001')).toBe('TRAINEE');
    expect(memberKindOf('USH-2026-INT-BM-0001')).toBe('INTERN');
  });
});

describe('newPasswordSchema (FR-AUTH-03)', () => {
  it.each(['Kigali2026', 'abcdefg1', 'Ñandú2026'])('accepts %s', (password) => {
    expect(newPasswordSchema.safeParse(password).success).toBe(true);
  });

  it.each(['short1', 'onlyletters', '12345678', ''])('rejects %s', (password) => {
    expect(newPasswordSchema.safeParse(password).success).toBe(false);
  });

  it('requires the confirmation to match', () => {
    const result = newPasswordFormSchema.safeParse({
      newPassword: 'Kigali2026',
      confirmPassword: 'Kigali2027',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['confirmPassword']);
  });
});

describe('passwordStrength', () => {
  it('scores from 0 to 4', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abc')).toBe(1);
    expect(passwordStrength('abcdefgh')).toBe(2);
    expect(passwordStrength('Kigali2026')).toBe(3);
    expect(passwordStrength('Kigali-2026-hub')).toBe(4);
  });
});

describe('traineeLoginSchema', () => {
  it('defaults remember to false', () => {
    expect(traineeLoginSchema.parse({ memberId: 'USH-2026-0001', password: 'X' }).remember).toBe(
      false,
    );
  });
});

describe('forgotPasswordSchema (FR-AUTH-06)', () => {
  it('takes an ID for trainees and an email for employers', () => {
    expect(forgotPasswordSchema.parse({ as: 'TRAINEE', identifier: 'ush-2026-0001' })).toEqual({
      as: 'TRAINEE',
      identifier: 'USH-2026-0001',
    });
    expect(forgotPasswordSchema.parse({ as: 'EMPLOYER', identifier: 'HR@Imena.rw' })).toEqual({
      as: 'EMPLOYER',
      identifier: 'hr@imena.rw',
    });
  });

  it('takes an email for staff', () => {
    expect(
      forgotPasswordSchema.parse({ as: 'ADMIN', identifier: 'Diane@UpSkillsHub.rw ' }),
    ).toEqual({
      as: 'ADMIN',
      identifier: 'diane@upskillshub.rw',
    });
    expect(
      forgotPasswordSchema.safeParse({ as: 'ADMIN', identifier: 'USH-2026-0001' }).success,
    ).toBe(false);
  });

  it('reports a wrong format on the identifier field', () => {
    const result = forgotPasswordSchema.safeParse({ as: 'EMPLOYER', identifier: 'USH-2026-0001' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['identifier']);
  });
});

describe('employerRegistrationSchema (FR-AUTH-05)', () => {
  const valid = {
    accountType: 'COMPANY',
    name: 'Imena Digital Ltd',
    contactPerson: 'Jean Paul Nzabonimpa',
    email: 'info@imena.rw',
    phone: '788 123 456',
    tin: '',
    companyWebsite: '',
    description: 'We build websites and need help with frontend tasks.',
    consent: true,
  };

  it('accepts a request with the optional fields empty', () => {
    const result = employerRegistrationSchema.parse(valid);
    expect(result.tin).toBeUndefined();
    expect(result.companyWebsite).toBeUndefined();
  });

  it('checks the optional fields when given', () => {
    expect(employerRegistrationSchema.safeParse({ ...valid, tin: '12345' }).success).toBe(false);
    expect(
      employerRegistrationSchema.safeParse({ ...valid, companyWebsite: 'imena.rw' }).success,
    ).toBe(false);
    expect(
      employerRegistrationSchema.safeParse({
        ...valid,
        tin: '100000000',
        companyWebsite: 'https://imena.rw',
      }).success,
    ).toBe(true);
  });

  it('requires consent', () => {
    expect(employerRegistrationSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
  });
});

describe('maskEmail', () => {
  it('keeps the first letter and the domain', () => {
    expect(maskEmail('info@imena.rw')).toBe('i***@imena.rw');
  });
});
