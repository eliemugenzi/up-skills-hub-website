import type { SiteContent } from '@up-skills-hub/shared';

/** Sample editable site content (FR-ADM-08). Figures and contact details are not real. */
export const sampleSiteContent: SiteContent = {
  hero: {
    overline:
      'IT, Business & AI Professional Skills Training · Academic Internships for Empowerment & Entrepreneurship',
    headline: 'Empowering Youth with Digital Skills & Real Job Opportunities',
    highlight: 'Real Job Opportunities',
    subtext:
      'Train on practical tech projects in Kigali and get matched directly with employers for paid tasks and full-time roles.',
    imageUrl: '/images/stock/hero-trainees.jpg',
    imageAlt: 'Two young trainees working together on a laptop',
  },
  intro: {
    heading: 'From classroom learning to paid digital work',
    pillars: [
      {
        icon: 'laptop',
        title: 'IT Training Centre',
        text: 'Hands-on cohorts in software, data, cybersecurity and design, led by Kigali practitioners.',
      },
      {
        icon: 'compass',
        title: 'Internship Programs',
        text: 'Structured mentorship that bridges the gap between coursework and workplace readiness.',
      },
      {
        icon: 'layers',
        title: 'Real-world Projects',
        text: 'You ship live websites, apps and dashboards for local businesses before graduating.',
      },
      {
        icon: 'briefcase',
        title: 'Talent Marketplace',
        text: 'Verified graduates connect directly with employers for paid tasks and full-time roles.',
      },
    ],
  },
  achievements: [
    {
      icon: 'users',
      value: '610+',
      label: 'Trainees and Interns',
      description: 'Trained across our programs',
    },
    {
      icon: 'folder-check',
      value: '110+',
      label: 'Projects Delivered',
      description: 'Built for local & regional clients',
    },
    {
      icon: 'building',
      value: '13+',
      label: 'Partners',
      description: 'Collaborating across Rwanda',
    },
    {
      icon: 'graduation-cap',
      value: '41',
      label: 'Programs',
      description: 'IT, Business, AI & Languages',
    },
  ],
  internship: {
    intro: 'Turn classroom knowledge into real-world experience.',
    levels: [
      {
        level: 'Secondary students',
        duration: 'Based on recommendation letter',
        programFee: 0,
        mentorshipFee: 25_000,
        requirements: 'Recommendation letter and laptop',
      },
      {
        level: 'University students',
        duration: 'Based on recommendation letter',
        programFee: 0,
        mentorshipFee: 35_000,
        requirements: 'Recommendation letter and laptop',
      },
      {
        level: "Master's students",
        duration: 'Based on recommendation letter',
        programFee: 0,
        mentorshipFee: 60_000,
        requirements: 'Recommendation letter and laptop',
      },
    ],
    registrationFee: 5_000,
    flexibleIntake: true,
    steps: [
      {
        title: 'Registration',
        text: 'Receive your Intern ID and welcome email; submit your recommendation letter at our office.',
      },
      {
        title: 'Orientation',
        text: 'Get introduced to Up Skills Hub workflows, tools, team expectations, and your schedule.',
      },
      {
        title: 'Project Assignment',
        text: 'Receive a practical project brief aligned with your field of study and career goals.',
      },
      {
        title: 'Mentorship & Guidance',
        text: 'Work closely with experienced mentors through regular check-ins and structured feedback.',
      },
      {
        title: 'Project Development',
        text: 'Build, test, and refine your deliverables using real-world industry practices.',
      },
      {
        title: 'Project Completion',
        text: 'Present your finished project, complete evaluations, and finalize your documentation.',
      },
      {
        title: 'Certificate',
        text: 'Earn your verified completion certificate and official academic assessment sign-off.',
      },
    ],
    benefits: [
      {
        icon: 'laptop',
        title: 'Practical Experience',
        text: 'Apply classroom theory to real tools, workflows, and daily team tasks.',
      },
      {
        icon: 'layers',
        title: 'Project Experience',
        text: 'Deliver end-to-end projects you can demonstrate to future employers.',
      },
      {
        icon: 'users',
        title: 'Professional Mentorship',
        text: 'Learn directly from practitioners through structured feedback and reviews.',
      },
      {
        icon: 'lightbulb',
        title: 'Problem-Solving Skills',
        text: 'Tackle real technical and operational challenges with confidence.',
      },
      {
        icon: 'briefcase',
        title: 'Professional Skills',
        text: 'Build workplace communication, time management, and team collaboration habits.',
      },
      {
        icon: 'folder-kanban',
        title: 'Portfolio Development',
        text: 'Leave with documented work samples that showcase your capabilities.',
      },
      {
        icon: 'compass',
        title: 'Career Preparation',
        text: 'Strengthen your readiness for interviews, freelancing, and full-time roles.',
      },
      {
        icon: 'award',
        title: 'Certificate',
        text: 'Receive a verified completion certificate and academic evaluation support.',
      },
    ],
    areas: [
      {
        icon: 'code',
        title: 'ICT & Tech',
        fields: ['Software Engineering', 'IT & BIT', 'Computer Science'],
      },
      {
        icon: 'bar-chart',
        title: 'Business & Management',
        fields: ['Business Administration', 'Finance', 'Public Administration'],
      },
      {
        icon: 'globe',
        title: 'Other Fields',
        fields: ['Education', 'Health Sciences', 'Hospitality and more'],
      },
    ],
    journey: ['Learn', 'Build', 'Get mentored', 'Complete your project', 'Grow'],
    imageUrl: '/images/stock/internship-mentor.jpg',
    imageAlt: 'A mentor reviewing work on a laptop with two interns',
  },
  about: {
    intro:
      'Founded in Kigali, Up Skills Hub equips young Rwandans with practical digital skills, pairs them with experienced mentors on live client projects, and connects verified graduates with employers through our Talent Marketplace.',
    imageUrl: '/images/stock/training-space.jpg',
    imageAlt: 'A computer training room with rows of desktop workstations',
    mission:
      'To bridge the gap between education and employment in Rwanda by delivering hands-on IT training, structured internships, and direct access to paid digital work.',
    vision:
      'A thriving African digital economy where every ambitious young person can build a sustainable tech career and every growing business can hire trusted local talent.',
    approach: [
      { title: 'Learn', text: 'Master core concepts in focused, instructor-led sessions.' },
      { title: 'Build', text: 'Apply your skills on practical exercises and real-world briefs.' },
      {
        title: 'Get Mentored',
        text: 'Receive regular feedback and guidance from industry practitioners.',
      },
      {
        title: 'Complete Your Project',
        text: 'Deliver a finished solution and earn your verified certificate.',
      },
      { title: 'Grow', text: 'Launch your portfolio and step into paid work opportunities.' },
    ],
  },
  contact: {
    phone: '+250 781 796 283',
    email: 'upskillshub.info@gmail.com',
    address: 'KG 173 Street, Remera (near Grand Legacy Hotel), Kigali, Rwanda',
    openingHours: 'Mon – Fri: 08:00 – 18:00 · Sat: 09:00 – 13:00',
    mapQuery: 'KG 173 Street, Remera, Kigali, Rwanda',
    area: 'Remera, Kigali',
    whatsapp: '+250 781 796 283',
  },
  social: [
    { network: 'linkedin', url: 'https://www.linkedin.com/' },
    { network: 'instagram', url: 'https://www.instagram.com/' },
    { network: 'youtube', url: 'https://www.youtube.com/' },
    { network: 'x', url: 'https://x.com/' },
  ],
};
