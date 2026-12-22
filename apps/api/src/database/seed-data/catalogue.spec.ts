import { type Course, type InternshipProgram } from '@up-skills-hub/shared';
import { loadCatalogue } from './catalogue';

const programs = loadCatalogue();
const listCourses = () => programs.filter((p): p is Course => p.kind === 'TRAINING');

/*
 * The Professional Course & Career Guide (November 2026), row by row. This
 * table is the source of truth: if the seed data drifts from it, this fails.
 * [number, name, category, fee, duration]. Exam preparations (37, 40, 41)
 * are paid once; every other program monthly.
 */
type Row = [number, string, Course['category'], number | null, string | null];
const PAID_ONCE = [37, 40, 41];
const GUIDE: Row[] = [
  [1, 'Software Engineering', 'SOFTWARE_DEVELOPMENT', 70000, '5 months'],
  [2, 'Frontend Development', 'SOFTWARE_DEVELOPMENT', 70000, '3 months'],
  [3, 'Backend Development', 'SOFTWARE_DEVELOPMENT', 70000, '3 months'],
  [4, 'Full-Stack Development', 'SOFTWARE_DEVELOPMENT', 70000, '5 months'],
  [5, 'API Development & Integration', 'SOFTWARE_DEVELOPMENT', 70000, '2 months'],
  [6, 'Database Management', 'SOFTWARE_DEVELOPMENT', 70000, '2 months'],
  [7, 'Software Testing & QA', 'SOFTWARE_DEVELOPMENT', 70000, '2 months'],
  [8, 'E-Commerce Development', 'SOFTWARE_DEVELOPMENT', 100000, '3 months'],
  [9, 'Mobile App Development', 'SOFTWARE_DEVELOPMENT', 70000, '3 months'],
  [10, 'DevOps & Cloud Computing', 'CLOUD_DEVOPS', 80000, '3 months'],
  [11, 'Cloud Administration', 'CLOUD_DEVOPS', 80000, '3 months'],
  [12, 'Cybersecurity Fundamentals & Ethical Hacking', 'CYBERSECURITY', 80000, '3 months'],
  [13, 'Web, Network Security & Digital Forensics', 'CYBERSECURITY', 80000, '2 months'],
  [
    14,
    'SOC Analyst, Incident Response & Cyber Threat Intelligence',
    'CYBERSECURITY',
    80000,
    '2 months',
  ],
  [15, 'AI for Business', 'AI_DATA', 80000, '2 months'],
  [16, 'Generative AI & Prompt Engineering', 'AI_DATA', 80000, '2 months'],
  [17, 'AI Engineering', 'AI_DATA', 80000, '3 months'],
  [18, 'Machine Learning', 'AI_DATA', 80000, '3 months'],
  [19, 'E-Commerce & Digital Selling', 'BUSINESS_MARKETING', 80000, '2 months'],
  [20, 'Power BI & Data Analysis', 'AI_DATA', 70000, '3 months'],
  [21, 'Microsoft Excel for Business', 'OFFICE_PROFESSIONAL', 70000, '2 months'],
  [22, 'Graphic, UI/UX Design & Branding', 'DESIGN_MEDIA', 70000, '2 months'],
  [23, 'Web Design', 'DESIGN_MEDIA', 70000, '2 months'],
  [24, 'Canva & Visual Design', 'DESIGN_MEDIA', 70000, '2 months'],
  [25, 'Modern Marketing', 'BUSINESS_MARKETING', 100000, '2 months'],
  [26, 'Social Media Management', 'BUSINESS_MARKETING', 70000, '2 months'],
  [27, 'Multimedia & Content Creation', 'DESIGN_MEDIA', 70000, '2 months'],
  [28, 'AI Automation for Business', 'AI_DATA', 80000, '2 months'],
  [29, 'Global Project Management Mastery', 'OFFICE_PROFESSIONAL', 70000, '2 months'],
  [30, 'Microsoft Office', 'OFFICE_PROFESSIONAL', 70000, '2 months'],
  [31, 'Professional Presentation & Communication', 'OFFICE_PROFESSIONAL', 80000, '2 months'],
  [32, 'WordPress Development', 'SOFTWARE_DEVELOPMENT', 70000, '2 months'],
  [33, 'Business Technology & Digital Transformation', 'BUSINESS_MARKETING', 80000, '2 months'],
  [34, 'Entrepreneurship & Digital Business', 'BUSINESS_MARKETING', 80000, '2 months'],
  [35, 'Sales Copywriting & Prompting', 'BUSINESS_MARKETING', 70000, '2 months'],
  [
    36,
    'Accounting, Bookkeeping & Taxation with QuickBooks',
    'ACCOUNTING_FINANCE',
    80000,
    '3 months',
  ],
  [37, 'CPA Examination Preparation', 'ACCOUNTING_FINANCE', null, null],
  [38, 'English & French A1–A2', 'LANGUAGES_EXAMS', 60000, '2 months'],
  [39, 'English & French B1–B2', 'LANGUAGES_EXAMS', 70000, '2 months'],
  [40, 'English Exam Preparation', 'LANGUAGES_EXAMS', 70000, '6 weeks'],
  [41, 'French Exam Preparation', 'LANGUAGES_EXAMS', 70000, '6 weeks'],
];

