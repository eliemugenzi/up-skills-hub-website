import {
  MemberKind,
  type RegistrationChoice,
  RegistrationStatus,
  type RegistrationSummary,
} from '@up-skills-hub/shared';
import { type badgeVariants } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

type BadgeTone = NonNullable<Parameters<typeof badgeVariants>[0]>['tone'];

/** DESIGN.md §7 status badges: the word is always shown, the colour only adds to it. */
export const STATUS_TONES: Record<RegistrationStatus, BadgeTone> = {
  NEW: 'warning',
  PAYMENT_RECEIVED: 'growth',
  CONFIRMED: 'info',
  ACCOUNT_CREATED: 'success',
  CANCELLED: 'error',
};

export const TRACK_TONES: Record<MemberKind, BadgeTone> = {
  TRAINEE: 'skill',
  INTERN: 'growth',
};

export const STATUS_ORDER = Object.values(RegistrationStatus);

/** In page URLs the track reads as "training" or "internship" (NFR-08). */
const TRACK_URL = { TRAINEE: 'training', INTERN: 'internship' } as const;

export function trackToUrl(track: MemberKind): string {
  return TRACK_URL[track];
}

export function trackFromUrl(value: string | undefined): MemberKind | null {
  if (value === TRACK_URL.TRAINEE) return MemberKind.TRAINEE;
  if (value === TRACK_URL.INTERN) return MemberKind.INTERN;
  return null;
}

export function statusFromUrl(value: string | undefined): RegistrationStatus {
  return fromUrlValue(STATUS_ORDER, value) ?? RegistrationStatus.NEW;
}

export type RegistrationsView = {
  status: RegistrationStatus;
  track: MemberKind | null;
  q: string;
};

/** The page URL for a view, keeping only what differs from the defaults. */
export function registrationsHref(view: RegistrationsView, id?: string): string {
  const params = new URLSearchParams();
  if (view.status !== RegistrationStatus.NEW) params.set('status', toUrlValue(view.status));
  if (view.track) params.set('track', trackToUrl(view.track));
  if (view.q) params.set('q', view.q);
  if (id) params.set('id', id);
  const query = params.toString();
  return `/admin/registrations${query ? `?${query}` : ''}`;
}

/** "Frontend Development + English B1"; the internship shows as its track. */
export function choicesSummary(
  choices: Pick<RegistrationChoice, 'programName' | 'optionLabel'>[],
): string {
  return choices.map((choice) => choice.optionLabel ?? choice.programName).join(' + ');
}

/** The mode shown on a list row: the first choice's mode, if it has one. */
export function mainMode(registration: Pick<RegistrationSummary, 'choices'>) {
  return registration.choices.find((choice) => choice.mode)?.mode ?? null;
}

const KIGALI = 'Africa/Kigali';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: KIGALI });
const timeOfDay = new Intl.DateTimeFormat('en-GB', {
  timeZone: KIGALI,
  hour: '2-digit',
  minute: '2-digit',
});
const dayAndMonth = new Intl.DateTimeFormat('en-GB', {
  timeZone: KIGALI,
  day: 'numeric',
  month: 'short',
});

/**
 * When a registration came in, in Kigali time, as the design shows it:
 * "Today, 09:42", "Yesterday, 16:30" or "14 Dec, 11:05".
 */
export function submittedWhen(
  iso: string,
  now: Date = new Date(),
): { day: 'today' | 'yesterday' | 'date'; time: string; date: string } {
  const date = new Date(iso);
  const time = timeOfDay.format(date);
  const day = dayKey.format(date);
  if (day === dayKey.format(now)) return { day: 'today', time, date: '' };
  if (day === dayKey.format(new Date(now.getTime() - 24 * 60 * 60 * 1000))) {
    return { day: 'yesterday', time, date: '' };
  }
  return { day: 'date', time, date: dayAndMonth.format(date) };
}

/** The time of day in Kigali, e.g. "09:42". */
export function kigaliTime(iso: string): string {
  return timeOfDay.format(new Date(iso));
}

/** Today in Kigali as YYYY-MM-DD, the default "date paid". */
export function kigaliToday(now: Date = new Date()): string {
  return dayKey.format(now);
}
