'use client';

import { ApplicationStatus } from '@up-skills-hub/shared';
import { Star } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { reviewApplicationAction } from '@/app/employer/jobs/[id]/applicants/actions';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';

/** E3 star: shortlist an applicant, or take them off the shortlist (FR-EMP-03). */
export function ShortlistButton({
  applicationId,
  name,
  shortlisted,
}: {
  applicationId: string;
  name: string;
  shortlisted: boolean;
}) {
  const t = useTranslations('Applicants.shortlist');
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [on, setOn] = useOptimistic(shortlisted);

  const toggle = () =>
    startTransition(async () => {
      setOn(!on);
      const result = await reviewApplicationAction(applicationId, {
        status: on ? ApplicationStatus.PENDING : ApplicationStatus.SHORTLISTED,
      });
      if (!result.ok) toast(result.message);
      router.refresh();
    });

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={on}
      aria-label={t(on ? 'remove' : 'add', { name })}
      className={cn(
        'relative z-10 inline-flex size-11 shrink-0 items-center justify-center rounded-md focus-ring',
        on ? 'text-star' : 'text-on-surface-variant hover:text-star',
      )}
    >
      <Star className="size-5" strokeWidth={1.75} fill={on ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}
