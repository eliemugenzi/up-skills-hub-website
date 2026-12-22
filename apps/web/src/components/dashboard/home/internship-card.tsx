import { EnrolmentStatus, formatDate, type HomeProgram } from '@up-skills-hub/shared';
import { ArrowRight, CheckCircle2, Circle, Clock, FileCheck, MapPin } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { Fact } from './program-card';

/**
 * AD4 "My internship": mode, recommendation letter and the internship's
 * stages (the steps from the site content), with the one an admin set as
 * current.
 */
export async function InternshipCard({
  program,
  campus,
  stages,
  letterReceived,
}: {
  program: HomeProgram;
  campus: string;
  stages: string[];
  letterReceived: boolean;
}) {
  const t = await getTranslations('DashboardHome.trainee');
  const completed = program.status === EnrolmentStatus.COMPLETED;
  const current = completed ? stages.length + 1 : (program.stage ?? 0);

  return (
    <article className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
      <div className="flex flex-col gap-sm">
        <span className="text-overline text-secondary uppercase">{t('myInternship')}</span>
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

      <dl>
        <Fact icon={<FileCheck strokeWidth={1.75} aria-hidden />} label={t('letter')}>
          {letterReceived ? t('letterReceived') : t('letterMissing')}
        </Fact>
      </dl>

      {stages.length ? (
        <div className="flex flex-col gap-md">
          <div className="flex items-baseline justify-between gap-md">
            <h3 className="text-label text-on-surface">{t('stagesTitle')}</h3>
            <span className="text-body-sm text-on-surface-variant">
              {completed
                ? t('completedLabel')
                : program.stage
                  ? t('stageOf', {
                      current: Math.min(program.stage, stages.length),
                      total: stages.length,
                    })
                  : null}
            </span>
          </div>
          {!completed && !program.stage ? (
            <p className="text-body-sm text-on-surface-variant">{t('stageNotStarted')}</p>
          ) : null}
          <ol className="flex flex-col gap-xs">
            {stages.map((name, index) => {
              const number = index + 1;
              const done = number < current;
              const now = number === current;
              return (
                <li
                  key={name}
                  aria-current={now ? 'step' : undefined}
                  className={cn(
                    'flex items-center gap-md rounded-md px-md py-sm',
                    now && 'bg-primary-container',
                  )}
                >
                  {done ? (
                    <CheckCircle2
                      className="size-5 shrink-0 text-success"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  ) : now ? (
                    <Clock
                      className="size-5 shrink-0 text-primary"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  ) : (
                    <Circle
                      className="size-5 shrink-0 text-outline"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  )}
                  <span
                    className={cn(
                      'text-body-sm',
                      now
                        ? 'text-label text-on-primary-container'
                        : done
                          ? 'text-on-surface'
                          : 'text-on-surface-variant',
                    )}
                  >
                    {number}. {name}
                  </span>
                  {done || now ? (
                    <span className="sr-only">({done ? t('stageDone') : t('stageCurrent')})</span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      <Link
        href="/internship"
        className="inline-flex min-h-11 items-center gap-xs self-start rounded-md text-label text-primary hover:underline focus-ring"
      >
        {t('viewInternship')}
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </Link>
    </article>
  );
}
