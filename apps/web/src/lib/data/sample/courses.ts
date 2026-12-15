import type { Course, EnrolmentInfo } from '@up-skills-hub/shared';

/*
 * Programs from the revised Stitch exports (P1, P2, P4). The real catalogue
 * has 41 programs; these are the ones the designs name. Descriptions, fees,
 * jobs, tools and schedules are samples, not real data.
 */

/** P2 and P4: registration fee and Mobile Money details (samples from the export). */
export const sampleEnrolmentInfo: EnrolmentInfo = {
  registrationFee: 5000,
  mobileMoney: { code: '1329338', name: 'UP SKILLS HUB' },
  area: 'Remera',
  campus: 'Remera, KG 173 Street',
  office: 'our office in Remera, near Grand Legacy Hotel',
};

const sharedFaqs = [
  {
    question: 'Do I need experience before joining?',
    answer: 'No. We start from the fundamentals and build up step by step with mentor support.',
  },
  {
    question: 'What happens after I complete the program?',
    answer:
      'You receive a certificate, can apply to our Internship Program, and can unlock a public Talent Marketplace profile to apply for paid tasks.',
  },
  {
    question: 'Can I switch between Online and Onsite sessions?',
    answer:
      'Yes. Follow guided online modules with mentor check-ins, or join the in-person cohorts in Remera on weekdays or weekends.',
  },
];

const standardRequirements = [
  'Own laptop (Windows, macOS or Linux)',
  'Basic computer skills (browsing, files, typing)',
  'Secondary school level or equivalent',
];

const onsiteSchedule = {
  mode: 'onsite' as const,
  days: 'Weekdays or weekends',
  time: 'Morning, afternoon or evening cohorts',
  location: 'Remera, KG 173 Street',
};
const onlineSchedule = {
  mode: 'online' as const,
  days: 'Self-paced',
  time: 'Guided modules + weekly mentor check-ins',
  location: null,
};

type CourseSeed = Pick<
  Course,
  | 'slug'
  | 'name'
  | 'category'
  | 'icon'
  | 'shortDescription'
  | 'duration'
  | 'durationMonths'
  | 'monthlyFee'
  | 'skillsLearned'
  | 'jobs'
  | 'tools'
  | 'businessIdeas'
> &
  Partial<Course>;

