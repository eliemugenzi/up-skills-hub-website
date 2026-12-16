// @vitest-environment node
import { type Course } from '@up-skills-hub/shared';
import { getCategoryNotes, getInternshipProgram, listCourses, listPrograms } from './content';

vi.mock('server-only', () => ({}));

/*
 * The Professional Course & Career Guide (November 2026), row by row. This
 * table is the source of truth: if the seed data drifts from it, this fails.
 * [number, name, category, fee per month, duration]
 */
type Row = [number, string, Course['category'], number | null, string | null];
const GUIDE: Row[] = [
  [1, 'Software Engineering', 'software-development', 70000, '5 months'],
  [2, 'Frontend Development', 'software-development', 70000, '3 months'],
  [3, 'Backend Development', 'software-development', 70000, '3 months'],
  [4, 'Full-Stack Development', 'software-development', 70000, '5 months'],
  [5, 'API Development & Integration', 'software-development', 70000, '2 months'],
  [6, 'Database Management', 'software-development', 70000, '2 months'],
  [7, 'Software Testing & QA', 'software-development', 70000, '2 months'],
  [8, 'E-Commerce Development', 'software-development', 100000, '3 months'],
  [9, 'Mobile App Development', 'software-development', 70000, '3 months'],
  [10, 'DevOps & Cloud Computing', 'cloud-devops', 80000, '3 months'],
  [11, 'Cloud Administration', 'cloud-devops', 80000, '3 months'],
  [12, 'Cybersecurity Fundamentals & Ethical Hacking', 'cybersecurity', 80000, '3 months'],
  [13, 'Web, Network Security & Digital Forensics', 'cybersecurity', 80000, '2 months'],
  [
    14,
    'SOC Analyst, Incident Response & Cyber Threat Intelligence',
    'cybersecurity',
    80000,
    '2 months',
  ],
  [15, 'AI for Business', 'ai-data', 80000, '2 months'],
  [16, 'Generative AI & Prompt Engineering', 'ai-data', 80000, '2 months'],
  [17, 'AI Engineering', 'ai-data', 80000, '3 months'],
  [18, 'Machine Learning', 'ai-data', 80000, '3 months'],
  [19, 'E-Commerce & Digital Selling', 'business-marketing', 80000, '2 months'],
  [20, 'Power BI & Data Analysis', 'ai-data', 70000, '3 months'],
  [21, 'Microsoft Excel for Business', 'office-professional', 70000, '2 months'],
  [22, 'Graphic, UI/UX Design & Branding', 'design-media', 70000, '2 months'],
  [23, 'Web Design', 'design-media', 70000, '2 months'],
  [24, 'Canva & Visual Design', 'design-media', 70000, '2 months'],
  [25, 'Modern Marketing', 'business-marketing', 100000, '2 months'],
  [26, 'Social Media Management', 'business-marketing', 70000, '2 months'],
  [27, 'Multimedia & Content Creation', 'design-media', 70000, '2 months'],
  [28, 'AI Automation for Business', 'ai-data', 80000, '2 months'],
  [29, 'Global Project Management Mastery', 'office-professional', 70000, '2 months'],
  [30, 'Microsoft Office', 'office-professional', 70000, '2 months'],
  [31, 'Professional Presentation & Communication', 'office-professional', 80000, '2 months'],
  [32, 'WordPress Development', 'software-development', 70000, '2 months'],
  [33, 'Business Technology & Digital Transformation', 'business-marketing', 80000, '2 months'],
  [34, 'Entrepreneurship & Digital Business', 'business-marketing', 80000, '2 months'],
  [35, 'Sales Copywriting & Prompting', 'business-marketing', 70000, '2 months'],
  [
    36,
    'Accounting, Bookkeeping & Taxation with QuickBooks',
    'accounting-finance',
    80000,
    '3 months',
  ],
  [37, 'CPA Examination Preparation', 'accounting-finance', null, null],
  [38, 'English & French A1–A2', 'languages-exams', 60000, '2 months'],
  [39, 'English & French B1–B2', 'languages-exams', 70000, '2 months'],
  [40, 'English Exam Preparation', 'languages-exams', 70000, '6 weeks'],
  [41, 'French Exam Preparation', 'languages-exams', 70000, '6 weeks'],
];

const durationText = (course: Course) =>
  course.duration ? `${course.duration.value} ${course.duration.unit}` : null;

describe('program catalogue (Professional Course & Career Guide, November 2026)', () => {
  it('has 42 programs: 41 training programs then the Academic Internship', async () => {
    const programs = await listPrograms();
    expect(programs).toHaveLength(42);
    expect(programs.map((p) => p.number)).toEqual(Array.from({ length: 42 }, (_, i) => i + 1));
    expect(programs.at(-1)?.kind).toBe('internship');
  });

  it.each(GUIDE)('row %i: %s', async (number, name, category, fee, duration) => {
    const course = (await listCourses()).find((c) => c.number === number);
    expect(course).toBeDefined();
    expect(course?.name).toBe(name);
    expect(course?.category).toBe(category);
    expect(course?.monthlyFee).toBe(fee);
    expect(course && durationText(course)).toBe(duration);
  });

  it('row 42: the internship is free with three level fees', async () => {
    const internship = await getInternshipProgram();
    expect(internship).toMatchObject({
      number: 42,
      name: 'Academic Internship & Mentorship Program',
      slug: 'academic-internship',
      category: 'academic-internship',
      durationNote: 'Based on recommendation letter',
    });
    expect(
      internship.levels.map(({ level, programFee, mentorshipFee }) => [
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

  it('lists the levels and exams of the language programs', async () => {
    const options = Object.fromEntries(
      (await listCourses())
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

  it('shows the language packages as text, not programs', async () => {
    expect((await getCategoryNotes())['languages-exams']).toEqual([
      'Full Package – All Programs About Language',
      'Candida Libre Preparation',
    ]);
  });
});
