'use client';

import { type Course, formatRwf } from '@up-skills-hub/shared';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { ButtonLink, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { telHref } from '@/lib/contact';
import { cn } from '@/lib/cn';
import { CourseModeToggle, useCourseMode } from './course-mode';

export type CourseSummaryData = Pick<
  Course,
  'slug' | 'price' | 'schedule' | 'duration' | 'startAnytime' | 'outlinePdfUrl'
>;

function useSelectedFee(course: CourseSummaryData) {
  const { mode } = useCourseMode();
  const amount = course.price[mode];
  return { mode, fee: amount === null ? null : formatRwf(amount) };
}

function applyHref(slug: string, mode: string) {
  return `/courses/${slug}/apply?mode=${mode}`;
}

/**
 * Desktop summary card (DESIGN.md §7 Course details): mode toggle, fee for
 * that mode, key facts, "Apply Now" (FR-CRD-03) and the outline download,
 * hidden when the Admin has not uploaded a PDF (FR-CRD-04).
 */
export function CourseSummaryCard({ course, phone }: { course: CourseSummaryData; phone: string }) {
  const t = useTranslations('CourseDetails.summary');
  const common = useTranslations('Common');
  const { mode, fee } = useSelectedFee(course);
  const session = course.schedule.find((entry) => entry.mode === mode);

  return (
    <Card className="flex flex-col gap-lg shadow-card-hover">
      <CourseModeToggle />
      <div aria-live="polite" className="flex flex-col gap-xs border-b border-outline pb-md">
        <p className="text-caption text-on-surface-variant">
          {t('fee', { mode: common(`modes.${mode}`) })}
        </p>
        <p className="text-h2 text-on-surface tabular-nums">{fee ?? t('feeOnRequest')}</p>
        {session ? (
          <p className="text-caption text-primary">
            {t('session', { days: session.days, time: session.time })}
          </p>
        ) : null}
      </div>
      <dl className="flex flex-col gap-md">
        <div className="flex items-center justify-between gap-md">
          <dt className="text-body-sm text-on-surface-variant">{t('duration')}</dt>
          <dd className="text-label text-on-surface">{course.duration}</dd>
        </div>
        {course.startAnytime ? (
          <div className="flex items-center justify-between gap-md">
            <dt className="text-body-sm text-on-surface-variant">{t('nextIntake')}</dt>
            <dd>
              <Badge tone="highlight">{common('startAnytime')}</Badge>
            </dd>
          </div>
        ) : null}
      </dl>
      <div className="flex flex-col gap-md">
        <ButtonLink href={applyHref(course.slug, mode)} fullWidth>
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
              {phone}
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
 * Mobile apply bar (Stitch S2): stays at the bottom of the screen while the
 * course is in view, showing the fee for the chosen mode and "Apply Now".
 */
export function CourseMobileBar({ course }: { course: CourseSummaryData }) {
  const t = useTranslations('CourseDetails.summary');
  const { mode, fee } = useSelectedFee(course);
  return (
    <div className="sticky bottom-0 z-10 border-t border-outline bg-surface py-md shadow-overlay lg:hidden">
      <div className="mx-auto flex w-full max-w-content items-center justify-between gap-md px-lg sm:px-xl">
        <p aria-live="polite" className="min-w-0 text-label text-on-surface">
          <span className="tabular-nums">{fee ?? t('feeOnRequest')}</span>
          <span className="text-on-surface-variant"> · {course.duration}</span>
        </p>
        <ButtonLink href={applyHref(course.slug, mode)} className="shrink-0">
          {t('apply')}
        </ButtonLink>
      </div>
    </div>
  );
}
