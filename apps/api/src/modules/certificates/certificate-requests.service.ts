import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AdminDecision,
  type AdminDecisionInput,
  adminDecisionSchema,
  type CertificateRequest as CertificateRequestView,
  CertificateRequestAction,
  type CertificateRequestData,
  type CertificateRequestEvent as CertificateRequestEventView,
  type CertificateRequestOption,
  type CertificateRequestQueueItem,
  CertificateRequestStatus,
  CertificateStatus,
  detectMessageAttachmentType,
  EnrolmentStatus,
  ErrorCode,
  kigaliToday,
  MemberKind,
  type MyCertificateRequestsResponse,
  OPEN_CERTIFICATE_REQUEST_STATUSES,
  REQUEST_DOCUMENT,
  REQUEST_DOCUMENT_KINDS,
  RequestDocumentKind,
  Role,
  TrainerDecision,
  type TrainerDecisionInput,
  trainerDecisionSchema,
  type TrainerQueueResponse,
  UserStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager, In, IsNull, Not, QueryFailedError } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { MailerService } from '../mailer/mailer.service';
import {
  certificateRequestReadyEmail,
  certificateRequestReceivedEmail,
  certificateRequestReturnedEmail,
  certificateRequestToReviewEmail,
  certificateRequestTrainerApprovedEmail,
} from '../mailer/templates';
import { safeFileName } from '../messages/messages.service';
import { StorageService } from '../storage/storage.service';
import { type UploadedFile } from '../tasks/tasks.service';
import { Enrolment } from '../trainees/enrolment.entity';
import { TraineeProfile } from '../trainees/trainee-profile.entity';
import { User } from '../users/user.entity';
import { type CertificateChanges } from './certificate-event.entity';
import { CertificateRequestEvent } from './certificate-request-event.entity';
import {
  CertificateRequest,
  type StoredRequestDocument,
  type StoredRequestDocuments,
} from './certificate-request.entity';
import { Certificate } from './certificate.entity';
import { CertificatesService, enrolmentLabel } from './certificates.service';

export type RequestFiles = Partial<Record<RequestDocumentKind, UploadedFile>>;

/** URL segment for each document kind: /certificate-requests/:id/documents/final-report. */
export const DOCUMENT_SEGMENTS: Record<RequestDocumentKind, string> = {
  FINAL_REPORT: 'final-report',
  LOGBOOK: 'logbook',
};

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'This request was not found.');
const conflict = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.INVALID_STATUS, message);
const invalid = (message: string, field: string) =>
  new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message, [
    { path: [field], message },
  ]);

const OPEN = [...OPEN_CERTIFICATE_REQUEST_STATUSES];
const REVIEW_ACTIONS = [
  CertificateRequestAction.TRAINER_APPROVED,
  CertificateRequestAction.CHANGES_REQUESTED,
  CertificateRequestAction.REJECTED,
];
const ALREADY_OPEN = 'You already have an open request for this program.';
const isUniqueViolation = (error: unknown) =>
  error instanceof QueryFailedError && (error.driverError as { code?: string }).code === '23505';

type Viewer = 'HOLDER' | 'STAFF';
type ActiveTrainer = { id: string; name: string; email: string | null };

/**
 * Certificate requests (FR-CRT-01..17): the trainee or intern submits, edits
 * or cancels; their trainer approves for the admin, asks for changes or
 * rejects; the admin issues, asks for changes or rejects. The reviewing
 * trainer is the enrolment's current active trainer, so a request follows
 * reassignment and goes to the admin queue when there is none (FR-CRT-15,
 * FR-CRT-47, FR-CRT-48). Every step is in the request's history and the
 * audit log, and emailed as in 10.2.
 */
