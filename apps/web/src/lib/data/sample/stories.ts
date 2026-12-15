import type { SuccessProject, Testimonial } from '@up-skills-hub/shared';

/** Sample testimonials and projects from the Stitch exports. Names are fictitious. */
export const sampleTestimonials: Testimonial[] = [
  {
    id: 't-aline',
    type: 'testimonial',
    name: 'Aline Uwase',
    course: 'Frontend Development',
    currentRole: 'Frontend Developer at a Kigali startup',
    quote:
      'Joining Up Skills Hub completely changed how I learned to code. Instead of just watching tutorials, I built responsive interfaces for real Kigali businesses, got weekly feedback from senior engineers, and earned my first paid project before graduation.',
    photoUrl: null,
    featured: true,
  },
  {
    id: 't-eric',
    type: 'testimonial',
    name: 'Eric Mugisha',
    course: 'Power BI & Data Analysis',
    currentRole: null,
    quote:
      'Within two weeks of completing Power BI & Data Analysis, I delivered a sales reporting dashboard for a local distributor through the Talent Marketplace.',
    photoUrl: null,
    featured: true,
  },
  {
    id: 't-nadine',
    type: 'testimonial',
    name: 'Nadine Iradukunda',
    course: 'Graphic Design',
    currentRole: null,
    quote:
      'The mentorship and live client briefs gave me the confidence to launch my own brand design practice.',
    photoUrl: null,
    featured: true,
  },
  {
    id: 't-jean-claude',
    type: 'testimonial',
    name: 'Jean Claude Nshimiyimana',
    course: 'Cybersecurity & Ethical Hacking',
    currentRole: null,
    quote:
      'Our cybersecurity labs simulated real network incidents. That hands-on practice helped me pass my junior SOC analyst interview in Kigali.',
    photoUrl: null,
    featured: false,
  },
  {
    id: 't-diane',
    type: 'testimonial',
    name: 'Diane Mukamana',
    course: 'Backend Development',
    currentRole: null,
    quote:
      'I joined with zero backend experience. Today I maintain Node.js APIs and PostgreSQL databases for an agritech platform.',
    photoUrl: null,
    featured: false,
  },
  {
    id: 't-claudine',
    type: 'testimonial',
    name: 'Claudine Uwimana',
    course: 'Digital Marketing & SEO with WordPress',
    currentRole: null,
    quote: 'I now manage WordPress sites and SEO campaigns for three local hospitality businesses.',
    photoUrl: null,
    featured: false,
  },
  {
    id: 'i-aline',
    type: 'internship',
    name: 'Aline Uwase',
    course: 'Frontend Engineering Intern · Class of 2026',
    currentRole: null,
    quote:
      'My 4-month frontend internship gave me two live client sites in my portfolio and my first paid freelance task before graduation.',
    photoUrl: null,
    featured: true,
  },
  {
    id: 'i-eric',
    type: 'internship',
    name: 'Eric Mugisha',
    course: 'Data Analytics Intern · Class of 2026',
    currentRole: null,
    quote:
      'Weekly code and dashboard reviews with my mentor helped me land a junior analyst role right after my academic attachment.',
    photoUrl: null,
    featured: true,
  },
  {
    id: 'i-patrick',
    type: 'internship',
    name: 'Patrick Habimana',
    course: 'Mobile Development Intern · Class of 2026',
    currentRole: null,
    quote:
      'Building a Flutter delivery app during my internship showed employers what I could actually ship, not just grades on a transcript.',
    photoUrl: null,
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
