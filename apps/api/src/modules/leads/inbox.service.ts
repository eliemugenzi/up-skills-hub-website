import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type AddInboxNoteInput,
  type ContactMessageInput,
  ErrorCode,
  INBOX_PAGE_SIZE,
  type InboxCounts,
  type InboxItemDetail,
  type InboxItemSummary,
  InboxKind,
  type InboxListResponse,
  InboxStatus,
  inboxExportQuerySchema,
  inboxListQuerySchema,
  inboxPreview,
  Role,
  type ServiceRequestInput,
  type TraineeActivity,
  UserStatus,
  toInternationalPhone,
} from '@up-skills-hub/shared';
import { Brackets, DataSource, In, Repository, type SelectQueryBuilder } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditLog } from '../audit/audit-log.entity';
import { AuditService } from '../audit/audit.service';
import { ContentService } from '../content/content.service';
import { MailerService } from '../mailer/mailer.service';
import { newInboxMessageEmail } from '../mailer/templates';
import { csvCell } from '../registrations/registrations-csv';
import { User } from '../users/user.entity';
import { displayNameOf } from '../users/users.service';
import { InboxMessage } from './inbox-message.entity';
import { InboxNote } from './inbox-note.entity';

const AUDIT_ENTITY = 'inbox_message';
const ACTIVITY_LIMIT = 50;
const EXPORT_LIMIT = 5000;

function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

/**
 * AD10 Inbox (FR-ADM-07): stores contact messages (FR-CNT-02) and service
 * requests (FR-SRV-02) from the public site, tells every active admin by
 * email, and lets staff triage them: status, internal notes, CSV export.
 * Nothing is sent back to the sender automatically (no open mail relay).
 */
@Injectable()
export class InboxService {
  private readonly logger = new Logger(InboxService.name);

  constructor(
    @InjectRepository(InboxMessage) private readonly messages: Repository<InboxMessage>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
    private readonly content: ContentService,
  ) {}

  async submitContact(input: ContactMessageInput): Promise<void> {
    const saved = await this.messages.save(
      this.messages.create({
        kind: InboxKind.CONTACT,
        fullName: input.fullName,
        email: input.email.trim().toLowerCase(),
        phone: input.phone ? toInternationalPhone(input.phone) : null,
        subject: input.subject,
        message: input.message,
        consentedAt: new Date(),
      }),
    );
    await this.notifyStaff(saved);
  }