const durationText = (course: Course) =>
  course.duration ? `${course.duration.value} ${course.duration.unit.toLowerCase()}` : null;

describe('program catalogue (Professional Course & Career Guide, November 2026)', () => {
  it('has 42 programs: 41 training programs then the Academic Internship', () => {
    expect(programs).toHaveLength(42);
    expect(programs.map((p) => p.number)).toEqual(Array.from({ length: 42 }, (_, i) => i + 1));
    expect(programs.at(-1)?.kind).toBe('INTERNSHIP');
  });

  it.each(GUIDE)('row %i: %s', (number, name, category, fee, duration) => {
    const course = listCourses().find((c) => c.number === number);
    expect(course).toBeDefined();
    expect(course?.name).toBe(name);
    expect(course?.category).toBe(category);
    expect(course?.fee).toBe(fee);
    expect(course?.paymentFrequency).toBe(PAID_ONCE.includes(number) ? 'ONCE' : 'MONTHLY');
    expect(course && durationText(course)).toBe(duration);
  });

  it('row 42: the internship is free with three level fees', () => {
    const internship = programs.find((p): p is InternshipProgram => p.kind === 'INTERNSHIP');
    expect(internship).toMatchObject({
      number: 42,
      name: 'Academic Internship & Mentorship Program',
      slug: 'academic-internship',
      category: 'ACADEMIC_INTERNSHIP',
      durationNote: 'Based on recommendation letter',
    });
    expect(
      internship?.levels.map(({ level, programFee, mentorshipFee }) => [
        level,
        programFee,
        mentorshipFee,
      ]),
    ).toEqual([
      ['Secondary students', 0, 25000],
      ['University students', 0, 35000],
      ["Master's students", 0, 60000],
    ]);
  });

  it('lists the levels and exams of the language programs', () => {
    const options = Object.fromEntries(
      listCourses()
        .filter((c) => c.options)
        .map((c) => [c.number, c.options?.items.map((item) => item.label)]),
    );
    expect(options).toEqual({
      38: ['English A1', 'English A2', 'French A1', 'French A2'],
      39: ['English B1', 'English B2', 'French B1', 'French B2'],
      40: [
        'IELTS Academic & General Training',
        'TOEFL iBT',
        'Duolingo English Test',
        'PTE Academic',
        'Cambridge English B1',
        'Cambridge English B2',
        'Cambridge English C1',
      ],
      41: [
        'DELF A1–B2',
        'DALF C1–C2',
        'TCF Canada',
        'TEF Canada',
        'TCF Tout Public',
        'TCF IRN',
        'TEF IRN',
      ],
    });
  });
});
