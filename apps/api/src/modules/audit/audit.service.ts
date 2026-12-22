import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import { AuditLog } from './audit-log.entity';

export interface AuditEntry {
  actorId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

/** Writes AuditLog rows (CLAUDE.md: admin actions are audited). Pass a manager to join a transaction. */
@Injectable()
export class AuditService {
  constructor(@InjectRepository(AuditLog) private readonly logs: Repository<AuditLog>) {}

  async record(entry: AuditEntry, manager?: EntityManager): Promise<void> {
    const repo = manager ? manager.getRepository(AuditLog) : this.logs;
    const log = new AuditLog();
    log.actorId = entry.actorId;
    log.action = entry.action;
    log.entity = entry.entity;
    log.entityId = entry.entityId ?? null;
    log.metadata = entry.metadata ?? null;
    await repo.save(log);
  }
}
