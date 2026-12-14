import { mapEmbedUrl, telHref } from './contact';

describe('contact helpers', () => {
  it('builds a dialable tel: link', () => {
    expect(telHref('+250 788 000 123')).toBe('tel:+250788000123');
  });

  it('encodes the map query', () => {
    expect(mapEmbedUrl('KG 7 Ave, Kigali')).toBe(
      'https://www.google.com/maps?q=KG%207%20Ave%2C%20Kigali&output=embed',
    );
  });
});
