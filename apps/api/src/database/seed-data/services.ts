import type { Service } from '@up-skills-hub/shared';

// AD13: the first content of the services table, put in by the ServicesAndPartners
// migration (copied from the web app's former sample data). Admins edit it from then on;
// do not change this file to change the site.

/** SRD §4.8 initial services. Copy is from the Stitch P7 export (sample). */
export const INITIAL_SERVICES: readonly Service[] = [
  {
    slug: 'training',
    name: 'Training',
    icon: 'graduation-cap',
    summary: 'Practical digital skills bootcamps for individuals and teams.',
    description:
      'We deliver structured digital skills bootcamps for individuals, NGOs and corporate teams across Rwanda. Every programme focuses on practical tools your staff can apply on day one.',
    benefits: [
      'Custom team workshops in Kigali or online',
      'Hands-on curriculum across 9 core tech tracks',
      'Completion certificates and skill assessments',
    ],
    imageUrl: '/images/stock/service-training.jpg',
    sortOrder: 1,
  },
  {
    slug: 'academic-internship',
    name: 'Academic Internship',
    icon: 'award',
    summary: 'Supervised industrial attachments for university IT students.',
    description:
      'We partner with Rwandan universities to host IT students for supervised industrial attachments. Students work on real team projects under senior engineering and design mentors.',
    benefits: [
      'Structured 3 to 6 month mentorship cohorts',
      'Official supervisor evaluations and logbook sign-off',
      'Direct pathway to paid Talent Marketplace tasks',
    ],
    imageUrl: '/images/stock/internship-mentor.jpg',
    sortOrder: 2,
  },
  {
    slug: 'website-app-creation',
    name: 'Website & App Creation',
    icon: 'globe',
    summary: 'Fast, mobile-ready websites, portals and custom apps.',
    description:
      'Our engineering squads design and ship fast, mobile-ready websites, portals and custom applications for local businesses. Every build is mentor-reviewed for security and speed.',
    benefits: [
      'Responsive company websites and e-commerce stores',
      'Custom web dashboards and Android/iOS mobile apps',
      'Local payment integration and post-launch support',
    ],
    imageUrl: '/images/stock/service-website-app.jpg',
    sortOrder: 3,
  },
  {
    slug: 'it-support',
    name: 'IT Support',
    icon: 'wrench',
    summary: 'Onsite and remote support for your office systems.',
    description:
      'Keep your office systems, networks and team devices running smoothly without hiring a full-time IT department. We provide responsive onsite and remote troubleshooting in Kigali.',
    benefits: [
      'Office Wi-Fi, router and workstation setup',
      'Microsoft 365, email and cloud backup management',
      'Security audits and device maintenance plans',
    ],
    imageUrl: '/images/stock/service-it-support.jpg',
    sortOrder: 4,
  },
  {
    slug: 'branding-design',
    name: 'Branding & Design',
    icon: 'pen-tool',
    summary: 'Logos, brand guidelines and marketing collateral.',
    description:
      'Stand out with a clear, memorable visual identity built for digital and print channels. Our designers craft logos, brand guidelines and marketing collateral that earn customer trust.',
    benefits: [
      'Logo suites, typography and brand style guides',
      'Pitch decks, brochures and event banners',
      'Social media templates ready for your team',
    ],
    imageUrl: '/images/stock/service-branding.jpg',
    sortOrder: 5,
  },
  {
    slug: 'digital-marketing',
    name: 'Digital Marketing for Business',
    icon: 'megaphone',
    summary: 'Search and social campaigns that bring measurable leads.',
    description:
      'Reach more customers across Rwanda with search-optimised content and targeted social campaigns. We track measurable leads and conversions so you see real return on spend.',
    benefits: [
      'Local SEO and Google Business Profile optimisation',
      'Social media calendars and paid ad management',
      'Monthly analytics and campaign performance reports',
    ],
    imageUrl: '/images/stock/service-digital-marketing.jpg',
    sortOrder: 6,
  },
];
