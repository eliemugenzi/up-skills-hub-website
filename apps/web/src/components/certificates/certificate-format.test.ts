import { CertificateStatus, type MyCertificate } from '@up-skills-hub/shared';
import { describe, expect, it } from 'vitest';
import { asSentence, linkedInHref, previewHref, programName } from './certificate-format';

const certificate: MyCertificate = {
  id: '3f0f4f3c-6e1b-4a4c-9d7b-2a8f7a1c2b3d',
  number: 'USH-2026-TRA-WD-0004',
  recipientName: 'Aline Uwase',
  programLabel: 'Training Program / Web Design',
  startDate: '2026-09-01',
  endDate: '2026-12-01',
  issueDate: '2026-12-10',
  status: CertificateStatus.VALID,
  revokedAt: null,
  revokeReason: null,
  verifyUrl: 'https://upskillshub.rw/verify/USH-2026-TRA-WD-0004',
  version: 1,
};

describe('certificate helpers (T8, T10)', () => {
  it('shortens the printed label to the program name', () => {
    expect(programName('Training Program / Web Design')).toBe('Web Design');
    expect(programName('Academic Internship / ICT & Technology')).toBe('ICT & Technology');
    expect(programName('Web Design')).toBe('Web Design');
  });

  it("pre-fills LinkedIn's Add certification form (FR-CRT-28)", () => {
    const url = new URL(linkedInHref(certificate));
    expect(url.origin + url.pathname).toBe('https://www.linkedin.com/profile/add');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      startTask: 'CERTIFICATION_NAME',
      name: 'Training Program / Web Design',
      organizationName: 'Up Skills Hub',
      issueYear: '2026',
      issueMonth: '12',
      certId: 'USH-2026-TRA-WD-0004',
      certUrl: 'https://upskillshub.rw/verify/USH-2026-TRA-WD-0004',
    });
  });
});

describe('previewHref', () => {
  it('changes when a certificate is edited or revoked, so a cached preview refreshes', () => {
    const valid = previewHref(certificate);
    expect(previewHref({ ...certificate, version: certificate.version + 1 })).not.toBe(valid);
    expect(previewHref({ ...certificate, status: CertificateStatus.REVOKED })).not.toBe(valid);
  });
});

describe('asSentence', () => {
  it('ends a revoke reason with a full stop only when it has none', () => {
    expect(asSentence('The end date was wrong ')).toBe('The end date was wrong.');
    expect(asSentence('Issued by mistake!')).toBe('Issued by mistake!');
  });
});
