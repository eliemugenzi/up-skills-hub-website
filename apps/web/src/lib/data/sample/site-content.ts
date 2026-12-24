import type { SiteContent } from '@up-skills-hub/shared';

/*
 * The Internship page's texts (P5, FR-INT-01/02). Not part of AD9 Site
 * content, so they stay here until an admin screen edits them. Everything
 * else the site shows is edited in AD9 and comes from the API.
 */
export const sampleInternship: SiteContent['internship'] = {
  intro: 'Turn classroom knowledge into real-world experience.',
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
};
