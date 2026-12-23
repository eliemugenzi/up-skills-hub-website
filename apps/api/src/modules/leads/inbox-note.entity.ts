import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';
import { InboxMessage } from './inbox-message.entity';

/** AD10: a staff-only note on an inbox item. Never shown to the sender. */
@Entity('inbox_notes')
export class InboxNote extends BaseEntity {
  @Index('IDX_inbox_notes_message')
  @Column({ name: 'message_id', type: 'uuid' })
  messageId: string;

  @ManyToOne(() => InboxMessage, (message) => message.notes, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'message_id' })
  message?: InboxMessage;

  /** Null if the author's account was later removed. */
  @Column({ name: 'author_id', type: 'uuid', nullable: true })
  authorId: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'author_id' })
  author?: User | null;

  @Column({ type: 'text' })
  body: string;
}
