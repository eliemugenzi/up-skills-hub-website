import { PAYMENT_METHODS, type PaymentMethod } from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';
import { Enrolment } from './enrolment.entity';

/**
 * T7 (FR-TRN-01): a monthly training fee staff recorded for an enrolment.
 * One per month; the money is paid to Up Skills Hub outside the platform.
 */
@Entity('enrolment_fee_payments')
@Unique('UQ_enrolment_fee_payments_month', ['enrolmentId', 'month'])
export class EnrolmentFeePayment extends BaseEntity {
  @Column({ name: 'enrolment_id', type: 'uuid' })
  enrolmentId: string;

  @ManyToOne(() => Enrolment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enrolment_id' })
  enrolment?: Enrolment;

  /** The month it pays for: its first day, YYYY-MM-01. */
  @Column({ type: 'date' })
  month: string;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'enum', enum: PAYMENT_METHODS, enumName: 'payment_method' })
  method: PaymentMethod;

  @Column({ type: 'varchar', length: 60, nullable: true })
  reference: string | null;

  @Column({ name: 'paid_on', type: 'date' })
  paidOn: string;

  @Column({ name: 'recorded_by_id', type: 'uuid', nullable: true })
  recordedById: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'recorded_by_id' })
  recordedBy?: User | null;
}
