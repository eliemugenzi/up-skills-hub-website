import { type Message } from '@up-skills-hub/shared';

const KIGALI = 'Africa/Kigali';
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: KIGALI,
});
const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: KIGALI });
const shortDay = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: KIGALI,
});
const fullDay = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: KIGALI,
});

/** "14:20", Kigali time. */
export const messageTime = (iso: string) => timeFormat.format(new Date(iso));

/** YYYY-MM-DD in Kigali, to group messages by day. */
export const dayKey = (value: string | Date) => dayKeyFormat.format(new Date(value));

/** The day separator: Today, Yesterday or "26 Dec 2026". */
export function dayLabel(
  iso: string,
  labels: { today: string; yesterday: string },
  now = new Date(),
) {
  const key = dayKey(iso);
  if (key === dayKey(now)) return labels.today;
  if (key === dayKey(new Date(now.getTime() - 86_400_000))) return labels.yesterday;
  return fullDay.format(new Date(iso));
}

/** In the conversation list: a time today, else "22 Dec". */
export function listTime(iso: string, now = new Date()) {
  return dayKey(iso) === dayKey(now) ? messageTime(iso) : shortDay.format(new Date(iso));
}

/** "27 Dec, 16:40" for platform lines. */
export const eventWhen = (iso: string) => `${shortDay.format(new Date(iso))}, ${messageTime(iso)}`;

/** "4.2 MB", "240 KB". */
export function fileSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Adds a message once, keeping the list oldest first (the sender gets it twice). */
export function withMessage(list: Message[], message: Message): Message[] {
  if (list.some((existing) => existing.id === message.id)) return list;
  const next = [...list, message];
  next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return next;
}
