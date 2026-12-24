import { describe, expect, it } from 'vitest';
import {
  contactSectionSchema,
  heroSectionSchema,
  linkedinUrlSchema,
  socialSectionSchema,
  statsSectionSchema,
  updateSiteSectionSchema,
} from './index.js';

const hero = {
  overline: 'IT, Business & AI',
  headline: 'From Practical Skills Training to Real Job Opportunities',
  highlight: 'Real Job Opportunities',
  subtext: 'Hands-on programs in Remera or online.',
  imageAlt: 'Two trainees at a laptop',
};

describe('heroSectionSchema (AD9)', () => {
  it('accepts highlighted words that appear in the headline', () => {
    expect(heroSectionSchema.safeParse(hero).success).toBe(true);
  });

  it('refuses highlighted words that are not in the headline', () => {
    const result = heroSectionSchema.safeParse({ ...hero, highlight: 'real jobs' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['highlight']);
  });
});

describe('statsSectionSchema (AD9)', () => {
  const stat = { icon: 'users', value: '610+', label: 'Trainees', description: '' };

  it('needs exactly four counters', () => {
    expect(statsSectionSchema.safeParse({ achievements: [stat, stat, stat, stat] }).success).toBe(
      true,
    );
    expect(statsSectionSchema.safeParse({ achievements: [stat, stat, stat] }).success).toBe(false);
  });
});

describe('contactSectionSchema (AD9)', () => {
  const contact = {
    address: 'KG 173 Street, Remera',
    area: 'Remera, Kigali',
    email: 'hello@example.rw',
    phone: '+250 781 796 283',
    whatsapp: '',
    openingHours: 'Mon – Fri: 08:00 – 18:00',
    mapQuery: 'KG 173 Street, Kigali',
  };

  it('allows an empty WhatsApp number and checks phone numbers', () => {
    expect(contactSectionSchema.safeParse(contact).success).toBe(true);
    expect(contactSectionSchema.safeParse({ ...contact, phone: 'call us' }).success).toBe(false);
  });
});

describe('socialSectionSchema (AD9)', () => {
  it('adds https:// and refuses other protocols', () => {
    const links = {
      LINKEDIN: 'linkedin.com/company/ush',
      INSTAGRAM: '',
      YOUTUBE: '',
      FACEBOOK: '',
      X: '',
    };
    expect(socialSectionSchema.parse({ links }).links.LINKEDIN).toBe(
      'https://linkedin.com/company/ush',
    );
    expect(
      socialSectionSchema.safeParse({ links: { ...links, X: 'javascript:alert(1)' } }).success,
    ).toBe(false);
  });
});

describe('linkedinUrlSchema (AD9)', () => {
  it('expands in/name and only accepts linkedin.com', () => {
    expect(linkedinUrlSchema.parse('in/grace-uwimana')).toBe(
      'https://www.linkedin.com/in/grace-uwimana',
    );
    expect(linkedinUrlSchema.parse('')).toBe('');
    expect(linkedinUrlSchema.safeParse('https://evil.example/in/x').success).toBe(false);
  });
});

describe('updateSiteSectionSchema (AD9)', () => {
  it('checks the value against its section', () => {
    expect(updateSiteSectionSchema.safeParse({ section: 'HERO', value: hero }).success).toBe(true);
    expect(updateSiteSectionSchema.safeParse({ section: 'CONTACT', value: hero }).success).toBe(
      false,
    );
  });
});