@Injectable()
export class CertificateRequestsService {
  private readonly logger = new Logger(CertificateRequestsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly certificates: CertificatesService,
    private readonly storage: StorageService,
    private readonly mailer: MailerService,
    private readonly audit: AuditService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /* ------------------------------------------------------------ holder */

  /** T8 Requests tab and T9: the person's requests and the programs they can request. */
  async mine(userId: string): Promise<MyCertificateRequestsResponse> {
    const profile = await this.profileOf(userId);
    const rows = await this.requests()
      .where('request.trainee_profile_id = :id', { id: profile.id })
      .orderBy('request.created_at', 'DESC')
      .getMany();
    const views = await this.views(rows, 'HOLDER');
    return {
      memberId: profile.memberId,
      kind: profile.kind,
      fullName: profile.fullName,
      requests: views,
      options: await this.options(profile.id),
    };
  }

  async mineOne(userId: string, id: string): Promise<CertificateRequestView> {
    const request = await this.own(userId, id);
    return (await this.views([request], 'HOLDER'))[0]!;
  }

  /** FR-CRT-01..09: one open request per program, once staff marked it completed. */
  async submit(
    userId: string,
    input: CertificateRequestData,
    files: RequestFiles,
  ): Promise<CertificateRequestView> {
    const profile = await this.profileOf(userId);
    const enrolment = await this.eligibleEnrolment(profile, input.enrolmentId);
    this.checkDates(input);
    const documents = this.checkFiles(profile.kind, files, {});

    const id = randomUUID();
    const stored = await this.store(id, documents);
    const now = new Date();
    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.getRepository(CertificateRequest).insert({
          id,
          traineeProfileId: profile.id,
          enrolmentId: enrolment.id,
          programId: enrolment.programId,
          status: CertificateRequestStatus.PENDING_REVIEW,
          recipientName: input.recipientName,
          programLabel: enrolmentLabel(enrolment),
          startDate: input.startDate,
          endDate: input.endDate,
          projectName: input.projectName,
          projectDescription: input.projectDescription,
          accomplishments: input.accomplishments,
          projectLink: input.projectLink,
          liveLink: input.liveLink,
          documents: stored,
          submittedAt: now,
          statusChangedAt: now,
        });
        await this.event(manager, id, CertificateRequestAction.SUBMITTED, userId, 'HOLDER');
        await this.audit.record(
          {
            actorId: userId,
            action: 'certificate_request.submit',
            entity: 'certificate_request',
            entityId: id,
            metadata: { program: enrolmentLabel(enrolment) },
          },
          manager,
        );
      });
    } catch (error) {
      await this.discard(stored);
      if (isUniqueViolation(error)) throw conflict(ALREADY_OPEN);
      throw error;
    }

    const request = await this.load(id);
    await this.send(
      profile.user?.email,
      certificateRequestReceivedEmail({
        fullName: profile.fullName,
        programLabel: request.programLabel,
        url: this.holderUrl(id),
      }),
    );
    await this.notifyReviewer(request, profile, false);
    return (await this.views([request], 'HOLDER'))[0]!;
  }

  /**
   * FR-CRT-08, FR-CRT-10: edit while Pending Review, or update after changes
   * were requested, which sends it back to Pending Review.
   */
  async update(
    userId: string,
    id: string,
    input: CertificateRequestData,
    files: RequestFiles,
  ): Promise<CertificateRequestView> {
    const profile = await this.profileOf(userId);
    const current = await this.own(userId, id);
    if (input.enrolmentId !== current.enrolmentId) {
      throw invalid(
        'The program can’t be changed. Cancel this request and send a new one.',
        'enrolmentId',
      );
    }
    this.checkDates(input);
    const documents = this.checkFiles(profile.kind, files, current.documents);
    const stored = await this.store(id, documents);
    let replaced: StoredRequestDocument[] = [];
    let resubmitted = false;

    try {
      await this.dataSource.transaction(async (manager) => {
        const request = await this.lock(manager, id);
        if (
          request.status !== CertificateRequestStatus.PENDING_REVIEW &&
          request.status !== CertificateRequestStatus.CHANGES_REQUESTED
        ) {
          throw conflict('This request can no longer be edited.');
        }
        resubmitted = request.status === CertificateRequestStatus.CHANGES_REQUESTED;
        replaced = REQUEST_DOCUMENT_KINDS.flatMap((kind) =>
          stored[kind] && request.documents[kind] ? [request.documents[kind]] : [],
        );
        const now = new Date();
        await manager.getRepository(CertificateRequest).update(id, {
          recipientName: input.recipientName,
          startDate: input.startDate,
          endDate: input.endDate,
          projectName: input.projectName,
          projectDescription: input.projectDescription,
          accomplishments: input.accomplishments,
          projectLink: input.projectLink,
          liveLink: input.liveLink,
          documents: { ...request.documents, ...stored },
          ...(resubmitted
            ? {
                status: CertificateRequestStatus.PENDING_REVIEW,
                submittedAt: now,
                statusChangedAt: now,
              }
            : {}),
        });
        await this.event(
          manager,
          id,
          resubmitted ? CertificateRequestAction.RESUBMITTED : CertificateRequestAction.EDITED,
          userId,
          'HOLDER',
        );
        await this.audit.record(
          {
            actorId: userId,
            action: resubmitted ? 'certificate_request.resubmit' : 'certificate_request.edit',
            entity: 'certificate_request',
            entityId: id,
          },
          manager,
        );
      });
    } catch (error) {
      await this.discard(stored);
      throw error;
    }
    await this.discard(Object.fromEntries(replaced.map((doc, i) => [i, doc])));

    const request = await this.load(id);
    if (resubmitted) await this.notifyReviewer(request, profile, true);
    return (await this.views([request], 'HOLDER'))[0]!;
  }

  /** FR-CRT-08: the person can cancel any time before it is issued. */
  async cancel(userId: string, id: string): Promise<CertificateRequestView> {
    await this.own(userId, id);
    await this.dataSource.transaction(async (manager) => {
      const request = await this.lock(manager, id);
      if (!OPEN.includes(request.status)) {
        throw conflict('This request is already closed.');
      }
      await manager.getRepository(CertificateRequest).update(id, {
        status: CertificateRequestStatus.CANCELLED,
        statusChangedAt: new Date(),
      });
      await this.event(manager, id, CertificateRequestAction.CANCELLED, userId, 'HOLDER');
      await this.audit.record(
        {
          actorId: userId,
          action: 'certificate_request.cancel',
          entity: 'certificate_request',
          entityId: id,
        },
        manager,
      );
    });
    return this.mineOne(userId, id);
  }

  /** NFR-CRT-03: documents for the owner, the trainer who reviews or reviewed it, and admins. */
  async document(user: { id: string; role: string }, id: string, kind: RequestDocumentKind) {
    const request = await this.dataSource
      .getRepository(CertificateRequest)
      .findOne({ where: { id }, relations: { traineeProfile: true } });
    if (!request || !(await this.canSee(user, request))) return null;
    const doc = request.documents[kind];
    if (!doc) return null;
    const stored = await this.storage.get(doc.key);
    return stored ? { ...stored, name: doc.name, contentType: doc.type } : null;
  }

  /* ----------------------------------------------------------- trainer */

  /** TR1: Pending Review requests of the trainer's people, oldest first (FR-CRT-11, 17). */
  async trainerQueue(trainerId: string): Promise<TrainerQueueResponse> {
    const rows = await this.requests()
      .innerJoin('trainer_assignments', 'ta', 'ta.enrolment_id = request.enrolment_id')
      .where('ta.trainer_id = :trainerId', { trainerId })
      .andWhere('request.status = :status', { status: CertificateRequestStatus.PENDING_REVIEW })
      .orderBy('request.status_changed_at', 'ASC')
      .getMany();
    const monthStart = `${kigaliToday().slice(0, 7)}-01T00:00:00+02:00`;
    const [counted] = await this.dataSource.manager.query<{ count: string }[]>(
      `SELECT count(*) FROM certificate_request_events
        WHERE actor_id = $1 AND action = ANY($2) AND created_at >= $3`,
      [trainerId, REVIEW_ACTIONS, monthStart],
    );
    const reviewedThisMonth = Number(counted?.count ?? 0);
    return { requests: await this.queueItems(rows), reviewedThisMonth };
  }

  async trainerQueueCount(trainerId: string): Promise<number> {
    return this.requests()
      .innerJoin('trainer_assignments', 'ta', 'ta.enrolment_id = request.enrolment_id')
      .where('ta.trainer_id = :trainerId', { trainerId })
      .andWhere('request.status = :status', { status: CertificateRequestStatus.PENDING_REVIEW })
      .getCount();
  }

  /** FR-CRT-46 Reviewed: the trainer's past decisions, newest first. */
  async trainerReviewed(trainerId: string): Promise<CertificateRequestQueueItem[]> {
    const decisions = await this.dataSource.manager.query<
      { requestId: string; action: CertificateRequestAction; at: Date }[]
    >(
      `SELECT DISTINCT ON (request_id) request_id AS "requestId", action, created_at AS "at"
         FROM certificate_request_events
        WHERE actor_id = $1 AND action = ANY($2)
        ORDER BY request_id, created_at DESC`,
      [trainerId, REVIEW_ACTIONS],
    );
    if (!decisions.length) return [];
    const rows = await this.requests()
      .where('request.id IN (:...ids)', { ids: decisions.map((row) => row.requestId) })
      .getMany();
    const byId = new Map(decisions.map((row) => [row.requestId, row]));
    const items = await this.queueItems(rows);
    return items
      .map((item) => {
        const decision = byId.get(item.id)!;
        return {
          ...item,
          decision: { action: decision.action, at: new Date(decision.at).toISOString() },
        };
      })
      .sort((a, b) => b.decision.at.localeCompare(a.decision.at))
      .slice(0, 200);
  }

  async trainerDetail(trainerId: string, id: string): Promise<CertificateRequestView> {
    const request = await this.load(id);
    if (!(await this.canSee({ id: trainerId, role: Role.TRAINER }, request))) throw notFound();
    return (await this.views([request], 'STAFF'))[0]!;
  }

  /** FR-CRT-12: approve for the admin, ask for changes or reject. */
  async trainerDecide(
    trainerId: string,
    id: string,
    raw: TrainerDecisionInput,
  ): Promise<CertificateRequestView> {
    const input = trainerDecisionSchema.parse(raw);
    const action = {
      [TrainerDecision.APPROVE]: CertificateRequestAction.TRAINER_APPROVED,
      [TrainerDecision.REQUEST_CHANGES]: CertificateRequestAction.CHANGES_REQUESTED,
      [TrainerDecision.REJECT]: CertificateRequestAction.REJECTED,
    }[input.decision];
    await this.dataSource.transaction(async (manager) => {
      const request = await this.lock(manager, id);
      const trainer = await this.trainerOf(request.enrolmentId, manager);
      if (trainer?.id !== trainerId) {
        if (await this.reviewedBefore(trainerId, id, manager)) {
          throw conflict('This request is no longer assigned to you.');
        }
        throw notFound();
      }
      if (request.status !== CertificateRequestStatus.PENDING_REVIEW) {
        throw conflict('This request is no longer waiting for your review.');
      }
      await this.decide(manager, request, action, trainerId, 'TRAINER', input.note);
    });
    return this.afterDecision(id, action, 'STAFF');
  }

  /* ------------------------------------------------------------- admin */

  /**
   * AD15 Approval queue (FR-CRT-13, FR-CRT-15): trainer-approved requests,
   * and Pending Review ones whose program has no active trainer.
   */
  async adminQueue(): Promise<CertificateRequestQueueItem[]> {
    const rows = await this.adminQueueQuery().orderBy('request.status_changed_at', 'ASC').getMany();
    return this.queueItems(rows);
  }

  async adminQueueCount(): Promise<number> {
    return this.adminQueueQuery().getCount();
  }

  async adminDetail(id: string): Promise<CertificateRequestView> {
    return (await this.views([await this.load(id)], 'STAFF'))[0]!;
  }

  /**
   * FR-CRT-14: issue (with corrections to the printed fields, logged), ask for
   * changes, or reject. Admins may act on any open request awaiting review.
   */
  async adminDecide(
    adminId: string,
    id: string,
    raw: AdminDecisionInput,
  ): Promise<CertificateRequestView> {
    const input = adminDecisionSchema.parse(raw);
    const current = await this.load(id);
    const actionable = [
      CertificateRequestStatus.PENDING_REVIEW,
      CertificateRequestStatus.PENDING_APPROVAL,
    ] as CertificateRequestStatus[];
    if (!actionable.includes(current.status)) {
      throw conflict('This request is not waiting for a decision.');
    }

    if (input.decision !== AdminDecision.ISSUE) {
      const action =
        input.decision === AdminDecision.REJECT
          ? CertificateRequestAction.REJECTED
          : CertificateRequestAction.CHANGES_REQUESTED;
      await this.dataSource.transaction(async (manager) => {
        const request = await this.lock(manager, id);
        if (!actionable.includes(request.status)) {
          throw conflict('This request is not waiting for a decision.');
        }
        await this.decide(manager, request, action, adminId, 'ADMIN', input.note);
      });
      return this.afterDecision(id, action, 'STAFF');
    }

    const fields = {
      recipientName: input.recipientName ?? current.recipientName,
      programLabel: input.programLabel ?? current.programLabel,
      startDate: input.startDate ?? current.startDate,
      endDate: input.endDate ?? current.endDate,
    };
    const changes: CertificateChanges = {};
    for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
      if (fields[key] !== current[key]) changes[key] = { from: current[key], to: fields[key] };
    }
    await this.certificates.generate(
      { enrolmentId: current.enrolmentId, ...fields, issueDate: input.issueDate ?? kigaliToday() },
      adminId,
      async (manager, certificateId) => {
        const request = await this.lock(manager, id);
        if (!actionable.includes(request.status)) {
          throw conflict('This request is not waiting for a decision.');
        }
        await manager.getRepository(CertificateRequest).update(id, {
          status: CertificateRequestStatus.ISSUED,
          statusChangedAt: new Date(),
          certificateId,
          ...fields,
        });
        await manager.getRepository(CertificateRequestEvent).insert({
          requestId: id,
          action: CertificateRequestAction.ISSUED,
          actorId: adminId,
          actorRole: 'ADMIN',
          note: input.note || null,
          internal: true,
          changes,
        });
        await this.audit.record(
          {
            actorId: adminId,
            action: 'certificate_request.issue',
            entity: 'certificate_request',
            entityId: id,
            metadata: { certificateId, corrections: Object.keys(changes) },
          },
          manager,
        );
      },
    );
    return this.adminDetail(id);
  }

  /* --------------------------------------------------------- internals */

  private requests() {
    return this.dataSource
      .getRepository(CertificateRequest)
      .createQueryBuilder('request')
      .innerJoinAndSelect('request.traineeProfile', 'profile')
      .leftJoinAndSelect('profile.user', 'user');
  }

  private adminQueueQuery() {
    return this.requests()
      .leftJoin('trainer_assignments', 'ta', 'ta.enrolment_id = request.enrolment_id')
      .leftJoin('users', 'trainer', `trainer.id = ta.trainer_id AND trainer.status = 'ACTIVE'`)
      .where('request.status = :approval', { approval: CertificateRequestStatus.PENDING_APPROVAL })
      .orWhere('(request.status = :review AND trainer.id IS NULL)', {
        review: CertificateRequestStatus.PENDING_REVIEW,
      });
  }

  private async load(id: string): Promise<CertificateRequest> {
    const request = await this.requests().where('request.id = :id', { id }).getOne();
    if (!request) throw notFound();
    return request;
  }

  private async own(userId: string, id: string): Promise<CertificateRequest> {
    const request = await this.requests()
      .where('request.id = :id AND profile.user_id = :userId', { id, userId })
      .getOne();
    if (!request) throw notFound();
    return request;
  }

  private async lock(manager: EntityManager, id: string): Promise<CertificateRequest> {
    const request = await manager
      .getRepository(CertificateRequest)
      .createQueryBuilder('request')
      .setLock('pessimistic_write')
      .where('request.id = :id', { id })
      .getOne();
    if (!request) throw notFound();
    return request;
  }

  private async profileOf(userId: string): Promise<TraineeProfile> {
    const profile = await this.dataSource
      .getRepository(TraineeProfile)
      .findOne({ where: { userId }, relations: { user: true } });
    if (!profile) throw notFound();
    return profile;
  }

  /** Completed enrolments with no valid certificate and no open request (decided 28 Dec 2026). */
  private async options(profileId: string): Promise<CertificateRequestOption[]> {
    const enrolments = await this.dataSource.getRepository(Enrolment).find({
      where: {
        traineeProfileId: profileId,
        completedOn: Not(IsNull()),
        status: Not(EnrolmentStatus.WITHDRAWN),
      },
      relations: { program: true, programOption: true },
      order: { completedOn: 'DESC' },
    });
    if (!enrolments.length) return [];
    const ids = enrolments.map((enrolment) => enrolment.id);
    const [certified, open] = await Promise.all([
      this.dataSource
        .getRepository(Certificate)
        .find({ where: { enrolmentId: In(ids), status: CertificateStatus.VALID } }),
      this.dataSource
        .getRepository(CertificateRequest)
        .find({ where: { enrolmentId: In(ids), status: In(OPEN) } }),
    ]);
    const taken = new Set([...certified, ...open].map((row) => row.enrolmentId));
    return enrolments
      .filter((enrolment) => !taken.has(enrolment.id))
      .map((enrolment) => ({
        enrolmentId: enrolment.id,
        programLabel: enrolmentLabel(enrolment),
        startDate: enrolment.startedOn,
        endDate: enrolment.completedOn,
      }));
  }

  private async eligibleEnrolment(profile: TraineeProfile, enrolmentId: string) {
    const enrolment = await this.dataSource.getRepository(Enrolment).findOne({
      where: { id: enrolmentId, traineeProfileId: profile.id },
      relations: { program: true, programOption: true },
    });
    if (!enrolment || enrolment.status === EnrolmentStatus.WITHDRAWN) {
      throw invalid('Choose one of your programs.', 'enrolmentId');
    }
    if (!enrolment.completedOn) {
      throw conflict(
        'Up Skills Hub hasn’t marked this program completed yet. Ask your trainer or the office.',
      );
    }
    const certified = await this.dataSource
      .getRepository(Certificate)
      .existsBy({ enrolmentId, status: CertificateStatus.VALID });
    if (certified) throw conflict('You already have a certificate for this program.');
    const open = await this.dataSource
      .getRepository(CertificateRequest)
      .existsBy({ enrolmentId, status: In(OPEN) });
    if (open) throw conflict(ALREADY_OPEN);
    return enrolment;
  }

  /** FR-CRT-03: the end date can't be in the future. */
  private checkDates(input: CertificateRequestData) {
    if (input.endDate > kigaliToday()) {
      throw invalid('The end date can’t be in the future.', 'endDate');
    }
  }

  /** FR-CRT-05, NFR-CRT-03: interns send a final report and logbook, PDF or DOCX, 10 MB each. */
  private checkFiles(
    kind: MemberKind,
    files: RequestFiles,
    existing: StoredRequestDocuments,
  ): Partial<Record<RequestDocumentKind, { file: UploadedFile; type: string }>> {
    if (kind !== MemberKind.INTERN) return {};
    const checked: Partial<Record<RequestDocumentKind, { file: UploadedFile; type: string }>> = {};
    for (const docKind of REQUEST_DOCUMENT_KINDS) {
      const field = docKind === RequestDocumentKind.FINAL_REPORT ? 'finalReport' : 'logbook';
      const file = files[docKind];
      if (!file) {
        if (!existing[docKind]) {
          throw invalid(
            docKind === RequestDocumentKind.FINAL_REPORT
              ? 'Upload your final report.'
              : 'Upload your logbook.',
            field,
          );
        }
        continue;
      }
      if (file.size > REQUEST_DOCUMENT.maxBytes) throw invalid('Files can be up to 10 MB.', field);
      const type = detectMessageAttachmentType(new Uint8Array(file.buffer));
      if (!type || !(REQUEST_DOCUMENT.mimeTypes as readonly string[]).includes(type)) {
        throw invalid('Upload a PDF or Word (.docx) file.', field);
      }
      checked[docKind] = { file, type };
    }
    return checked;
  }

  private async store(
    requestId: string,
    documents: Partial<Record<RequestDocumentKind, { file: UploadedFile; type: string }>>,
  ): Promise<StoredRequestDocuments> {
    const stored: StoredRequestDocuments = {};
    try {
      for (const kind of REQUEST_DOCUMENT_KINDS) {
        const doc = documents[kind];
        if (!doc) continue;
        const key = `certificate-requests/${requestId}/${DOCUMENT_SEGMENTS[kind]}-${randomUUID()}`;
        await this.storage.put(key, doc.file.buffer, doc.type);
        stored[kind] = {
          key,
          name: safeFileName(doc.file.originalname),
          size: doc.file.size,
          type: doc.type,
          uploadedAt: new Date().toISOString(),
        };
      }
    } catch (error) {
      await this.discard(stored);
      throw error;
    }
    return stored;
  }

  private async discard(documents: Record<string, StoredRequestDocument | undefined>) {
    for (const doc of Object.values(documents)) {
      if (doc) await this.storage.delete(doc.key).catch(() => undefined);
    }
  }

  private event(
    manager: EntityManager,
    requestId: string,
    action: CertificateRequestAction,
    actorId: string,
    actorRole: 'TRAINER' | 'ADMIN' | 'HOLDER',
    note: string | null = null,
    internal = false,
  ) {
    return manager.getRepository(CertificateRequestEvent).insert({
      requestId,
      action,
      actorId,
      actorRole,
      note,
      internal,
      changes: {},
    });
  }

  /** A review decision: new status, history (the approval note is staff-only) and audit. */
  private async decide(
    manager: EntityManager,
    request: CertificateRequest,
    action: CertificateRequestAction,
    actorId: string,
    role: 'TRAINER' | 'ADMIN',
    note: string,
  ) {
    const status = {
      [CertificateRequestAction.TRAINER_APPROVED]: CertificateRequestStatus.PENDING_APPROVAL,
      [CertificateRequestAction.CHANGES_REQUESTED]: CertificateRequestStatus.CHANGES_REQUESTED,
      [CertificateRequestAction.REJECTED]: CertificateRequestStatus.REJECTED,
    }[action as (typeof REVIEW_ACTIONS)[number]];
    await manager
      .getRepository(CertificateRequest)
      .update(request.id, { status, statusChangedAt: new Date() });
    await this.event(
      manager,
      request.id,
      action,
      actorId,
      role,
      note || null,
      action === CertificateRequestAction.TRAINER_APPROVED,
    );
    await this.audit.record(
      {
        actorId,
        action: `certificate_request.${action.toLowerCase()}`,
        entity: 'certificate_request',
        entityId: request.id,
        metadata: { by: role },
      },
      manager,
    );
  }

  /** Emails after a decision (10.2), then the staff view. */
  private async afterDecision(id: string, action: CertificateRequestAction, viewer: Viewer) {
    const request = await this.load(id);
    const profile = request.traineeProfile!;
    const email = profile.user?.email;
    if (action === CertificateRequestAction.TRAINER_APPROVED) {
      await this.send(
        email,
        certificateRequestTrainerApprovedEmail({
          fullName: profile.fullName,
          programLabel: request.programLabel,
          url: this.holderUrl(id),
        }),
      );
      const trainer = await this.trainerOf(request.enrolmentId);
      await this.sendToAdmins(
        certificateRequestReadyEmail({
          personName: profile.fullName,
          memberId: profile.memberId,
          programLabel: request.programLabel,
          trainerName: trainer?.name ?? 'Their trainer',
          url: this.adminUrl(id),
        }),
      );
    } else {
      const latest = await this.dataSource
        .getRepository(CertificateRequestEvent)
        .findOne({ where: { requestId: id, action }, order: { createdAt: 'DESC' } });
      await this.send(
        email,
        certificateRequestReturnedEmail({
          fullName: profile.fullName,
          programLabel: request.programLabel,
          rejected: action === CertificateRequestAction.REJECTED,
          note: latest?.note ?? '',
          url: this.holderUrl(id),
        }),
      );
    }
    return (await this.views([request], viewer))[0]!;
  }

  /** The trainer, or every admin when the program has no active trainer (FR-CRT-15). */
  private async notifyReviewer(
    request: CertificateRequest,
    profile: TraineeProfile,
    resubmitted: boolean,
  ) {
    const trainer = await this.trainerOf(request.enrolmentId);
    const message = (url: string) =>
      certificateRequestToReviewEmail({
        personName: profile.fullName,
        memberId: profile.memberId,
        programLabel: request.programLabel,
        resubmitted,
        url,
      });
    if (trainer) await this.send(trainer.email, message(this.trainerUrl(request.id)));
    else await this.sendToAdmins(message(this.adminUrl(request.id)));
  }

  /** The enrolment's current active trainer. */
  private async trainerOf(
    enrolmentId: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<ActiveTrainer | null> {
    const [row] = await manager.query<ActiveTrainer[]>(
      `SELECT u.id, coalesce(u.name, '') AS name, u.email
         FROM trainer_assignments ta
         JOIN users u ON u.id = ta.trainer_id AND u.status = $2
        WHERE ta.enrolment_id = $1`,
      [enrolmentId, UserStatus.ACTIVE],
    );
    return row ?? null;
  }

  private async reviewedBefore(
    trainerId: string,
    requestId: string,
    manager: EntityManager = this.dataSource.manager,
  ) {
    return manager.getRepository(CertificateRequestEvent).existsBy({
      requestId,
      actorId: trainerId,
      action: In(REVIEW_ACTIONS),
    });
  }

  private async canSee(user: { id: string; role: string }, request: CertificateRequest) {
    if (user.role === Role.ADMIN) return true;
    if (user.role === Role.TRAINER) {
      const trainer = await this.trainerOf(request.enrolmentId);
      return trainer?.id === user.id || (await this.reviewedBefore(user.id, request.id));
    }
    return request.traineeProfile?.userId === user.id;
  }

  private async views(
    rows: CertificateRequest[],
    viewer: Viewer,
  ): Promise<CertificateRequestView[]> {
    if (!rows.length) return [];
    const ids = rows.map((row) => row.id);
    const events = await this.dataSource.getRepository(CertificateRequestEvent).find({
      where: { requestId: In(ids) },
      relations: { actor: true },
      order: { createdAt: 'ASC' },
    });
    const trainers = await this.trainersFor(rows);
    return rows.map((row) => {
      const own = events.filter((event) => event.requestId === row.id);
      const visible = viewer === 'STAFF' ? own : own.filter((event) => !event.internal);
      const history: CertificateRequestEventView[] = visible.map((event) => ({
        action: event.action,
        actorName: event.actorRole === 'HOLDER' ? null : (event.actor?.name ?? null),
        actorRole: event.actorRole,
        note: event.note,
        internal: event.internal,
        at: event.createdAt.toISOString(),
      }));
      const returned = [...own]
        .reverse()
        .find(
          (event) =>
            event.action === CertificateRequestAction.CHANGES_REQUESTED ||
            event.action === CertificateRequestAction.REJECTED,
        );
      const showNote =
        returned &&
        (row.status === CertificateRequestStatus.CHANGES_REQUESTED ||
          row.status === CertificateRequestStatus.REJECTED);
      const profile = row.traineeProfile!;
      return {
        id: row.id,
        status: row.status,
        enrolmentId: row.enrolmentId,
        memberId: profile.memberId,
        kind: profile.kind,
        fullName: profile.fullName,
        recipientName: row.recipientName,
        programLabel: row.programLabel,
        startDate: row.startDate,
        endDate: row.endDate,
        projectName: row.projectName,
        projectDescription: row.projectDescription,
        accomplishments: row.accomplishments,
        projectLink: row.projectLink,
        liveLink: row.liveLink,
        documents: REQUEST_DOCUMENT_KINDS.flatMap((kind) => {
          const doc = row.documents[kind];
          return doc
            ? [
                {
                  kind,
                  name: doc.name,
                  size: doc.size,
                  type: doc.type,
                  uploadedAt: doc.uploadedAt,
                  url: `/api/certificate-requests/${row.id}/documents/${DOCUMENT_SEGMENTS[kind]}`,
                },
              ]
            : [];
        }),
        submittedAt: row.submittedAt.toISOString(),
        statusChangedAt: row.statusChangedAt.toISOString(),
        reviewNote: showNote
          ? {
              action: returned.action,
              by: returned.actor?.name ?? null,
              note: returned.note,
              at: returned.createdAt.toISOString(),
            }
          : null,
        trainer: viewer === 'STAFF' ? (trainers.get(row.id) ?? null) : null,
        nameChanged:
          row.recipientName.trim().toLowerCase() !== profile.fullName.trim().toLowerCase(),
        certificateId: row.certificateId,
        history,
      };
    });
  }

  /**
   * The trainer to show staff: who approved it once it is past review,
   * otherwise who reviews it now.
   */
  private async trainersFor(rows: CertificateRequest[]) {
    const result = new Map<string, { id: string; name: string }>();
    if (!rows.length) return result;
    const approved = await this.dataSource.manager.query<
      { requestId: string; id: string; name: string }[]
    >(
      `SELECT DISTINCT ON (e.request_id) e.request_id AS "requestId", u.id, coalesce(u.name, '') AS name
         FROM certificate_request_events e JOIN users u ON u.id = e.actor_id
        WHERE e.request_id = ANY($1) AND e.action = $2
        ORDER BY e.request_id, e.created_at DESC`,
      [rows.map((row) => row.id), CertificateRequestAction.TRAINER_APPROVED],
    );
    for (const row of approved) result.set(row.requestId, { id: row.id, name: row.name });
    const current = await this.dataSource.manager.query<
      { enrolmentId: string; id: string; name: string }[]
    >(
      `SELECT ta.enrolment_id AS "enrolmentId", u.id, coalesce(u.name, '') AS name
         FROM trainer_assignments ta JOIN users u ON u.id = ta.trainer_id AND u.status = $2
        WHERE ta.enrolment_id = ANY($1)`,
      [rows.map((row) => row.enrolmentId), UserStatus.ACTIVE],
    );
    const byEnrolment = new Map(current.map((row) => [row.enrolmentId, row]));
    for (const row of rows) {
      if (result.has(row.id)) continue;
      const trainer = byEnrolment.get(row.enrolmentId);
      if (trainer) result.set(row.id, { id: trainer.id, name: trainer.name });
    }
    return result;
  }

  private async queueItems(rows: CertificateRequest[]): Promise<CertificateRequestQueueItem[]> {
    const trainers = await this.trainersFor(rows);
    return rows.map((row) => {
      const profile = row.traineeProfile!;
      return {
        id: row.id,
        status: row.status,
        memberId: profile.memberId,
        kind: profile.kind,
        fullName: profile.fullName,
        recipientName: row.recipientName,
        // Profile photos are private and staff pages show initials (as in TR2 and AD2):
        // never hand out the storage name.
        photoUrl: null,
        programLabel: row.programLabel,
        startDate: row.startDate,
        endDate: row.endDate,
        submittedAt: row.submittedAt.toISOString(),
        statusChangedAt: row.statusChangedAt.toISOString(),
        documentCount: Object.keys(row.documents).length,
        trainer: trainers.get(row.id) ?? null,
        decision: null,
      };
    });
  }

  private web(path: string) {
    return new URL(path, this.config.get('WEB_ORIGIN', { infer: true })).toString();
  }
  private holderUrl(id: string) {
    return this.web(`/trainee/certificates/requests/${id}`);
  }
  private trainerUrl(id: string) {
    return this.web(`/trainer/requests/${id}`);
  }
  private adminUrl(id: string) {
    return this.web(`/admin/certificates?tab=queue&request=${id}`);
  }

  private async sendToAdmins(message: Parameters<MailerService['send']>[1]) {
    const admins = await this.dataSource
      .getRepository(User)
      .findBy({ role: Role.ADMIN, status: UserStatus.ACTIVE });
    for (const admin of admins) await this.send(admin.email, message);
  }

  /** A failed email never undoes the change; it is logged. */
  private async send(to: string | null | undefined, message: Parameters<MailerService['send']>[1]) {
    if (!to) return;
    await this.mailer.send(to, message).catch((error: unknown) => {
      this.logger.error(`Certificate request email failed: ${String(error)}`);
    });
  }
}
