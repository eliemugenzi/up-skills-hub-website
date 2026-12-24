import { describe, expect, it } from 'vitest';
import { detectImageType, partnerInputSchema, updateServiceSchema } from './index.js';

const bytes = (...values: number[]) => new Uint8Array([...values, ...new Array(12).fill(0)]);

describe('detectImageType (AD13)', () => {
  it('recognises PNG, JPG and WebP by their bytes', () => {
    expect(detectImageType(bytes(0x89, 0x50, 0x4e, 0x47))).toBe('image/png');
    expect(detectImageType(bytes(0xff, 0xd8, 0xff))).toBe('image/jpeg');
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
    expect(detectImageType(webp)).toBe('image/webp');
  });

  it('refuses SVG, PDF and anything else', () => {
    expect(
      detectImageType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">')),
    ).toBeNull();
    expect(detectImageType(bytes(0x25, 0x50, 0x44, 0x46, 0x2d))).toBeNull();
  });
});

describe('updateServiceSchema', () => {
  const valid = {
    name: ' IT Support ',
    icon: 'wrench',
    summary: 'Networks.',
    description: 'We fix things.',
    benefits: ['Fast', '', ' On site '],
  };

  it('trims text and drops empty benefits', () => {
    expect(updateServiceSchema.parse(valid)).toMatchObject({
      name: 'IT Support',
      benefits: ['Fast', 'On site'],
    });
  });

  it('needs one benefit, at most six, and a known icon', () => {
    expect(updateServiceSchema.safeParse({ ...valid, benefits: ['', ' '] }).success).toBe(false);
    expect(updateServiceSchema.safeParse({ ...valid, benefits: Array(7).fill('x') }).success).toBe(
      false,
    );
    expect(updateServiceSchema.safeParse({ ...valid, icon: 'skull' }).success).toBe(false);
  });
});

describe('partnerInputSchema', () => {
  it('adds https:// to a bare domain and allows no website', () => {
    expect(
      partnerInputSchema.parse({ name: 'Imena', websiteUrl: 'imena.rw', visible: true }).websiteUrl,
    ).toBe('https://imena.rw');
    expect(
      partnerInputSchema.parse({ name: 'Imena', websiteUrl: '', visible: true }).websiteUrl,
    ).toBe('');
  });

  it('refuses other protocols', () => {
    expect(
      partnerInputSchema.safeParse({ name: 'X', websiteUrl: 'javascript:alert(1)', visible: true })
        .success,
    ).toBe(false);
  });
});
