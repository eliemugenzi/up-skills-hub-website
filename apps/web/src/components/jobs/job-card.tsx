import { formatDate, formatRwf, type JobCard as JobCardData } from '@up-skills-hub/shared';
import { CalendarClock, Users } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { EmployerRating } from './employer-rating';

/**
 * A Browse Jobs card (M3, FR-JOB-01): employer, title, excerpt, skills,
 * budget, time left, applicants and View & apply. The whole card is one
 * link (its title), so it is a single tab stop.
 */
export function JobCard({ job }: { job: JobCardData }) {
  const t = useTranslations('Jobs.card');
  const urgent = job.daysLeft <= 3;
  return (
    <article className="relative flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg transition-[border-color,box-shadow] duration-120 ease-out focus-within:border-primary hover:border-outline-strong hover:shadow-card-hover sm:p-xl">
      <div className="flex items-center gap-md">
        <Avatar name={job.employer.name} src={job.employer.logoUrl} size="sm" unoptimized />
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-sm gap-y-xs">
          <span className="truncate text-label text-on-surface">{job.employer.name}</span>
          <EmployerRating rating={job.employer.rating} />
        </div>
        <span className="hidden shrink-0 text-caption text-on-surface-variant sm:block">
          {t('posted', { date: formatDate(job.postedAt) })}
        </span>
      </div>
      <div className="flex flex-col gap-xs">
        <h3 className="text-h4 text-on-surface">
          <Link
            href={`/jobs/${job.id}`}
            aria-label={t('viewTask', { title: job.title })}
            className="rounded-sm after:absolute after:inset-0 after:rounded-lg hover:text-primary focus-visible:outline-none"
          >
            {job.title}
          </Link>
        </h3>
        <p className="line-clamp-2 text-body-sm text-on-surface-variant">{job.excerpt}</p>
      </div>
      {job.skills.length ? (
        <ul className="flex flex-wrap gap-xs">
          {job.skills.map((skill) => (
            <li key={skill.id}>
              <Badge tone="skill">{skill.name}</Badge>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-col gap-md border-t border-outline pt-md sm:flex-row sm:items-center sm:justify-between">
        <ul className="flex flex-wrap items-center gap-x-lg gap-y-xs text-body-sm">
          <li className="text-h4 text-on-surface tabular-nums">
            <span className="sr-only">{t('budget')}: </span>
            {formatRwf(job.budgetRwf)}
          </li>
          <li className="flex items-center gap-xs">
            <CalendarClock
              className={urgent ? 'size-4 text-warning' : 'size-4 text-on-surface-variant'}
              strokeWidth={1.75}
              aria-hidden
            />
            <span className={urgent ? 'text-label text-warning' : 'text-on-surface-variant'}>
              {job.daysLeft <= 0 ? t('lastDay') : t('daysLeft', { count: job.daysLeft })}
            </span>
          </li>
          <li className="flex items-center gap-xs text-on-surface-variant">
            <Users className="size-4" strokeWidth={1.75} aria-hidden />
            {t('applicants', { count: job.applicantCount })}
          </li>
        </ul>
        <span
          aria-hidden
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-outline-strong px-lg text-label text-on-surface sm:min-h-10"
        >
          {t('view')}
        </span>
      </div>
    </article>
  );
}
