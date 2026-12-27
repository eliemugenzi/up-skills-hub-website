import { describe, expect, it } from 'vitest';
import {
  districtName,
  portfolioProjectFormSchema,
  profileProgress,
  RWANDA_DISTRICTS,
  SKILL_CATEGORIES,
  updateMyProfileSchema,
  updateMySkillsSchema,
  updateSkillSchema,
} from './index.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('profileProgress (FR-TAL-03)', () => {
  const empty = { photoUrl: null, headline: null, bio: null, skillCount: 0, projectCount: 0 };

  it('starts at 0 and cannot be published', () => {
    expect(profileProgress(empty)).toMatchObject({ strength: 0, canPublish: false });
  });

  it('needs a photo, a bio and one skill to go public, whatever else is missing', () => {
    const result = profileProgress({ ...empty, photoUrl: '/p.png', bio: 'Hi', skillCount: 1 });
    expect(result.canPublish).toBe(true);
    expect(result.strength).toBe(40);
    expect(result.checklist.threeSkills).toBe(false);
  });

  it('treats a blank bio as missing', () => {
    expect(
      profileProgress({ ...empty, photoUrl: '/p.png', bio: '   ', skillCount: 4 }).canPublish,
    ).toBe(false);
  });

  it('reaches 100 with every item', () => {
    expect(
      profileProgress({
        photoUrl: '/p.png',
        headline: 'Frontend developer',
        bio: 'Hi',
        skillCount: 3,
        projectCount: 1,
      }).strength,
    ).toBe(100);
  });
});

describe('districts', () => {
  it('lists Rwanda’s 30 districts with unique values', () => {
    expect(RWANDA_DISTRICTS).toHaveLength(30);
    expect(new Set(RWANDA_DISTRICTS.map((d) => d.value)).size).toBe(30);
    expect(districtName('GASABO')).toBe('Gasabo');
    expect(districtName(null)).toBeNull();
  });
});

describe('skill schemas', () => {
  it('uses the 9 training categories', () => {
    expect(SKILL_CATEGORIES).toHaveLength(9);
    expect(SKILL_CATEGORIES).not.toContain('ACADEMIC_INTERNSHIP');
  });

  it('refuses an empty update', () => {
    expect(updateSkillSchema.safeParse({}).success).toBe(false);
    expect(updateSkillSchema.safeParse({ visible: false }).success).toBe(true);
  });

  it('caps a trainee at 10 distinct skills', () => {
    const many = Array.from({ length: 11 }, (_, n) => ({ skillId: id(n), level: 'BEGINNER' }));
    expect(updateMySkillsSchema.safeParse({ skills: many }).success).toBe(false);
    const twice = [
      { skillId: id(1), level: 'BEGINNER' },
      { skillId: id(1), level: 'ADVANCED' },
    ];
    expect(updateMySkillsSchema.safeParse({ skills: twice }).success).toBe(false);
  });
});

describe('profile and project forms', () => {
  it('turns blank texts into null', () => {
    const parsed = updateMyProfileSchema.parse({
      headline: '  ',
      bio: '',
      district: null,
      showPublicly: false,
    });
    expect(parsed).toMatchObject({ headline: null, bio: null });
  });

  it('accepts only web links', () => {
    const base = { title: 'App', description: 'Does things', technologyIds: [], keepImages: [] };
    expect(portfolioProjectFormSchema.safeParse({ ...base, link: '' }).data?.link).toBeNull();
    expect(
      portfolioProjectFormSchema.safeParse({ ...base, link: 'https://example.com' }).success,
    ).toBe(true);
    expect(
      portfolioProjectFormSchema.safeParse({ ...base, link: 'javascript:alert(1)' }).success,
    ).toBe(false);
  });
});
