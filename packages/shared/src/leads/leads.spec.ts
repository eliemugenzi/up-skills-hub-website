import { describe, expect, it } from 'vitest';
import {
  courseApplicationSchema,
  internshipApplicationSchema,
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

describe('courseApplicationSchema', () => {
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
    expect(courseApplicationSchema.safeParse(valid).success).toBe(true);
  });

  it('accepts a language course or the internship track instead of a program', () => {
    const base = { ...valid, programSlugs: [] };
    expect(
      courseApplicationSchema.safeParse({ ...base, languageSlug: 'french-a1-b2' }).success,
    ).toBe(true);
    expect(courseApplicationSchema.safeParse({ ...base, academicInternship: true }).success).toBe(
      true,
    );
  });

  it('needs something to learn', () => {
    const result = courseApplicationSchema.safeParse({ ...valid, programSlugs: [] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['programSlugs']);
  });

  it('requires the fee confirmation and consent (Rwanda Law N° 058/2021)', () => {
    expect(courseApplicationSchema.safeParse({ ...valid, feeTerms: false }).success).toBe(false);
    expect(courseApplicationSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
  });
});

describe('internshipApplicationSchema', () => {
  it('rejects an end date before the start date', () => {
    const result = internshipApplicationSchema.safeParse({
      fullName: 'Test Intern',
      phone: '0781234567',
      email: 'intern@example.com',
      institution: 'University of Rwanda',
      fieldOfStudy: 'Computer Science',
      internshipType: 'academic',
      preferredTrack: 'frontend-development',
      availableFrom: '2027-03-01',
      availableTo: '2027-02-01',
      consent: true,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['availableTo']);
  });
});
