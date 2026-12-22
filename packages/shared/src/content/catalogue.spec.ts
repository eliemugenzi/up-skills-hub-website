import { describe, expect, it } from 'vitest';
import {
  type Course,
  type InternshipProgram,
  estimatedTotal,
  isExamPreparation,
  programCatalogueSchema,
} from './index';

function training(number: number, overrides: Partial<Course> = {}): Course {
  return {
    kind: 'TRAINING',
    number,
    slug: `program-${number}`,
    name: `Program ${number}`,
    category: 'SOFTWARE_DEVELOPMENT',
    icon: 'code',
    shortDescription: '',
    overview: '',
    skillsLearned: [],
    jobs: [],
    tools: [],
    businessIdeas: [],
    duration: { value: 2, unit: 'MONTHS' },
    fee: 70000,
    paymentFrequency: 'MONTHLY',
    options: null,
    level: '',
    modes: ['ONSITE'],
    schedule: [],
    requirements: [],
    faqs: [],
    outlinePdfUrl: null,
    imageUrl: null,
    startAnytime: true,
    ...overrides,
  };
}

const internship: InternshipProgram = {
  kind: 'INTERNSHIP',
  number: 42,
  slug: 'academic-internship',
  name: 'Academic Internship & Mentorship Program',
  category: 'ACADEMIC_INTERNSHIP',
  icon: 'graduation-cap',
  shortDescription: '',
  durationNote: 'Based on recommendation letter',
  levels: [
    { level: 'Secondary', duration: '', programFee: 0, mentorshipFee: 25000, requirements: '' },
  ],
};

/** The unconfirmed CPA program: an exam preparation, so paid once. */
const cpa = (overrides: Partial<Course> = {}) =>
  training(37, {
    slug: 'cpa-examination-preparation',
    name: 'CPA Examination Preparation',
    fee: null,
    duration: null,
    paymentFrequency: 'ONCE',
    ...overrides,
  });

/** A valid catalogue: 41 programs (37 is the unconfirmed CPA) and the internship. */
function catalogue() {
  return [
    ...Array.from({ length: 41 }, (_, i) => (i + 1 === 37 ? cpa() : training(i + 1))),
    internship,
  ];
}

const messages = (data: unknown) =>
  programCatalogueSchema.safeParse(data).error?.issues.map((issue) => issue.message) ?? [];

describe('programCatalogueSchema', () => {
  it('accepts 41 training programs plus the internship', () => {
    expect(messages(catalogue())).toEqual([]);
  });

  it('rejects a missing or extra program', () => {
    expect(messages(catalogue().slice(1))).toContain('Expected 41 training programs, found 40');
    expect(messages([...catalogue(), training(43)])).toContain(
      'Expected 41 training programs, found 42',
    );
    expect(messages(catalogue().filter((p) => p.kind !== 'INTERNSHIP'))).toContain(
      'Expected 1 internship program, found 0',
    );
  });

  it('rejects repeated numbers and slugs, including language option slugs', () => {
    const programs = catalogue();
    programs[1] = training(1, { slug: 'program-2' });
    expect(messages(programs)).toContain('Program number 1 is used more than once');

    const sameSlug = catalogue();
    sameSlug[2] = training(3, { slug: 'program-1' });
    expect(messages(sameSlug)).toContain('Slug "program-1" is used more than once');

    const optionClash = catalogue();
    optionClash[0] = training(1, {
      options: { kind: 'LEVELS', items: [{ slug: 'program-5', label: 'English A1' }] },
    });
    expect(messages(optionClash)).toContain('Slug "program-5" is used more than once');
  });

  it('rejects a missing fee or duration on a confirmed program', () => {
    const programs = catalogue();
    programs[0] = training(1, { fee: null });
    programs[1] = training(2, { duration: null });
    expect(messages(programs)).toEqual([
      'Program 1: fee is missing',
      'Program 2: duration is missing',
    ]);
  });

  it('requires the CPA fee and duration to stay empty until confirmed', () => {
    const programs = catalogue();
    programs[36] = cpa({ fee: 70000, duration: { value: 2, unit: 'MONTHS' } });
    expect(messages(programs)).toEqual([
      'CPA Examination Preparation: fee must stay empty until the client confirms it',
      'CPA Examination Preparation: duration must stay empty until the client confirms it',
    ]);
  });

  it('requires exam preparation programs to be paid once and the rest monthly', () => {
    const programs = catalogue();
    programs[0] = training(1, { name: 'English Exam Preparation' });
    programs[1] = training(2, { paymentFrequency: 'ONCE' });
    expect(messages(programs)).toEqual([
      'English Exam Preparation: must be paid once',
      'Program 2: must be paid monthly',
    ]);
  });
});

describe('isExamPreparation', () => {
  it('recognises exam preparation programs by name', () => {
    expect(isExamPreparation({ name: 'English Exam Preparation' })).toBe(true);
    expect(isExamPreparation({ name: 'CPA Examination Preparation' })).toBe(true);
    expect(isExamPreparation({ name: 'English & French A1–A2' })).toBe(false);
    expect(isExamPreparation({ name: 'Microsoft Excel for Business' })).toBe(false);
  });
});

describe('estimatedTotal', () => {
  const monthly = { paymentFrequency: 'MONTHLY' } as const;

  it('multiplies a monthly fee by the months, and has no total for weeks or unconfirmed fees', () => {
    const months = { value: 5, unit: 'MONTHS' } as const;
    expect(estimatedTotal({ ...monthly, fee: 70000, duration: months })).toBe(350000);
    expect(
      estimatedTotal({ ...monthly, fee: 70000, duration: { value: 6, unit: 'WEEKS' } }),
    ).toBeNull();
    expect(estimatedTotal({ ...monthly, fee: null, duration: months })).toBeNull();
    expect(estimatedTotal({ ...monthly, fee: 70000, duration: null })).toBeNull();
  });

  it('takes a one-time fee as the total, whatever the duration', () => {
    const once = { paymentFrequency: 'ONCE' } as const;
    expect(estimatedTotal({ ...once, fee: 70000, duration: { value: 6, unit: 'WEEKS' } })).toBe(
      70000,
    );
    expect(estimatedTotal({ ...once, fee: null, duration: null })).toBeNull();
  });
});
