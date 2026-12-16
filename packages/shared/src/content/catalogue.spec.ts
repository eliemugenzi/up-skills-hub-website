import { describe, expect, it } from 'vitest';
import {
  type Course,
  type InternshipProgram,
  estimatedTotal,
  programCatalogueSchema,
} from './index';

function training(number: number, overrides: Partial<Course> = {}): Course {
  return {
    kind: 'training',
    number,
    slug: `program-${number}`,
    name: `Program ${number}`,
    category: 'software-development',
    icon: 'code',
    shortDescription: '',
    overview: '',
    skillsLearned: [],
    jobs: [],
    tools: [],
    businessIdeas: [],
    duration: { value: 2, unit: 'months' },
    monthlyFee: 70000,
    options: null,
    level: '',
    modes: ['onsite'],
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
  kind: 'internship',
  number: 42,
  slug: 'academic-internship',
  name: 'Academic Internship & Mentorship Program',
  category: 'academic-internship',
  icon: 'graduation-cap',
  shortDescription: '',
  durationNote: 'Based on recommendation letter',
  levels: [
    { level: 'Secondary', duration: '', programFee: 0, mentorshipFee: 25000, requirements: '' },
  ],
};

/** A valid catalogue: 41 programs (37 is the unconfirmed CPA) and the internship. */
function catalogue() {
  return [
    ...Array.from({ length: 41 }, (_, i) =>
      i + 1 === 37
        ? training(37, { slug: 'cpa-examination-preparation', monthlyFee: null, duration: null })
        : training(i + 1),
    ),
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
    expect(messages(catalogue().filter((p) => p.kind !== 'internship'))).toContain(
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
      options: { kind: 'levels', items: [{ slug: 'program-5', label: 'English A1' }] },
    });
    expect(messages(optionClash)).toContain('Slug "program-5" is used more than once');
  });

  it('rejects a missing fee or duration on a confirmed program', () => {
    const programs = catalogue();
    programs[0] = training(1, { monthlyFee: null });
    programs[1] = training(2, { duration: null });
    expect(messages(programs)).toEqual([
      'Program 1: monthlyFee is missing',
      'Program 2: duration is missing',
    ]);
  });

  it('requires the CPA fee and duration to stay empty until confirmed', () => {
    const programs = catalogue();
    programs[36] = training(37, { slug: 'cpa-examination-preparation' });
    expect(messages(programs)).toEqual([
      'Program 37: monthlyFee must stay empty until the client confirms it',
      'Program 37: duration must stay empty until the client confirms it',
    ]);
  });
});

describe('estimatedTotal', () => {
  it('multiplies the fee by the months, and has no total for weeks or unconfirmed fees', () => {
    expect(estimatedTotal({ monthlyFee: 70000, duration: { value: 5, unit: 'months' } })).toBe(
      350000,
    );
    expect(estimatedTotal({ monthlyFee: 70000, duration: { value: 6, unit: 'weeks' } })).toBeNull();
    expect(estimatedTotal({ monthlyFee: null, duration: { value: 2, unit: 'months' } })).toBeNull();
    expect(estimatedTotal({ monthlyFee: 70000, duration: null })).toBeNull();
  });
});
