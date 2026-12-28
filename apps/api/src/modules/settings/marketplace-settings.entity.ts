import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** numeric columns come back from Postgres as strings. */
const decimal = { to: (value: number) => value, from: (value: string) => Number(value) };

/**
 * AD11 Fees (FR-ADM-05, FR-PST-02): the posting fee rules, one row. Changes
 * are recorded in the audit log, which is the Fees tab's change history.
 */
@Entity('marketplace_settings')
export class MarketplaceSettings {
  @PrimaryColumn({ type: 'smallint', default: 1 })
  id: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'fee_percent', type: 'numeric', precision: 4, scale: 1, transformer: decimal })
  feePercent: number;

  @Column({ name: 'minimum_fee_rwf', type: 'integer' })
  minimumFeeRwf: number;

  @Column({ name: 'minimum_budget_rwf', type: 'integer' })
  minimumBudgetRwf: number;

  /** T7 (FR-TRN-01): monthly training fees are due by this day of each month. */
  @Column({ name: 'training_fee_due_day', type: 'smallint', default: 5 })
  trainingFeeDueDay: number;

  /** S5: when on, only admins get through (MaintenanceGuard). */
  @Column({ name: 'maintenance_enabled', type: 'boolean', default: false })
  maintenanceEnabled: boolean;

  @Column({ name: 'maintenance_until', type: 'timestamptz', nullable: true })
  maintenanceUntil: Date | null;

  @Column({ name: 'maintenance_notes', type: 'text', array: true, default: () => "'{}'" })
  maintenanceNotes: string[];
}
