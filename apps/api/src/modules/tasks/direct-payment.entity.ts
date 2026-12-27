import { DIRECT_PAYMENT_METHODS, DirectPaymentMethod } from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Task } from './task.entity';

/**
 * The task budget the employer paid the trainee directly (CLAUDE.md: only
 * the posting fee goes through the platform). Recorded at completion (E5)
 * and confirmed by the trainee (T3).
 */
@Entity('direct_payments')
export class DirectPayment extends BaseEntity {
  @Column({ name: 'task_id', type: 'uuid', unique: true })
  taskId: string;

  @OneToOne(() => Task, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task?: Task;

  @Column({ name: 'amount_rwf', type: 'integer' })
  amountRwf: number;

  @Column({ type: 'enum', enum: DIRECT_PAYMENT_METHODS, enumName: 'direct_payment_method' })
  method: DirectPaymentMethod;

  @Column({ name: 'paid_on', type: 'date' })
  paidOn: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  reference: string | null;

  @Column({ name: 'recorded_by', type: 'uuid', nullable: true })
  recordedBy: string | null;

  @Column({ name: 'confirmed_at', type: 'timestamptz', nullable: true })
  confirmedAt: Date | null;
}
