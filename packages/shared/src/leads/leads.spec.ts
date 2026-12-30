import { describe, expect, it } from 'vitest';
import {
  detectUploadType,
  formatPhone,
  toInternationalPhone,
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
    programs: [{ slug: 'frontend-development', mode: 'ONSITE' }],
    languageSlug: '',
    academicInternship: false,
    fullName: 'Test Applicant',
    email: 'applicant@example.com',
    phone: '788 123 456',
    gender: 'FEMALE',
    country: 'RW',
    homeAddress: 'Remera, Gasabo, Kigali',
    institution: 'University of Rwanda',
    fieldOfStudy: 'Computer Science',
    educationLevel: 'UNIVERSITY',
    hasLaptop: true,
    referralSource: 'WHATSAPP',
    feeTerms: true,
    consent: true,
  };

  it('accepts a complete registration', () => {
    expect(registrationSchema.safeParse(valid).success).toBe(true);
  });

  it('accepts a language course or the internship track instead of a program', () => {
    const base = { ...valid, programs: [] };
    expect(
      registrationSchema.safeParse({ ...base, languageSlug: 'french-a1', languageMode: 'ONLINE' })
        .success,
    ).toBe(true);
    expect(
      registrationSchema.safeParse({ ...base, academicInternship: true, internshipTrack: 'ICT' })
        .success,
    ).toBe(true);
  });

  it('needs an internship area with the internship (SRD 5.1)', () => {
    const result = registrationSchema.safeParse({ ...valid, academicInternship: true });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([['internshipTrack']]);
    expect(
      registrationSchema.safeParse({ ...valid, academicInternship: true, internshipTrack: 'XX' })
        .success,
    ).toBe(false);
  });

  it('needs something to learn', () => {
    const result = registrationSchema.safeParse({ ...valid, programs: [] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['programs']);
  });

  it('keeps a mode for each program, and needs one for each', () => {
    const programs = [
      { slug: 'microsoft-excel-for-business', mode: 'ONSITE' },
      { slug: 'ai-for-business', mode: 'ONLINE' },
    ];
    expect(registrationSchema.parse({ ...valid, programs }).programs).toEqual(programs);
    const missing = registrationSchema.safeParse({ ...valid, programs: [{ slug: 'web-design' }] });
    expect(missing.error?.issues[0]).toMatchObject({
      path: ['programs', 0, 'mode'],
      message: 'Choose onsite or online.',
    });
  });

  it('refuses the same program twice', () => {
    const programs = [
      { slug: 'web-design', mode: 'ONSITE' },
      { slug: 'web-design', mode: 'ONLINE' },
    ];
    expect(registrationSchema.safeParse({ ...valid, programs }).error?.issues[0]?.message).toBe(
      'Each program can be chosen once.',
    );
  });

  it('needs a mode for the language course when one is chosen', () => {
    const result = registrationSchema.safeParse({ ...valid, languageSlug: 'english-a1' });
    expect(result.error?.issues[0]).toMatchObject({ path: ['languageMode'] });
  });

  it('requires the fee confirmation and consent (Rwanda Law N° 058/2021)', () => {
    expect(registrationSchema.safeParse({ ...valid, feeTerms: false }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
  });
});

describe('detectUploadType', () => {
  it('tells PNG, JPEG and PDF files apart by their first bytes', () => {
    expect(detectUploadType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe('image/png');
    expect(detectUploadType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(detectUploadType(new TextEncoder().encode('%PDF-1.7'))).toBe('application/pdf');
    expect(detectUploadType(new TextEncoder().encode('<html>'))).toBeNull();
    expect(detectUploadType(new Uint8Array())).toBeNull();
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
    programs: [],
    academicInternship: false,
    fullName: 'Test Applicant',
    email: 'applicant@example.com',
    gender: 'FEMALE',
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

describe('formatPhone', () => {
  it('shows Rwandan numbers in international form', () => {
    expect(formatPhone('0788412900')).toBe('+250 788 412 900');
    expect(formatPhone('+250783204511')).toBe('+250 783 204 511');
  });

  it('keeps other countries and leaves unreadable numbers as stored', () => {
    expect(formatPhone('+254712345678')).toBe('+254 712 345678');
    expect(formatPhone('12')).toBe('12');
  });
});

describe('toInternationalPhone', () => {
  it('stores numbers with their country code', () => {
    expect(toInternationalPhone('0788 412 900')).toBe('+250788412900');
    expect(toInternationalPhone('788412900')).toBe('+250788412900');
    expect(toInternationalPhone('11 91234-5678', 'BR')).toBe('+5511912345678');
    expect(toInternationalPhone('+254 712 345 678', 'RW')).toBe('+254712345678');
  });

  it('keeps what it cannot read', () => {
    expect(toInternationalPhone(' 12345 ')).toBe('12345');
  });

  it('displays a stored foreign number with its own country code', () => {
    expect(formatPhone('+5511912345678')).toBe('+55 11 91234 5678');
  });
});
