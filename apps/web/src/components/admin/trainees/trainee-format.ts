import {
  MemberKind,
  TRAINEE_ACCOUNT_STATUSES,
  type TraineeAccountStatus,
} from '@up-skills-hub/shared';
import { type badgeVariants } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

type BadgeTone = NonNullable<Parameters<typeof badgeVariants>[0]>['tone'];

export const ACCOUNT_STATUS_TONES: Record<TraineeAccountStatus, BadgeTone> = {
  ACTIVE: 'success',
  MUST_CHANGE_PASSWORD: 'warning',
  DEACTIVATED: 'neutral',
};

export const KIND_TONES: Record<MemberKind, BadgeTone> = {
  TRAINEE: 'skill',
  INTERN: 'growth',
};

/** Everything that sets the Ad2 list, as read from (and written to) the URL. */
export type TraineesView = {
  kind: MemberKind | null;
  status: TraineeAccountStatus | null;
  program: string | null;
  /** SRD 5.2: a trainer's id, or UNASSIGNED. */
  trainer: string | null;
  q: string;
  page: number;
};

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function traineesViewFrom(
  params: Record<string, string | string[] | undefined>,
): TraineesView {
  const kind = fromUrlValue(Object.values(MemberKind), one(params.kind));
  const status = fromUrlValue(TRAINEE_ACCOUNT_STATUSES, one(params.status));
  const program = one(params.program) ?? '';
  const trainer = one(params.trainer) ?? '';
  const page = Number(one(params.page));
  return {
    kind,
    status,
    program: /^[a-z0-9-]{1,80}$/.test(program) ? program : null,
    trainer:
      trainer === toUrlValue('UNASSIGNED')
        ? 'UNASSIGNED'
        : /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trainer)
          ? trainer
          : null,
    q: (one(params.q) ?? '').trim().slice(0, 100),
    page: Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1,
  };
}

/** /admin/trainees with the view in kebab-case search params (CLAUDE.md URL rule). */
export function traineesHref(view: TraineesView): string {
  const params = new URLSearchParams();
  if (view.kind) params.set('kind', toUrlValue(view.kind));
  if (view.program) params.set('program', view.program);
  if (view.status) params.set('status', toUrlValue(view.status));
  if (view.trainer) {
    params.set('trainer', view.trainer === 'UNASSIGNED' ? toUrlValue(view.trainer) : view.trainer);
  }
  if (view.q) params.set('q', view.q);
  if (view.page > 1) params.set('page', String(view.page));
  const query = params.toString();
  return `/admin/trainees${query ? `?${query}` : ''}`;
}
