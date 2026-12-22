import { MemberKind } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { Fragment } from 'react';
import { cn } from '@/lib/cn';

/** A4: the three-step hint under the first-login card. Step 1 is the current one. */
export function OnboardingSteps({ kind }: { kind: MemberKind | null }) {
  const t = useTranslations('Auth.firstLogin');
  const steps = [
    t('stepPassword'),
    t('stepProfile'),
    kind === MemberKind.INTERN ? t('stepTasks') : t('stepLearning'),
  ];
  return (
    <nav aria-label={t('steps')}>
      <ol className="flex flex-wrap items-center justify-center gap-sm">
        {steps.map((label, index) => (
          <Fragment key={label}>
            {index > 0 ? <li aria-hidden className="hidden h-px w-10 bg-outline sm:block" /> : null}
            <li
              aria-current={index === 0 ? 'step' : undefined}
              className={cn(
                'flex items-center gap-sm text-caption',
                index === 0 ? 'text-label text-primary' : 'text-on-surface-variant',
              )}
            >
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full text-caption',
                  index === 0 ? 'bg-primary text-on-primary' : 'border border-outline bg-surface',
                )}
              >
                {index + 1}
              </span>
              {label}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
