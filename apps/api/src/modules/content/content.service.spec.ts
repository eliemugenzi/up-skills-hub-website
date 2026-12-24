import { checkContentImage, CONTENT_FILE_NAME, startOfKigaliMonth } from './content.service';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const WEBP = Buffer.from('RIFF\0\0\0\0WEBP', 'latin1');

describe('startOfKigaliMonth (AD13 requests this month)', () => {
  it('is midnight on the 1st in Kigali (UTC+2)', () => {
    expect(startOfKigaliMonth(new Date('2026-12-23T10:00:00Z')).toISOString()).toBe(
      '2026-11-30T22:00:00.000Z',
    );
  });

  it('already counts the new month in Kigali before UTC gets there', () => {
    expect(startOfKigaliMonth(new Date('2026-12-31T23:30:00Z')).toISOString()).toBe(
      '2026-12-31T22:00:00.000Z',
    );
  });
});

describe('checkContentImage (AD13 uploads)', () => {
  it('accepts PNG, JPG and WebP by their bytes', () => {
    expect(checkContentImage({ buffer: PNG, size: PNG.length }, 'logo')).toMatchObject({
      contentType: 'image/png',
      extension: 'png',
    });
    expect(checkContentImage({ buffer: JPG, size: JPG.length }, 'logo').extension).toBe('jpg');
    expect(checkContentImage({ buffer: WEBP, size: WEBP.length }, 'logo').extension).toBe('webp');
  });

  it('refuses a missing file, SVG and files over 2 MB', () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>');
    expect(() => checkContentImage(undefined, 'logo')).toThrow('Choose an image.');
    expect(() => checkContentImage({ buffer: svg, size: svg.length }, 'logo')).toThrow(
      'Upload a PNG, JPG or WebP image.',
    );
    expect(() => checkContentImage({ buffer: PNG, size: 2 * 1024 * 1024 + 1 }, 'logo')).toThrow(
      'larger than 2 MB',
    );
  });
});

describe('CONTENT_FILE_NAME', () => {
  it('only matches names the API gives uploads', () => {
    expect(CONTENT_FILE_NAME.test('0b6e8f0e-6c1f-4d55-9a3e-2b7f0c9d1e2a.png')).toBe(true);
    expect(CONTENT_FILE_NAME.test('../registrations/x.png')).toBe(false);
    expect(CONTENT_FILE_NAME.test('logo.svg')).toBe(false);
  });
});
