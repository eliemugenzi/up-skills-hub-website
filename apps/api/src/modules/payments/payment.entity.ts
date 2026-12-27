import {
  FEE_PAYMENT_METHODS,
  type FeePaymentMethod,
  PaymentFailure,
  PaymentStatus,
  RefundReason,
} from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Task } from '../tasks/task.entity';

/**
 * SRD §9 Payment: one attempt to pay a task's posting fee. Its status
 * changes only from provider events (webhooks), never from the browser.
 */
@Entity('payments')
export class Payment extends BaseEntity {
  /** "MP2612270042": method, date and a sequence number. */
  @Column({ type: 'varchar', length: 20, unique: true })
  reference: string;

  @Column({ name: 'task_id', type: 'uuid' })
  taskId: string;

  @ManyToOne(() => Task, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'task_id' })
  task?: Task;

  @Column({ name: 'amount_rwf', type: 'integer' })
  amountRwf: number;

  @Column({ type: 'enum', enum: FEE_PAYMENT_METHODS, enumName: 'fee_payment_method' })
  method: FeePaymentMethod;

  /** The mobile money number in +2507XXXXXXXX form. */
  @Column({ type: 'varchar', length: 13, nullable: true })
  phone: string | null;

  @Column({ type: 'enum', enum: Object.values(PaymentStatus), enumName: 'payment_status' })
  status: PaymentStatus;

  @Column({
    type: 'enum',
    enum: Object.values(PaymentFailure),
    enumName: 'payment_failure',
    nullable: true,
  })
  failure: PaymentFailure | null;

  @Column({ type: 'varchar', length: 20 })
  provider: string;

  /** The provider's id for this payment. */
  @Column({ name: 'provider_ref', type: 'varchar', length: 64 })
  providerRef: string;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @Column({ name: 'refunded_at', type: 'timestamptz', nullable: true })
  refundedAt: Date | null;

  @Column({
    name: 'refund_reason',
    type: 'enum',
    enum: Object.values(RefundReason),
    enumName: 'refund_reason',
    nullable: true,
  })
  refundReason: RefundReason | null;

  @Column({ name: 'refund_note', type: 'varchar', length: 500, nullable: true })
  refundNote: string | null;

  @Column({ name: 'refunded_by', type: 'uuid', nullable: true })
  refundedBy: string | null;
}
