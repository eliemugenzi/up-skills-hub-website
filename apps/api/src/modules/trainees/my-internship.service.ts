import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type AdminInternRecord,
  type Deliverable,
  type DeliverableInput,
  deliverableInputSchema,
  DeliverableReview,
  DeliverableStatus,
  DELIVERABLE_FILE,
  detectMessageAttachmentType,
  EnrolmentStatus,
  ErrorCode,
  INTERNSHIP_DELIVERABLES_MAX,
  type InternshipDetailsInput,
  internshipDetailsSchema,
  type MyInternship,
  type RecordMentorshipFeeInput,
  recordMentorshipFeeSchema,
  type ReviewDeliverableInput,
  reviewDeliverableSchema,
  Role,
  UserStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { MailerService } from '../mailer/mailer.service';
import { deliverableReviewedEmail, deliverableSubmittedEmail } from '../mailer/templates';
import { safeFileName } from '../messages/messages.service';
import { InternshipLevel } from '../programs/program.entity';
import { Registration, RegistrationPayment } from '../registrations/registration.entity';
import { StorageService } from '../storage/storage.service';
import { type UploadedFile } from '../tasks/tasks.service';
import { User } from '../users/user.entity';
import { Enrolment } from './enrolment.entity';
import { EnrolmentFeePayment } from './enrolment-fee-payment.entity';
import { monthStart } from './fee-months';
import { Internship, InternshipDeliverable } from './internship.entity';
import { kigaliToday } from './my-program.service';
import { TraineeProfile } from './trainee-profile.entity';

const notFound = (message: string) =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, message);
const invalid = (message: string, path: string) =>
  new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, 'Check the form.', [
    { path: [path], message },
  ]);
const conflict = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.CONFLICT, message);

/** Levels are admin-edited text, so the education level picks one by position. */
const LEVEL_INDEX: Record<string, number> = { SECONDARY: 0, UNIVERSITY: 1, GRADUATE: 2 };

const fileUrl = (id: string) => `/api/internship/deliverables/${id}/file`;

function deliverableView(row: InternshipDeliverable): Deliverable {
  return {
    id: row.id,
    title: row.title,
    dueOn: row.dueOn,
    status: row.status,
    submission:
      row.fileKey && row.submittedAt
        ? {
            fileName: row.fileName ?? 'file',
            fileSize: row.fileSize ?? 0,
            fileUrl: fileUrl(row.id),
            note: row.note,
            submittedAt: row.submittedAt.toISOString(),
          }
        : null,
    review: row.reviewedAt
      ? { comment: row.reviewComment, reviewedAt: row.reviewedAt.toISOString() }
      : null,
  };
}

/**
 * I2 My internship (FR-INT-01) and its staff side: level, length,
 * agreement, mentor and project per internship; deliverables the intern
 * submits and staff review; the mentorship fee. Emails staff on a
 * submission and the intern on a review.
 */
