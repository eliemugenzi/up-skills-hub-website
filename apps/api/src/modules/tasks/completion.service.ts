import { canOpenDispute, latestDispute } from '../disputes/dispute-view';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type completeTaskSchema,
  DirectPaymentMethod,
  type EmployerPaymentsResponse,
  type employerPaymentsQuerySchema,
  EmployerPaymentsTab,
  ErrorCode,
  MessageEvent,
  PaymentStatus,
  RatingDirection,
  type TaskCompletion,
  TaskStatus,
} from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { MailerService } from '../mailer/mailer.service';
import { paymentConfirmedEmail, taskCompletedEmail } from '../mailer/templates';
import { MessagesService } from '../messages/messages.service';
import { METHOD_LABEL } from '../payments/payments.service';
import { rateUntil, RatingsService, toRatingDto } from '../ratings/ratings.service';
import { csvCell } from '../registrations/registrations-csv';
import { DirectPayment } from './direct-payment.entity';
import { applicantFileUrl } from './hiring.service';
import { Task } from './task.entity';
import { assertTransition } from './task-status';

type CompleteInput = z.output<typeof completeTaskSchema>;
type PaymentsQuery = z.output<typeof employerPaymentsQuerySchema>;

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Task not found.');
const conflict = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.CONFLICT, message);

export const DIRECT_METHOD_LABEL: Record<DirectPaymentMethod, string> = {
  MTN_MOMO: 'MTN MoMo',
  AIRTEL_MONEY: 'Airtel Money',
  BANK_TRANSFER: 'Bank transfer',
  CASH: 'Cash',
};

const KIGALI = `AT TIME ZONE 'Africa/Kigali'`;

interface TaskRow {
  id: string;
  title: string;
  status: TaskStatus;
  agreed_budget_rwf: number;
  hired_at: Date;
  done_marked_at: Date | null;
  completed_at: Date | null;
  employer_name: string;
  trainee_user_id: string;
  trainee_name: string;
  trainee_photo: string | null;
  trainee_email: string | null;
}

/**
 * E5 Complete a task (FR-HIR-04), the trainee's "payment received" (T3) and
 * E6 Payments (FR-EMP-04). The budget is paid directly between the two:
 * the employer records it and the trainee confirms; only the posting fee
 * goes through the platform.
 */