  /** The service must be one shown on the website (FR-SRV-02). */
  async submitServiceRequest(input: ServiceRequestInput): Promise<void> {
    const serviceName = await this.content.visibleServiceName(input.serviceSlug);
    if (!serviceName) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_FAILED,
        'Choose a service.',
        [{ path: ['serviceSlug'], message: 'Choose a service.' }],
      );
    }
    const saved = await this.messages.save(
      this.messages.create({
        kind: InboxKind.SERVICE_REQUEST,
        fullName: input.fullName,
        email: input.email.trim().toLowerCase(),
        phone: toInternationalPhone(input.phone),
        organisation: input.organisation?.trim() || null,
        serviceSlug: input.serviceSlug,
        budget: input.budget ?? null,
        message: input.description,
        consentedAt: new Date(),
      }),
    );
    await this.notifyStaff(saved, serviceName);
  }

  async list(query: z.output<typeof inboxListQuerySchema>): Promise<InboxListResponse> {
    const builder = this.filtered(query)
      .orderBy('message.createdAt', 'DESC')
      .skip((query.page - 1) * INBOX_PAGE_SIZE)
      .take(INBOX_PAGE_SIZE);
    const [rows, total] = await builder.getManyAndCount();
    return {
      items: rows.map(toSummary),
      total,
      page: query.page,
      pageSize: INBOX_PAGE_SIZE,
      counts: await this.counts(),
    };
  }

  /** Items in each kind and status, for the tabs and the sidebar. */
  async counts(): Promise<InboxCounts> {
    const rows = await this.messages
      .createQueryBuilder('message')
      .select('message.kind', 'kind')
      .addSelect('message.status', 'status')
      .addSelect('COUNT(*)::int', 'count')
      .groupBy('message.kind')
      .addGroupBy('message.status')
      .getRawMany<{ kind: InboxKind; status: InboxStatus; count: number }>();
    const empty = () => ({ NEW: 0, IN_PROGRESS: 0, CLOSED: 0 });
    const counts: InboxCounts = { CONTACT: empty(), SERVICE_REQUEST: empty() };
    for (const row of rows) counts[row.kind][row.status] = row.count;
    return counts;
  }

  async get(id: string): Promise<InboxItemDetail> {
    const message = await this.find(id);
    const notes = await this.dataSource.getRepository(InboxNote).find({
      where: { messageId: id },
      order: { createdAt: 'ASC' },
    });
    const logs = await this.dataSource.getRepository(AuditLog).find({
      where: { entity: AUDIT_ENTITY, entityId: id },
      order: { createdAt: 'DESC' },
      take: ACTIVITY_LIMIT,
    });
    const names = await this.namesOf([
      ...notes.map((note) => note.authorId),
      ...logs.map((log) => log.actorId),
    ]);
    const activity: TraineeActivity[] = logs.map((log) => ({
      id: log.id,
      action: log.action,
      at: log.createdAt.toISOString(),
      actor: log.actorId ? (names.get(log.actorId) ?? null) : null,
      detail: typeof log.metadata?.to === 'string' ? log.metadata.to : null,
    }));
    activity.push({
      id: 'received',
      action: 'inbox.received',
      at: message.createdAt.toISOString(),
      actor: message.fullName,
      detail: null,
    });
    return {
      ...toSummary(message),
      message: message.message,
      notes: notes.map((note) => ({
        id: note.id,
        body: note.body,
        author: note.authorId ? (names.get(note.authorId) ?? null) : null,
        createdAt: note.createdAt.toISOString(),
      })),
      activity,
    };
  }

  async setStatus(id: string, status: InboxStatus, actorId: string): Promise<InboxItemDetail> {
    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(InboxMessage);
      const message = await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!message) throw notFound();
      if (message.status === status) return;
      const from = message.status;
      await repo.update(id, { status });
      await this.audit.record(
        {
          actorId,
          action: 'inbox.status',
          entity: AUDIT_ENTITY,
          entityId: id,
          metadata: { from, to: status },
        },
        manager,
      );
    });
    return this.get(id);
  }

  /** Adding the first note to a new item also marks it In progress. */
  async addNote(id: string, input: AddInboxNoteInput, actorId: string): Promise<InboxItemDetail> {
    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(InboxMessage);
      const message = await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!message) throw notFound();
      await manager
        .getRepository(InboxNote)
        .insert({ messageId: id, authorId: actorId, body: input.body });
      // A first note on a new item moves it to In progress, recorded on the note's line.
      const moved = message.status === InboxStatus.NEW;
      if (moved) await repo.update(id, { status: InboxStatus.IN_PROGRESS });
      await this.audit.record(
        {
          actorId,
          action: 'inbox.note',
          entity: AUDIT_ENTITY,
          entityId: id,
          metadata: moved ? { from: InboxStatus.NEW, to: InboxStatus.IN_PROGRESS } : {},
        },
        manager,
      );
    });
    return this.get(id);
  }

  /** FR-ADM-07 export: every item matching the filters, opened cleanly by Excel. */
  async exportCsv(query: z.output<typeof inboxExportQuerySchema>): Promise<string> {
    const rows = await this.filtered(query)
      .orderBy('message.createdAt', 'DESC')
      .take(EXPORT_LIMIT)
      .getMany();
    const contact = query.kind === InboxKind.CONTACT;
    const columns = contact
      ? ['Received', 'Status', 'Name', 'Email', 'Phone', 'Subject', 'Message']
      : [
          'Received',
          'Status',
          'Name',
          'Organisation',
          'Email',
          'Phone',
          'Service',
          'Budget (RWF)',
          'Need',
        ];
    const lines = rows.map((row) =>
      contact
        ? [
            row.createdAt.toISOString(),
            row.status,
            row.fullName,
            row.email,
            row.phone,
            row.subject,
            row.message,
          ]
        : [
            row.createdAt.toISOString(),
            row.status,
            row.fullName,
            row.organisation,
            row.email,
            row.phone,
            row.serviceSlug,
            row.budget,
            row.message,
          ],
    );
    return `\uFEFF${[columns, ...lines].map((line) => line.map(csvCell).join(',')).join('\r\n')}\r\n`;
  }

  private filtered(query: {
    kind: InboxKind;
    status?: InboxStatus;
    q?: string;
  }): SelectQueryBuilder<InboxMessage> {
    const builder = this.messages
      .createQueryBuilder('message')
      .where('message.kind = :kind', { kind: query.kind });
    if (query.status) builder.andWhere('message.status = :status', { status: query.status });
    if (query.q) {
      const q = likePattern(query.q);
      builder.andWhere(
        new Brackets((where) =>
          where
            .where('message.fullName ILIKE :q', { q })
            .orWhere('message.email ILIKE :q', { q })
            .orWhere("coalesce(message.subject, '') ILIKE :q", { q })
            .orWhere("coalesce(message.organisation, '') ILIKE :q", { q })
            .orWhere("coalesce(message.serviceSlug, '') ILIKE :q", { q })
            .orWhere('message.message ILIKE :q', { q }),
        ),
      );
    }
    return builder;
  }

  private async find(id: string): Promise<InboxMessage> {
    const message = await this.messages.findOneBy({ id });
    if (!message) throw notFound();
    return message;
  }

  private async namesOf(ids: (string | null)[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (!unique.length) return new Map();
    const users = await this.dataSource.getRepository(User).find({
      where: { id: In(unique) },
      relations: { traineeProfile: true, employerProfile: true },
    });
    return new Map(users.map((user) => [user.id, displayNameOf(user)]));
  }

  /** Every active admin gets a short alert; a failed email never loses the message. */
  private async notifyStaff(message: InboxMessage, serviceName?: string): Promise<void> {
    const web = this.config.get('WEB_ORIGIN', { infer: true });
    const path =
      message.kind === InboxKind.CONTACT ? '/admin/inbox' : '/admin/inbox/service-requests';
    const url = new URL(`${path}?id=${message.id}`, web).toString();
    const alert = newInboxMessageEmail(
      {
        kind: message.kind,
        fullName: message.fullName,
        email: message.email,
        phone: message.phone,
        subjectLine:
          message.kind === InboxKind.CONTACT
            ? (message.subject ?? '')
            : (serviceName ?? message.serviceSlug ?? ''),
        organisation: message.organisation,
      },
      url,
    );
    const admins = await this.dataSource
      .getRepository(User)
      .findBy({ role: Role.ADMIN, status: UserStatus.ACTIVE });
    for (const admin of admins) {
      if (!admin.email) continue;
      try {
        await this.mailer.send(admin.email, alert);
      } catch {
        this.logger.warn(`Inbox alert "${alert.subject}" was not sent; the message is saved.`);
      }
    }
  }
}

function notFound(): ApiException {
  return new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'This message was not found.');
}

function toSummary(message: InboxMessage): InboxItemSummary {
  return {
    id: message.id,
    kind: message.kind,
    status: message.status,
    fullName: message.fullName,
    email: message.email,
    phone: message.phone,
    subject: message.subject,
    organisation: message.organisation,
    serviceSlug: message.serviceSlug,
    budget: message.budget,
    preview: inboxPreview(message.message),
    createdAt: message.createdAt.toISOString(),
  };
}
