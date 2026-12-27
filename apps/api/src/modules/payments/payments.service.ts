import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ErrorCode,
  FeePaymentMethod,
  type Payment as PaymentView,
  PaymentFailure,
  PaymentStatus,
  postingFee,
  type Receipt,
  type RefundReason,
  Role,
  type SimulatedAnswer,
  startPaymentSchema,
  TaskStatus,
  UserStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { EmployerProfile } from '../employers/employer-profile.entity';
import { MailerService } from '../mailer/mailer.service';
import { newTaskToReviewEmail, paymentReceivedEmail } from '../mailer/templates';
import { SettingsService } from '../settings/settings.service';
import { Task } from '../tasks/task.entity';
import { assertTransition } from '../tasks/task-status';
import { User } from '../users/user.entity';
import { Payment } from './payment.entity';
import { PaymentEvent } from './payment-event.entity';
import { PAYMENT_PROVIDER, type PaymentProvider, type ProviderEvent } from './payment-provider';
import { SimulatedProvider } from './simulated.provider';

const PREFIX: Record<FeePaymentMethod, string> = {
  MTN_MOMO: 'MP',
  AIRTEL_MONEY: 'AM',
  CARD: 'CD',
};
export const METHOD_LABEL: Record<FeePaymentMethod, string> = {
  MTN_MOMO: 'MTN MoMo',
  AIRTEL_MONEY: 'Airtel Money',
  CARD: 'Card',
};

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Payment not found.');
const conflict = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.CONFLICT, message);

/** "0788412905" → "+250788412905". */
function toE164(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return `+250${digits.slice(-9)}`;
}

/** "+250788412905" → "078•••905": enough to recognise, not to copy. */
export function maskPhone(phone: string | null): string | null {
  if (!phone) return null;
  const local = `0${phone.slice(-9)}`;
  return `${local.slice(0, 3)}•••${local.slice(-3)}`;
}

/** Kigali date for references and receipts: "261227". */
function kigaliYmd(date: Date): string {
  return new Date(date.getTime() + 2 * 3_600_000).toISOString().slice(2, 10).replace(/-/g, '');
}

export function toPaymentView(payment: Payment): PaymentView {
  return {
    id: payment.id,
    reference: payment.reference,
    amountRwf: payment.amountRwf,
    method: payment.method,
    phone: maskPhone(payment.phone),
    status: payment.status,
    failure: payment.failure,
    simulated: payment.provider === 'SIMULATED',
    createdAt: payment.createdAt.toISOString(),
    expiresAt:
      payment.status === PaymentStatus.PENDING && payment.expiresAt
        ? payment.expiresAt.toISOString()
        : null,
    paidAt: payment.paidAt?.toISOString() ?? null,
    refundedAt: payment.refundedAt?.toISOString() ?? null,
  };
}

