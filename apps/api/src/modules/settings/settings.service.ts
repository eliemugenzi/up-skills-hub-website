import { Injectable } from '@nestjs/common';
import {
  type AdminMaintenance,
  type FeeChange,
  type Maintenance,
  type MaintenanceInput,
  maintenanceInputSchema,
  MarketplaceFeeField,
  type MarketplaceFees,
  type MarketplaceFeesResponse,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { MarketplaceSettings } from './marketplace-settings.entity';

const FIELDS: { field: MarketplaceFeeField; key: keyof MarketplaceFees }[] = [
  { field: MarketplaceFeeField.FEE_PERCENT, key: 'feePercent' },
  { field: MarketplaceFeeField.MINIMUM_FEE, key: 'minimumFeeRwf' },
  { field: MarketplaceFeeField.MINIMUM_BUDGET, key: 'minimumBudgetRwf' },
  { field: MarketplaceFeeField.TRAINING_FEE_DUE_DAY, key: 'trainingFeeDueDay' },
];
const HISTORY_SIZE = 10;
const AUDIT_ACTION = 'settings.fees.update';
/** How long the maintenance switch is cached; each request checks it. */
const MAINTENANCE_CACHE_MS = 5_000;

/**
 * AD11 Fees (FR-ADM-05): the posting fee rules, admin settings stored in the
 * database (CLAUDE.md: never constants). Each change is audited with the old
 * and new value, and that audit trail is the Fees tab's change history.
 */
@Injectable()
export class SettingsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  private maintenanceCache: { value: Maintenance; at: number } | null = null;

  async fees(manager: EntityManager = this.dataSource.manager): Promise<MarketplaceFees> {
    const row = await manager.getRepository(MarketplaceSettings).findOneByOrFail({ id: 1 });
    return {
      feePercent: row.feePercent,
      minimumFeeRwf: row.minimumFeeRwf,
      minimumBudgetRwf: row.minimumBudgetRwf,
      trainingFeeDueDay: row.trainingFeeDueDay,
    };
  }

  async feesWithHistory(): Promise<MarketplaceFeesResponse> {
    const [fees, rows] = await Promise.all([
      this.fees(),
      this.dataSource.query(
        `SELECT a.created_at, a.metadata, u.name AS full_name, u.email
         FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
         WHERE a.action = $1
         ORDER BY a.created_at DESC
         LIMIT ${HISTORY_SIZE}`,
        [AUDIT_ACTION],
      ) as Promise<
        {
          created_at: Date;
          metadata: { changes?: { field: MarketplaceFeeField; from: number; to: number }[] };
          full_name: string | null;
          email: string | null;
        }[]
      >,
    ]);
    const history: FeeChange[] = rows.flatMap((row) =>
      (row.metadata.changes ?? []).map((change) => ({
        at: row.created_at.toISOString(),
        admin: row.full_name ?? row.email,
        field: change.field,
        from: change.from,
        to: change.to,
      })),
    );
    return { fees, history: history.slice(0, HISTORY_SIZE) };
  }

  /** Saves the fee rules; they apply to tasks saved from now on. */
  async updateFees(actorId: string, input: MarketplaceFees): Promise<MarketplaceFeesResponse> {
    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(MarketplaceSettings);
      const row = await repo.findOne({ where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
      if (!row) throw new Error('The marketplace settings row is missing.');
      const changes = FIELDS.filter(({ key }) => row[key] !== input[key]).map(({ field, key }) => ({
        field,
        from: row[key],
        to: input[key],
      }));
      if (!changes.length) return;
      Object.assign(row, input);
      await repo.save(row);
      await this.audit.record(
        { actorId, action: AUDIT_ACTION, entity: 'marketplace_settings', metadata: { changes } },
        manager,
      );
    });
    return this.feesWithHistory();
  }

  // S5 maintenance mode

  /** The switch as visitors see it; cached for a few seconds. */
  async maintenance(fresh = false): Promise<Maintenance> {
    if (
      !fresh &&
      this.maintenanceCache &&
      Date.now() - this.maintenanceCache.at < MAINTENANCE_CACHE_MS
    ) {
      return this.maintenanceCache.value;
    }
    const row = await this.dataSource.getRepository(MarketplaceSettings).findOneByOrFail({ id: 1 });
    const value: Maintenance = {
      enabled: row.maintenanceEnabled,
      until: row.maintenanceUntil?.toISOString() ?? null,
      notes: row.maintenanceNotes,
    };
    this.maintenanceCache = { value, at: Date.now() };
    return value;
  }

  async adminMaintenance(): Promise<AdminMaintenance> {
    const value = await this.maintenance(true);
    const [last] = (await this.dataSource.query(
      `SELECT a.created_at, u.name AS full_name, u.email
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
       WHERE a.action LIKE 'settings.maintenance.%'
       ORDER BY a.created_at DESC LIMIT 1`,
    )) as { created_at: Date; full_name: string | null; email: string | null }[];
    return {
      ...value,
      updatedAt: last?.created_at.toISOString() ?? null,
      updatedBy: last ? (last.full_name ?? last.email) : null,
    };
  }

  async updateMaintenance(actorId: string, raw: MaintenanceInput): Promise<AdminMaintenance> {
    const input = maintenanceInputSchema.parse(raw);
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(MarketplaceSettings).update(1, {
        maintenanceEnabled: input.enabled,
        maintenanceUntil: input.until ? new Date(input.until) : null,
        maintenanceNotes: input.notes,
      });
      await this.audit.record(
        {
          actorId,
          action: input.enabled ? 'settings.maintenance.on' : 'settings.maintenance.off',
          entity: 'marketplace_settings',
          metadata: { until: input.until },
        },
        manager,
      );
    });
    this.maintenanceCache = null;
    return this.adminMaintenance();
  }
}
