import { Building2, SearchX } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { MarketplaceHeader } from '@/components/talent/marketplace-header';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Container } from '@/components/ui/section';
import { Stepper } from '@/components/ui/stepper';

/** Which posting step a page is: 0 details, 1 pay, 2 approval. */
export type PostJobStep = 0 | 1 | 2;

/**
 * The frame of M5–M7: the Talent Marketplace heading with "Post a Job"
 * active, then the three-step progress (task details, pay, approval).
 */
export async function PostJobLayout({
  step,
  children,
}: {
  step: PostJobStep | null;
  children: ReactNode;
}) {
  const t = await getTranslations('PostJob.steps');
  return (
    <>
      <MarketplaceHeader active="post" />
      <Container className="flex flex-col gap-xl py-2xl lg:py-3xl">
        {step === null ? null : (
          <div className="rounded-lg border border-outline bg-surface p-lg">
            <Stepper
              steps={[t('details'), t('pay'), t('approval')]}
              current={step}
              label={t('label')}
              doneLabel={t('done')}
            />
          </div>
        )}
        {children}
      </Container>
    </>
  );
}

/** Trainees, interns and admins reach the posting pages: only employers post tasks. */
export async function NotEmployerPanel() {
  const t = await getTranslations('PostJob.notEmployer');
  return (
    <EmptyState
      icon={<Building2 strokeWidth={1.75} aria-hidden />}
      title={t('title')}
      description={t('text')}
      action={
        <ButtonLink href="/register/employer" variant="secondary">
          {t('register')}
        </ButtonLink>
      }
    />
  );
}

/** A task id that isn't this employer's (the API answers 404 either way). */
export async function TaskNotFound() {
  const t = await getTranslations('PostJob.notFound');
  return (
    <EmptyState
      icon={<SearchX strokeWidth={1.75} aria-hidden />}
      title={t('title')}
      description={t('text')}
      action={
        <ButtonLink href="/jobs/new" variant="secondary">
          {t('back')}
        </ButtonLink>
      }
    />
  );
}