function course(seed: CourseSeed, sortOrder: number): Course {
  return {
    overview: `${seed.shortDescription} You practise every concept on real projects, get weekly feedback from Kigali practitioners, and finish with a portfolio ready for our Talent Marketplace.`,
    level: 'Beginner friendly',
    modes: ['onsite', 'online'],
    schedule: [onsiteSchedule, onlineSchedule],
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
      slug: 'software-engineering',
      name: 'Software Engineering',
      category: 'software-development',
      icon: 'code',
      shortDescription:
        'Master algorithms, system design, testing, and production coding workflows.',
      duration: '5 months',
      durationMonths: 5,
      monthlyFee: 70000,
      skillsLearned: [
        'Programming fundamentals',
        'Data structures & algorithms',
        'System design',
        'Automated testing',
        'Git & code review',
        'Deploying to production',
      ],
      jobs: ['Junior software engineer', 'Backend developer', 'QA automation engineer'],
      tools: ['VS Code', 'Git & GitHub', 'TypeScript', 'PostgreSQL', 'Docker'],
      businessIdeas: [
        'Build and sell custom software for local businesses',
        'Offer maintenance contracts for existing systems',
      ],
    },
    1,
  ),
  course(
    {
      slug: 'frontend-development',
      name: 'Frontend Development',
      category: 'software-development',
      icon: 'layout',
      shortDescription:
        'Build fast, responsive websites and web apps with HTML, Tailwind CSS, JavaScript, and React.',
      overview:
        'This 3-month practical track takes you from writing your first HTML tags to shipping interactive React web applications. You practise every concept by building real pages, get weekly code reviews from Kigali engineers, and prepare a portfolio ready for our Talent Marketplace.',
      duration: '3 months',
      durationMonths: 3,
      monthlyFee: 70000,
      skillsLearned: [
        'HTML5 & CSS3',
        'Responsive design',
        'JavaScript',
        'React',
        'Git & GitHub',
        'Deploying websites',
      ],
      jobs: ['Frontend developer', 'Web designer', 'Freelance website builder'],
      tools: ['VS Code', 'Tailwind CSS', 'React', 'Figma', 'Git & GitHub', 'Vercel'],
      businessIdeas: [
        'Build websites for shops, schools and NGOs',
        'Sell website templates and landing pages',
        'Offer website care plans to small businesses',
      ],
      outlinePdfUrl: '/sample/course-outline.pdf',
    },
    2,
  ),
  course(
    {
      slug: 'full-stack-development',
      name: 'Full-Stack Development',
      category: 'software-development',
      icon: 'layers',
      shortDescription: 'Build modern web apps end-to-end with React, Node.js, and PostgreSQL.',
      duration: '5 months',
      durationMonths: 5,
      monthlyFee: 70000,
      skillsLearned: [
        'React interfaces',
        'Node.js & TypeScript',
        'REST API design',
        'PostgreSQL',
        'Authentication',
        'Cloud deployment',
      ],
      jobs: ['Full-stack developer', 'Web application developer', 'Technical freelancer'],
      tools: ['React', 'Node.js', 'PostgreSQL', 'Docker', 'Git & GitHub'],
      businessIdeas: [
        'Launch a software-as-a-service product',
        'Build booking and payment systems for local businesses',
      ],
    },
    3,
  ),
  course(
    {
      slug: 'mobile-app-development',
      name: 'Mobile App Development',
      category: 'software-development',
      icon: 'smartphone',
      shortDescription:
        'Create cross-platform Android and iOS apps with Flutter and mobile payments.',
      duration: '3 months',
      durationMonths: 3,
      monthlyFee: 70000,
      skillsLearned: [
        'Dart & Flutter',
        'App layouts',
        'State management',
        'REST APIs',
        'Mobile money payments',
        'Publishing to app stores',
      ],
      jobs: ['Mobile app developer', 'Flutter developer'],
      tools: ['Flutter', 'Android Studio', 'Firebase', 'MTN MoMo API'],
      businessIdeas: [
        'Build apps for delivery, booking or school services',
        'Offer mobile money integration to merchants',
      ],
    },
    4,
  ),
  course(
    {
      slug: 'devops-cloud-computing',
      name: 'DevOps & Cloud Computing',
      category: 'cloud-devops',
      icon: 'cloud',
      shortDescription:
        'Automate CI/CD pipelines, Docker containers, and scalable AWS infrastructure.',
      duration: '3 months',
      durationMonths: 3,
      monthlyFee: 80000,
      skillsLearned: [
        'Linux administration',
        'Docker & containers',
        'CI/CD pipelines',
        'AWS fundamentals',
        'Infrastructure as code',
        'Monitoring',
      ],
      jobs: ['DevOps engineer', 'Cloud support associate', 'Systems administrator'],
      tools: ['Linux', 'Docker', 'GitHub Actions', 'AWS', 'Terraform'],
      businessIdeas: [
        'Offer hosting and cloud set-up for small companies',
        'Provide managed server maintenance',
      ],
    },
    5,
  ),
  course(
    {
      slug: 'soc-analyst-incident-response',
      name: 'SOC Analyst, Incident Response & Cyber Threat Intelligence',
      category: 'cybersecurity',
      icon: 'shield-check',
      shortDescription:
        'Monitor SIEM alerts, investigate breaches, and defend enterprise networks.',
      duration: '2 months',
      durationMonths: 2,
      monthlyFee: 80000,
      skillsLearned: [
        'SIEM monitoring',
        'Incident response',
        'Threat intelligence',
        'Log analysis',
        'Malware basics',
        'Security reporting',
      ],
      jobs: ['SOC analyst', 'Incident responder', 'Security operations associate'],
      tools: ['Splunk', 'Wazuh', 'Wireshark', 'MITRE ATT&CK'],
      businessIdeas: [
        'Offer security monitoring to SMEs',
        'Run security awareness training for teams',
      ],
    },
    6,
  ),
  course(
    {
      slug: 'cybersecurity-fundamentals-ethical-hacking',
      name: 'Cybersecurity Fundamentals & Ethical Hacking',
      category: 'cybersecurity',
      icon: 'shield-check',
      shortDescription:
        'Learn network defense, vulnerability testing, and incident response in practical security labs.',
      duration: '3 months',
      durationMonths: 3,
      monthlyFee: 80000,
      skillsLearned: [
        'Network security',
        'Penetration testing',
        'Linux for security',
        'Incident response',
        'Web application security',
        'Security reporting',
      ],
      jobs: ['Junior penetration tester', 'Security analyst', 'IT security officer'],
      tools: ['Kali Linux', 'Burp Suite', 'Nmap', 'Metasploit', 'Wireshark'],
      businessIdeas: [
        'Run security audits for local businesses',
        'Offer website vulnerability scans',
      ],
    },
    7,
  ),
  course(
    {
      slug: 'machine-learning',
      name: 'Machine Learning',
      category: 'ai-data',
      icon: 'cpu',
      shortDescription: 'Train predictive models with Python, scikit-learn, and real datasets.',
      duration: '3 months',
      durationMonths: 3,
      monthlyFee: 80000,
      skillsLearned: [
        'Python for data',
        'Data preparation',
        'Supervised learning',
        'Model evaluation',
        'Feature engineering',
        'Deploying models',
      ],
      jobs: ['Junior machine learning engineer', 'Data scientist', 'AI analyst'],
      tools: ['Python', 'Jupyter', 'pandas', 'scikit-learn'],
      businessIdeas: [
        'Build prediction tools for agriculture or retail',
        'Offer data consulting to organisations',
      ],
    },
    8,
  ),
  course(
    {
      slug: 'ai-for-business',
      name: 'AI for Business',
      category: 'ai-data',
      icon: 'cpu',
      shortDescription:
        'Apply AI automation, prompt engineering, and analytics workflows to real business operations.',
      duration: '2 months',
      durationMonths: 2,
      monthlyFee: 80000,
      skillsLearned: [
        'Prompt engineering',
        'AI writing and research',
        'Workflow automation',
        'AI-assisted analytics',
        'Responsible AI use',
        'Building simple AI assistants',
      ],
      jobs: ['AI operations assistant', 'Automation specialist', 'Digital transformation officer'],
      tools: ['ChatGPT and Claude', 'Zapier', 'Google Workspace', 'Excel'],
      businessIdeas: ['Set up AI automations for small businesses', 'Offer AI training for teams'],
    },
    9,
  ),
  course(
    {
      slug: 'power-bi-data-analysis',
      name: 'Power BI & Data Analysis',
      category: 'ai-data',
      icon: 'bar-chart',
      shortDescription:
        'Clean business datasets, write SQL queries, and build executive Power BI dashboards for teams.',
      duration: '3 months',
      durationMonths: 3,
      monthlyFee: 70000,
      skillsLearned: [
        'Excel data cleaning',
        'SQL queries',
        'Power BI dashboards',
        'DAX measures',
        'Data storytelling',
        'Reporting for managers',
      ],
      jobs: ['Data analyst', 'Business intelligence analyst', 'M&E officer'],
      tools: ['Excel', 'Power BI', 'SQL Server', 'Power Query'],
      businessIdeas: [
        'Build dashboards for NGOs and companies',
        'Offer monthly reporting services',
      ],
    },
    10,
  ),
  course(
    {
      slug: 'modern-marketing',
      name: 'Modern Marketing',
      category: 'business-marketing',
      icon: 'megaphone',
      shortDescription: 'Grow brands with digital campaigns, SEO, content strategy, and analytics.',
      duration: '2 months',
      durationMonths: 2,
      monthlyFee: 100000,
      skillsLearned: [
        'Digital campaigns',
        'SEO basics',
        'Content strategy',
        'Social media ads',
        'Email marketing',
        'Marketing analytics',
      ],
      jobs: ['Digital marketer', 'Social media manager', 'Content strategist'],
      tools: ['Meta Ads Manager', 'Google Analytics', 'Canva', 'Mailchimp'],
      businessIdeas: ['Run a social media agency', 'Manage online campaigns for local brands'],
    },
    11,
  ),
  course(
    {
      slug: 'graphic-ui-ux-design-branding',
      name: 'Graphic, UI/UX Design & Branding',
      category: 'design-media',
      icon: 'palette',
      shortDescription: 'Master brand identity, UI/UX prototyping, and campaign visuals in Figma.',
      duration: '2 months',
      durationMonths: 2,
      monthlyFee: 70000,
      skillsLearned: [
        'Design principles',
        'Typography',
        'Brand identity',
        'UI/UX prototyping',
        'Social media visuals',
        'Print-ready files',
      ],
      jobs: ['Graphic designer', 'UI/UX designer', 'Brand designer'],
      tools: ['Figma', 'Adobe Illustrator', 'Photoshop', 'Canva'],
      businessIdeas: [
        'Open a branding and design studio',
        'Design logos, flyers and packaging for SMEs',
      ],
    },
    12,
  ),
  course(
    {
      slug: 'microsoft-office-professional-skills',
      name: 'Microsoft Office & Professional Skills',
      category: 'office-professional',
      icon: 'file-spreadsheet',
      shortDescription:
        'Master Word, Excel, PowerPoint and the workplace skills modern teams expect.',
      duration: '6 weeks',
      durationMonths: 1.5,
      monthlyFee: 60000,
      skillsLearned: [
        'Word documents',
        'Excel formulas',
        'Pivot tables',
        'PowerPoint decks',
        'Email and calendars',
        'Professional communication',
      ],
      jobs: ['Administrative assistant', 'Office manager', 'Data entry officer'],
      tools: ['Word', 'Excel', 'PowerPoint', 'Outlook', 'Microsoft Teams'],
      businessIdeas: [
        'Run a secretarial and typing service',
        'Offer computer training for local offices',
      ],
    },
    13,
  ),
  course(
    {
      slug: 'accounting-bookkeeping-taxation-quickbooks',
      name: 'Accounting, Bookkeeping & Taxation with QuickBooks',
      category: 'accounting-finance',
      icon: 'calculator',
      shortDescription: 'Manage ledgers, payroll, and RRA tax filings using QuickBooks Online.',
      duration: '3 months',
      durationMonths: 3,
      monthlyFee: 80000,
      skillsLearned: [
        'Bookkeeping basics',
        'Ledgers and journals',
        'Payroll',
        'RRA tax filing',
        'Financial statements',
        'QuickBooks Online',
      ],
      jobs: ['Accountant', 'Bookkeeper', 'Tax assistant'],
      tools: ['QuickBooks Online', 'Excel', 'RRA e-Tax'],
      businessIdeas: [
        'Offer bookkeeping services to SMEs',
        'Help small businesses file their taxes',
      ],
    },
    14,
  ),
  course(
    {
      slug: 'english-a1-b2',
      name: 'English A1–B2',
      category: 'languages-exams',
      icon: 'languages',
      shortDescription:
        'Build everyday and professional English from beginner to upper intermediate.',
      duration: '3 months',
      durationMonths: 3,
      monthlyFee: 50000,
      skillsLearned: [
        'Speaking',
        'Listening',
        'Reading',
        'Writing',
        'Grammar',
        'Workplace English',
      ],
      jobs: ['Customer service agent', 'Receptionist', 'Tour guide'],
      tools: ['Course workbooks', 'Language lab', 'Online practice platform'],
      businessIdeas: ['Offer tutoring or translation services'],
    },
    15,
  ),
  course(
    {
      slug: 'french-a1-b2',
      name: 'French A1–B2',
      category: 'languages-exams',
      icon: 'languages',
      shortDescription:
        'Learn French for study, travel and work, from beginner to upper intermediate.',
      duration: '3 months',
      durationMonths: 3,
      monthlyFee: 50000,
      skillsLearned: ['Speaking', 'Listening', 'Reading', 'Writing', 'Grammar', 'Workplace French'],
      jobs: ['Bilingual customer service agent', 'Receptionist', 'Tour guide'],
      tools: ['Course workbooks', 'Language lab', 'Online practice platform'],
      businessIdeas: ['Offer tutoring or translation services'],
    },
    16,
  ),
  course(
    {
      slug: 'english-exam-preparation',
      name: 'English Exam Preparation – IELTS, TOEFL, Duolingo, PTE',
      category: 'languages-exams',
      icon: 'languages',
      shortDescription: 'Boost reading, writing, listening, and speaking scores with mock exams.',
      duration: '6 weeks',
      durationMonths: 1.5,
      monthlyFee: 70000,
      skillsLearned: [
        'Exam strategy',
        'Academic writing',
        'Listening practice',
        'Speaking practice',
        'Timed mock exams',
        'Score review',
      ],
      jobs: ['Prepares you for study, scholarships and work abroad'],
      tools: ['Official practice tests', 'Mock exam platform'],
      businessIdeas: ['Coach other students for language exams'],
    },
    17,
  ),
  course(
    {
      slug: 'french-exam-preparation',
      name: 'French Exam Preparation – DELF, DALF, TEF, TCF',
      category: 'languages-exams',
      icon: 'languages',
      shortDescription:
        'Prepare for French certification exams with guided practice and mock tests.',
      duration: '6 weeks',
      durationMonths: 1.5,
      monthlyFee: 70000,
      skillsLearned: [
        'Exam strategy',
        'Written production',
        'Listening practice',
        'Oral production',
        'Timed mock exams',
        'Score review',
      ],
      jobs: ['Prepares you for study, immigration and work in French-speaking countries'],
      tools: ['Official practice tests', 'Mock exam platform'],
      businessIdeas: ['Coach other students for language exams'],
    },
    18,
  ),
];
