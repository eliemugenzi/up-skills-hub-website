import { canOpenDispute, latestDispute } from '../disputes/dispute-view';
import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import {
  detectMessageAttachmentType,
  ErrorCode,
  MESSAGE_ATTACHMENT,
  MESSAGES_PAGE_SIZE,
  MessageEvent,
  type Message as MessageDto,
  type ThreadDetail,
  type ThreadSummary,
  TaskStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { logoUrl } from '../employers/company-profile.service';
import { MailerService } from '../mailer/mailer.service';
import { unreadMessagesEmail } from '../mailer/templates';
import { StorageService } from '../storage/storage.service';
import { type UploadedFile } from '../tasks/tasks.service';
import { Message } from './message.entity';
import { MessageThread } from './message-thread.entity';
import { MessagesGateway } from './messages.gateway';

const notFound = (what = 'Conversation') =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, `${what} not found.`);
const invalid = (message: string) =>
  new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message);

/** Statuses in which the two sides can still write (the thread opens at hire). */
const OPEN_FOR_MESSAGES: TaskStatus[] = [
  TaskStatus.IN_PROGRESS,
  TaskStatus.COMPLETED,
  TaskStatus.DISPUTED,
];

/** An unread message waits this long before it is emailed. */
const EMAIL_AFTER_MINUTES = 5;
/** And a side is emailed at most once per this many minutes per thread. */
const EMAIL_EVERY_MINUTES = 15;

type Side = 'EMPLOYER' | 'TRAINEE';

interface ThreadRow {
  id: string;
  task_id: string;
  title: string;
  status: TaskStatus;
  employer_user_id: string;
  trainee_user_id: string;
  employer_read_at: Date | null;
  trainee_read_at: Date | null;
  employer_name: string;
  employer_logo: string | null;
  trainee_name: string;
  trainee_photo: string | null;
  agreed_budget_rwf: number;
  due_on: string;
  done_marked_at: Date | null;
  completed_at: Date | null;
}

/** Where the two people in a thread (and admins) download an attachment. */
export const messageFileUrl = (messageId: string) => `/api/messages/files/${messageId}`;
/** Where the employer sees the trainee's photo: the applicant file route. */
const traineePhotoUrl = (name: string) => `/api/employer/applicant-files/${name}`;

/**
 * Phase 4, PR 2: the private threads between employers and the trainees
 * they hired (FR-HIR-02, FR-EMP-05, FR-TRN-07). New lines go out live
 * through MessagesGateway; unread ones are emailed after a few minutes.
 */
