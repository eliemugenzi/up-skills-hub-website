import {
  EnrolmentStatus,
  formatDate,
  formatRwf,
  type HomeProgram,
  programProgress,
} from '@up-skills-hub/shared';
import { ArrowRight, CalendarCheck, MapPin, Wallet } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';

/** AD3 "My program": one course with its mode, progress, fee and a link to the course page. */
export async function ProgramCard({
  program,
  campus,
  today,
}: {
  program: HomeProgram;
  campus: string;
  today: string;
}) {
  const t = await getTranslations('DashboardHome.trainee');
  const completed = program.status === EnrolmentStatus.COMPLETED;
  const progress = completed ? null : programProgress(program, today);

  return (
    <article className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
      <div className="flex flex-col gap-sm">
        <span className="text-overline text-secondary uppercase">{t('myProgram')}</span>
        <div className="flex flex-wrap items-center gap-sm">
          <h2 className="text-h3 text-on-surface">{program.name}</h2>
          {completed && program.completedOn ? (
            <Badge tone="success">
              {t('completedBadge', { date: formatDate(program.completedOn) })}
            </Badge>
          ) : null}
        </div>
        {program.mode ? (
          <span className="inline-flex items-center gap-xs text-body-sm text-on-surface-variant">
            <MapPin className="size-4" strokeWidth={1.75} aria-hidden />
            {t(`modes.${program.mode}`, { campus })}
          </span>
        ) : null}
      </div>

      {completed || progress ? (
        <div className="flex flex-col gap-sm">
          <div className="flex items-baseline justify-between gap-md">
            <span className="text-label text-on-surface">{t('progress')}</span>
            <span className="text-body-sm text-on-surface-variant">
              {completed ? t('completedLabel') : t('progressValue', progress!)}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-alt" aria-hidden>
            <div
              className={cn('h-full rounded-full', completed ? 'bg-success' : 'bg-primary')}
              style={{ width: `${completed ? 100 : (progress!.current / progress!.total) * 100}%` }}
            />
          </div>
        </div>
      ) : null}

      <dl className="grid gap-md sm:grid-cols-2">
        <Fact icon={<Wallet strokeWidth={1.75} aria-hidden />} label={t('fee')}>
          {program.fee
            ? t('feeValue', {
                amount: formatRwf(program.fee),
                frequency: program.paymentFrequency ?? 'NONE',
              })
            : t('feeUnknown')}
        </Fact>
        <Fact icon={<CalendarCheck strokeWidth={1.75} aria-hidden />} label={t('started')}>
          {formatDate(program.startedOn)}
        </Fact>
      </dl>

      <Link
        href={`/trainee/program?enrolment=${program.enrolmentId}`}
        className="inline-flex min-h-11 items-center gap-xs self-start rounded-md text-label text-primary hover:underline focus-ring"
      >
        {t('viewProgram')}
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </Link>
    </article>
  );
}

export function Fact({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-sm">
      <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary [&>svg]:size-4">
        {icon}
      </span>
      <div className="flex flex-col">
        <dt className="text-caption text-on-surface-variant">{label}</dt>
        <dd className="text-body-sm text-on-surface">{children}</dd>
      </div>
    </div>
  );
}
