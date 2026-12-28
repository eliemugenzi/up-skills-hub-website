import { CERTIFICATE_REQUEST_ACTIONS, type CertificateRequestAction } from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';
import { type CertificateChanges } from './certificate-event.entity';
import { CertificateRequest } from './certificate-request.entity';

/** A request's history: who did what, when, with which note (FR-CRT-16). */
@Entity('certificate_request_events')
@Index('IDX_certificate_request_events_actor', ['actorId', 'createdAt'])
export class CertificateRequestEvent extends BaseEntity {
  @Index('IDX_certificate_request_events_request')
  @Column({ name: 'request_id', type: 'uuid' })
  requestId: string;

  @ManyToOne(() => CertificateRequest, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'request_id' })
  request?: CertificateRequest;

  @Column({
    type: 'enum',
    enum: CERTIFICATE_REQUEST_ACTIONS,
    enumName: 'certificate_request_action',
  })
  action: CertificateRequestAction;

  @Column({ name: 'actor_id', type: 'uuid', nullable: true })
  actorId: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'actor_id' })
  actor?: User | null;

  /** TRAINER, ADMIN or HOLDER, kept even if the account is later removed. */
  @Column({ name: 'actor_role', type: 'varchar', length: 10 })
  actorRole: 'TRAINER' | 'ADMIN' | 'HOLDER';

  @Column({ type: 'varchar', length: 1000, nullable: true })
  note: string | null;

  /** Staff-only notes (the trainer's note to the admin) are hidden from the person. */
  @Column({ type: 'boolean', default: false })
  internal: boolean;

  /** Corrections the admin made before issuing (FR-CRT-14). */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  changes: CertificateChanges;
}