@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly mailer: MailerService,
    private readonly gateway: MessagesGateway,
    private readonly config: ConfigService<Env, true>,
  ) {}

  // Called by hiring (inside its transaction), then published after commit.

  /** Opens the task's thread at hire with a "hired" line; returns what to publish. */
  async openThread(
    manager: EntityManager,
    taskId: string,
    employerUserId: string,
    traineeUserId: string,
  ): Promise<() => void> {
    const repo = manager.getRepository(MessageThread);
    const thread =
      (await repo.findOneBy({ taskId })) ??
      (await repo.save(repo.create({ taskId, employerUserId, traineeUserId })));
    return this.postEvent(manager, thread, MessageEvent.HIRED);
  }

  /** Writes a platform line (e.g. marked done) into a task's thread; returns what to publish. */
  async postTaskEvent(
    manager: EntityManager,
    taskId: string,
    event: MessageEvent,
    extra: { senderUserId?: string; body?: string } = {},
  ): Promise<() => void> {
    const thread = await manager.getRepository(MessageThread).findOneBy({ taskId });
    return thread ? this.postEvent(manager, thread, event, extra) : () => undefined;
  }

  // E4 / T4

  async threads(userId: string): Promise<ThreadSummary[]> {
    const rows = (await this.dataSource.query(
      `SELECT th.task_id, t.title, t.status, th.employer_user_id,
              e.name AS employer_name, e.logo_url AS employer_logo,
              p.full_name AS trainee_name, p.photo_url AS trainee_photo,
              lm.body, lm.file_name, lm.event, lm.sender_user_id, lm.created_at AS last_at,
              (SELECT count(*)::int FROM messages m
               WHERE m.thread_id = th.id AND m.sender_user_id IS NOT NULL AND m.sender_user_id <> $1
                 AND m.created_at > coalesce(
                   CASE WHEN th.employer_user_id = $1 THEN th.employer_read_at ELSE th.trainee_read_at END,
                   '-infinity')) AS unread
       FROM message_threads th
       JOIN tasks t ON t.id = th.task_id
       JOIN employer_profiles e ON e.user_id = th.employer_user_id
       JOIN trainee_profiles p ON p.user_id = th.trainee_user_id
       LEFT JOIN LATERAL (SELECT * FROM messages m WHERE m.thread_id = th.id
                          ORDER BY m.created_at DESC LIMIT 1) lm ON true
       WHERE th.employer_user_id = $1 OR th.trainee_user_id = $1
       ORDER BY th.last_message_at DESC`,
      [userId],
    )) as {
      task_id: string;
      title: string;
      status: TaskStatus;
      employer_user_id: string;
      employer_name: string;
      employer_logo: string | null;
      trainee_name: string;
      trainee_photo: string | null;
      body: string | null;
      file_name: string | null;
      event: MessageEvent | null;
      sender_user_id: string | null;
      last_at: Date | null;
      unread: number;
    }[];
    return rows.map((row) => {
      const employer = row.employer_user_id === userId;
      return {
        taskId: row.task_id,
        taskTitle: row.title,
        taskStatus: row.status,
        other: employer
          ? {
              name: row.trainee_name,
              imageUrl: row.trainee_photo ? traineePhotoUrl(row.trainee_photo) : null,
            }
          : { name: row.employer_name, imageUrl: logoUrl(row.employer_logo) },
        lastMessage: row.last_at
          ? {
              preview: (row.body ?? row.file_name ?? '').slice(0, 120),
              fromMe: row.sender_user_id === null ? null : row.sender_user_id === userId,
              event: row.event,
              createdAt: row.last_at.toISOString(),
            }
          : null,
        unread: row.unread,
      };
    });
  }

  async unreadCount(userId: string): Promise<number> {
    const [row] = (await this.dataSource.query(
      `SELECT count(*)::int AS unread FROM messages m JOIN message_threads th ON th.id = m.thread_id
       WHERE (th.employer_user_id = $1 OR th.trainee_user_id = $1)
         AND m.sender_user_id IS NOT NULL AND m.sender_user_id <> $1
         AND m.created_at > coalesce(
           CASE WHEN th.employer_user_id = $1 THEN th.employer_read_at ELSE th.trainee_read_at END,
           '-infinity')`,
      [userId],
    )) as [{ unread: number }];
    return row.unread;
  }

  async thread(userId: string, taskId: string, before?: string): Promise<ThreadDetail> {
    const row = await this.threadRow(userId, taskId);
    const side = this.sideOf(row, userId);
    const params: unknown[] = [row.id, MESSAGES_PAGE_SIZE + 1];
    let older = '';
    if (before) {
      params.push(before);
      older = `AND m.created_at < (SELECT created_at FROM messages WHERE id = $3 AND thread_id = $1)`;
    }
    const messages = (await this.dataSource.getRepository(Message).query(
      `SELECT m.* FROM messages m WHERE m.thread_id = $1 ${older}
       ORDER BY m.created_at DESC LIMIT $2`,
      params,
    )) as RawMessage[];
    const hasEarlier = messages.length > MESSAGES_PAGE_SIZE;
    const page = messages.slice(0, MESSAGES_PAGE_SIZE).reverse();
    const names = this.namesOf(row);
    return {
      taskId: row.task_id,
      taskTitle: row.title,
      taskStatus: row.status,
      viewerRole: side,
      other: this.otherOf(row, side),
      agreedBudgetRwf: row.agreed_budget_rwf,
      dueOn: row.due_on,
      doneMarkedAt: row.done_marked_at?.toISOString() ?? null,
      otherReadAt:
        (side === 'EMPLOYER' ? row.trainee_read_at : row.employer_read_at)?.toISOString() ?? null,
      canSend: OPEN_FOR_MESSAGES.includes(row.status),
      canDispute: canOpenDispute(row.status, row.completed_at),
      dispute: await latestDispute(this.dataSource, row.task_id, userId),
      messages: page.map((message) => toDto(fromRaw(message), userId, names)),
      hasEarlier,
    };
  }

  /** FR-HIR-02: text, a file (10 MB, checked from its bytes), or both. */
  async send(
    userId: string,
    taskId: string,
    body: string | undefined,
    file: UploadedFile | undefined,
  ): Promise<MessageDto> {
    const row = await this.threadRow(userId, taskId);
    if (!OPEN_FOR_MESSAGES.includes(row.status)) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        ErrorCode.CONFLICT,
        'This conversation is closed.',
      );
    }
    if (!body && !file) throw invalid('Write a message or attach a file.');
    let stored: { key: string; name: string; size: number; type: string } | null = null;
    if (file) {
      if (file.size > MESSAGE_ATTACHMENT.maxBytes) throw invalid('Files can be up to 10 MB.');
      const type = detectMessageAttachmentType(new Uint8Array(file.buffer));
      if (!type) {
        throw invalid('Attach a PDF, image (PNG, JPG, WebP), Word, Excel, PowerPoint or ZIP file.');
      }
      const key = `messages/${row.id}/${randomUUID()}`;
      await this.storage.put(key, file.buffer, type);
      stored = { key, name: safeFileName(file.originalname), size: file.size, type };
    }
    const saved = await this.dataSource.transaction(async (manager) => {
      const message = await manager.getRepository(Message).save(
        manager.getRepository(Message).create({
          threadId: row.id,
          senderUserId: userId,
          body: body ?? null,
          fileKey: stored?.key ?? null,
          fileName: stored?.name ?? null,
          fileSize: stored?.size ?? null,
          fileType: stored?.type ?? null,
          event: null,
        }),
      );
      // Writing counts as reading everything before it.
      const readColumn =
        this.sideOf(row, userId) === 'EMPLOYER' ? 'employer_read_at' : 'trainee_read_at';
      await manager.query(
        `UPDATE message_threads SET last_message_at = $2, ${readColumn} = $2, updated_at = now() WHERE id = $1`,
        [row.id, message.createdAt],
      );
      return message;
    });
    this.publish(row, saved);
    const recipient = row.employer_user_id === userId ? row.trainee_user_id : row.employer_user_id;
    void this.pushUnread(recipient);
    return toDto(saved, userId, this.namesOf(row));
  }

  async markRead(userId: string, taskId: string): Promise<string> {
    const row = await this.threadRow(userId, taskId);
    const side = this.sideOf(row, userId);
    const column = side === 'EMPLOYER' ? 'employer_read_at' : 'trainee_read_at';
    const [[updated]] = (await this.dataSource.query(
      `UPDATE message_threads SET ${column} = greatest(coalesce(${column}, '-infinity'), clock_timestamp()),
         updated_at = now() WHERE id = $1 RETURNING ${column} AS read_at`,
      [row.id],
    )) as [[{ read_at: Date }], number];
    const readAt = updated.read_at.toISOString();
    const other = side === 'EMPLOYER' ? row.trainee_user_id : row.employer_user_id;
    this.gateway.toUser(other, 'read', { taskId, readAt });
    // The reader's other tabs and pages update their badge too.
    void this.pushUnread(userId);
    return readAt;
  }

  /** An attachment, for the two people in the thread or an admin. */
  async file(user: { id: string; role: string }, messageId: string) {
    const [row] = (await this.dataSource.query(
      `SELECT m.file_key, m.file_name, m.file_type FROM messages m
       JOIN message_threads th ON th.id = m.thread_id
       WHERE m.id = $1 AND m.file_key IS NOT NULL
         AND ($3 = 'ADMIN' OR th.employer_user_id = $2 OR th.trainee_user_id = $2)`,
      [messageId, user.id, user.role],
    )) as { file_key: string; file_name: string; file_type: string }[];
    if (!row) return null;
    const stored = await this.storage.get(row.file_key);
    return stored ? { ...stored, name: row.file_name, contentType: row.file_type } : null;
  }

  // Unread emails

  @Cron('* * * * *', { name: 'unread-messages', disabled: process.env.NODE_ENV === 'test' })
  async run(): Promise<void> {
    const sent = await this.emailUnread();
    if (sent) this.logger.log(`Emailed ${sent} unread-message reminder(s).`);
  }

  /**
   * Emails each side about messages that stayed unread for a few minutes:
   * once per unread stretch, and at most every 15 minutes per thread.
   * Returns how many emails went out.
   */
  async emailUnread(): Promise<number> {
    let sent = 0;
    for (const side of ['EMPLOYER', 'TRAINEE'] as const) {
      const me = side === 'EMPLOYER' ? 'employer' : 'trainee';
      const rows = (await this.dataSource.query(
        `SELECT th.id, th.task_id, t.title, u.email,
                CASE WHEN $1 = 'EMPLOYER' THEN e.contact_person ELSE p.full_name END AS recipient,
                CASE WHEN $1 = 'EMPLOYER' THEN p.full_name ELSE e.name END AS sender,
                count(m.id)::int AS unread
         FROM message_threads th
         JOIN tasks t ON t.id = th.task_id
         JOIN employer_profiles e ON e.user_id = th.employer_user_id
         JOIN trainee_profiles p ON p.user_id = th.trainee_user_id
         JOIN users u ON u.id = th.${me}_user_id AND u.status = 'ACTIVE' AND u.email IS NOT NULL
         JOIN messages m ON m.thread_id = th.id AND m.sender_user_id IS NOT NULL
           AND m.sender_user_id <> th.${me}_user_id
           AND m.created_at > coalesce(th.${me}_read_at, '-infinity')
         GROUP BY th.id, t.title, u.email, e.contact_person, p.full_name, e.name
         HAVING min(m.created_at) < now() - interval '${EMAIL_AFTER_MINUTES} minutes'
            AND (th.${me}_emailed_at IS NULL
                 OR (th.${me}_emailed_at < min(m.created_at)
                     AND th.${me}_emailed_at < now() - interval '${EMAIL_EVERY_MINUTES} minutes'))`,
        [side],
      )) as {
        id: string;
        task_id: string;
        title: string;
        email: string;
        recipient: string;
        sender: string;
        unread: number;
      }[];
      for (const row of rows) {
        await this.dataSource.query(
          `UPDATE message_threads SET ${me}_emailed_at = now() WHERE id = $1`,
          [row.id],
        );
        const url = `${this.web()}/${side === 'EMPLOYER' ? 'employer' : 'trainee'}/messages?task=${row.task_id}`;
        try {
          await this.mailer.send(
            row.email,
            unreadMessagesEmail({ title: row.title }, row.sender, row.recipient, row.unread, url),
          );
          sent += 1;
        } catch {
          this.logger.warn('An unread-message email was not sent.');
        }
      }
    }
    return sent;
  }

  // Helpers

  /** Sends a user their new unread count, for the sidebar badge on every page. */
  private async pushUnread(userId: string): Promise<void> {
    try {
      this.gateway.toUser(userId, 'unread', { unread: await this.unreadCount(userId) });
    } catch {
      this.logger.warn('Could not push an unread count.');
    }
  }

  /**
   * A platform line. A dispute being opened names who opened it (as the
   * sender); a resolution carries the admin's note as its body.
   */
  private async postEvent(
    manager: EntityManager,
    thread: MessageThread,
    event: MessageEvent,
    extra: { senderUserId?: string; body?: string } = {},
  ): Promise<() => void> {
    const message = await manager.getRepository(Message).save(
      manager.getRepository(Message).create({
        threadId: thread.id,
        event,
        senderUserId: extra.senderUserId ?? null,
        body: extra.body ?? null,
      }),
    );
    await manager.update(MessageThread, { id: thread.id }, { lastMessageAt: message.createdAt });
    return () =>
      void this.threadRowById(thread.id).then((row) => row && this.publish(row, message));
  }

  /** Sends a new line to both people, each with their own `fromMe`. */
  private publish(row: ThreadRow, message: Message) {
    const names = this.namesOf(row);
    for (const userId of [row.employer_user_id, row.trainee_user_id]) {
      this.gateway.toUser(userId, 'message', {
        taskId: row.task_id,
        message: toDto(message, userId, names),
      });
    }
  }

  private threadSelect() {
    return `SELECT th.id, th.task_id, t.title, t.status, th.employer_user_id, th.trainee_user_id,
                   th.employer_read_at, th.trainee_read_at,
                   e.name AS employer_name, e.logo_url AS employer_logo,
                   p.full_name AS trainee_name, p.photo_url AS trainee_photo,
                   t.agreed_budget_rwf, t.due_on::text AS due_on, t.done_marked_at, t.completed_at
            FROM message_threads th
            JOIN tasks t ON t.id = th.task_id
            JOIN employer_profiles e ON e.user_id = th.employer_user_id
            JOIN trainee_profiles p ON p.user_id = th.trainee_user_id`;
  }

  /** The thread of a task, if the user is one of its two people. */
  private async threadRow(userId: string, taskId: string): Promise<ThreadRow> {
    const [row] = (await this.dataSource.query(
      `${this.threadSelect()} WHERE th.task_id = $1 AND (th.employer_user_id = $2 OR th.trainee_user_id = $2)`,
      [taskId, userId],
    )) as ThreadRow[];
    if (!row) throw notFound();
    return row;
  }

  private async threadRowById(id: string): Promise<ThreadRow | null> {
    const [row] = (await this.dataSource.query(`${this.threadSelect()} WHERE th.id = $1`, [
      id,
    ])) as ThreadRow[];
    return row ?? null;
  }

  private sideOf(row: ThreadRow, userId: string): Side {
    return row.employer_user_id === userId ? 'EMPLOYER' : 'TRAINEE';
  }

  private otherOf(row: ThreadRow, side: Side) {
    return side === 'EMPLOYER'
      ? {
          name: row.trainee_name,
          imageUrl: row.trainee_photo ? traineePhotoUrl(row.trainee_photo) : null,
        }
      : { name: row.employer_name, imageUrl: logoUrl(row.employer_logo) };
  }

  private namesOf(row: ThreadRow): Map<string, string> {
    return new Map([
      [row.employer_user_id, row.employer_name],
      [row.trainee_user_id, row.trainee_name],
    ]);
  }

  private web() {
    return this.config.get('WEB_ORIGIN', { infer: true });
  }
}

