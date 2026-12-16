import type { LeadershipTestimonial, SuccessProject, Testimonial } from '@up-skills-hub/shared';

/**
 * SAMPLE: the CEO's message opening Success Stories. The name and quote are
 * placeholders until Up Skills Hub supplies the real ones (and a photo).
 */
export const sampleLeadershipTestimonial: LeadershipTestimonial = {
  id: 'ceo',
  name: 'Samuel Ndayisenga',
  role: 'Founder & CEO, Up Skills Hub',
  quote:
    'We started Up Skills Hub so that talented young people, in Rwanda and from across the region, could learn by building real things. Every story on this page began with someone who decided to try. We are proud to have walked alongside them.',
  photoUrl: null,
};

/** Sample testimonials and projects from the Stitch exports. Names are fictitious. */
export const sampleTestimonials: Testimonial[] = [
  {
    id: 't-aline',
    type: 'testimonial',
    name: 'Aline Uwase',
    course: 'Frontend Development',
    currentRole: 'Frontend Developer at a Kigali startup',
    quote: 'I built two live client sites and landed my first paid project before graduation.',
    photoUrl: null,
    imageUrl: null,
    cohort: 'Cohort 2026',
    featured: true,
  },
  {
    id: 't-eric',
    type: 'testimonial',
    name: 'Eric Mugisha',
    course: 'Power BI & Data Analysis',
    currentRole: null,
    quote:
      'Two weeks after finishing Power BI, I delivered a sales dashboard on the Talent Marketplace.',
    photoUrl: null,
    imageUrl: null,
    cohort: 'Cohort 2026',
    tag: 'Data & BI',
    featured: true,
  },
  {
    id: 't-nadine',
    type: 'testimonial',
    name: 'Nadine Iradukunda',
    course: 'Graphic Design',
    currentRole: null,
    quote:
      'Mentorship and live client briefs gave me the confidence to launch my own design practice.',
    photoUrl: null,
    imageUrl: null,
    cohort: 'Cohort 2026',
    tag: 'Design & Branding',
    featured: true,
  },
  {
    id: 't-jean-claude',
    type: 'testimonial',
    name: 'Jean Claude Nshimiyimana',
    course: 'Cybersecurity & Ethical Hacking',
    currentRole: null,
    quote: 'Hands-on incident labs helped me pass my junior SOC analyst interview in Kigali.',
    photoUrl: null,
    imageUrl: null,
    tag: 'Cybersecurity',
    featured: false,
  },
  {
    id: 't-diane',
    type: 'testimonial',
    name: 'Diane Mukamana',
    course: 'Backend Development',
    currentRole: null,
    quote:
      'I joined with zero backend skills. Today I build Node.js APIs for an agritech platform.',
    photoUrl: null,
    imageUrl: null,
    tag: 'Backend Track',
    featured: false,
  },
  {
    id: 't-patrick',
    type: 'testimonial',
    name: 'Patrick Habimana',
    course: 'Academic Internship · Software Engineering',
    currentRole: null,
    quote:
      'Shipping a real mobile app during my internship showed employers what I can actually build.',
    photoUrl: null,
    imageUrl: null,
    tag: 'Academic Internship',
    featured: false,
  },
  {
    id: 'i-aline',
    type: 'internship',
    name: 'Aline Uwase',
    course: 'Frontend Engineering Intern · Class of 2026',
    currentRole: null,
    quote:
      'My frontend internship gave me two live client sites in my portfolio and my first paid task.',
    photoUrl: null,
    imageUrl: null,
    featured: true,
  },
  {
    id: 'i-eric',
    type: 'internship',
    name: 'Eric Mugisha',
    course: 'Data Analytics Intern · Class of 2026',
    currentRole: null,
    quote:
      'Weekly dashboard reviews with my mentor helped me land a junior analyst role right after my attachment.',
    photoUrl: null,
    imageUrl: null,
    featured: true,
  },
  {
    id: 'i-patrick',
    type: 'internship',
    name: 'Patrick Habimana',
    course: 'Mobile Development Intern · Class of 2026',
    currentRole: null,
    quote:
      'Building a Flutter delivery app showed employers what I could ship, not just grades on a transcript.',
    photoUrl: null,
    imageUrl: null,
    featured: false,
  },
];

export const sampleProjects: SuccessProject[] = [
  {
    id: 'p-farmers-market',
    title: 'Kigali Farmers Market app',
    description:
      'A mobile-friendly marketplace that lets farmers list fresh produce and take orders from Kigali restaurants.',
    imageUrl: '/images/stock/project-farmers-market.jpg',
    technologies: ['React', 'Firebase'],
    trainees: [{ name: 'Aline Uwase', profileSlug: null }],
    liveUrl: null,
  },
  {
    id: 'p-invoice-portal',
    title: 'Invoice portal for a payments startup',
    description:
      'A portal for small businesses to create invoices and track mobile money payments.',
    imageUrl: '/images/stock/project-invoice-portal.jpg',
    technologies: ['Node.js', 'PostgreSQL'],
    trainees: [{ name: 'Nadine Iradukunda', profileSlug: null }],
    liveUrl: null,
  },
  {
    id: 'p-eco-tourism',
    title: 'Eco-tourism bookings dashboard',
    description: 'A Power BI dashboard tracking visitor bookings and revenue across eco-lodges.',
    imageUrl: '/images/stock/project-eco-tourism.jpg',
    technologies: ['Power BI', 'SQL'],
    trainees: [{ name: 'Eric Mugisha', profileSlug: null }],
    liveUrl: null,
  },
];
