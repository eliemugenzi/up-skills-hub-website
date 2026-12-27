import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type AdminEnrolmentProgress,
  type EnrolmentProgressInput,
  enrolmentProgressSchema,
  EnrolmentStatus,
  ErrorCode,
  type FeeMonth,
  MY_PROGRAM_ANNOUNCEMENTS,
  type MyProgram,
  type MyProgramsResponse,
  type ProgramAnnouncement as ProgramAnnouncementView,
  type RecordFeePaymentInput,
  recordFeePaymentSchema,
  TopicState,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { AuditService } from '../audit/audit.service';
import { ProgramAnnouncement } from '../programs/program-announcement.entity';
import { RegistrationPayment } from '../registrations/registration.entity';
import { SettingsService } from '../settings/settings.service';
import { Enrolment } from './enrolment.entity';
import { EnrolmentFeePayment } from './enrolment-fee-payment.entity';
import { durationInMonths, feeMonths, monthsBetween } from './fee-months';
import { TraineeProfile } from './trainee-profile.entity';

/** Today in Kigali (UTC+2), YYYY-MM-DD. */
export const kigaliToday = (now = new Date()) =>
  new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);

const notFound = (message: string) =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, message);
const invalid = (message: string, path: string) =>
  new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, 'Check the form.', [
    { path: [path], message },
  ]);

const enrolmentName = (enrolment: Enrolment) =>
  enrolment.programOption?.label ?? enrolment.program!.name;

const announcementView = (row: ProgramAnnouncement): ProgramAnnouncementView => ({
  id: row.id,
  title: row.title,
  body: row.body,
  publishedAt: row.createdAt.toISOString(),
});

/**
 * T7 My program (FR-TRN-01) and the admin side of it: per-enrolment start
 * date, schedule and topics; monthly fee records; program announcements.
 * The internship has its own page (I2) and is left out here.
 */