interface RawMessage {
  id: string;
  created_at: Date;
  sender_user_id: string | null;
  body: string | null;
  file_key: string | null;
  file_name: string | null;
  file_size: number | null;
  file_type: string | null;
  event: MessageEvent | null;
}

function fromRaw(raw: RawMessage): Message {
  return Object.assign(new Message(), {
    id: raw.id,
    createdAt: raw.created_at,
    senderUserId: raw.sender_user_id,
    body: raw.body,
    fileKey: raw.file_key,
    fileName: raw.file_name,
    fileSize: raw.file_size,
    fileType: raw.file_type,
    event: raw.event,
  });
}

function toDto(message: Message, viewerId: string, names: Map<string, string>): MessageDto {
  return {
    id: message.id,
    fromMe: message.senderUserId === null ? null : message.senderUserId === viewerId,
    senderName: message.senderUserId ? (names.get(message.senderUserId) ?? null) : null,
    body: message.body,
    attachment:
      message.fileKey && message.fileName
        ? {
            name: message.fileName,
            size: message.fileSize ?? 0,
            type: message.fileType ?? 'application/octet-stream',
            url: messageFileUrl(message.id),
          }
        : null,
    event: message.event,
    createdAt: message.createdAt.toISOString(),
  };
}

/** A file name that is safe to show and to put in a download header. */
export function safeFileName(name: string): string {
  const cleaned = [...name.normalize('NFC')]
    .map((char) => (char.charCodeAt(0) < 32 || '\\/:*?"<>|'.includes(char) ? '_' : char))
    .join('')
    .trim();
  return (cleaned || 'file').slice(0, 200);
}
