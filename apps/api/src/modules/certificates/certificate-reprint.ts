import { CertificateStatus } from '@up-skills-hub/shared';
import { type DataSource } from 'typeorm';
import { AuditLog } from '../audit/audit-log.entity';
import { type StorageService } from '../storage/storage.service';
import { type CertificateRendererService } from './certificate-renderer.service';
import { Certificate } from './certificate.entity';

export type ReprintResult = { reprinted: number; failed: { number: string; error: string }[] };

/**
 * Prints every certificate's current PDF again with today's template (decided
 * 28 Dec 2026, after the dates moved onto one line): same number and details,
 * the REVOKED stamp kept on revoked ones. The new file is served from then on;
 * every earlier file stays in storage as it was issued. Each reprint is audited
 * with no actor (a maintenance command, not a person).
 */
export async function reprintCertificates(
  dataSource: DataSource,
  renderer: Pick<CertificateRendererService, 'pdf'>,
  storage: Pick<StorageService, 'put'>,
  { stamp = new Date().toISOString().slice(0, 10).replaceAll('-', ''), log = console.warn } = {},
): Promise<ReprintResult> {
  const rows = await dataSource
    .getRepository(Certificate)
    .find({ order: { issueDate: 'ASC', createdAt: 'ASC' } });
  const result: ReprintResult = { reprinted: 0, failed: [] };
  for (const row of rows) {
    const revoked = row.status === CertificateStatus.REVOKED;
    const pdfKey = `certificates/${row.id}/v${row.version}${revoked ? '-revoked' : ''}-reprint-${stamp}.pdf`;
    try {
      const pdf = await renderer.pdf({
        number: row.number,
        recipientName: row.recipientName,
        programLabel: row.programLabel,
        startDate: row.startDate,
        endDate: row.endDate,
        issueDate: row.issueDate,
        revoked,
      });
      await storage.put(pdfKey, pdf, 'application/pdf');
      await dataSource.transaction(async (manager) => {
        // Only if nobody changed it meanwhile (an edit, revoke or restore makes its own file).
        const updated = await manager
          .getRepository(Certificate)
          .update({ id: row.id, version: row.version, status: row.status }, { pdfKey });
        if (!updated.affected) return;
        const audit = new AuditLog();
        audit.actorId = null;
        audit.action = 'certificate.reprint';
        audit.entity = 'certificate';
        audit.entityId = row.id;
        audit.metadata = { number: row.number, from: row.pdfKey, to: pdfKey };
        await manager.getRepository(AuditLog).save(audit);
        result.reprinted += 1;
      });
    } catch (error) {
      result.failed.push({ number: row.number, error: String(error) });
      log(`Reprint failed for ${row.number}: ${String(error)}`);
    }
  }
  return result;
}
