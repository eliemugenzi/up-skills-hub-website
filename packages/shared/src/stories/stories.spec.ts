import { describe, expect, it } from 'vitest';
import { leadershipInputSchema, projectInputSchema, storyInputSchema } from './index.js';

const story = {
  type: 'TESTIMONIAL',
  name: 'Grace Uwimana',
  program: 'Frontend Development',
  currentRole: '',
  cohort: '',
  tag: '',
  quote: 'I built my first client site here.',
  featured: false,
  visible: false,
  consent: false,
};

describe('storyInputSchema (AD12)', () => {
  it('saves a hidden story without consent', () => {
    expect(storyInputSchema.safeParse(story).success).toBe(true);
  });

  it('needs consent to publish', () => {
    const result = storyInputSchema.safeParse({ ...story, visible: true });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['consent']);
    expect(storyInputSchema.safeParse({ ...story, visible: true, consent: true }).success).toBe(
      true,
    );
  });

  it('limits the quote to 300 characters', () => {
    expect(storyInputSchema.safeParse({ ...story, quote: 'a'.repeat(301) }).success).toBe(false);
  });
});

describe('projectInputSchema (AD12)', () => {
  const project = {
    title: 'Farmers market app',
    description: 'Orders for local farmers.',
    technologies: ['React', '', 'Node.js'],
    trainees: ['Grace Uwimana'],
    liveUrl: 'market.example.rw',
    visible: true,
  };

  it('drops empty boxes and adds https://', () => {
    const parsed = projectInputSchema.parse(project);
    expect(parsed.technologies).toEqual(['React', 'Node.js']);
    expect(parsed.liveUrl).toBe('https://market.example.rw');
  });

  it('needs at least one trainee', () => {
    expect(projectInputSchema.safeParse({ ...project, trainees: [''] }).success).toBe(false);
  });
});

describe('leadershipInputSchema (AD12)', () => {
  it('may stay empty while hidden but needs every field to be shown', () => {
    const empty = { name: '', role: '', quote: '', visible: false };
    expect(leadershipInputSchema.safeParse(empty).success).toBe(true);
    const shown = leadershipInputSchema.safeParse({ ...empty, visible: true });
    expect(shown.error?.issues.map((issue) => issue.path[0])).toEqual(['name', 'role', 'quote']);
  });
});
