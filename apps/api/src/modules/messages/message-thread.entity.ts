import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Task } from '../tasks/task.entity';

/**
 * The private thread between an employer and the trainee they hired for a
 * task (FR-HIR-02). Opened at hire; one per task.
 */
@Entity('message_threads')
export class MessageThread extends BaseEntity {
  @Column({ name: 'task_id', type: 'uuid', unique: true })
  taskId: string;

  @OneToOne(() => Task, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task?: Task;

  @Column({ name: 'employer_user_id', type: 'uuid' })
  employerUserId: string;

  @Column({ name: 'trainee_user_id', type: 'uuid' })
  traineeUserId: string;

  @Column({ name: 'last_message_at', type: 'timestamptz', default: () => 'now()' })
  lastMessageAt: Date;

  @Column({ name: 'employer_read_at', type: 'timestamptz', nullable: true })
  employerReadAt: Date | null;

  @Column({ name: 'trainee_read_at', type: 'timestamptz', nullable: true })
  traineeReadAt: Date | null;

  /** Unread-message emails: at most one per unread stretch, and per 15 minutes. */
  @Column({ name: 'employer_emailed_at', type: 'timestamptz', nullable: true })
  employerEmailedAt: Date | null;

  @Column({ name: 'trainee_emailed_at', type: 'timestamptz', nullable: true })
  traineeEmailedAt: Date | null;
}
