import { checkRegistrationFiles } from './registration-files';

const file = (bytes: Buffer | string, size?: number) => {
  const buffer = Buffer.from(bytes);
  return { buffer, size: size ?? buffer.length };
};
const PNG = file(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d]));
const JPEG = file(Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
const PDF = file('%PDF-1.7');
const HTML = file('<html>');
const trainee = { academicInternship: false };
const intern = { academicInternship: true };

describe('checkRegistrationFiles (P4 uploads, FR-INT-03)', () => {
  it('accepts a PNG, JPG or PDF payment screenshot, typed by its bytes', () => {
    for (const [proof, type] of [
      [PNG, 'image/png'],
      [JPEG, 'image/jpeg'],
      [PDF, 'application/pdf'],
    ] as const) {
      const { accepted, problems } = checkRegistrationFiles({ paymentProof: proof }, trainee);
      expect(problems).toEqual([]);
      expect(accepted[0]).toMatchObject({ field: 'paymentProof', contentType: type });
    }
  });

  it('refuses a file that only pretends to be an image, or one over 5 MB', () => {
    expect(checkRegistrationFiles({ paymentProof: HTML }, trainee).problems).toEqual([
      { path: ['paymentProof'], message: 'Upload a PNG, JPG or PDF file.' },
    ]);
    const big = file('%PDF-1.7', 5 * 1024 * 1024 + 1);
    expect(checkRegistrationFiles({ paymentProof: big }, trainee).problems).toEqual([
      { path: ['paymentProof'], message: 'The file is larger than 5 MB.' },
    ]);
  });

  it('takes the recommendation letter only as a PDF, and only for interns', () => {
    expect(checkRegistrationFiles({ recommendationLetter: PNG }, intern).problems).toEqual([
      { path: ['recommendationLetter'], message: 'Upload a PDF file.' },
    ]);
    expect(checkRegistrationFiles({ recommendationLetter: PDF }, intern).accepted).toHaveLength(1);
    expect(checkRegistrationFiles({ recommendationLetter: PDF }, trainee)).toEqual({
      accepted: [],
      problems: [],
    });
  });

  it('treats a missing or empty file as no file', () => {
    expect(checkRegistrationFiles({ paymentProof: file('') }, trainee)).toEqual({
      accepted: [],
      problems: [],
    });
    expect(checkRegistrationFiles({}, intern)).toEqual({ accepted: [], problems: [] });
  });
});
