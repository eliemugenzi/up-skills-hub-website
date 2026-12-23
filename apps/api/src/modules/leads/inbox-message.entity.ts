import { InboxKind, InboxStatus } from '@up-skills-hub/shared';
import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { InboxNote } from './inbox-note.entity';

/**
 * AD10 Inbox (FR-ADM-07): a contact message (FR-CNT-02) or a service request
 * (FR-SRV-02) from the public site, in one table so both share status, notes
 * and activity. Personal data, consent recorded (Rwanda Law N° 058/2021).
 */
@Entity('inbox_messages')
@Index('IDX_inbox_messages_kind_status', ['kind', 'status'])
export class InboxMessage extends BaseEntity {
  @Column({ type: 'enum', enum: Object.values(InboxKind), enumName: 'inbox_kind' })
  kind: InboxKind;

  @Column({
    type: 'enum',
    enum: Object.values(InboxStatus),
    enumName: 'inbox_status',
    default: InboxStatus.NEW,
  })
  status: InboxStatus;

  @Column({ name: 'full_name', type: 'varchar', length: 120 })
  fullName: string;

  @Column({ type: 'varchar', length: 254 })
  email: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  phone: string | null;

  /** Contact messages only. */
  @Column({ type: 'varchar', length: 160, nullable: true })
  subject: string | null;

  /** The contact message, or what the service request needs. */
  @Column({ type: 'text' })
  message: string;

  /** Service requests only. */
  @Column({ type: 'varchar', length: 160, nullable: true })
  organisation: string | null;

  /** Service requests only: the service's slug on the Services page. */
  @Column({ name: 'service_slug', type: 'varchar', length: 80, nullable: true })
  serviceSlug: string | null;

  /** Service requests only, optional: whole RWF. */
  @Column({ type: 'integer', nullable: true })
  budget: number | null;

  /** When the sender ticked the consent box. */
  @Column({ name: 'consented_at', type: 'timestamptz' })
  consentedAt: Date;

  @OneToMany(() => InboxNote, (note) => note.message)
  notes?: InboxNote[];
}
