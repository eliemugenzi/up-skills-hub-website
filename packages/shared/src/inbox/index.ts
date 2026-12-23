import { z } from 'zod';
import { traineeActivitySchema } from '../trainees/index.js';

/*
 * AD10 Inbox (FR-ADM-07): contact messages (FR-CNT-02) and service requests
 * (FR-SRV-02) from the public site, each with a status, internal notes and
 * an activity log. The public forms use contactMessageSchema and
 * serviceRequestSchema from ../leads.
 */

export const InboxKind = {
  CONTACT: 'CONTACT',
  SERVICE_REQUEST: 'SERVICE_REQUEST',
} as const;
export type InboxKind = (typeof InboxKind)[keyof typeof InboxKind];
export const INBOX_KINDS = [InboxKind.CONTACT, InboxKind.SERVICE_REQUEST] as const;

export const InboxStatus = {
  NEW: 'NEW',
  IN_PROGRESS: 'IN_PROGRESS',
  CLOSED: 'CLOSED',
} as const;
export type InboxStatus = (typeof InboxStatus)[keyof typeof InboxStatus];
export const INBOX_STATUSES = [
  InboxStatus.NEW,
  InboxStatus.IN_PROGRESS,
  InboxStatus.CLOSED,
] as const;

export const INBOX_PAGE_SIZE = 25;
export const INBOX_NOTE_MAX = 1000;

export const inboxListQuerySchema = z.object({
  kind: z.enum(INBOX_KINDS).default(InboxKind.CONTACT),
  /** Empty means every status. */
  status: z.enum(INBOX_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export type InboxListQuery = z.input<typeof inboxListQuerySchema>;

/** CSV export: the same filters, every page. */
export const inboxExportQuerySchema = inboxListQuerySchema.omit({ page: true });

export const inboxItemSummarySchema = z.object({
  id: z.uuid(),
  kind: z.enum(INBOX_KINDS),
  status: z.enum(INBOX_STATUSES),
  fullName: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  /** Contact messages only. */
  subject: z.string().nullable(),
  /** Service requests only. */
  organisation: z.string().nullable(),
  serviceSlug: z.string().nullable(),
  /** Whole RWF; service requests only, optional. */
  budget: z.number().int().nullable(),
  /** The start of the message or description, for the list. */
  preview: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type InboxItemSummary = z.infer<typeof inboxItemSummarySchema>;

const statusCountsSchema = z.object({
  NEW: z.number().int(),
  IN_PROGRESS: z.number().int(),
  CLOSED: z.number().int(),
});

export const inboxCountsSchema = z.object({
  CONTACT: statusCountsSchema,
  SERVICE_REQUEST: statusCountsSchema,
});
export type InboxCounts = z.infer<typeof inboxCountsSchema>;

export const inboxListResponseSchema = z.object({
  items: z.array(inboxItemSummarySchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  counts: inboxCountsSchema,
});
export type InboxListResponse = z.infer<typeof inboxListResponseSchema>;

export const inboxNoteSchema = z.object({
  id: z.uuid(),
  body: z.string(),
  author: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type InboxNote = z.infer<typeof inboxNoteSchema>;

export const inboxItemDetailSchema = inboxItemSummarySchema.extend({
  /** The full message or description. */
  message: z.string(),
  notes: z.array(inboxNoteSchema),
  activity: z.array(traineeActivitySchema),
});
export type InboxItemDetail = z.infer<typeof inboxItemDetailSchema>;

export const inboxItemResponseSchema = z.object({ item: inboxItemDetailSchema });

export const setInboxStatusSchema = z.object({ status: z.enum(INBOX_STATUSES) });
export type SetInboxStatusInput = z.infer<typeof setInboxStatusSchema>;

export const addInboxNoteSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Write a note first.')
    .max(INBOX_NOTE_MAX, `Use at most ${INBOX_NOTE_MAX} characters.`),
});
export type AddInboxNoteInput = z.infer<typeof addInboxNoteSchema>;

/** The list preview: the start of the text on one line, at most 140 characters. */
export function inboxPreview(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.length > 140 ? `${clean.slice(0, 139).trimEnd()}…` : clean;
}
