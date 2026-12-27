import { MessageEvent } from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { MessageThread } from './message-thread.entity';

/** A line in a thread: text, a file, both, or a platform event (no sender). */
@Entity('messages')
export class Message extends BaseEntity {
  @Column({ name: 'thread_id', type: 'uuid' })
  threadId: string;

  @ManyToOne(() => MessageThread, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thread_id' })
  thread?: MessageThread;

  @Column({ name: 'sender_user_id', type: 'uuid', nullable: true })
  senderUserId: string | null;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  body: string | null;

  @Column({ name: 'file_key', type: 'varchar', length: 200, nullable: true })
  fileKey: string | null;

  @Column({ name: 'file_name', type: 'varchar', length: 200, nullable: true })
  fileName: string | null;

  @Column({ name: 'file_size', type: 'integer', nullable: true })
  fileSize: number | null;

  @Column({ name: 'file_type', type: 'varchar', length: 120, nullable: true })
  fileType: string | null;

  @Column({
    type: 'enum',
    enum: Object.values(MessageEvent),
    enumName: 'message_event',
    nullable: true,
  })
  event: MessageEvent | null;
}
