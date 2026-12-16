import { describe, expect, it } from 'vitest';
import {
  COUNTRY_CODES,
  isValidApplicantPhone,
  registrationSchema,
  rwandaPhoneSchema,
} from './index.js';

describe('rwandaPhoneSchema', () => {
  it.each(['078 123 4567', '+250 788 123 456', '250722123456', '0791234567'])(
    'accepts %s',
    (phone) => {
      expect(rwandaPhoneSchema.safeParse(phone).success).toBe(true);
    },
  );

  it.each(['12345', '0612345678', '+256 772 123 456'])('rejects %s', (phone) => {
    expect(rwandaPhoneSchema.safeParse(phone).success).toBe(false);
  });
});

describe('registrationSchema', () => {
  const valid = {
    programSlugs: ['frontend-development'],
    languageSlug: '',
    academicInternship: false,
    mode: 'onsite',
    fullName: 'Test Applicant',
    email: 'applicant@example.com',
    phone: '788 123 456',
    gender: 'female',
    country: 'RW',
    homeAddress: 'Remera, Gasabo, Kigali',
    institution: 'University of Rwanda',
    fieldOfStudy: 'Computer Science',
    educationLevel: 'university',
    hasLaptop: true,
    referralSource: 'whatsapp',
    feeTerms: true,
    consent: true,
  };

  it('accepts a complete registration', () => {
    expect(registrationSchema.safeParse(valid).success).toBe(true);
  });

  it('accepts a language course or the internship track instead of a program', () => {
    const base = { ...valid, programSlugs: [] };
    expect(registrationSchema.safeParse({ ...base, languageSlug: 'french-a1' }).success).toBe(true);
    expect(registrationSchema.safeParse({ ...base, academicInternship: true }).success).toBe(true);
  });

  it('needs something to learn', () => {
    const result = registrationSchema.safeParse({ ...valid, programSlugs: [] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['programSlugs']);
  });

  it('requires the fee confirmation and consent (Rwanda Law N° 058/2021)', () => {
    expect(registrationSchema.safeParse({ ...valid, feeTerms: false }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
  });
});

describe('countries and phone numbers', () => {
  it('lists every ISO country', () => {
    expect(COUNTRY_CODES.length).toBeGreaterThanOrEqual(249);
    expect(COUNTRY_CODES).toEqual(expect.arrayContaining(['RW', 'KE', 'CD', 'FR', 'US', 'CN']));
  });

  it('checks Rwandan numbers with the Rwanda rule', () => {
    expect(isValidApplicantPhone('788 123 456', 'RW')).toBe(true);
    expect(isValidApplicantPhone('0612345678', 'RW')).toBe(false);
  });

  it.each([
    ['0712 345 678', 'KE'],
    ['+254 712 345 678', 'KE'],
    ['0772 123 456', 'UG'],
    ['06 12 34 56 78', 'FR'],
    ['(201) 555-0123', 'US'],
  ])('accepts %s for %s', (phone, country) => {
    expect(isValidApplicantPhone(phone, country)).toBe(true);
  });

  it.each([
    ['123', 'KE'],
    ['0712 34', 'KE'],
    ['not a number', 'FR'],
  ])('rejects %s for %s', (phone, country) => {
    expect(isValidApplicantPhone(phone, country)).toBe(false);
  });
});

describe('registrationSchema: country and phone', () => {
  const step2 = {
    programSlugs: [],
    academicInternship: false,
    fullName: 'Test Applicant',
    email: 'applicant@example.com',
    gender: 'female',
    homeAddress: 'Nairobi',
    // Later steps still empty, as while the applicant is on step 2.
    feeTerms: false,
    consent: false,
  };
  const phoneIssue = (phone: string, country: string) =>
    registrationSchema
      .safeParse({ ...step2, phone, country })
      .error?.issues.find((issue) => issue.path[0] === 'phone')?.message;

  it('accepts a number valid for the chosen country', () => {
    expect(phoneIssue('0712 345 678', 'KE')).toBeUndefined();
  });

  it('reports a number that does not fit the country, even before later steps are filled', () => {
    expect(phoneIssue('0712 345 678', 'RW')).toBe(
      'Enter a Rwandan mobile number, e.g. 078 123 4567',
    );
    expect(phoneIssue('0712 34', 'KE')).toBe(
      'Enter a valid phone number for the country you chose.',
    );
  });

  it('rejects an unknown country code', () => {
    const result = registrationSchema.safeParse({
      ...step2,
      phone: '0712345678',
      country: 'OTHER',
    });
    expect(result.error?.issues.some((issue) => issue.path[0] === 'country')).toBe(true);
  });
});
