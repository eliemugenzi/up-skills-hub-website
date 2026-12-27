import {
  RatingDirection,
  type RatingTag,
  REVIEW_HIDE_REASONS,
  type ReviewHideReason,
} from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Task } from '../tasks/task.entity';

/**
 * FR-HIR-05: one rating per direction per task, after completion. Admins
 * can hide a review (AD14) but never change its stars.
 */
@Entity('ratings')
export class Rating extends BaseEntity {
  @Column({ name: 'task_id', type: 'uuid' })
  taskId: string;

  @ManyToOne(() => Task, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task?: Task;

  @Column({
    type: 'enum',
    enum: Object.values(RatingDirection),
    enumName: 'rating_direction',
  })
  direction: RatingDirection;

  @Column({ name: 'rater_user_id', type: 'uuid', nullable: true })
  raterUserId: string | null;

  @Column({ name: 'ratee_user_id', type: 'uuid' })
  rateeUserId: string;

  @Column({ type: 'smallint' })
  stars: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  comment: string | null;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  tags: RatingTag[];

  @Column({ type: 'boolean', default: false })
  hidden: boolean;

  @Column({ name: 'hidden_at', type: 'timestamptz', nullable: true })
  hiddenAt: Date | null;

  @Column({ name: 'hidden_by', type: 'uuid', nullable: true })
  hiddenBy: string | null;

  @Column({
    name: 'hidden_reason',
    type: 'enum',
    enum: REVIEW_HIDE_REASONS,
    enumName: 'review_hide_reason',
    nullable: true,
  })
  hiddenReason: ReviewHideReason | null;
}
