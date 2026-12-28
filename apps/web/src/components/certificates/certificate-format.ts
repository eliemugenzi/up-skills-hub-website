import { type MyCertificate } from '@up-skills-hub/shared';

/** "Training Program / Web Design" → "Web Design": the short name for headings and labels. */
export function programName(label: string): string {
  const parts = label.split(' / ');
  return parts.length > 1 ? parts.slice(1).join(' / ') : label;
}

/** The holder's copy of the certificate page, refreshed whenever it is edited. */
export const previewHref = (certificate: Pick<MyCertificate, 'id' | 'version'>) =>
  `/api/trainee/certificates/${certificate.id}/preview?v=${certificate.version}`;

export const pdfHref = (certificate: Pick<MyCertificate, 'id'>) =>
  `/api/trainee/certificates/${certificate.id}/pdf`;

/**
 * LinkedIn's "Add licence or certification" form, pre-filled (FR-CRT-28):
 * name, issuing organisation, issue month and year, credential ID and URL.
 */
export function linkedInHref(certificate: MyCertificate): string {
  const [year, month] = certificate.issueDate.split('-');
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: certificate.programLabel,
    organizationName: 'Up Skills Hub',
    issueYear: year!,
    issueMonth: String(Number(month)),
    certId: certificate.number,
    certUrl: certificate.verifyUrl,
  });
  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}
