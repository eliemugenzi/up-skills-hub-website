import { describe, expect, it } from 'vitest';
import {
  internshipInputSchema,
  isPdf,
  programCodeCandidates,
  programInputSchema,
  slugFrom,
  suggestProgramCode,
} from './index.js';

const program = {
  name: 'Frontend Development',
  slug: 'frontend-development',
  code: 'fd',
  category: 'SOFTWARE_DEVELOPMENT',
  icon: 'code',
  shortDescription: 'Build interfaces.',
  overview: '',
  level: '',
  toBeConfirmed: false,
  fee: 70_000,
  paymentFrequency: 'MONTHLY',
  duration: { value: 3, unit: 'MONTHS' },
  modes: ['ONSITE'],
  schedule: [{ mode: 'ONSITE', days: 'Mon–Fri', time: '9:00–12:00', location: 'Remera' }],
  startAnytime: true,
  skillsLearned: ['HTML', '', 'React'],
  jobs: [],
  tools: [],
  businessIdeas: [],
  requirements: [],
  faqs: [{ question: '', answer: '' }],
  options: null,
};

describe('programInputSchema (AD5)', () => {
  it('upper-cases the program code, and leaves it empty for the API to make (FR-ID-06)', () => {
    expect(programInputSchema.parse(program).code).toBe('FD');
    expect(programInputSchema.safeParse({ ...program, code: 'F1' }).success).toBe(false);
    expect(programInputSchema.parse({ ...program, code: null }).code).toBeNull();
  });

  it('drops empty lines and empty FAQs', () => {
    const parsed = programInputSchema.parse(program);
    expect(parsed.skillsLearned).toEqual(['HTML', 'React']);
    expect(parsed.faqs).toEqual([]);
  });

  it('needs a fee and duration unless they are to be confirmed', () => {
    const missing = programInputSchema.safeParse({ ...program, fee: null, duration: null });
    expect(missing.error?.issues.map((issue) => issue.path[0])).toEqual(['fee', 'duration']);
    expect(
      programInputSchema.safeParse({ ...program, fee: null, duration: null, toBeConfirmed: true })
        .success,
    ).toBe(true);
  });

  it('refuses a schedule for a mode that is not offered, and a half-filled FAQ', () => {
    const result = programInputSchema.safeParse({
      ...program,
      schedule: [{ mode: 'ONLINE', days: 'Sat', time: '9:00', location: '' }],
      faqs: [{ question: 'When?', answer: '' }],
    });
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual([
      'faqs.0.answer',
      'schedule.0.mode',
    ]);
  });

  it('checks the slug shape', () => {
    expect(programInputSchema.safeParse({ ...program, slug: 'Front End' }).success).toBe(false);
  });
});

describe('internshipInputSchema (AD5)', () => {
  it('needs at least one stage and a field per area', () => {
    const base = {
      name: 'Academic Internship',
      shortDescription: 'Mentored projects.',
      durationNote: '',
      levels: [
        {
          level: 'University',
          duration: '3 months',
          programFee: 0,
          mentorshipFee: 50_000,
          requirements: 'Letter',
        },
      ],
      intro: 'Turn knowledge into experience.',
      steps: [],
      areas: [{ icon: 'code', title: 'ICT', fields: [''] }],
    };
    const result = internshipInputSchema.safeParse(base);
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual([
      'steps',
      'areas.0.fields',
    ]);
  });
});

describe('suggestProgramCode (FR-ID-06)', () => {
  it('uses the initials of the main words', () => {
    expect(suggestProgramCode('Frontend Development', [])).toBe('FD');
    expect(suggestProgramCode('Microsoft Excel for Business', [])).toBe('MEB');
    expect(suggestProgramCode('Graphic, UI/UX Design & Branding', [])).toBe('GUU');
    expect(suggestProgramCode('Café Ops', [])).toBe('CO');
  });

  it('takes more letters of the first word when the initials are used', () => {
    expect(suggestProgramCode('Cloud Administration', ['CA'])).toBe('CLA');
    expect(suggestProgramCode('Cybersecurity', [])).toBe('CY');
    expect(suggestProgramCode('Cybersecurity', ['CY', 'CYB'])).toBe('CYA');
  });

  it('never gives an internship area or a taken code', () => {
    expect(suggestProgramCode('Business Management', [])).toBe('BUM');
    expect(suggestProgramCode('Other Fields', [])).toBe('OTF');
    const taken = programCodeCandidates('Web Design').slice(0, 5);
    expect(taken).toContain('WD');
    expect(taken).not.toContain(suggestProgramCode('Web Design', taken));
  });

  it('always returns 2 to 4 letters, even from a name without letters', () => {
    for (const name of ['2026', 'A', 'Web Design', 'Software Testing & QA']) {
      expect(suggestProgramCode(name, [])).toMatch(/^[A-Z]{2,4}$/);
    }
  });
});

describe('helpers', () => {
  it('makes slugs from names', () => {
    expect(slugFrom('Cloud & AWS (Intro) ')).toBe('cloud-aws-intro');
    expect(slugFrom('Français B2')).toBe('francais-b2');
  });

  it('recognises PDFs by their first bytes', () => {
    expect(isPdf(new TextEncoder().encode('%PDF-1.7'))).toBe(true);
    expect(isPdf(new TextEncoder().encode('<svg'))).toBe(false);
  });
});
