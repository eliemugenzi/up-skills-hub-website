import { DisputeNote } from '@/components/disputes/dispute-note';
import { OpenDisputeButton } from '@/components/disputes/open-dispute-button';
import { formatDate, formatRwf, TaskStatus } from '@up-skills-hub/shared';
import { CircleCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CompleteForm } from '@/components/employer/complete/complete-form';
import { CompletionSummary } from '@/components/employer/complete/completion-summary';
import { RateStep } from '@/components/employer/complete/rate-step';
import { Avatar } from '@/components/ui/avatar';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { IconCircle } from '@/components/ui/icon-circle';
import { Stars } from '@/components/ui/stars';
import { Stepper } from '@/components/ui/stepper';
import { getTaskCompletion } from '@/lib/data/completion';

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Completion');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

const firstNameOf = (name: string) => name.split(/\s+/)[0] ?? name;

/**
 * E5 Complete a task (FR-HIR-04, FR-HIR-05). Step 1 confirms the work and
 * records the budget paid directly to the trainee; step 2 rates them (or
 * "Rate later"); then a summary. `?edit=1` reopens the rating while it can
 * still be changed (48 hours).
 */
export default async function CompleteTaskPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { edit } = await searchParams;
  const [t, tJobs, tRatings, completion] = await Promise.all([
    getTranslations('Completion'),
    getTranslations('MyJobs'),
    getTranslations('Ratings'),
    getTaskCompletion(id),
  ]);
  if (!completion) notFound();
  const name = completion.trainee.fullName;
  const first = firstNameOf(name);
  const mine = completion.myRating;
  const canEdit = mine?.editable ?? false;
  const step =
    completion.status === TaskStatus.IN_PROGRESS
      ? 'complete'
      : completion.status === TaskStatus.COMPLETED
        ? completion.canRate || (edit === '1' && canEdit)
          ? 'rate'
          : 'done'
        : 'unavailable';
  const title =
    step === 'complete'
      ? t('titleComplete')
      : step === 'rate'
        ? t('titleRate', { name })
        : t('titleDone');

  return (
    <div className="mx-auto flex w-full max-w-form-wide flex-col gap-xl px-lg py-2xl">
      <Breadcrumb
        label={t('breadcrumb')}
        items={[
          { label: tJobs('title'), href: '/employer/jobs' },
          { label: completion.title, href: `/jobs/${completion.taskId}` },
          { label: t('titleComplete') },
        ]}
      />
      <h1 className="text-h2 text-on-surface">{title}</h1>

      {step === 'unavailable' ? (
        <EmptyState
          title={t('unavailable.title')}
          description={
            completion.status === TaskStatus.DISPUTED
              ? t('unavailable.DISPUTED')
              : t('unavailable.other')
          }
          action={
            <ButtonLink href="/employer/jobs" variant="secondary">
              {t('unavailable.back')}
            </ButtonLink>
          }
        />
      ) : (
        <>
          {step !== 'done' ? (
            <Card className="p-lg">
              <Stepper
                label={t('steps.label')}
                doneLabel={t('steps.done')}
                current={step === 'complete' ? 0 : 1}
                steps={[t('steps.confirm'), t('steps.rate', { name: first })]}
              />
            </Card>
          ) : null}

          {step === 'complete' ? (
            <>
              <CompletionSummary completion={completion} />
              <CompleteForm
                taskId={completion.taskId}
                traineeName={name}
                firstName={first}
                agreedBudgetRwf={completion.agreedBudgetRwf}
                markedDone={completion.doneMarkedAt !== null}
              />
            </>
          ) : null}

          {step === 'rate' ? (
            <Card className="flex flex-col gap-lg p-lg sm:p-xl">
              <div className="flex flex-col items-center gap-xs text-center">
                <Avatar name={name} src={completion.trainee.photoUrl} size="lg" unoptimized />
                <h2 className="mt-sm text-h3 text-on-surface">
                  {t('rate.heading', { name: first })}
                </h2>
                <p className="text-body-sm text-on-surface-variant">
                  {t('rate.meta', {
                    title: completion.title,
                    amount: formatRwf(completion.agreedBudgetRwf),
                  })}
                </p>
                {completion.rateUntil && !mine ? (
                  <p className="text-caption text-on-surface-variant">
                    {t('rate.closes', { date: formatDate(completion.rateUntil) })}
                  </p>
                ) : null}
              </div>
              <RateStep
                taskId={completion.taskId}
                traineeName={first}
                initial={canEdit ? mine : null}
              />
            </Card>
          ) : null}

          {step === 'done' ? (
            <Card className="flex flex-col items-center gap-lg p-lg text-center sm:p-2xl">
              <IconCircle tone="success" size="lg">
                <CircleCheck strokeWidth={1.75} aria-hidden />
              </IconCircle>
              <div className="flex flex-col gap-xs">
                <h2 className="text-h3 text-on-surface">{t('done.heading')}</h2>
                <p className="text-body-md text-on-surface-variant">
                  {t('done.text', { title: completion.title, name: first })}
                </p>
              </div>
              {mine ? (
                <div className="flex flex-col items-center gap-xs">
                  <p className="text-caption text-on-surface-variant">{t('done.yourRating')}</p>
                  <p className="flex items-center gap-sm text-label text-on-surface">
                    <Stars value={mine.stars} />
                    <span>{tRatings('starsOutOf', { stars: mine.stars })}</span>
                  </p>
                  {canEdit ? (
                    <ButtonLink
                      href={`/employer/jobs/${completion.taskId}/complete?edit=1`}
                      variant="ghost"
                      size="compact"
                    >
                      {t('done.edit')}
                    </ButtonLink>
                  ) : null}
                </div>
              ) : completion.rateUntil ? (
                <p className="text-body-sm text-on-surface-variant">
                  {t('done.notRated', { name: first })}{' '}
                  {t('done.closed', { date: formatDate(completion.rateUntil) })}
                </p>
              ) : null}
              <p className="text-body-sm text-on-surface-variant">
                {completion.theyRated
                  ? t('done.theyDid', { name: first })
                  : t('done.theyWill', { name: first })}
              </p>
              {completion.payment ? (
                <p className="text-body-sm text-on-surface-variant">
                  {completion.payment.confirmedAt
                    ? t('done.paymentConfirmed', {
                        name: first,
                        amount: formatRwf(completion.payment.amountRwf),
                      })
                    : t('done.paymentWaiting', {
                        name: first,
                        amount: formatRwf(completion.payment.amountRwf),
                      })}
                </p>
              ) : null}
              <div className="flex w-full flex-col-reverse gap-sm border-t border-outline pt-lg sm:w-auto sm:flex-row sm:border-0 sm:pt-0">
                <ButtonLink href="/employer/jobs" variant="secondary">
                  {t('done.backToJobs')}
                </ButtonLink>
                <ButtonLink href="/jobs/new">{t('done.postAnother')}</ButtonLink>
              </div>
            </Card>
          ) : null}
        </>
      )}

      {completion.dispute ? <DisputeNote dispute={completion.dispute} /> : null}
      {completion.canDispute ? (
        <div className="flex justify-center">
          <OpenDisputeButton taskId={completion.taskId} side="employer" />
        </div>
      ) : null}
    </div>
  );
}
