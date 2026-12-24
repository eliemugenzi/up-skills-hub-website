import { describe, expect, it } from 'vitest';
import { internshipInputSchema, isPdf, programInputSchema, slugFrom } from './index.js';

const program = {
  name: 'Frontend Development',
  slug: 'frontend-development',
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
