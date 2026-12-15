import type { SiteContent } from '@up-skills-hub/shared';

/** Sample editable site content (FR-ADM-08). Figures and contact details are not real. */
export const sampleSiteContent: SiteContent = {
  hero: {
    overline: 'IT training · Internships · Real jobs',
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
        text: 'Hands-on courses in software, data, cybersecurity and design, led by Kigali practitioners.',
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
        text: 'Trained graduates connect directly with employers for paid tasks and full-time roles.',
      },
    ],
  },
  achievements: [
    { icon: 'users', value: '1,200+', label: 'Trainees trained' },
    { icon: 'folder-check', value: '300+', label: 'Projects delivered' },
    { icon: 'building', value: '80+', label: 'Partner employers' },
    { icon: 'target', value: '85%', label: 'Job placement' },
  ],
  internship: {
    intro: 'Gain real experience on real projects with mentors who care.',
    whoCanApply:
      'Open to university students seeking an academic placement and recent graduates ready to build workplace experience in software, data, cybersecurity or design.',
    duration: 'Cohorts run for 3 to 6 months on a hybrid schedule at our Kigali campus and online.',
    tracks:
      'Academic track: fulfil your university attachment with supervisor sign-off and weekly logs. Professional track: move from classroom skills into paid client work and job readiness.',
    selectionSteps: [
      { title: 'Apply', text: 'Submit your track choice, coursework and availability.' },
      { title: 'Interview', text: 'Meet a lead mentor for a short skills and goals conversation.' },
      { title: 'Onboarding', text: 'Join your squad, set up team tools and meet your mentor.' },
      {
        title: 'Start projects',
        text: 'Deliver real client work and build your Talent Marketplace profile.',
      },
    ],
    benefits: [
      {
        icon: 'laptop',
        title: 'Hands-on experience',
        text: 'Work daily in real code repositories, design files and data pipelines.',
      },
      {
        icon: 'rocket',
        title: 'Real projects',
        text: 'Ship live work for Rwandan startups, NGOs and growing businesses.',
      },
      {
        icon: 'users',
        title: 'Mentorship',
        text: 'Weekly one-to-one feedback and reviews from senior practitioners.',
      },
      {
        icon: 'award',
        title: 'Certificate',
        text: 'A completion certificate and an evaluation letter for your university.',
      },
      {
        icon: 'globe',
        title: 'Your profile on our website with access to paid tasks',
        text: 'Get listed in the Talent Marketplace so employers can invite you to paid tasks.',
      },
      {
        icon: 'briefcase',
        title: 'Job preparation',
        text: 'Practise interviews, polish your CV and present your portfolio to hiring partners.',
      },
    ],
    imageUrl: '/images/stock/internship-mentor.jpg',
    imageAlt: 'A mentor reviewing work on a laptop with two interns',
  },
  about: {
    intro:
      'Up Skills Hub is an IT training centre in Kigali. We train young people in practical digital skills, place them in internships, and connect them with employers through our Talent Marketplace.',
    imageUrl: '/images/stock/training-space.jpg',
    imageAlt: 'A computer training room with rows of desktop workstations',
    mission:
      'To equip young Rwandans with practical digital skills and connect them to real, paid work.',
    vision: 'A Rwanda where every young person with talent can build a digital career.',
    approach: [
      { title: 'Learn', text: 'Short, practical courses taught by working professionals.' },
      {
        title: 'Practise on real projects',
        text: 'Every learner builds real work for real clients.',
      },
      { title: 'Get mentored', text: 'Weekly feedback from mentors who have done the job.' },
      {
        title: 'Get hired',
        text: 'A public profile and paid tasks through the Talent Marketplace.',
      },
    ],
  },
  contact: {
    phone: '+250 788 000 123',
    email: 'info@upskillshub.rw',
    address: 'KG 7 Ave, Kigali Heights, 2nd Floor, Kacyiru, Kigali, Rwanda',
    openingHours: 'Mon – Fri 08:00 – 18:00 · Sat 09:00 – 13:00',
    mapQuery: 'Kigali Heights, KG 7 Ave, Kigali, Rwanda',
    whatsapp: null,
  },
  social: [
    { network: 'linkedin', url: 'https://www.linkedin.com/' },
    { network: 'instagram', url: 'https://www.instagram.com/' },
    { network: 'youtube', url: 'https://www.youtube.com/' },
  ],
};
