import { describe, expect, it } from 'vitest';
import { certificateLabel, editCertificateSchema, generateCertificateSchema } from './index.js';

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
