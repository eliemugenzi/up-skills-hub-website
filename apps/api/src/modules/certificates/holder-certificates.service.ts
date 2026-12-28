import { type Readable } from 'node:stream';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type CertificateVerification,
  CertificateStatus,
  ErrorCode,
  isCertificateNumber,
  type MyCertificate,
  type MyCertificateDetail,
  type MyCertificatesResponse,
  normaliseCertificateNumber,
} from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { StorageService } from '../storage/storage.service';
import { TraineeProfile } from '../trainees/trainee-profile.entity';
import { CertificateRendererService } from './certificate-renderer.service';
import { Certificate } from './certificate.entity';
import { certificateFileName } from './certificates.service';

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Certificate not found.');

/**
 * Certificates seen from outside AD15: the public /verify lookup (S7,
 * FR-CRT-38..43) and the holder's own list, details, preview and PDF
 * (T8 and T10, FR-CRT-25..30). A holder only ever reaches certificates on
 * their own trainee profile; anything else is "not found", so IDs of other
 * people's certificates reveal nothing.
 */
@Injectable()
export class HolderCertificatesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly renderer: CertificateRendererService,
    private readonly storage: StorageService,
  ) {}

  /**
   * FR-CRT-39..43: everything issued under a number, newest first, with only
   * name, course, issue date, status and revocation date. A number without
   * certificates (including an ID of someone still training) gives an empty
   * list, which the page shows as "Certificate Not Found".
   */
  async verify(input: string): Promise<CertificateVerification> {
    const number = normaliseCertificateNumber(input);
    if (!isCertificateNumber(number)) return { number, certificates: [] };
    const rows = await this.dataSource.getRepository(Certificate).find({
      where: { number },
      order: { issueDate: 'DESC', createdAt: 'DESC' },
    });
    return {
      number,
      certificates: rows.map((row) => ({
        recipientName: row.recipientName,
        programLabel: row.programLabel,
        issueDate: row.issueDate,
        status: row.status,
        revokedAt: row.revokedAt?.toISOString() ?? null,
      })),
    };
  }

  /** T8 (FR-CRT-25, FR-CRT-26): the holder's certificates, valid and revoked, newest first. */
  async list(userId: string): Promise<MyCertificatesResponse> {
    const profile = await this.profile(userId);
    if (!profile) return { certificates: [] };
    const rows = await this.dataSource.getRepository(Certificate).find({
      where: { traineeProfileId: profile.id },
      order: { issueDate: 'DESC', createdAt: 'DESC' },
    });
    return { certificates: rows.map((row) => this.view(row)) };
  }

  /** T10 (FR-CRT-27): one certificate with its QR code. */
  async detail(userId: string, id: string): Promise<MyCertificateDetail> {
    const row = await this.own(userId, id);
    return { certificate: this.view(row), qrSvg: await this.renderer.qrSvg(row.number) };
  }

  /** The certificate page for the holder's preview: the stored values, as printed. */
  async previewHtml(userId: string, id: string): Promise<string> {
    const row = await this.own(userId, id);
    return this.renderer.html({
      number: row.number,
      recipientName: row.recipientName,
      programLabel: row.programLabel,
      startDate: row.startDate,
      endDate: row.endDate,
      issueDate: row.issueDate,
      revoked: row.status === CertificateStatus.REVOKED,
    });
  }

  /**
   * FR-CRT-26, FR-CRT-30: the stored PDF for download. A revoked
   * certificate can't be downloaded, so it can't circulate as if valid.
   */
  async pdf(userId: string, id: string): Promise<{ body: Readable; size?: number; name: string }> {
    const row = await this.own(userId, id);
    if (row.status === CertificateStatus.REVOKED) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
        'This certificate was revoked, so it can no longer be downloaded.',
      );
    }
    const file = await this.storage.get(row.pdfKey);
    if (!file) throw notFound();
    return { body: file.body, size: file.size, name: certificateFileName(row) };
  }

  private profile(userId: string) {
    return this.dataSource.getRepository(TraineeProfile).findOneBy({ userId });
  }

  private async own(userId: string, id: string): Promise<Certificate> {
    const profile = await this.profile(userId);
    const row = profile
      ? await this.dataSource
          .getRepository(Certificate)
          .findOneBy({ id, traineeProfileId: profile.id })
      : null;
    if (!row) throw notFound();
    return row;
  }

  private view(row: Certificate): MyCertificate {
    return {
      id: row.id,
      number: row.number,
      recipientName: row.recipientName,
      programLabel: row.programLabel,
      startDate: row.startDate,
      endDate: row.endDate,
      issueDate: row.issueDate,
      status: row.status,
      revokedAt: row.revokedAt?.toISOString() ?? null,
      revokeReason: row.revokeReason,
      verifyUrl: this.renderer.verifyUrl(row.number),
      version: row.version,
    };
  }
}