@Injectable()
export class MyInternshipService {
  private readonly logger = new Logger(MyInternshipService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  // ── Intern ────────────────────────────────────────────────────────────

  async forIntern(userId: string): Promise<MyInternship | null> {
    const profile = await this.profile(userId);
    const enrolment = await this.internshipEnrolment(profile.id);
    if (!enrolment) return null;
    const db = this.dataSource.manager;
    const [record, registration, deliverables, levels] = await Promise.all([
      db.getRepository(Internship).findOneBy({ enrolmentId: enrolment.id }),
      this.registration(profile.id, enrolment),
      this.deliverables(enrolment.id),
      this.levels(),
    ]);
    const level = this.effectiveLevel(record, registration, levels);
    const [payment, registrationFee] = await Promise.all([
      db.getRepository(EnrolmentFeePayment).findOne({
        where: { enrolmentId: enrolment.id },
        order: { paidOn: 'DESC' },
      }),
      registration
        ? db.getRepository(RegistrationPayment).findOneBy({ registrationId: registration.id })
        : null,
    ]);
    const mentor = await this.mentorOf(enrolment.id, db);
    return {
      enrolmentId: enrolment.id,
      status: enrolment.status,
      completedOn: enrolment.completedOn,
      institution: registration?.institution ?? null,
      fieldOfStudy: registration?.fieldOfStudy ?? null,
      educationLevel: registration?.educationLevel ?? null,
      startedOn: enrolment.startedOn,
      durationMonths: record?.durationMonths ?? null,
      stage: enrolment.stage,
      project: record?.projectTitle
        ? { title: record.projectTitle, description: record.projectDescription }
        : null,
      deliverables: deliverables.map(deliverableView),
      mentor: mentor
        ? { name: mentor.name, email: mentor.email, nextMeeting: record?.nextMeeting ?? null }
        : null,
      documents: {
        recommendationLetter: Boolean(registration?.recommendationLetterKey),
        agreementSignedOn: record?.agreementSignedOn ?? null,
      },
      fees: {
        programFee: level ? { amountRwf: level.programFee, paidOn: null } : null,
        mentorshipFee: level
          ? { amountRwf: level.mentorshipFee, paidOn: payment?.paidOn ?? null }
          : null,
        registrationFee: registrationFee
          ? { amountRwf: registrationFee.amount, paidOn: registrationFee.paidOn }
          : null,
      },
    };
  }

  /** The intern uploads work for a deliverable; it replaces an earlier submission. */
  async submit(
    userId: string,
    deliverableId: string,
    file: UploadedFile | undefined,
    note: string | null,
  ): Promise<Deliverable> {
    if (!file) throw invalid('Choose a file to submit.', 'file');
    if (file.size > DELIVERABLE_FILE.maxBytes) throw invalid('Files can be up to 10 MB.', 'file');
    const type = detectMessageAttachmentType(new Uint8Array(file.buffer));
    if (!type) {
      throw invalid(
        'Upload a PDF, image (PNG, JPG, WebP), Word, Excel, PowerPoint or ZIP file.',
        'file',
      );
    }
    const profile = await this.profile(userId);
    const enrolment = await this.internshipEnrolment(profile.id);
    if (!enrolment) throw notFound('Deliverable not found.');
    const repo = this.dataSource.getRepository(InternshipDeliverable);
    const row = await repo.findOneBy({ id: deliverableId, enrolmentId: enrolment.id });
    if (!row) throw notFound('Deliverable not found.');
    if (enrolment.status !== EnrolmentStatus.ACTIVE) {
      throw conflict('This internship has ended; submissions are closed.');
    }
    if (row.status === DeliverableStatus.APPROVED) {
      throw conflict('This deliverable is already approved.');
    }
    const key = `internships/${enrolment.id}/${row.id}/${randomUUID()}`;
    await this.storage.put(key, file.buffer, type);
    Object.assign(row, {
      fileKey: key,
      fileName: safeFileName(file.originalname),
      fileSize: file.size,
      fileType: type,
      note,
      submittedAt: new Date(),
      status: DeliverableStatus.SUBMITTED,
      reviewComment: null,
      reviewedAt: null,
      reviewedBy: null,
    });
    await repo.save(row);
    await this.audit.record({
      actorId: userId,
      action: 'internship.submit',
      entity: 'trainee',
      entityId: profile.id,
      metadata: { deliverable: row.title, file: row.fileName },
    });

    const url = new URL(
      `/admin/trainees/${profile.id}?tab=internship`,
      this.config.get('WEB_ORIGIN', { infer: true }),
    ).toString();
    const admins = await this.dataSource
      .getRepository(User)
      .findBy({ role: Role.ADMIN, status: UserStatus.ACTIVE });
    for (const admin of admins) {
      if (admin.email) {
        await this.trySend(admin.email, deliverableSubmittedEmail(profile, row, url));
      }
    }
    return deliverableView(row);
  }

  /** The file, for the intern who submitted it or any admin. */
  async file(user: { id: string; role: string }, deliverableId: string) {
    const row = await this.dataSource
      .getRepository(InternshipDeliverable)
      .createQueryBuilder('d')
      .innerJoin('d.enrolment', 'e')
      .innerJoin('e.traineeProfile', 'p')
      .where('d.id = :id AND d.file_key IS NOT NULL', { id: deliverableId })
      .andWhere(user.role === Role.ADMIN ? '1 = 1' : 'p.user_id = :userId', { userId: user.id })
      .getOne();
    if (!row?.fileKey) return null;
    const stored = await this.storage.get(row.fileKey);
    return stored
      ? { ...stored, name: row.fileName ?? 'file', contentType: row.fileType ?? stored.contentType }
      : null;
  }

  /** SRD 5.2: the intern's mentor is the active trainer assigned to their internship. */
  private async mentorOf(
    enrolmentId: string,
    db: EntityManager,
  ): Promise<{ id: string; name: string; email: string | null } | null> {
    const [row]: { id: string; name: string | null; email: string | null }[] = await db.query(
      `SELECT u.id, u.name, u.email FROM trainer_assignments ta
         JOIN users u ON u.id = ta.trainer_id
        WHERE ta.enrolment_id = $1 AND u.status = 'ACTIVE'`,
      [enrolmentId],
    );
    return row ? { id: row.id, name: row.name ?? row.email ?? '', email: row.email } : null;
  }

  // ── Admin ─────────────────────────────────────────────────────────────

  async adminRecord(
    traineeId: string,
    enrolmentId: string,
    manager?: EntityManager,
  ): Promise<AdminInternRecord> {
    const db = manager ?? this.dataSource.manager;
    const enrolment = await this.findEnrolment(traineeId, enrolmentId, db);
    // One after another: a transaction's connection runs one query at a time.
    const record = await db.getRepository(Internship).findOneBy({ enrolmentId });
    const registration = await this.registration(traineeId, enrolment, db);
    const levels = await this.levels(db);
    const mentor = await this.mentorOf(enrolmentId, db);
    const deliverables = await this.deliverables(enrolmentId, db);
    const payment = await db.getRepository(EnrolmentFeePayment).findOne({
      where: { enrolmentId },
      order: { paidOn: 'DESC' },
    });
    const level = this.effectiveLevel(record, registration, levels);
    return {
      enrolmentId,
      startedOn: enrolment.startedOn,
      details: {
        levelId: level?.id ?? null,
        durationMonths: record?.durationMonths ?? null,
        agreementSignedOn: record?.agreementSignedOn ?? null,
        nextMeeting: record?.nextMeeting ?? null,
        projectTitle: record?.projectTitle ?? null,
        projectDescription: record?.projectDescription ?? null,
      },
      levels: levels.map(({ id, level: name, programFee, mentorshipFee }) => ({
        id,
        level: name,
        programFee,
        mentorshipFee,
      })),
      mentor: mentor ? { id: mentor.id, name: mentor.name } : null,
      deliverables: deliverables.map(deliverableView),
      mentorshipFee: level
        ? {
            amountRwf: level.mentorshipFee,
            payment: payment
              ? {
                  id: payment.id,
                  amountRwf: payment.amount,
                  method: payment.method,
                  reference: payment.reference,
                  paidOn: payment.paidOn,
                }
              : null,
          }
        : null,
    };
  }

  async saveDetails(
    traineeId: string,
    enrolmentId: string,
    raw: InternshipDetailsInput,
    adminId: string,
  ): Promise<AdminInternRecord> {
    const input = internshipDetailsSchema.parse(raw);
    return this.dataSource.transaction(async (manager) => {
      await this.findEnrolment(traineeId, enrolmentId, manager, true);
      if (
        input.levelId &&
        !(await manager.getRepository(InternshipLevel).existsBy({ id: input.levelId }))
      ) {
        throw invalid('Choose a level from the list.', 'levelId');
      }
      if (input.agreementSignedOn && input.agreementSignedOn > kigaliToday()) {
        throw invalid('The date cannot be in the future.', 'agreementSignedOn');
      }
      if (input.projectDescription && !input.projectTitle) {
        throw invalid('Give the project a title.', 'projectTitle');
      }
      await manager.getRepository(Internship).upsert({ enrolmentId, ...input }, ['enrolmentId']);
      await this.audit.record(
        {
          actorId: adminId,
          action: 'internship.update',
          entity: 'trainee',
          entityId: traineeId,
          metadata: { project: input.projectTitle },
        },
        manager,
      );
      return this.adminRecord(traineeId, enrolmentId, manager);
    });
  }

  async addDeliverable(
    traineeId: string,
    enrolmentId: string,
    raw: DeliverableInput,
    adminId: string,
  ): Promise<AdminInternRecord> {
    const input = deliverableInputSchema.parse(raw);
    return this.dataSource.transaction(async (manager) => {
      await this.findEnrolment(traineeId, enrolmentId, manager, true);
      const repo = manager.getRepository(InternshipDeliverable);
      const count = await repo.countBy({ enrolmentId });
      if (count >= INTERNSHIP_DELIVERABLES_MAX) {
        throw conflict(
          `An internship can have at most ${INTERNSHIP_DELIVERABLES_MAX} deliverables.`,
        );
      }
      await repo.insert({
        enrolmentId,
        title: input.title,
        dueOn: input.dueOn,
        sortOrder: count + 1,
      });
      await this.audit.record(
        {
          actorId: adminId,
          action: 'internship.add_deliverable',
          entity: 'trainee',
          entityId: traineeId,
          metadata: { deliverable: input.title },
        },
        manager,
      );
      return this.adminRecord(traineeId, enrolmentId, manager);
    });
  }

  async updateDeliverable(
    traineeId: string,
    enrolmentId: string,
    deliverableId: string,
    raw: DeliverableInput,
    adminId: string,
  ): Promise<AdminInternRecord> {
    const input = deliverableInputSchema.parse(raw);
    return this.dataSource.transaction(async (manager) => {
      await this.findEnrolment(traineeId, enrolmentId, manager, true);
      const repo = manager.getRepository(InternshipDeliverable);
      const row = await repo.findOneBy({ id: deliverableId, enrolmentId });
      if (!row) throw notFound('Deliverable not found.');
      await repo.update(row.id, { title: input.title, dueOn: input.dueOn });
      await this.audit.record(
        {
          actorId: adminId,
          action: 'internship.update_deliverable',
          entity: 'trainee',
          entityId: traineeId,
          metadata: { deliverable: input.title },
        },
        manager,
      );
      return this.adminRecord(traineeId, enrolmentId, manager);
    });
  }

  /** Removes a deliverable nothing was submitted for. */
  async removeDeliverable(
    traineeId: string,
    enrolmentId: string,
    deliverableId: string,
    adminId: string,
  ): Promise<AdminInternRecord> {
    return this.dataSource.transaction(async (manager) => {
      await this.findEnrolment(traineeId, enrolmentId, manager, true);
      const repo = manager.getRepository(InternshipDeliverable);
      const row = await repo.findOneBy({ id: deliverableId, enrolmentId });
      if (!row) throw notFound('Deliverable not found.');
      if (row.fileKey)
        throw conflict('Work was submitted for this deliverable; it cannot be removed.');
      await repo.delete(row.id);
      await this.audit.record(
        {
          actorId: adminId,
          action: 'internship.remove_deliverable',
          entity: 'trainee',
          entityId: traineeId,
          metadata: { deliverable: row.title },
        },
        manager,
      );
      return this.adminRecord(traineeId, enrolmentId, manager);
    });
  }

  async review(
    traineeId: string,
    enrolmentId: string,
    deliverableId: string,
    raw: ReviewDeliverableInput,
    adminId: string,
  ): Promise<AdminInternRecord> {
    const input = reviewDeliverableSchema.parse(raw);
    const approved = input.decision === DeliverableReview.APPROVED;
    const { record, row, email } = await this.dataSource.transaction(async (manager) => {
      const enrolment = await this.findEnrolment(traineeId, enrolmentId, manager, true);
      const repo = manager.getRepository(InternshipDeliverable);
      const row = await repo.findOneBy({ id: deliverableId, enrolmentId });
      if (!row) throw notFound('Deliverable not found.');
      if (row.status !== DeliverableStatus.SUBMITTED) {
        throw conflict('Only submitted work can be reviewed.');
      }
      await repo.update(row.id, {
        status: approved ? DeliverableStatus.APPROVED : DeliverableStatus.CHANGES_REQUESTED,
        reviewComment: input.comment,
        reviewedAt: new Date(),
        reviewedBy: adminId,
      });
      await this.audit.record(
        {
          actorId: adminId,
          action: 'internship.review',
          entity: 'trainee',
          entityId: traineeId,
          metadata: { deliverable: row.title, decision: input.decision },
        },
        manager,
      );
      const profile = await manager
        .getRepository(TraineeProfile)
        .findOne({ where: { id: enrolment.traineeProfileId }, relations: { user: true } });
      return {
        record: await this.adminRecord(traineeId, enrolmentId, manager),
        row,
        email: profile?.user?.email ? { to: profile.user.email, name: profile.fullName } : null,
      };
    });
    if (email) {
      const url = new URL('/trainee/internship', this.config.get('WEB_ORIGIN', { infer: true }));
      await this.trySend(
        email.to,
        deliverableReviewedEmail(email.name, row, approved, input.comment, url.toString()),
      );
    }
    return record;
  }

  async recordFee(
    traineeId: string,
    enrolmentId: string,
    raw: RecordMentorshipFeeInput,
    adminId: string,
  ): Promise<AdminInternRecord> {
    const input = recordMentorshipFeeSchema.parse(raw);
    return this.dataSource.transaction(async (manager) => {
      const enrolment = await this.findEnrolment(traineeId, enrolmentId, manager, true);
      const repo = manager.getRepository(EnrolmentFeePayment);
      if (await repo.existsBy({ enrolmentId })) {
        throw conflict('The mentorship fee is already recorded.');
      }
      await repo.insert({
        enrolmentId,
        month: monthStart(enrolment.startedOn),
        amount: input.amountRwf,
        method: input.method,
        reference: input.reference,
        paidOn: input.paidOn,
        recordedById: adminId,
      });
      await this.audit.record(
        {
          actorId: adminId,
          action: 'trainee.fee_record',
          entity: 'trainee',
          entityId: traineeId,
          metadata: {
            program: 'Academic Internship',
            amountRwf: input.amountRwf,
            method: input.method,
          },
        },
        manager,
      );
      return this.adminRecord(traineeId, enrolmentId, manager);
    });
  }

  async deleteFee(
    traineeId: string,
    enrolmentId: string,
    paymentId: string,
    adminId: string,
  ): Promise<AdminInternRecord> {
    return this.dataSource.transaction(async (manager) => {
      await this.findEnrolment(traineeId, enrolmentId, manager, true);
      const repo = manager.getRepository(EnrolmentFeePayment);
      const payment = await repo.findOneBy({ id: paymentId, enrolmentId });
      if (!payment) throw notFound('Payment not found.');
      await repo.delete(payment.id);
      await this.audit.record(
        {
          actorId: adminId,
          action: 'trainee.fee_delete',
          entity: 'trainee',
          entityId: traineeId,
          metadata: { program: 'Academic Internship', amountRwf: payment.amount },
        },
        manager,
      );
      return this.adminRecord(traineeId, enrolmentId, manager);
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────

  private async profile(userId: string): Promise<TraineeProfile> {
    const profile = await this.dataSource.getRepository(TraineeProfile).findOneBy({ userId });
    if (!profile) throw notFound('No trainee profile.');
    return profile;
  }

  /** The person's internship enrolment (not withdrawn), if any. */
  private internshipEnrolment(profileId: string) {
    return this.dataSource
      .getRepository(Enrolment)
      .createQueryBuilder('enrolment')
      .innerJoin('enrolment.program', 'program')
      .where('enrolment.traineeProfileId = :profileId', { profileId })
      .andWhere("program.kind = 'INTERNSHIP'")
      .andWhere('enrolment.status <> :withdrawn', { withdrawn: EnrolmentStatus.WITHDRAWN })
      .orderBy('enrolment.createdAt', 'DESC')
      .getOne();
  }

  private async findEnrolment(
    traineeId: string,
    enrolmentId: string,
    db: EntityManager,
    lock = false,
  ): Promise<Enrolment> {
    const query = db
      .getRepository(Enrolment)
      .createQueryBuilder('enrolment')
      .innerJoin('enrolment.program', 'program')
      .where('enrolment.id = :enrolmentId AND enrolment.traineeProfileId = :traineeId', {
        enrolmentId,
        traineeId,
      })
      .andWhere("program.kind = 'INTERNSHIP'");
    if (lock) query.setLock('pessimistic_write', undefined, ['enrolment']);
    const enrolment = await query.getOne();
    if (!enrolment) throw notFound('Internship not found on this account.');
    return enrolment;
  }

  /** The registration the internship came from, else the person's latest internship one. */
  private async registration(
    profileId: string,
    enrolment: Enrolment,
    db: EntityManager = this.dataSource.manager,
  ): Promise<Registration | null> {
    const repo = db.getRepository(Registration);
    if (enrolment.registrationId) {
      const linked = await repo.findOneBy({ id: enrolment.registrationId });
      if (linked) return linked;
    }
    return repo.findOne({
      where: { traineeProfileId: profileId, academicInternship: true },
      order: { createdAt: 'DESC' },
    });
  }

  private levels(db: EntityManager = this.dataSource.manager) {
    return db.getRepository(InternshipLevel).find({ order: { sortOrder: 'ASC' } });
  }

  private effectiveLevel(
    record: Internship | null,
    registration: Registration | null,
    levels: InternshipLevel[],
  ): InternshipLevel | null {
    if (record?.levelId) return levels.find((level) => level.id === record.levelId) ?? null;
    const index = registration?.educationLevel
      ? LEVEL_INDEX[registration.educationLevel]
      : undefined;
    return index === undefined ? null : (levels[index] ?? null);
  }

  private deliverables(enrolmentId: string, db: EntityManager = this.dataSource.manager) {
    return db.getRepository(InternshipDeliverable).find({
      where: { enrolmentId },
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
    });
  }

  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn(`Email "${message.subject}" was not sent; the data is saved.`);
    }
  }
}
