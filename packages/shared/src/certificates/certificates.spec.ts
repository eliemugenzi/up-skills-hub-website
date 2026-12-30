import { describe, expect, it } from 'vitest';
import {
  certificateLabel,
  certificateNumberFromScan,
  editCertificateSchema,
  generateCertificateSchema,
  isCertificateNumber,
  normaliseCertificateNumber,
} from './index.js';

describe('certificate labels (FR-CRT-19)', () => {
  it('prefixes training, language and internship programs', () => {
    expect(
      certificateLabel({
        programName: 'Web Design',
        category: 'DESIGN_MEDIA',
        optionLabel: null,
        track: null,
      }),
    ).toBe('Training Program / Web Design');
    expect(
      certificateLabel({
        programName: 'English & French B1–B2',
        category: 'LANGUAGES_EXAMS',
        optionLabel: 'English B1',
        track: null,
      }),
    ).toBe('Language Program / English B1');
    expect(
      certificateLabel({
        programName: 'Academic Internship',
        category: 'ACADEMIC_INTERNSHIP',
        optionLabel: null,
        track: 'BM',
      }),
    ).toBe('Academic Internship / Business & Management');
  });
});

describe('certificate forms', () => {
  const base = {
    recipientName: ' Aline Uwase ',
    programLabel: 'Training Program / Web Design',
    startDate: '2026-09-17',
    endDate: '2026-09-20',
  };

  it('trims, and needs the end on or after the start', () => {
    const parsed = generateCertificateSchema.parse({
      ...base,
      enrolmentId: '00000000-0000-4000-8000-000000000001',
      issueDate: '2026-09-27',
    });
    expect(parsed.recipientName).toBe('Aline Uwase');
    const backwards = generateCertificateSchema.safeParse({
      ...base,
      endDate: '2026-09-01',
      enrolmentId: '00000000-0000-4000-8000-000000000001',
      issueDate: '2026-09-27',
    });
    expect(backwards.success).toBe(false);
  });

  it('needs a reason to edit (FR-CRT-34)', () => {
    expect(editCertificateSchema.safeParse({ ...base, reason: ' ' }).success).toBe(false);
    expect(editCertificateSchema.safeParse({ ...base, reason: 'Spelling' }).success).toBe(true);
  });
});

describe('certificate numbers on /verify (FR-CRT-42)', () => {
  it('normalises case, spaces and typographic dashes', () => {
    expect(normaliseCertificateNumber('  ush–2026–tra–wd–0004 ')).toBe('USH-2026-TRA-WD-0004');
    expect(normaliseCertificateNumber('USH-2026 - INT-ICT-0012')).toBe('USH-2026-INT-ICT-0012');
    expect(isCertificateNumber('USH-2026-TRA-WD-0004')).toBe(true);
    expect(isCertificateNumber('USH-2026-TRA-WD-000504')).toBe(true);
    expect(isCertificateNumber('USH-2026-TRA-WD-00504')).toBe(false);
    expect(isCertificateNumber('USH-2026-WD-000004')).toBe(false);
  });

  it('reads a number from a scanned QR link or a bare code', () => {
    expect(certificateNumberFromScan('https://upskillshub.rw/verify/USH-2026-TRA-WD-0004')).toBe(
      'USH-2026-TRA-WD-0004',
    );
    expect(
      certificateNumberFromScan('http://localhost:3000/verify/ush-2026-int-ict-0012?x=1'),
    ).toBe('USH-2026-INT-ICT-0012');
    expect(certificateNumberFromScan('USH-2026-TRA-EN-0001')).toBe('USH-2026-TRA-EN-0001');
    expect(certificateNumberFromScan('https://example.com/menu')).toBeNull();
    expect(certificateNumberFromScan('https://x.rw/verify/%E0%A4%A')).toBeNull();
  });
});
