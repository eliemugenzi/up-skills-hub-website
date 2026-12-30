import { mapEmbedUrl, telHref, whatsappHref } from './contact';

describe('contact helpers', () => {
  it('builds a dialable tel: link', () => {
    expect(telHref('+250 788 000 123')).toBe('tel:+250788000123');
  });

  it('dials the country code even when the number was typed without it', () => {
    expect(telHref('0788 412 900')).toBe('tel:+250788412900');
    expect(telHref('+254 712 345 678')).toBe('tel:+254712345678');
  });

  it('opens WhatsApp on the full international number', () => {
    expect(whatsappHref('0781 796 283')).toBe('https://wa.me/250781796283');
    expect(whatsappHref('+55 11 91234 5678')).toBe('https://wa.me/5511912345678');
  });

  it('encodes the map query', () => {
    expect(mapEmbedUrl('KG 7 Ave, Kigali')).toBe(
      'https://www.google.com/maps?q=KG%207%20Ave%2C%20Kigali&output=embed',
    );
  });
});
