import { CertificateEvent as CertificateEventName } from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';
import { Certificate } from './certificate.entity';

export type CertificateChanges = Record<string, { from: string; to: string }>;

/** A certificate's history: issued, edited (with the new PDF), revoked, restored. */
@Entity('certificate_events')
export class CertificateEvent extends BaseEntity {
  @Column({ name: 'certificate_id', type: 'uuid' })
  certificateId: string;

  @ManyToOne(() => Certificate, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'certificate_id' })
  certificate?: Certificate;

  @Column({
    type: 'enum',
    enum: Object.values(CertificateEventName),
    enumName: 'certificate_event',
  })
  event: CertificateEventName;

  @Column({ type: 'int', nullable: true })
  version: number | null;

  /** The PDF this version produced, kept after later edits (FR-CRT-21). */
  @Column({ name: 'pdf_key', type: 'varchar', length: 200, nullable: true })
  pdfKey: string | null;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  changes: CertificateChanges;

  @Column({ type: 'varchar', length: 300, nullable: true })
  reason: string | null;

  @Column({ name: 'actor_id', type: 'uuid', nullable: true })
  actorId: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'actor_id' })
  actor?: User | null;
}
