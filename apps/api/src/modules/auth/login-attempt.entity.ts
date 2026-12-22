import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * FR-AUTH-07: failed logins counted per typed identifier (e.g.
 * "employer:hr@imena.rw"), whether or not the account exists, so the
 * "attempts left" message never reveals which accounts are real.
 */
@Entity('login_attempts')
export class LoginAttempt {
  @PrimaryColumn({ type: 'varchar', length: 280 })
  identifier: string;

  @Column({ name: 'failed_count', type: 'int', default: 0 })
  failedCount: number;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
