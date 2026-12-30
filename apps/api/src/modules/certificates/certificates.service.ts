import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { type Readable } from 'node:stream';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type Certificate as CertificateView,
  type CertificateCandidatesResponse,
  type CertificateDetail,
  CertificateEvent as CertificateEventName,
  type CertificateListQuery,
  type CertificateListResponse,
  type CertificateReasonInput,
  CertificateStatus,
  CERTIFICATES_PAGE_SIZE,
  certificateLabel,
  type EditCertificateInput,
  EnrolmentStatus,
  ErrorCode,
  formatDate,
  type GenerateCertificateInput,
  kigaliToday,
  type PreviewCertificateInput,
} from '@up-skills-hub/shared';
import archiver from 'archiver';
import { Brackets, DataSource, type EntityManager, QueryFailedError } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { MailerService } from '../mailer/mailer.service';
import {
  certificateIssuedEmail,
  certificateRevokedEmail,
  certificateUpdatedEmail,
} from '../mailer/templates';
import { csvCell } from '../registrations/registrations-csv';
import { StorageService } from '../storage/storage.service';
import { Enrolment } from '../trainees/enrolment.entity';
import { TraineeProfile } from '../trainees/trainee-profile.entity';
import { CertificateRendererService } from './certificate-renderer.service';
import { type CertificateChanges, CertificateEvent } from './certificate-event.entity';
import { Certificate } from './certificate.entity';

/** Rows in one CSV export or ZIP download, newest first. */
const EXPORT_LIMIT = 5_000;
const ZIP_LIMIT = 300;

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'This certificate was not found.');
const conflict = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.INVALID_STATUS, message);
const invalid = (message: string, field: string) =>
  // Same shape as schema errors, so the form shows it under the field.
  new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message, [
    { path: [field], message },
  ]);

const ALREADY_VALID =
  'This program already has a valid certificate. Revoke it first to issue a new one.';

function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

const isUniqueViolation = (error: unknown) =>
  error instanceof QueryFailedError && (error.driverError as { code?: string }).code === '23505';

/** "USH-2026-TRA-WD-000504 Web Design.pdf" style names for downloads. */
export function certificateFileName(certificate: Pick<Certificate, 'number' | 'programLabel'>) {
  const program = (certificate.programLabel.split('/').pop() ?? '')
    .trim()
    .replace(/[^\p{L}\p{N} &().-]/gu, '')
    .slice(0, 60);
  return `${certificate.number}${program ? ` ${program}` : ''}.pdf`;
}

/** FR-CRT-19: the printed program label for an enrolment (load program and option). */
export function enrolmentLabel(enrolment: Enrolment): string {
  return certificateLabel({
    programName: enrolment.program?.name ?? '',
    category: enrolment.program?.category ?? 'SOFTWARE_DEVELOPMENT',
    optionLabel: enrolment.programOption?.label ?? null,
    track: enrolment.internshipTrack,
  });
}

/** Runs inside the issuing transaction, e.g. to mark the request issued (FR-CRT-14). */
export type IssueHook = (manager: EntityManager, certificateId: string) => Promise<void>;

type EnrolmentFacts = {
  enrolment: Enrolment;
  profile: TraineeProfile;
  programLabel: string;
};

/** Each version's clean PDF; kept for history and for a restore. */
const versionPdfKey = (id: string, version: number) => `certificates/${id}/v${version}.pdf`;
/** A clean copy printed when a revoked certificate is restored. */
const restoredPdfKey = (id: string, version: number) =>
  `certificates/${id}/v${version}-restored.pdf`;
/** The stamped copy served while a certificate is revoked. */
const revokedPdfKey = (id: string, version: number) => `certificates/${id}/v${version}-revoked.pdf`;

/**
 * Certificates of completion: generate, preview, edit, revoke and restore
 * (FR-CRT-18..36). Every issue, edit, revoke and restore is written to the
 * audit log and the certificate's history (NFR-CRT-06), and the holder is
 * emailed (10.2). PDFs are stored privately; downloads return the stored file.
 */