/**
 * Posting-fee payments (FR-PST-02, FR-PST-03, FR-ADM-05). A payment's status
 * changes only through verified provider events (CLAUDE.md), applied once
 * each; a paid fee moves its task to PENDING_APPROVAL. The provider is
 * simulated (PR 3 decision), so the employer's answer on M6 stands in for
 * their phone and is turned into a signed event like a real webhook.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  /** Starts paying a task's fee: a phone prompt (MoMo, Airtel) or a checkout page (card). */
  async start(
    userId: string,
    taskId: string,
    input: z.output<typeof startPaymentSchema>,
  ): Promise<{ payment: PaymentView; checkoutUrl: string | null }> {
    const result = await this.dataSource.transaction(async (manager) => {
      const task = await this.ownTask(manager, userId, taskId, true);
      if (task.status !== TaskStatus.PENDING_PAYMENT) {
        throw conflict('This task has already been paid for.');
      }
      await this.expireStale(manager, task.id);
      const live = await manager
        .getRepository(Payment)
        .findOneBy({ taskId: task.id, status: PaymentStatus.PENDING });
      if (live) throw conflict('A payment for this task is already waiting for approval.');

      // The fee follows the settings in force when the employer pays.
      const fees = await this.settings.fees(manager);
      task.feeRwf = postingFee(task.budgetRwf, fees);
      await manager.getRepository(Task).save(task);

      const [{ seq }] = (await manager.query(
        `SELECT nextval('payment_reference_seq')::int AS seq`,
      )) as [{ seq: number }];
      const now = new Date();
      const reference = `${PREFIX[input.method]}${kigaliYmd(now)}${String(seq).padStart(4, '0')}`;
      const phone =
        input.method === FeePaymentMethod.CARD || !input.phone ? null : toE164(input.phone);
      const started = await this.provider.start({
        reference,
        amountRwf: task.feeRwf,
        method: input.method,
        phone,
      });
      const payment = await manager.getRepository(Payment).save(
        manager.getRepository(Payment).create({
          reference,
          taskId: task.id,
          amountRwf: task.feeRwf,
          method: input.method,
          phone,
          status: PaymentStatus.PENDING,
          failure: null,
          provider: this.provider.name,
          providerRef: started.providerRef,
          expiresAt: started.expiresAt,
        }),
      );
      return { payment: toPaymentView(payment), checkoutUrl: started.checkoutUrl };
    });
    return result;
  }

  /** A payment of the employer's own task; a prompt past its time has failed. */
  async ownPayment(userId: string, paymentId: string): Promise<PaymentView> {
    return this.dataSource.transaction(async (manager) => {
      const payment = await this.ownPaymentRow(manager, userId, paymentId);
      await this.expireStale(manager, payment.taskId);
      return toPaymentView(
        await manager.getRepository(Payment).findOneByOrFail({ id: payment.id }),
      );
    });
  }

  /** The simulated card checkout: amount, task and status, for its owner only. */
  async checkout(userId: string, providerRef: string) {
    const payment = await this.dataSource.getRepository(Payment).findOne({
      where: { provider: this.provider.name, providerRef },
      relations: { task: { employer: true } },
    });
    if (!payment?.task?.employer || payment.task.employer.userId !== userId) throw notFound();
    const view = await this.ownPayment(userId, payment.id);
    return { payment: view, task: { id: payment.task.id, title: payment.task.title } };
  }

  /** FR-EMP-04: a paid (or refunded) fee's receipt, for the task's employer. */
  async receipt(userId: string, paymentId: string): Promise<Receipt> {
    const payment = await this.ownPaymentRow(this.dataSource.manager, userId, paymentId);
    if (payment.status !== PaymentStatus.PAID && payment.status !== PaymentStatus.REFUNDED) {
      throw notFound();
    }
    const task = await this.dataSource
      .getRepository(Task)
      .findOneOrFail({ where: { id: payment.taskId }, relations: { employer: true } });
    return {
      payment: toPaymentView(payment),
      task: { reference: task.reference, title: task.title, budgetRwf: task.budgetRwf },
      employer: { name: task.employer!.name, tin: task.employer!.tin },
    };
  }

  /** The employer stops waiting for the prompt (M6 "Cancel"). */
  async cancel(userId: string, paymentId: string): Promise<PaymentView> {
    return this.dataSource.transaction(async (manager) => {
      const payment = await this.ownPaymentRow(manager, userId, paymentId, true);
      if (payment.status === PaymentStatus.PENDING) {
        payment.status = PaymentStatus.FAILED;
        payment.failure = PaymentFailure.CANCELLED;
        await manager.getRepository(Payment).save(payment);
      }
      return toPaymentView(payment);
    });
  }

  /**
   * The simulated phone prompt or checkout page answered. The answer becomes
   * a signed provider event and goes through the same check as a webhook.
   */
  async simulate(userId: string, paymentId: string, answer: SimulatedAnswer): Promise<PaymentView> {
    if (!(this.provider instanceof SimulatedProvider)) throw notFound();
    const payment = await this.ownPaymentRow(this.dataSource.manager, userId, paymentId);
    const current = await this.ownPayment(userId, payment.id);
    if (current.status !== PaymentStatus.PENDING) {
      throw conflict('This payment is no longer waiting for an answer.');
    }
    const { body, signature } = this.provider.signAnswer(payment.providerRef, answer);
    await this.receiveWebhook(body, signature);
    return this.ownPayment(userId, payment.id);
  }

  /**
   * A provider webhook: verified by signature, then applied once (events
   * already seen are ignored). Returns false when the signature is wrong.
   */
  async receiveWebhook(rawBody: string, signature: string | undefined): Promise<boolean> {
    const event = this.provider.verifyWebhook(rawBody, signature);
    if (!event) return false;
    const paid = await this.dataSource.transaction(async (manager) => {
      const inserted = (await manager.query(
        `INSERT INTO payment_events (provider, event_id, type) VALUES ($1, $2, $3)
         ON CONFLICT (provider, event_id) DO NOTHING RETURNING id`,
        [this.provider.name, event.eventId, event.type],
      )) as { id: string }[];
      if (!inserted.length) return null; // Seen before.
      const payment = await manager.getRepository(Payment).findOne({
        where: { provider: this.provider.name, providerRef: event.providerRef },
        lock: { mode: 'pessimistic_write' },
      });
      if (!payment) return null;
      await manager.update(PaymentEvent, { id: inserted[0]!.id }, { paymentId: payment.id });
      return this.apply(manager, payment, event);
    });
    if (paid) await this.notifyPaid(paid);
    return true;
  }

  /**
   * Refunds a paid fee (AD6, SRD Q3), automatically when a task is rejected
   * or by an admin while the task is not live yet. A task still waiting for
   * approval is cancelled with its refund.
   */
  async refund(
    manager: EntityManager,
    paymentId: string,
    actorId: string,
    reason: RefundReason,
    note: string,
  ): Promise<Payment> {
    const payment = await manager.getRepository(Payment).findOne({
      where: { id: paymentId },
      relations: { task: true },
      lock: { mode: 'pessimistic_write', tables: ['payments'] },
    });
    if (!payment?.task) throw notFound();
    if (payment.status !== PaymentStatus.PAID) throw conflict('Only a paid fee can be refunded.');
    if (!isRefundable(payment.task.status)) {
      throw conflict('The task is live: its posting fee is not refundable.');
    }
    await this.provider.refund({ providerRef: payment.providerRef, amountRwf: payment.amountRwf });
    payment.status = PaymentStatus.REFUNDED;
    payment.refundedAt = new Date();
    payment.refundReason = reason;
    payment.refundNote = note || null;
    payment.refundedBy = actorId;
    await manager.getRepository(Payment).save(payment);
    if (payment.task.status === TaskStatus.PENDING_APPROVAL) {
      assertTransition(payment.task.status, TaskStatus.CANCELLED);
      await manager.update(Task, { id: payment.task.id }, { status: TaskStatus.CANCELLED });
    }
    await this.audit.record(
      {
        actorId,
        action: 'payment.refund',
        entity: 'payment',
        entityId: payment.id,
        metadata: { reference: payment.reference, amountRwf: payment.amountRwf, reason, note },
      },
      manager,
    );
    return payment;
  }

  /** Marks pending prompts past their time as failed. */
  async expireStale(manager: EntityManager, taskId: string): Promise<void> {
    await manager.query(
      `UPDATE payments SET status = 'FAILED', failure = 'TIMED_OUT', updated_at = now()
       WHERE task_id = $1 AND status = 'PENDING' AND expires_at < now()`,
      [taskId],
    );
  }

  private async apply(
    manager: EntityManager,
    payment: Payment,
    event: ProviderEvent,
  ): Promise<{ payment: Payment; task: Task } | null> {
    // A late answer to a prompt that already timed out or was cancelled changes nothing.
    if (payment.status !== PaymentStatus.PENDING) return null;
    if (payment.expiresAt && payment.expiresAt < new Date()) {
      payment.status = PaymentStatus.FAILED;
      payment.failure = PaymentFailure.TIMED_OUT;
      await manager.getRepository(Payment).save(payment);
      return null;
    }
    if (event.type === 'PAYMENT_FAILED') {
      payment.status = PaymentStatus.FAILED;
      payment.failure = event.failure ?? PaymentFailure.DECLINED;
      await manager.getRepository(Payment).save(payment);
      return null;
    }
    const task = await manager.getRepository(Task).findOne({
      where: { id: payment.taskId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!task) return null;
    assertTransition(task.status, TaskStatus.PENDING_APPROVAL);
    payment.status = PaymentStatus.PAID;
    payment.paidAt = new Date();
    await manager.getRepository(Payment).save(payment);
    task.status = TaskStatus.PENDING_APPROVAL;
    task.submittedAt = payment.paidAt;
    await manager.getRepository(Task).save(task);
    return { payment, task };
  }

  private async notifyPaid({ payment, task }: { payment: Payment; task: Task }) {
    const web = this.config.get('WEB_ORIGIN', { infer: true });
    const employer = await this.dataSource.getRepository(EmployerProfile).findOne({
      where: { id: task.employerProfileId },
      relations: { user: true },
    });
    const date = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Africa/Kigali',
    }).format(payment.paidAt ?? new Date());
    if (employer?.user?.email) {
      await this.trySend(
        employer.user.email,
        paymentReceivedEmail(
          {
            reference: payment.reference,
            amountRwf: payment.amountRwf,
            method: METHOD_LABEL[payment.method],
            date,
          },
          { title: task.title, budgetRwf: task.budgetRwf },
          employer.contactPerson,
          new URL(`/receipts/${payment.id}`, web).toString(),
        ),
      );
    }
    const admins = await this.dataSource
      .getRepository(User)
      .findBy({ role: Role.ADMIN, status: UserStatus.ACTIVE });
    const review = new URL(`/admin/tasks/${task.id}`, web).toString();
    for (const admin of admins) {
      if (admin.email) {
        await this.trySend(
          admin.email,
          newTaskToReviewEmail(
            { title: task.title, budgetRwf: task.budgetRwf, employer: employer?.name ?? '' },
            review,
          ),
        );
      }
    }
  }

  private async ownTask(manager: EntityManager, userId: string, taskId: string, lock = false) {
    const query = manager
      .getRepository(Task)
      .createQueryBuilder('task')
      .innerJoin('task.employer', 'employer')
      .where('task.id = :taskId AND employer.userId = :userId', { taskId, userId });
    if (lock) query.setLock('pessimistic_write', undefined, ['task']);
    const task = await query.getOne();
    if (!task) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Task not found.');
    }
    return task;
  }

  private async ownPaymentRow(
    manager: EntityManager,
    userId: string,
    paymentId: string,
    lock = false,
  ): Promise<Payment> {
    const query = manager
      .getRepository(Payment)
      .createQueryBuilder('payment')
      .innerJoin('payment.task', 'task')
      .innerJoin('task.employer', 'employer')
      .where('payment.id = :paymentId AND employer.userId = :userId', { paymentId, userId });
    if (lock) query.setLock('pessimistic_write', undefined, ['payment']);
    const payment = await query.getOne();
    if (!payment) throw notFound();
    return payment;
  }

  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn(`Email "${message.subject}" was not sent; the payment is saved.`);
    }
  }
}

/** SRD Q3: a fee is refundable until the task goes live, or after a rejection. */
export function isRefundable(status: TaskStatus): boolean {
  return status === TaskStatus.PENDING_APPROVAL || status === TaskStatus.REJECTED;
}
