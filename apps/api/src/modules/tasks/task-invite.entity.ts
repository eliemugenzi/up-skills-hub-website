import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';

/** An employer invited a trainee to apply to one of their open tasks (M2 Hire Now). */
@Entity('task_invites')
export class TaskInvite extends BaseEntity {
  @Column({ name: 'task_id', type: 'uuid' })
  taskId: string;

  @Column({ name: 'trainee_profile_id', type: 'uuid' })
  traineeProfileId: string;
}