@Injectable()
export class CertificatesService {
  private readonly logger = new Logger(CertificatesService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly renderer: CertificateRendererService,
    private readonly storage: StorageService,
    private readonly mailer: MailerService,
    private readonly audit: AuditService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /* ---------------------------------------------------------------- lists */

  async list(query: CertificateListQuery): Promise<CertificateListResponse> {
    const page = query.page ?? 1;
    const [rows, total] = await this.filtered(query)
      .orderBy('certificate.issueDate', 'DESC')
      .addOrderBy('certificate.createdAt', 'DESC')
      .skip((page - 1) * CERTIFICATES_PAGE_SIZE)
      .take(CERTIFICATES_PAGE_SIZE)
      .getManyAndCount();
    const [allCount, programs] = await Promise.all([
      this.dataSource.getRepository(Certificate).count(),
      this.dataSource
        .createQueryBuilder()
        .select('p.id', 'id')
        .addSelect('p.name', 'name')
        .distinct(true)
        .from('certificates', 'c')
        .innerJoin('programs', 'p', 'p.id = c.program_id')
        .orderBy('p.name')
        .getRawMany<{ id: string; name: string }>(),
    ]);
    return {
      certificates: rows.map((row) => this.view(row)),
      total,
      page,
      pageSize: CERTIFICATES_PAGE_SIZE,
      allCount,
      programs,
    };
  }

  /** FR-CRT-32: the filtered list as CSV. */
  async csv(query: CertificateListQuery): Promise<string> {
    const rows = await this.filtered(query)
      .orderBy('certificate.issueDate', 'DESC')
      .take(EXPORT_LIMIT)
      .getMany();
    const header = [
      'Certificate ID',
      'Recipient',
      'Kind',
      'Program',
      'Start date',
      'End date',
      'Issue date',
      'Issued by',
      'Status',
      'Revoked on',
    ];
    const lines = rows.map((row) => [
      row.number,
      row.recipientName,
      row.traineeProfile?.kind ?? '',
      row.programLabel,
      row.startDate,
      row.endDate,
      row.issueDate,
      row.issuedBy?.name ?? '',
      row.status,
      row.revokedAt ? kigaliToday(row.revokedAt) : '',
    ]);
    return `\uFEFF${[header, ...lines].map((line) => line.map(csvCell).join(',')).join('\r\n')}\r\n`;
  }

  /** FR-CRT-36: the stored PDFs of the filtered list in one ZIP, streamed. */
  async zip(query: CertificateListQuery): Promise<Readable> {
    const rows = await this.filtered(query)
      .orderBy('certificate.issueDate', 'DESC')
      .take(ZIP_LIMIT)
      .getMany();
    const archive = archiver('zip', { zlib: { level: 6 } });
    const used = new Set<string>();
    void (async () => {
      try {
        for (const row of rows) {
          const file = await this.storage.get(await this.servedKey(row));
          if (!file) continue;
          let name = certificateFileName(row);
          for (let n = 2; used.has(name); n += 1)
            name = name.replace(/( \(\d+\))?\.pdf$/, ` (${n}).pdf`);
          used.add(name);
          archive.append(file.body, { name });
          await once(archive, 'entry');
        }
        await archive.finalize();
      } catch (error) {
        this.logger.error(`Certificate ZIP failed: ${String(error)}`);
        archive.abort();
      }
    })();
    return archive;
  }

  /* ------------------------------------------------------------- generate */

  /** FR-CRT-33: people a certificate can be generated for, with their programs. */
  async candidates(q: string): Promise<CertificateCandidatesResponse> {
    const pattern = likePattern(q);
    const profiles = await this.dataSource
      .getRepository(TraineeProfile)
      .createQueryBuilder('profile')
      .where(
        new Brackets((where) =>
          where
            .where('profile.fullName ILIKE :pattern', { pattern })
            .orWhere('profile.memberId ILIKE :pattern', { pattern })
            .orWhere('profile.legacyMemberId ILIKE :pattern', { pattern }),
        ),
      )
      .orderBy('profile.fullName')
      .take(8)
      .getMany();
    if (!profiles.length) return { candidates: [] };
    const enrolments = await this.dataSource.getRepository(Enrolment).find({
      where: profiles.map((profile) => ({ traineeProfileId: profile.id })),
      relations: { program: true, programOption: true },
      order: { createdAt: 'ASC' },
    });
    const valid = new Set(
      (
        await this.dataSource.getRepository(Certificate).find({
          select: { enrolmentId: true },
          where: enrolments.map((enrolment) => ({
            enrolmentId: enrolment.id,
            status: CertificateStatus.VALID,
          })),
        })
      ).map((row) => row.enrolmentId),
    );
    return {
      candidates: profiles.map((profile) => ({
        traineeId: profile.id,
        fullName: profile.fullName,
        memberId: profile.memberId,
        kind: profile.kind,
        enrolments: enrolments
          .filter(
            (enrolment) =>
              enrolment.traineeProfileId === profile.id &&
              enrolment.status !== EnrolmentStatus.WITHDRAWN,
          )
          .map((enrolment) => ({
            enrolmentId: enrolment.id,
            programName: enrolment.program?.name ?? '',
            programLabel: this.labelFor(enrolment),
            startedOn: enrolment.startedOn,
            completedOn: enrolment.completedOn,
            hasValidCertificate: valid.has(enrolment.id),
          })),
      })),
    };
  }

  /** The live preview: the same page the PDF is printed from. */
  async preview(input: PreviewCertificateInput): Promise<string> {
    let number = 'USH-0000-TRA-XX-0000';
    let revoked = false;
    if (input.certificateId) {
      const certificate = await this.dataSource
        .getRepository(Certificate)
        .findOneBy({ id: input.certificateId });
      if (!certificate) throw notFound();
      number = certificate.number;
      revoked = certificate.status === CertificateStatus.REVOKED;
    } else if (input.enrolmentId) {
      number = (await this.facts(input.enrolmentId)).profile.memberId;
    }
    return this.renderer.html({
      number,
      recipientName: input.recipientName ?? '',
      programLabel: input.programLabel ?? '',
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
      issueDate: input.issueDate ?? kigaliToday(),
      revoked,
    });
  }

  async generate(
    input: GenerateCertificateInput,
    actorId: string,
    within?: IssueHook,
  ): Promise<CertificateView> {
    const { enrolment, profile } = await this.facts(input.enrolmentId);
    if (await this.hasValid(this.dataSource.manager, enrolment.id)) throw conflict(ALREADY_VALID);

    const id = randomUUID();
    const pdfKey = versionPdfKey(id, 1);
    const pdf = await this.renderPdf({
      number: profile.memberId,
      recipientName: input.recipientName,
      programLabel: input.programLabel,
      startDate: input.startDate,
      endDate: input.endDate,
      issueDate: input.issueDate,
    });
    await this.storage.put(pdfKey, pdf, 'application/pdf');

    try {
      await this.dataSource.transaction(async (manager) => {
        await manager
          .getRepository(Enrolment)
          .createQueryBuilder('enrolment')
          .setLock('pessimistic_write')
          .where('enrolment.id = :id', { id: enrolment.id })
          .getOne();
        if (await this.hasValid(manager, enrolment.id)) throw conflict(ALREADY_VALID);
        await manager.getRepository(Certificate).insert({
          id,
          number: profile.memberId,
          traineeProfileId: profile.id,
          enrolmentId: enrolment.id,
          programId: enrolment.programId,
          recipientName: input.recipientName,
          programLabel: input.programLabel,
          startDate: input.startDate,
          endDate: input.endDate,
          issueDate: input.issueDate,
          status: CertificateStatus.VALID,
          version: 1,
          pdfKey,
          issuedById: actorId,
        });
        await manager.getRepository(CertificateEvent).insert({
          certificateId: id,
          event: CertificateEventName.ISSUED,
          version: 1,
          pdfKey,
          changes: {},
          reason: null,
          actorId,
        });
        await this.audit.record(
          {
            actorId,
            action: 'certificate.issue',
            entity: 'certificate',
            entityId: id,
            metadata: {
              number: profile.memberId,
              traineeId: profile.id,
              program: input.programLabel,
            },
          },
          manager,
        );
        await within?.(manager, id);
      });
    } catch (error) {
      await this.storage.delete(pdfKey).catch(() => undefined);
      if (isUniqueViolation(error)) throw conflict(ALREADY_VALID);
      throw error;
    }

    const certificate = await this.load(id);
    await this.notify(certificate, (name) =>
      certificateIssuedEmail({
        fullName: name,
        number: certificate.number,
        programLabel: certificate.programLabel,
        issueDate: formatDate(certificate.issueDate),
        dashboardUrl: this.dashboardUrl(),
        verifyUrl: this.renderer.verifyUrl(certificate.number),
      }),
    );
    return this.view(certificate);
  }

  /* ------------------------------------------------------------- one item */

  async detail(id: string): Promise<CertificateDetail> {
    const certificate = await this.load(id);
    const events = await this.dataSource.getRepository(CertificateEvent).find({
      where: { certificateId: id },
      relations: { actor: true },
      order: { createdAt: 'DESC' },
    });
    return {
      certificate: this.view(certificate),
      history: events.map((event) => ({
        id: event.id,
        event: event.event,
        version: event.version,
        at: event.createdAt.toISOString(),
        by: event.actor ? { id: event.actor.id, name: event.actor.name ?? '' } : null,
        reason: event.reason,
        changes: event.changes,
      })),
    };
  }

  /** FR-CRT-34: same number, new PDF version; the old one stays in history. */
  async edit(id: string, input: EditCertificateInput, actorId: string): Promise<CertificateView> {
    const current = await this.load(id);
    const changes: CertificateChanges = {};
    for (const field of ['recipientName', 'programLabel', 'startDate', 'endDate'] as const) {
      if (current[field] !== input[field])
        changes[field] = { from: current[field], to: input[field] };
    }
    if (!Object.keys(changes).length) {
      throw invalid('Change at least one field before saving.', 'recipientName');
    }

    const version = current.version + 1;
    const versionKey = versionPdfKey(id, version);
    const fields = {
      number: current.number,
      recipientName: input.recipientName,
      programLabel: input.programLabel,
      startDate: input.startDate,
      endDate: input.endDate,
      issueDate: current.issueDate,
    };
    await this.storage.put(versionKey, await this.renderPdf(fields), 'application/pdf');
    // Edited while revoked: the version is kept clean for a restore, and the
    // file served from now on carries the stamp.
    const revoked = current.status === CertificateStatus.REVOKED;
    const pdfKey = revoked ? revokedPdfKey(id, version) : versionKey;
    if (revoked) {
      try {
        await this.storage.put(
          pdfKey,
          await this.renderPdf({ ...fields, revoked: true }),
          'application/pdf',
        );
      } catch (error) {
        await this.storage.delete(versionKey).catch(() => undefined);
        throw error;
      }
    }

    try {
      await this.dataSource.transaction(async (manager) => {
        const locked = await this.lock(manager, id);
        if (locked.version !== current.version) {
          throw conflict('Someone else just changed this certificate. Reload and try again.');
        }
        await manager.getRepository(Certificate).update(id, {
          recipientName: input.recipientName,
          programLabel: input.programLabel,
          startDate: input.startDate,
          endDate: input.endDate,
          version,
          pdfKey,
        });
        await manager.getRepository(CertificateEvent).insert({
          certificateId: id,
          event: CertificateEventName.EDITED,
          version,
          pdfKey: versionKey,
          changes,
          reason: input.reason,
          actorId,
        });
        await this.audit.record(
          {
            actorId,
            action: 'certificate.edit',
            entity: 'certificate',
            entityId: id,
            metadata: { number: current.number, changes, reason: input.reason },
          },
          manager,
        );
      });
    } catch (error) {
      await this.storage.delete(versionKey).catch(() => undefined);
      if (revoked) await this.storage.delete(pdfKey).catch(() => undefined);
      throw error;
    }

    const certificate = await this.load(id);
    await this.notify(certificate, (name) =>
      certificateUpdatedEmail({
        fullName: name,
        number: certificate.number,
        programLabel: certificate.programLabel,
        restored: false,
        dashboardUrl: this.dashboardUrl(),
      }),
    );
    return this.view(certificate);
  }

  /** FR-CRT-35: verifies as Revoked from now on; never deleted. */
  async revoke(
    id: string,
    input: CertificateReasonInput,
    actorId: string,
  ): Promise<CertificateView> {
    // FR-CRT-30, T10: the file served from now on (admin download, ZIP) carries
    // a REVOKED stamp, so a copy can't circulate as valid. The clean version
    // stays in storage for a restore.
    const current = await this.load(id);
    if (current.status !== CertificateStatus.VALID) {
      throw conflict('This certificate is already revoked.');
    }
    const pdfKey = revokedPdfKey(id, current.version);
    const pdf = await this.renderPdf({
      number: current.number,
      recipientName: current.recipientName,
      programLabel: current.programLabel,
      startDate: current.startDate,
      endDate: current.endDate,
      issueDate: current.issueDate,
      revoked: true,
    });
    await this.storage.put(pdfKey, pdf, 'application/pdf');
    try {
      await this.dataSource.transaction(async (manager) => {
        const certificate = await this.lock(manager, id);
        if (certificate.status !== CertificateStatus.VALID) {
          throw conflict('This certificate is already revoked.');
        }
        if (certificate.version !== current.version) {
          throw conflict('Someone else just changed this certificate. Reload and try again.');
        }
        await manager.getRepository(Certificate).update(id, {
          status: CertificateStatus.REVOKED,
          revokedAt: new Date(),
          revokeReason: input.reason,
          pdfKey,
        });
        await this.event(manager, id, CertificateEventName.REVOKED, input.reason, actorId);
        await this.audit.record(
          {
            actorId,
            action: 'certificate.revoke',
            entity: 'certificate',
            entityId: id,
            metadata: { number: certificate.number, reason: input.reason },
          },
          manager,
        );
      });
    } catch (error) {
      await this.storage.delete(pdfKey).catch(() => undefined);
      throw error;
    }
    const certificate = await this.load(id);
    await this.notify(certificate, (name) =>
      certificateRevokedEmail({
        fullName: name,
        number: certificate.number,
        programLabel: certificate.programLabel,
        reason: input.reason,
      }),
    );
    return this.view(certificate);
  }

  /**
   * FR-CRT-35 undo. The SRD reserves it for an Owner; decided 28 Dec 2026:
   * any admin, with a reason, audited.
   */
  async restore(
    id: string,
    input: CertificateReasonInput,
    actorId: string,
  ): Promise<CertificateView> {
    // A fresh clean copy printed with today's template, so the file matches the
    // preview; the version's original file stays in storage as issued.
    const current = await this.load(id);
    if (current.status !== CertificateStatus.REVOKED) {
      throw conflict('This certificate is not revoked.');
    }
    const pdfKey = restoredPdfKey(id, current.version);
    await this.storage.put(
      pdfKey,
      await this.renderPdf({
        number: current.number,
        recipientName: current.recipientName,
        programLabel: current.programLabel,
        startDate: current.startDate,
        endDate: current.endDate,
        issueDate: current.issueDate,
      }),
      'application/pdf',
    );
    try {
      await this.dataSource.transaction(async (manager) => {
        const certificate = await this.lock(manager, id);
        if (certificate.status !== CertificateStatus.REVOKED) {
          throw conflict('This certificate is not revoked.');
        }
        if (certificate.version !== current.version) {
          throw conflict('Someone else just changed this certificate. Reload and try again.');
        }
        if (await this.hasValid(manager, certificate.enrolmentId)) {
          throw conflict(
            'A newer certificate for this program is valid. Revoke it before restoring this one.',
          );
        }
        await manager.getRepository(Certificate).update(id, {
          status: CertificateStatus.VALID,
          revokedAt: null,
          revokeReason: null,
          pdfKey,
        });
        await this.event(manager, id, CertificateEventName.RESTORED, input.reason, actorId);
        await this.audit.record(
          {
            actorId,
            action: 'certificate.restore',
            entity: 'certificate',
            entityId: id,
            metadata: { number: certificate.number, reason: input.reason },
          },
          manager,
        );
      });
    } catch (error) {
      await this.storage.delete(pdfKey).catch(() => undefined);
      if (isUniqueViolation(error)) {
        throw conflict(
          'A newer certificate for this program is valid. Revoke it before restoring this one.',
        );
      }
      throw error;
    }
    const certificate = await this.load(id);
    await this.notify(certificate, (name) =>
      certificateUpdatedEmail({
        fullName: name,
        number: certificate.number,
        programLabel: certificate.programLabel,
        restored: true,
        dashboardUrl: this.dashboardUrl(),
      }),
    );
    return this.view(certificate);
  }

  /** FR-CRT-36: the stored PDF, never regenerated on download (FR-CRT-21). */
  async pdf(id: string): Promise<{ body: Readable; size?: number; name: string } | null> {
    const certificate = await this.dataSource.getRepository(Certificate).findOneBy({ id });
    if (!certificate) return null;
    const file = await this.storage.get(await this.servedKey(certificate));
    return file
      ? { body: file.body, size: file.size, name: certificateFileName(certificate) }
      : null;
  }

  /* -------------------------------------------------------------- helpers */

  /**
   * The file to serve. A certificate revoked before stamped copies existed
   * (28 Dec 2026) gets its stamped copy the first time it is downloaded.
   */
  private async servedKey(row: Certificate): Promise<string> {
    if (row.status !== CertificateStatus.REVOKED || row.pdfKey.endsWith('-revoked.pdf')) {
      return row.pdfKey;
    }
    const pdfKey = revokedPdfKey(row.id, row.version);
    const pdf = await this.renderPdf({
      number: row.number,
      recipientName: row.recipientName,
      programLabel: row.programLabel,
      startDate: row.startDate,
      endDate: row.endDate,
      issueDate: row.issueDate,
      revoked: true,
    });
    await this.storage.put(pdfKey, pdf, 'application/pdf');
    await this.dataSource
      .getRepository(Certificate)
      .update({ id: row.id, status: CertificateStatus.REVOKED, version: row.version }, { pdfKey });
    return pdfKey;
  }

  private filtered(query: CertificateListQuery) {
    const builder = this.dataSource
      .getRepository(Certificate)
      .createQueryBuilder('certificate')
      .innerJoinAndSelect('certificate.traineeProfile', 'profile')
      .leftJoinAndSelect('certificate.issuedBy', 'issuer');
    if (query.program)
      builder.andWhere('certificate.programId = :program', { program: query.program });
    if (query.kind) builder.andWhere('profile.kind = :kind', { kind: query.kind });
    if (query.status) builder.andWhere('certificate.status = :status', { status: query.status });
    if (query.from) builder.andWhere('certificate.issueDate >= :from', { from: query.from });
    if (query.to) builder.andWhere('certificate.issueDate <= :to', { to: query.to });
    if (query.q) {
      const pattern = likePattern(query.q);
      builder.andWhere(
        new Brackets((where) =>
          where
            .where('certificate.number ILIKE :pattern', { pattern })
            .orWhere('certificate.recipientName ILIKE :pattern', { pattern })
            .orWhere('profile.fullName ILIKE :pattern', { pattern })
            .orWhere('profile.legacyMemberId ILIKE :pattern', { pattern }),
        ),
      );
    }
    return builder;
  }

  private async facts(enrolmentId: string): Promise<EnrolmentFacts> {
    const enrolment = await this.dataSource.getRepository(Enrolment).findOne({
      where: { id: enrolmentId },
      relations: { program: true, programOption: true, traineeProfile: true },
    });
    if (!enrolment?.traineeProfile) {
      throw invalid('Choose one of this person’s programs.', 'enrolmentId');
    }
    return {
      enrolment,
      profile: enrolment.traineeProfile,
      programLabel: this.labelFor(enrolment),
    };
  }

  private labelFor(enrolment: Enrolment): string {
    return enrolmentLabel(enrolment);
  }

  private async hasValid(manager: EntityManager, enrolmentId: string): Promise<boolean> {
    return manager
      .getRepository(Certificate)
      .existsBy({ enrolmentId, status: CertificateStatus.VALID });
  }

  private async renderPdf(fields: Parameters<CertificateRendererService['pdf']>[0]) {
    try {
      return await this.renderer.pdf(fields);
    } catch (error) {
      this.logger.error(`Certificate PDF failed: ${String(error)}`);
      throw new ApiException(
        HttpStatus.SERVICE_UNAVAILABLE,
        ErrorCode.PDF_FAILED,
        'The certificate PDF could not be created. Try again in a moment.',
      );
    }
  }

  private async lock(manager: EntityManager, id: string): Promise<Certificate> {
    const certificate = await manager
      .getRepository(Certificate)
      .createQueryBuilder('certificate')
      .setLock('pessimistic_write')
      .where('certificate.id = :id', { id })
      .getOne();
    if (!certificate) throw notFound();
    return certificate;
  }

  private event(
    manager: EntityManager,
    certificateId: string,
    event: CertificateEventName,
    reason: string,
    actorId: string,
  ) {
    return manager.getRepository(CertificateEvent).insert({
      certificateId,
      event,
      version: null,
      pdfKey: null,
      changes: {},
      reason,
      actorId,
    });
  }

  private async load(id: string): Promise<Certificate> {
    const certificate = await this.dataSource.getRepository(Certificate).findOne({
      where: { id },
      relations: { traineeProfile: { user: true }, issuedBy: true },
    });
    if (!certificate) throw notFound();
    return certificate;
  }

  private view(row: Certificate): CertificateView {
    return {
      id: row.id,
      number: row.number,
      traineeId: row.traineeProfileId,
      kind: row.traineeProfile!.kind,
      recipientName: row.recipientName,
      programId: row.programId,
      programLabel: row.programLabel,
      startDate: row.startDate,
      endDate: row.endDate,
      issueDate: row.issueDate,
      status: row.status,
      issuedBy: row.issuedBy ? { id: row.issuedBy.id, name: row.issuedBy.name ?? '' } : null,
      revokedAt: row.revokedAt?.toISOString() ?? null,
      revokeReason: row.revokeReason,
      version: row.version,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private dashboardUrl(): string {
    return `${this.config.get('WEB_ORIGIN', { infer: true }).replace(/\/$/, '')}/trainee`;
  }

  /** Emails the holder; a failed email never undoes the change (it is logged). */
  private async notify(
    certificate: Certificate,
    build: (name: string) => Parameters<MailerService['send']>[1],
  ): Promise<void> {
    const to = certificate.traineeProfile?.user?.email;
    if (!to) return;
    const name = certificate.traineeProfile?.fullName ?? certificate.recipientName;
    await this.mailer.send(to, build(name)).catch((error: unknown) => {
      this.logger.error(`Certificate email to ${certificate.number} failed: ${String(error)}`);
    });
  }
}
