import { z } from 'zod';
import { taskDisputeSchema } from '../disputes/task-dispute.js';
import { TaskStatus } from '../enums/index.js';

/*
 * Phase 4, PR 2: private messages between an employer and the trainee they
 * hired (E4, T4, FR-HIR-02, FR-EMP-05, FR-TRN-07). One thread per task,
 * opened at hire; text and files (10 MB each). New messages arrive live over
 * a socket; an email follows only if they stay unread.
 */

export const MESSAGE_BODY_MAX = 2000;
export const MESSAGES_PAGE_SIZE = 50;

/** Socket.IO is served under /api so the web app's /api proxy carries it. */
export const MESSAGES_SOCKET_PATH = '/api/socket.io';

/** What can be attached: checked from the file's bytes, not its name. */
export const MESSAGE_ATTACHMENT = {
  maxBytes: 10 * 1024 * 1024,
  mimeTypes: [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip',
  ],
  /** For the file picker's accept attribute. */
  extensions: '.pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx,.zip',
} as const;
export type MessageAttachmentType = (typeof MESSAGE_ATTACHMENT.mimeTypes)[number];

/**
 * The real type of a message attachment from its bytes, else null. ZIPs are
 * told apart by the folder Office keeps its content in.
 */
export function detectMessageAttachmentType(bytes: Uint8Array): MessageAttachmentType | null {
  const starts = (sig: number[], at = 0) => sig.every((byte, index) => bytes[at + index] === byte);
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf';
  if (starts([0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  if (starts([0x50, 0x4b, 0x03, 0x04])) {
    const end = Math.min(bytes.length, 64 * 1024);
    let head = '';
    for (let i = 0; i < end; i += 1) head += String.fromCharCode(bytes[i]!);
    if (head.includes('word/')) {
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    }
    if (head.includes('xl/')) {
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    }
    if (head.includes('ppt/')) {
      return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    }
    return 'application/zip';
  }
  return null;
}

/** Lines the platform writes into a thread itself. */
export const MessageEvent = {
  HIRED: 'HIRED',
  MARKED_DONE: 'MARKED_DONE',
  COMPLETED: 'COMPLETED',
  DISPUTE_OPENED: 'DISPUTE_OPENED',
  DISPUTE_RESOLVED: 'DISPUTE_RESOLVED',
} as const;
export type MessageEvent = (typeof MessageEvent)[keyof typeof MessageEvent];

export const messageAttachmentSchema = z.object({
  name: z.string(),
  size: z.number().int(),
  type: z.string(),
  /** Download link, for the two people in the thread (and admins). */
  url: z.string(),
});
export type MessageAttachment = z.infer<typeof messageAttachmentSchema>;

export const messageSchema = z.object({
  id: z.uuid(),
  /** Null for platform lines (hired, marked done). */
  fromMe: z.boolean().nullable(),
  senderName: z.string().nullable(),
  body: z.string().nullable(),
  attachment: messageAttachmentSchema.nullable(),
  event: z.enum(MessageEvent).nullable(),
  createdAt: z.iso.datetime(),
});
export type Message = z.infer<typeof messageSchema>;

/** The other person in a thread, as the viewer sees them. Never phone or email. */
export const threadPartySchema = z.object({
  name: z.string(),
  imageUrl: z.string().nullable(),
});

export const threadSummarySchema = z.object({
  taskId: z.uuid(),
  taskTitle: z.string(),
  taskStatus: z.enum(TaskStatus),
  other: threadPartySchema,
  lastMessage: z
    .object({
      preview: z.string(),
      fromMe: z.boolean().nullable(),
      event: z.enum(MessageEvent).nullable(),
      createdAt: z.iso.datetime(),
    })
    .nullable(),
  unread: z.number().int(),
});
export type ThreadSummary = z.infer<typeof threadSummarySchema>;
export const threadListResponseSchema = z.object({ threads: z.array(threadSummarySchema) });

export const threadQuerySchema = z.object({
  /** Messages older than this message, for "load earlier". */
  before: z.uuid().optional(),
});

export const threadDetailSchema = z.object({
  taskId: z.uuid(),
  taskTitle: z.string(),
  taskStatus: z.enum(TaskStatus),
  /** The viewer's side of the thread. */
  viewerRole: z.enum(['EMPLOYER', 'TRAINEE']),
  other: threadPartySchema,
  agreedBudgetRwf: z.number().int(),
  dueOn: z.iso.date(),
  doneMarkedAt: z.iso.datetime().nullable(),
  /** When the other person last read the thread ("Seen"). */
  otherReadAt: z.iso.datetime().nullable(),
  canSend: z.boolean(),
  /** FR-HIR-07: the viewer can open a dispute now (in progress, or within 14 days of completion). */
  canDispute: z.boolean(),
  /** The task's latest dispute, if any. */
  dispute: taskDisputeSchema.nullable(),
  /** Oldest first. */
  messages: z.array(messageSchema),
  hasEarlier: z.boolean(),
});
export type ThreadDetail = z.infer<typeof threadDetailSchema>;
export const threadDetailResponseSchema = z.object({ thread: threadDetailSchema });

/** The text part of a message; sent as a form field beside an optional file. */
export const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .max(MESSAGE_BODY_MAX, `Use at most ${MESSAGE_BODY_MAX} characters.`)
    .optional()
    .transform((value) => (value ? value : undefined)),
});
export type SendMessageInput = z.input<typeof sendMessageSchema>;

export const messageResponseSchema = z.object({ message: messageSchema });
export const unreadCountResponseSchema = z.object({ unread: z.number().int() });
export const readResponseSchema = z.object({ readAt: z.iso.datetime() });

/** Socket events from the API to a signed-in user. */
export const SocketEvent = {
  MESSAGE: 'message',
  READ: 'read',
  UNREAD: 'unread',
} as const;

/** `message`: a new line in one of the user's threads, `fromMe` set for them (the sender gets it too). */
export type SocketMessagePayload = { taskId: string; message: Message };
/** `read`: the other person read the thread up to `readAt`. */
export type SocketReadPayload = { taskId: string; readAt: string };
/** `unread`: the user's unread message count changed (sidebar badge, every open tab). */
export type SocketUnreadPayload = { unread: number };