@Injectable()
export class CompletionService {
  private readonly logger = new Logger(CompletionService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly messages: MessagesService,
    private readonly ratings: RatingsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async completion(userId: string, taskId: string): Promise<TaskCompletion> {
    const row = await this.ownHiredTask(userId, taskId);
    const payment = await this.dataSource.getRepository(DirectPayment).findOneBy({ taskId });
    const { mine, theyRated } = await this.ratings.onTask(
      taskId,
      RatingDirection.EMPLOYER_TO_TRAINEE,
    );
    const until = row.completed_at ? rateUntil(row.completed_at) : null;
    return {
      taskId: row.id,
      title: row.title,
      status: row.status,
      trainee: {
        fullName: row.trainee_name,
        photoUrl: row.trainee_photo ? applicantFileUrl(row.trainee_photo) : null,
      },
      agreedBudgetRwf: row.agreed_budget_rwf,
      hiredAt: row.hired_at.toISOString(),
      doneMarkedAt: row.done_marked_at?.toISOString() ?? null,
      completedAt: row.completed_at?.toISOString() ?? null,
      payment: payment
        ? {
            amountRwf: payment.amountRwf,
            method: payment.method,
            paidOn: payment.paidOn,
            reference: payment.reference,
            confirmedAt: payment.confirmedAt?.toISOString() ?? null,
          }
        : null,
      myRating: mine ? toRatingDto(mine) : null,
      theyRated,
      rateUntil: until?.toISOString() ?? null,
      canComplete: row.status === TaskStatus.IN_PROGRESS,
      canRate:
        row.status === TaskStatus.COMPLETED && !mine && !!until && Date.now() <= until.getTime(),
      canDispute: canOpenDispute(row.status, row.completed_at),
      dispute: await latestDispute(this.dataSource, taskId, userId),
    };
  }

  /** FR-HIR-04: IN_PROGRESS → COMPLETED, with the direct payment recorded. */
  async complete(userId: string, taskId: string, input: CompleteInput): Promise<TaskCompletion> {
    const row = await this.ownHiredTask(userId, taskId);
    const publish = await this.dataSource.transaction(async (manager) => {
      const task = await manager.getRepository(Task).findOne({
        where: { id: taskId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!task) throw notFound();
      if (task.status !== TaskStatus.IN_PROGRESS) {
        throw conflict('Only a task in progress can be completed.');
      }
      assertTransition(task.status, TaskStatus.COMPLETED);
      const now = new Date();
      await manager.update(
        Task,
        { id: taskId },
        { status: TaskStatus.COMPLETED, completedAt: now },
      );
      await manager.getRepository(DirectPayment).save(
        manager.getRepository(DirectPayment).create({
          taskId,
          amountRwf: input.amountRwf,
          method: input.method,
          paidOn: input.paidOn,
          reference: input.reference ?? null,
          recordedBy: userId,
        }),
      );
      await this.audit.record(
        {
          actorId: userId,
          action: 'task.complete',
          entity: 'task',
          entityId: taskId,
          metadata: { amountRwf: input.amountRwf, method: input.method, paidOn: input.paidOn },
        },
        manager,
      );
      return this.messages.postTaskEvent(manager, taskId, MessageEvent.COMPLETED);
    });
    publish();
    if (row.trainee_email) {
      const web = this.config.get('WEB_ORIGIN', { infer: true });
      await this.trySend(
        row.trainee_email,
        taskCompletedEmail(
          { title: row.title },
          row.employer_name,
          row.trainee_name,
          { amountRwf: input.amountRwf, method: DIRECT_METHOD_LABEL[input.method] },
          `${web}/trainee/jobs?tab=completed`,
        ),
      );
    }
    return this.completion(userId, taskId);
  }

  /** T3: the hired trainee confirms the employer's direct payment arrived. */
  async confirmPayment(userId: string, taskId: string): Promise<string> {
    const [row] = (await this.dataSource.query(
      `SELECT dp.id, dp.confirmed_at, t.title, e.contact_person, u.email, p.full_name
       FROM direct_payments dp JOIN tasks t ON t.id = dp.task_id
       JOIN employer_profiles e ON e.id = t.employer_profile_id JOIN users u ON u.id = e.user_id
       JOIN applications a ON a.task_id = t.id AND a.status = 'SELECTED'
       JOIN trainee_profiles p ON p.id = a.trainee_profile_id
       WHERE dp.task_id = $1 AND p.user_id = $2`,
      [taskId, userId],
    )) as {
      id: string;
      confirmed_at: Date | null;
      title: string;
      contact_person: string;
      email: string;
      full_name: string;
    }[];
    if (!row) throw notFound();
    if (row.confirmed_at) return row.confirmed_at.toISOString();
    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      await manager.update(DirectPayment, { id: row.id }, { confirmedAt: now });
      await this.audit.record(
        { actorId: userId, action: 'task.payment_confirmed', entity: 'task', entityId: taskId },
        manager,
      );
    });
    const web = this.config.get('WEB_ORIGIN', { infer: true });
    await this.trySend(
      row.email,
      paymentConfirmedEmail(
        { title: row.title },
        row.full_name,
        row.contact_person,
        `${web}/employer/payments?tab=trainees`,
      ),
    );
    return now.toISOString();
  }

  // E6

  async payments(userId: string, query: PaymentsQuery): Promise<EmployerPaymentsResponse> {
    const employerId = await this.employerIdOf(userId);
    // Prompts past their time count as failed everywhere, so settle them first.
    await this.dataSource.query(
      `UPDATE payments SET status = 'FAILED', failure = 'TIMED_OUT', updated_at = now()
       WHERE status = 'PENDING' AND expires_at < now()`,
    );
    const fees = await this.feeRows(employerId, query);
    const trainees = await this.traineeRows(employerId, query);
    return {
      totals: {
        feesPaidRwf: fees
          .filter((fee) => fee.status === PaymentStatus.PAID)
          .reduce((sum, fee) => sum + fee.amount_rwf, 0),
        tasksPosted: new Set(
          fees
            .filter(
              (fee) => fee.status === PaymentStatus.PAID || fee.status === PaymentStatus.REFUNDED,
            )
            .map((fee) => fee.task_id),
        ).size,
        refunded: fees.filter((fee) => fee.status === PaymentStatus.REFUNDED).length,
        paidToTraineesRwf: trainees.reduce((sum, row) => sum + row.amount_rwf, 0),
        awaitingConfirmation: trainees.filter((row) => !row.confirmed_at).length,
      },
      fees: fees.map((fee) => ({
        paymentId: fee.id,
        date: fee.created_at.toISOString(),
        taskId: fee.task_id,
        taskTitle: fee.title,
        amountRwf: fee.amount_rwf,
        method: fee.method,
        reference: fee.reference,
        status: fee.status,
        hasReceipt: fee.status === PaymentStatus.PAID || fee.status === PaymentStatus.REFUNDED,
      })),
      trainees: trainees.map((row) => ({
        taskId: row.task_id,
        taskTitle: row.title,
        traineeName: row.full_name,
        traineePhotoUrl: row.photo_url ? applicantFileUrl(row.photo_url) : null,
        amountRwf: row.amount_rwf,
        method: row.method,
        paidOn: row.paid_on,
        reference: row.reference,
        confirmedAt: row.confirmed_at?.toISOString() ?? null,
      })),
    };
  }

  /** The tab's rows as CSV (UTF-8 with a BOM and CRLF, for Excel). */
  async paymentsCsv(userId: string, query: PaymentsQuery): Promise<string> {
    const employerId = await this.employerIdOf(userId);
    const date = new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'medium',
      timeZone: 'Africa/Kigali',
    });
    let header: string[];
    let lines: string[][];
    if (query.tab === EmployerPaymentsTab.TRAINEES) {
      header = ['Task', 'Trainee', 'Amount (RWF)', 'Method', 'Date paid', 'Reference', 'Confirmed'];
      lines = (await this.traineeRows(employerId, query)).map((row) => [
        row.title,
        row.full_name,
        String(row.amount_rwf),
        DIRECT_METHOD_LABEL[row.method],
        row.paid_on,
        row.reference ?? '',
        row.confirmed_at ? date.format(row.confirmed_at) : 'Waiting',
      ]);
    } else {
      header = ['Date', 'Task', 'Amount (RWF)', 'Method', 'Reference', 'Status'];
      lines = (await this.feeRows(employerId, query)).map((row) => [
        date.format(row.created_at),
        row.title,
        String(row.amount_rwf),
        METHOD_LABEL[row.method],
        row.reference,
        row.status,
      ]);
    }
    const body = [header, ...lines].map((line) => line.map(csvCell).join(','));
    return `\uFEFF${body.join('\r\n')}\r\n`;
  }

  // Helpers

  private async feeRows(employerId: string, query: PaymentsQuery) {
    const { where, params } = this.period('p.created_at', employerId, query, true);
    return (await this.dataSource.query(
      `SELECT p.id, p.created_at, p.task_id, t.title, p.amount_rwf, p.method, p.reference, p.status
       FROM payments p JOIN tasks t ON t.id = p.task_id
       WHERE t.employer_profile_id = $1 AND ${where}
       ORDER BY p.created_at DESC, p.id LIMIT 10000`,
      params,
    )) as {
      id: string;
      created_at: Date;
      task_id: string;
      title: string;
      amount_rwf: number;
      method: keyof typeof METHOD_LABEL;
      reference: string;
      status: PaymentStatus;
    }[];
  }

  private async traineeRows(employerId: string, query: PaymentsQuery) {
    const { where, params } = this.period('dp.paid_on', employerId, query, false);
    return (await this.dataSource.query(
      `SELECT dp.task_id, t.title, p.full_name, p.photo_url, dp.amount_rwf, dp.method,
              dp.paid_on::text AS paid_on, dp.reference, dp.confirmed_at
       FROM direct_payments dp JOIN tasks t ON t.id = dp.task_id
       JOIN applications a ON a.task_id = t.id AND a.status = 'SELECTED'
       JOIN trainee_profiles p ON p.id = a.trainee_profile_id
       WHERE t.employer_profile_id = $1 AND ${where}
       ORDER BY dp.paid_on DESC, dp.created_at DESC LIMIT 10000`,
      params,
    )) as {
      task_id: string;
      title: string;
      full_name: string;
      photo_url: string | null;
      amount_rwf: number;
      method: DirectPaymentMethod;
      paid_on: string;
      reference: string | null;
      confirmed_at: Date | null;
    }[];
  }

  /** Kigali dates bound the period: from 00:00 on `from` to 24:00 on `to`. */
  private period(column: string, employerId: string, query: PaymentsQuery, timestamp: boolean) {
    const where = ['true'];
    const params: unknown[] = [employerId];
    const day = timestamp ? `(${column} ${KIGALI})::date` : column;
    if (query.from) {
      params.push(query.from);
      where.push(`${day} >= $${params.length}::date`);
    }
    if (query.to) {
      params.push(query.to);
      where.push(`${day} <= $${params.length}::date`);
    }
    return { where: where.join(' AND '), params };
  }

  private async employerIdOf(userId: string): Promise<string> {
    const [row] = (await this.dataSource.query(
      `SELECT id FROM employer_profiles WHERE user_id = $1`,
      [userId],
    )) as { id: string }[];
    if (!row) throw notFound();
    return row.id;
  }

  /** The employer's task with its hired trainee; 404 for anyone else or before a hire. */
  private async ownHiredTask(userId: string, taskId: string): Promise<TaskRow> {
    const [row] = (await this.dataSource.query(
      `SELECT t.id, t.title, t.status, t.agreed_budget_rwf, t.hired_at, t.done_marked_at, t.completed_at,
              e.name AS employer_name, p.user_id AS trainee_user_id, p.full_name AS trainee_name,
              p.photo_url AS trainee_photo, pu.email AS trainee_email
       FROM tasks t JOIN employer_profiles e ON e.id = t.employer_profile_id
       JOIN applications a ON a.task_id = t.id AND a.status = 'SELECTED'
       JOIN trainee_profiles p ON p.id = a.trainee_profile_id JOIN users pu ON pu.id = p.user_id
       WHERE t.id = $1 AND e.user_id = $2`,
      [taskId, userId],
    )) as TaskRow[];
    if (!row) throw notFound();
    return row;
  }

  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn('A completion email was not sent.');
    }
  }
}
