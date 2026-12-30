import { type Course, estimatedTotal, formatRwf, formatPhone } from '@up-skills-hub/shared';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ButtonLink, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { telHref } from '@/lib/contact';
import { cn } from '@/lib/cn';
import { formatDuration, formatFee } from './program-format';
import { StartAnytimeBadge } from './start-anytime-badge';

export type CourseSummaryData = Pick<
  Course,
  'slug' | 'fee' | 'paymentFrequency' | 'duration' | 'startAnytime' | 'outlinePdfUrl'
>;

function applyHref(slug: string) {
  return `/register?program=${slug}`;
}

/**
 * Sticky summary card (DESIGN.md §8 Program details): the fee per month or
 * paid once, duration, estimated total (monthly programs counted in months,
 * with a confirmed fee), the registration fee on its own line, "Register" (FR-CRD-03)
 * and the outline download, hidden when the Admin has not uploaded a PDF
 * (FR-CRD-04).
 */
export function CourseSummaryCard({
  course,
  registrationFee,
  phone,
}: {
  course: CourseSummaryData;
  registrationFee: number;
  phone: string;
}) {
  const t = useTranslations('CourseDetails.summary');
  const card = useTranslations('CourseCard');
  // A fee paid once is already the total.
  const total = course.paymentFrequency === 'MONTHLY' ? estimatedTotal(course) : null;

  return (
    <Card className="flex flex-col gap-lg shadow-card-hover">
      <div className="flex flex-col gap-xs border-b border-outline pb-md">
        <p className="text-caption text-on-surface-variant">{t('fee')}</p>
        <p className="text-h2 text-on-surface tabular-nums">
          {course.fee === null ? (
            card('feeToBeConfirmed')
          ) : (
            <>
              {formatRwf(course.fee)}
              <span className="text-body-md text-on-surface-variant">
                {' '}
                {t(course.paymentFrequency === 'ONCE' ? 'paidOnce' : 'perMonth')}
              </span>
            </>
          )}
        </p>
      </div>
      <dl className="flex flex-col gap-md">
        <div className="flex items-center justify-between gap-md">
          <dt className="text-body-sm text-on-surface-variant">{t('duration')}</dt>
          <dd className="text-label text-on-surface">{formatDuration(card, course.duration)}</dd>
        </div>
        {total !== null ? (
          <div className="flex items-center justify-between gap-md">
            <dt className="text-body-sm text-on-surface-variant">{t('total')}</dt>
            <dd className="text-label text-on-surface tabular-nums">{formatRwf(total)}</dd>
          </div>
        ) : null}
        {course.startAnytime ? (
          <div className="flex items-center justify-between gap-md">
            <dt className="text-body-sm text-on-surface-variant">{t('nextIntake')}</dt>
            <dd>
              <StartAnytimeBadge />
            </dd>
          </div>
        ) : null}
      </dl>
      <p className="rounded-md bg-primary-container px-lg py-md text-caption text-on-primary-container">
        {t('registrationNote', { fee: formatRwf(registrationFee) })}
      </p>
      <div className="flex flex-col gap-md">
        <ButtonLink href={applyHref(course.slug)} fullWidth>
          {t('apply')}
        </ButtonLink>
        {course.outlinePdfUrl ? <OutlineLink href={course.outlinePdfUrl} /> : null}
      </div>
      <p className="text-center text-caption text-on-surface-variant">
        {t.rich('questions', {
          link: () => (
            <a
              href={telHref(phone)}
              className="rounded-sm text-primary tabular-nums underline-offset-2 hover:underline focus-ring"
            >
              {formatPhone(phone)}
            </a>
          ),
        })}
      </p>
    </Card>
  );
}

/** "Download Course Outline" (FR-CRD-04): a secondary button that downloads the PDF. */
export function OutlineLink({ href, className }: { href: string; className?: string }) {
  const t = useTranslations('CourseDetails.summary');
  return (
    <a
      href={href}
      download
      className={cn(buttonVariants({ variant: 'secondary', fullWidth: true }), className)}
    >
      <FileText className="size-4" strokeWidth={1.75} aria-hidden />
      {t('outline')}
    </a>
  );
}

/**
 * Mobile register bar: stays at the bottom of the screen while the program is
 * in view, showing the fee and "Register".
 */
export function CourseMobileBar({ course }: { course: CourseSummaryData }) {
  const t = useTranslations('CourseDetails.summary');
  const card = useTranslations('CourseCard');
  return (
    <div className="sticky bottom-0 z-10 border-t border-outline bg-surface py-md shadow-overlay lg:hidden">
      <div className="mx-auto flex w-full max-w-content items-center justify-between gap-md px-lg sm:px-xl">
        <p className="min-w-0 text-label text-on-surface">
          <span className="tabular-nums">
            {formatFee(card, course.fee, course.paymentFrequency)}
          </span>
          <span className="text-on-surface-variant">
            {' '}
            · {formatDuration(card, course.duration)}
          </span>
        </p>
        <ButtonLink href={applyHref(course.slug)} className="shrink-0">
          {t('apply')}
        </ButtonLink>
      </div>
    </div>
  );
}
