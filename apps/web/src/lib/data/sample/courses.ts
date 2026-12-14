import type { Course } from '@up-skills-hub/shared';

/** SRD §4.3 initial courses. Descriptions and prices are Stitch samples. */
const sharedFaqs = [
  {
    question: 'Do I need experience before joining?',
    answer: 'No. We start from the fundamentals and build up step by step with mentor support.',
  },
  {
    question: 'What happens after I complete the course?',
    answer:
      'You receive a certificate, can apply to our Internship Program, and can unlock a public Talent Marketplace profile to apply for paid tasks.',
  },
  {
    question: 'Can I switch between Online and Onsite sessions?',
    answer:
      'Yes. Join live evening classes remotely, or come to the Kigali campus labs when you want in-person mentorship.',
  },
];

const standardRequirements = [
  'Own laptop (Windows, macOS or Linux)',
  'Basic computer skills (browsing, files, typing)',
  'Secondary school level or equivalent',
];

const onlineSchedule = {
  mode: 'online' as const,
  days: 'Mon / Wed / Fri',
  time: '18:00–20:00',
  location: 'Live remote cohort',
};
const onsiteSchedule = {
  mode: 'onsite' as const,
  days: 'Tue / Thu',
  time: '09:00–12:00',
  location: 'Kigali campus (KG 7 Ave)',
};

type CourseSeed = Pick<
  Course,
  | 'slug'
  | 'name'
  | 'category'
  | 'icon'
  | 'shortDescription'
  | 'duration'
  | 'modes'
  | 'price'
  | 'skillsLearned'
> &
  Partial<Course>;

function course(seed: CourseSeed, sortOrder: number): Course {
  return {
    overview: `${seed.shortDescription} You practise every concept on real projects, get weekly feedback from Kigali practitioners, and finish with a portfolio ready for our Talent Marketplace.`,
    level: 'Beginner friendly',
    schedule: seed.modes.map((mode) => (mode === 'online' ? onlineSchedule : onsiteSchedule)),
    requirements: standardRequirements,
    faqs: sharedFaqs,
    outlinePdfUrl: null,
    imageUrl: null,
    startAnytime: true,
    sortOrder,
    ...seed,
  };
}

export const sampleCourses: Course[] = [
  course(
    {
      slug: 'cybersecurity-ethical-hacking',
      name: 'Cybersecurity & Ethical Hacking',
      category: 'security',
      icon: 'shield-check',
      shortDescription:
        'Learn network defense, penetration testing and incident response in practical security labs.',
      duration: '3 months',
      modes: ['online', 'onsite'],
      price: { online: 150000, onsite: 150000 },
      skillsLearned: [
        'Network security',
        'Penetration testing',
        'Linux for security',
        'Incident response',
        'Web application security',
        'Security reporting',
      ],
    },
    1,
  ),
  course(
    {
      slug: 'frontend-development',
      name: 'Frontend Development',
      category: 'development',
      icon: 'layout',
      shortDescription:
        'Build responsive websites and web applications using HTML, Tailwind CSS, JavaScript and React.',
      overview:
        'This 3-month practical track takes you from writing your first HTML tags to shipping interactive React web applications. You practise every concept by building real pages, get weekly code reviews from Kigali engineers, and prepare a portfolio ready for our Talent Marketplace.',
      duration: '3 months',
      modes: ['online', 'onsite'],
      price: { online: 120000, onsite: 150000 },
      skillsLearned: [
        'HTML5 & CSS3',
        'Responsive design',
        'JavaScript',
        'React',
        'Git & GitHub',
        'Deploying websites',
      ],
      outlinePdfUrl: '/sample/course-outline.pdf',
    },
    2,
  ),
  course(
    {
      slug: 'backend-development',
      name: 'Backend Development',
      category: 'development',
      icon: 'server',
      shortDescription:
        'Design secure REST APIs, relational databases and cloud deployments with Node.js and PostgreSQL.',
      duration: '3 months',
      modes: ['online', 'onsite'],
      price: { online: 120000, onsite: 140000 },
      skillsLearned: [
        'Node.js & TypeScript',
        'REST API design',
        'PostgreSQL',
        'Authentication',
        'Testing',
        'Cloud deployment',
      ],
    },
    3,
  ),
  course(
    {
      slug: 'mobile-development',
      name: 'Mobile Development',
      category: 'development',
      icon: 'smartphone',
      shortDescription:
        'Create cross-platform Android and iOS apps using Flutter with local mobile money integration.',
      duration: '4 months',
      modes: ['onsite'],
      price: { online: null, onsite: 140000 },
      skillsLearned: [
        'Dart & Flutter',
        'App layouts',
        'State management',
        'REST APIs',
        'Mobile money payments',
        'Publishing to app stores',
      ],
    },
    4,
  ),
  course(
    {
      slug: 'microsoft-office',
      name: 'Microsoft Office',
      category: 'office',
      icon: 'file-spreadsheet',
      shortDescription:
        'Master Word, Excel formulas, PowerPoint decks and workplace productivity tools for modern teams.',
      duration: '6 weeks',
      modes: ['online', 'onsite'],
      price: { online: 65000, onsite: 65000 },
      skillsLearned: [
        'Word documents',
        'Excel formulas',
        'Pivot tables',
        'PowerPoint decks',
        'Outlook & calendars',
        'Teamwork in the cloud',
      ],
    },
    5,
  ),
  course(
    {
      slug: 'digital-marketing-seo-wordpress',
      name: 'Digital Marketing & SEO with WordPress',
      category: 'business',
      icon: 'megaphone',
      shortDescription:
        'Launch business websites in WordPress and grow traffic with search optimisation and paid campaigns.',
      duration: '2 months',
      modes: ['online', 'onsite'],
      price: { online: 95000, onsite: 95000 },
      skillsLearned: [
        'WordPress sites',
        'SEO basics',
        'Google Analytics',
        'Social media ads',
        'Content planning',
        'Email marketing',
      ],
    },
    6,
  ),
  course(
    {
      slug: 'power-bi-data-analysis',
      name: 'Power BI & Data Analysis',
      category: 'data',
      icon: 'bar-chart',
      shortDescription:
        'Clean business datasets, write SQL queries and build executive Power BI dashboards for teams.',
      duration: '2 months',
      modes: ['online', 'onsite'],
      price: { online: 110000, onsite: 110000 },
      skillsLearned: [
        'Excel data cleaning',
        'SQL queries',
        'Power BI dashboards',
        'DAX measures',
        'Data storytelling',
        'Reporting for managers',
      ],
    },
    7,
  ),
  course(
    {
      slug: 'graphic-design',
      name: 'Graphic Design',
      category: 'design',
      icon: 'palette',
      shortDescription:
        'Master brand identity, typography, social campaign visuals and print-ready layouts in Figma.',
      duration: '2 months',
      modes: ['online', 'onsite'],
      price: { online: 95000, onsite: 95000 },
      skillsLearned: [
        'Design principles',
        'Typography',
        'Brand identity',
        'Figma',
        'Social media visuals',
        'Print-ready files',
      ],
    },
    8,
  ),
  course(
    {
      slug: 'business-project-management',
      name: 'Business and Project Management',
      category: 'business',
      icon: 'briefcase',
      shortDescription:
        'Plan sprints, manage client budgets and lead digital delivery teams with Agile workflows.',
      duration: '2 months',
      modes: ['online', 'onsite'],
      price: { online: 100000, onsite: 100000 },
      skillsLearned: [
        'Project planning',
        'Agile & Scrum',
        'Budgeting',
        'Client communication',
        'Risk management',
        'Team leadership',
      ],
    },
    9,
  ),
];