@Injectable()
export class MyProgramService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  // ── Trainee ───────────────────────────────────────────────────────────

  async forTrainee(userId: string, enrolmentId?: string): Promise<MyProgramsResponse> {
    const profile = await this.dataSource.getRepository(TraineeProfile).findOneBy({ userId });
    if (!profile) throw notFound('No trainee profile.');
    const enrolments = await this.enrolments()
      .where('enrolment.traineeProfileId = :id', { id: profile.id })
      .andWhere("program.kind <> 'INTERNSHIP'")
      .andWhere('enrolment.status <> :withdrawn', { withdrawn: EnrolmentStatus.WITHDRAWN })
      .orderBy('enrolment.startedOn', 'ASC')
      .addOrderBy('enrolment.createdAt', 'ASC')
      .getMany();
    const chosen = enrolmentId
      ? enrolments.find((enrolment) => enrolment.id === enrolmentId)
      : enrolments[0];
    if (enrolmentId && !chosen) throw notFound('Program not found.');
    return {
      enrolments: enrolments.map((enrolment) => ({
        enrolmentId: enrolment.id,
        name: enrolmentName(enrolment),
      })),
      program: chosen ? await this.view(chosen) : null,
    };
  }

  private async view(enrolment: Enrolment): Promise<MyProgram> {
    const program = enrolment.program!;
    const [fees, announcements, registrationFee] = await Promise.all([
      this.fees(enrolment),
      enrolment.status === EnrolmentStatus.ACTIVE
        ? this.dataSource.getRepository(ProgramAnnouncement).find({
            where: { programId: program.id },
            order: { createdAt: 'DESC' },
            take: MY_PROGRAM_ANNOUNCEMENTS,
          })
        : [],
      enrolment.registrationId
        ? this.dataSource
            .getRepository(RegistrationPayment)
            .findOneBy({ registrationId: enrolment.registrationId })
        : null,
    ]);
    const durationMonths = durationInMonths(program.durationValue, program.durationUnit);
    const today = kigaliToday();
    const elapsed = Math.max(1, monthsBetween(enrolment.startedOn, today) + 1);
    const currentMonth =
      enrolment.status === EnrolmentStatus.COMPLETED && durationMonths
        ? durationMonths
        : Math.min(elapsed, durationMonths ?? elapsed);
    const location =
      enrolment.mode === 'ONSITE'
        ? (program.schedule.find((slot) => slot.mode === 'ONSITE')?.location ?? null)
        : null;
    return {
      enrolmentId: enrolment.id,
      program: { slug: program.slug, name: enrolmentName(enrolment), category: program.category },
      mode: enrolment.mode,
      location,
      schedule: enrolment.schedule,
      startedOn: enrolment.startedOn,
      status: enrolment.status,
      completedOn: enrolment.completedOn,
      durationMonths,
      currentMonth,
      topics: program.skillsLearned.map((name) => ({
        name,
        state:
          enrolment.status === EnrolmentStatus.COMPLETED || enrolment.topicsCovered.includes(name)
            ? TopicState.COVERED
            : enrolment.currentTopic === name
              ? TopicState.CURRENT
              : TopicState.UPCOMING,
      })),
      outline: program.outlinePdfUrl
        ? {
            url: program.outlinePdfUrl,
            name: program.outlineName,
            sizeBytes: program.outlineSize,
            uploadedAt: program.outlineUploadedAt?.toISOString() ?? null,
          }
        : null,
      announcements: announcements.map(announcementView),
      fees: {
        amountRwf: program.fee,
        frequency: program.paymentFrequency,
        months: fees,
        registrationFee: registrationFee
          ? { amountRwf: registrationFee.amount, paidOn: registrationFee.paidOn }
          : null,
      },
    };
  }

  private async fees(enrolment: Enrolment, manager?: EntityManager): Promise<FeeMonth[]> {
    const db = manager ?? this.dataSource.manager;
    const program = enrolment.program!;
    const [payments, settings] = await Promise.all([
      db.getRepository(EnrolmentFeePayment).find({
        where: { enrolmentId: enrolment.id },
        order: { month: 'ASC' },
      }),
      this.settings.fees(db),
    ]);
    return feeMonths({
      startedOn: enrolment.startedOn,
      status: enrolment.status,
      feeRwf: program.fee,
      frequency: program.paymentFrequency,
      durationMonths: durationInMonths(program.durationValue, program.durationUnit),
      dueDay: settings.trainingFeeDueDay,
      today: kigaliToday(),
      payments,
    });
  }

  // ── Admin: progress and fees per enrolment ────────────────────────────

  async adminProgress(
    traineeId: string,
    enrolmentId: string,
    manager?: EntityManager,
  ): Promise<AdminEnrolmentProgress> {
    const enrolment = await this.findEnrolment(traineeId, enrolmentId, manager);
    const program = enrolment.program!;
    return {
      enrolmentId: enrolment.id,
      startedOn: enrolment.startedOn,
      schedule: enrolment.schedule,
      topics: program.skillsLearned,
      topicsCovered: enrolment.topicsCovered.filter((name) => program.skillsLearned.includes(name)),
      currentTopic: enrolment.currentTopic,
      fees: {
        amountRwf: program.fee,
        frequency: program.paymentFrequency,
        months: await this.fees(enrolment, manager),
      },
    };
  }

  async updateProgress(
    traineeId: string,
    enrolmentId: string,
    raw: EnrolmentProgressInput,
    adminId: string,
  ): Promise<AdminEnrolmentProgress> {
    const input = enrolmentProgressSchema.parse(raw);
    return this.dataSource.transaction(async (manager) => {
      const enrolment = await this.findEnrolment(traineeId, enrolmentId, manager, true);
      const topics = enrolment.program!.skillsLearned;
      const named = input.currentTopic
        ? [...input.topicsCovered, input.currentTopic]
        : input.topicsCovered;
      const unknown = named.find((name) => !topics.includes(name));
      if (unknown) throw invalid(`"${unknown}" is not a topic of this program.`, 'topicsCovered');
      if (input.currentTopic && input.topicsCovered.includes(input.currentTopic)) {
        throw invalid('The current topic cannot also be covered.', 'currentTopic');
      }
      if (input.startedOn > kigaliToday()) {
        throw invalid('The start date cannot be in the future.', 'startedOn');
      }
      const covered = topics.filter((name) => input.topicsCovered.includes(name));
      await manager.getRepository(Enrolment).update(enrolment.id, {
        startedOn: input.startedOn,
        schedule: input.schedule,
        topicsCovered: covered,
        currentTopic: input.currentTopic,
      });
      await this.audit.record(
        {
          actorId: adminId,
          action: 'trainee.program_progress',
          entity: 'trainee',
          entityId: traineeId,
          metadata: {
            program: enrolmentName(enrolment),
            startedOn: input.startedOn,
            topicsCovered: covered.length,
            currentTopic: input.currentTopic,
          },
        },
        manager,
      );
      return this.adminProgress(traineeId, enrolmentId, manager);
    });
  }

  async recordFee(
    traineeId: string,
    enrolmentId: string,
    raw: RecordFeePaymentInput,
    adminId: string,
  ): Promise<AdminEnrolmentProgress> {
    const input = recordFeePaymentSchema.parse(raw);
    return this.dataSource.transaction(async (manager) => {
      const enrolment = await this.findEnrolment(traineeId, enrolmentId, manager, true);
      if (enrolment.program!.fee === null) {
        throw invalid('This program has no fee to record.', 'month');
      }
      const repo = manager.getRepository(EnrolmentFeePayment);
      if (await repo.existsBy({ enrolmentId, month: input.month })) {
        throw new ApiException(
          HttpStatus.CONFLICT,
          ErrorCode.CONFLICT,
          'A payment is already recorded for this month.',
        );
      }
      await repo.insert({
        enrolmentId,
        month: input.month,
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
            program: enrolmentName(enrolment),
            month: input.month,
            amountRwf: input.amountRwf,
            method: input.method,
          },
        },
        manager,
      );
      return this.adminProgress(traineeId, enrolmentId, manager);
    });
  }

  /** Removes a payment recorded by mistake. */
  async deleteFee(
    traineeId: string,
    enrolmentId: string,
    paymentId: string,
    adminId: string,
  ): Promise<AdminEnrolmentProgress> {
    return this.dataSource.transaction(async (manager) => {
      const enrolment = await this.findEnrolment(traineeId, enrolmentId, manager, true);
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
          metadata: {
            program: enrolmentName(enrolment),
            month: payment.month,
            amountRwf: payment.amount,
          },
        },
        manager,
      );
      return this.adminProgress(traineeId, enrolmentId, manager);
    });
  }

  private enrolments(manager?: EntityManager) {
    return (manager ?? this.dataSource.manager)
      .getRepository(Enrolment)
      .createQueryBuilder('enrolment')
      .innerJoinAndSelect('enrolment.program', 'program')
      .leftJoinAndSelect('enrolment.programOption', 'option');
  }

  private async findEnrolment(
    traineeId: string,
    enrolmentId: string,
    manager?: EntityManager,
    lock = false,
  ): Promise<Enrolment> {
    const query = this.enrolments(manager)
      .where('enrolment.id = :enrolmentId AND enrolment.traineeProfileId = :traineeId', {
        enrolmentId,
        traineeId,
      })
      .andWhere("program.kind <> 'INTERNSHIP'");
    if (lock) query.setLock('pessimistic_write', undefined, ['enrolment']);
    const enrolment = await query.getOne();
    if (!enrolment) throw notFound('Program not found on this account.');
    return enrolment;
  }
}
