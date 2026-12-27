import { sortSkills } from '../skills/skills.service';
import { slugify } from './trainee-profile.service';

describe('slugify (SRD Q8: public URLs use a name slug)', () => {
  it('lowercases and joins words with hyphens', () => {
    expect(slugify('Aline Uwase')).toBe('aline-uwase');
  });

  it('drops accents and other characters', () => {
    expect(slugify("  Hélène  N'Diaye-Mukamana ")).toBe('helene-n-diaye-mukamana');
  });

  it('never returns an empty slug', () => {
    expect(slugify('???')).toBe('trainee');
  });
});

describe('sortSkills', () => {
  it('orders by the Programs page categories, then by name', () => {
    const sorted = sortSkills([
      { name: 'Canva', category: 'DESIGN_MEDIA' },
      { name: 'react', category: 'SOFTWARE_DEVELOPMENT' },
      { name: 'AWS', category: 'CLOUD_DEVOPS' },
      { name: 'Node.js', category: 'SOFTWARE_DEVELOPMENT' },
    ]);
    expect(sorted.map((skill) => skill.name)).toEqual(['Node.js', 'react', 'AWS', 'Canva']);
  });
});
