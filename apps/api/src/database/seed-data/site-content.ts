import { type PublicSiteContent, SiteSection } from '@up-skills-hub/shared';

/*
 * AD9: the site content the SiteContent migration starts with, exactly what
 * the web app's sample file showed, so nothing changes for visitors. Admins
 * edit it from then on. The about text is real (supplied December 2026).
 */

type Content = Omit<PublicSiteContent, 'team'>;

const hero: Content['hero'] = {
  overline:
    'IT, Business & AI Professional Skills Training · Academic Internships for Empowerment & Entrepreneurship',
  headline: 'Empowering Youth with Digital Skills & Real Job Opportunities',
  highlight: 'Real Job Opportunities',
  subtext:
    'Train on practical tech projects in Kigali and get matched directly with employers for paid tasks and full-time roles.',
  imageUrl: '/images/stock/hero-trainees.jpg',
  imageAlt: 'Two young trainees working together on a laptop',
};

const intro: Content['intro'] = {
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
};

const achievements: Content['achievements'] = [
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
];

const about: Omit<Content['about'], 'approach'> = {
  // Real text supplied by Up Skills Hub (December 2026).
  intro: [
    '**Up Skills Hub** was founded in November 2024 by **Clarisse Uwizeyimana** to respond to the growing demand for skilled IT professionals in Rwanda. It is located in Remera, Kigali, KG 173 Street.',
    'The organization aims to empower youth by equipping them with essential IT skills, providing academic internships, and supporting employment opportunities. Since its inception, **Up Skills Hub** has been committed to bridging the gap between education and employment in the tech industry.',
    'By teaching young people technology skills and guiding them toward job opportunities, the hub helps create a brighter future for the next generation.',
  ],
  imageUrl: '/images/stock/training-space.jpg',
  imageAlt: 'A computer training room with rows of desktop workstations',
  mission:
    'To bridge the gap between education and employment in Rwanda by delivering hands-on IT training, structured internships, and direct access to paid digital work.',
  vision:
    'A thriving African digital economy where every ambitious young person can build a sustainable tech career and every growing business can hire trusted local talent.',
};

const approach: Content['about']['approach'] = [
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
];

const contact: Content['contact'] = {
  phone: '+250 781 796 283',
  email: 'upskillshub.info@gmail.com',
  address: 'KG 173 Street, Remera (near Grand Legacy Hotel), Kigali, Rwanda',
  openingHours: 'Mon – Fri: 08:00 – 18:00 · Sat: 09:00 – 13:00',
  mapQuery: 'KG 173 Street, Remera, Kigali, Rwanda',
  area: 'Remera, Kigali',
  whatsapp: '+250 781 796 283',
};

// TODO(FR-ADM-08): the addresses are the networks' home pages until admins enter real ones.
const social: Content['social'] = [
  { network: 'LINKEDIN', url: 'https://www.linkedin.com/' },
  { network: 'INSTAGRAM', url: 'https://www.instagram.com/' },
  { network: 'YOUTUBE', url: 'https://www.youtube.com/' },
  { network: 'X', url: 'https://x.com/' },
];

/** Each section's stored value (site_sections.value). */
export const INITIAL_SITE_SECTIONS = {
  [SiteSection.HERO]: hero,
  [SiteSection.STATS]: { achievements },
  [SiteSection.INTRO]: intro,
  [SiteSection.ABOUT]: about,
  [SiteSection.APPROACH]: { approach },
  [SiteSection.CONTACT]: contact,
  [SiteSection.SOCIAL]: { social },
} satisfies Record<SiteSection, unknown>;
