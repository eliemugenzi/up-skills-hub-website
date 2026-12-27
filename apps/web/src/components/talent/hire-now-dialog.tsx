'use client';

import { formatDate, formatRwf, type InvitableTask } from '@up-skills-hub/shared';
import { CheckCircle2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { invitableTasksAction, inviteTraineeAction } from '@/app/(public)/talent/[slug]/actions';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { RadioCard } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';

type Load =
  | { state: 'idle' | 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; tasks: InvitableTask[] };

/**
 * M2 "Hire Now" for a signed-in employer (FR-PRF-03): pick one of your open
 * tasks and we email the trainee a link to it. They still apply the usual
 * way. Tasks they were already invited to, or applied to, can't be picked.
 */
export function HireNowDialog({
  slug,
  name,
  fullWidth = false,
}: {
  slug: string;
  /** The trainee's first name, for the texts. */
  name: string;
  fullWidth?: boolean;
}) {
  const t = useTranslations('Talent.hire');
  const id = useId();
  const [open, setOpen] = useState(false);
  const [load, setLoad] = useState<Load>({ state: 'idle' });
  const [choice, setChoice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const openDialog = async () => {
    setOpen(true);
    setError(null);
    setSentTo(null);
    setChoice(null);
    setLoad({ state: 'loading' });
    const result = await invitableTasksAction(slug);
    setLoad(
      result.ok
        ? { state: 'ready', tasks: result.data.tasks }
        : { state: 'error', message: result.message },
    );
  };
  const close = () => setOpen(false);

  const send = async () => {
    if (!choice || load.state !== 'ready') return;
    setSending(true);
    setError(null);
    const result = await inviteTraineeAction(choice, slug);
    setSending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setLoad({ state: 'ready', tasks: result.data.tasks });
    setSentTo(load.tasks.find((task) => task.id === choice)?.title ?? '');
    setChoice(null);
  };

  const tasks = load.state === 'ready' ? load.tasks : [];
  const available = tasks.filter((task) => !task.invited && !task.applied);
  const ready = load.state === 'ready';
  const noTasks = ready && tasks.length === 0;

  return (
    <>
      <Button type="button" variant="hire" fullWidth={fullWidth} onClick={openDialog}>
        {t('button')}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={t('title', { name })}
        closeLabel={t('close')}
        footer={
          noTasks || sentTo !== null ? (
            <div className="flex justify-end">
              <Button type="button" variant="ghost" onClick={close}>
                {t('done')}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
              <Button type="button" variant="ghost" onClick={close}>
                {t('cancel')}
              </Button>
              <Button type="button" disabled={!choice || sending || !ready} onClick={send}>
                {sending ? t('sending') : t('send')}
              </Button>
            </div>
          )
        }
      >
        <div className="flex flex-col gap-lg" aria-busy={load.state === 'loading'}>
          {load.state === 'loading' ? (
            <p className="text-body-md text-on-surface-variant">{t('loading')}</p>
          ) : null}
          {load.state === 'error' ? <Alert tone="error">{load.message}</Alert> : null}
          {sentTo !== null ? (
            <div role="status" className="flex items-start gap-sm text-body-md text-on-surface">
              <CheckCircle2
                className="mt-0.5 size-5 shrink-0 text-success"
                strokeWidth={1.75}
                aria-hidden
              />
              <p>{t('sent', { name, task: sentTo })}</p>
            </div>
          ) : null}
          {noTasks ? (
            <div className="flex flex-col items-start gap-md">
              <p className="text-body-md text-on-surface">{t('noTasks', { name })}</p>
              <ButtonLink href="/jobs/new" variant="secondary">
                {t('postJob')}
              </ButtonLink>
            </div>
          ) : null}
          {ready && tasks.length > 0 && sentTo === null ? (
            <>
              <p className="text-body-md text-on-surface">{t('text', { name })}</p>
              <fieldset className="flex flex-col gap-sm">
                <legend className="mb-xs text-label text-on-surface">{t('choose')}</legend>
                {tasks.map((task) => {
                  const taken = task.invited || task.applied;
                  return (
                    <RadioCard
                      key={task.id}
                      id={`${id}-${task.id}`}
                      name={`${id}-task`}
                      value={task.id}
                      disabled={taken}
                      checked={choice === task.id}
                      onChange={() => setChoice(task.id)}
                      className={taken ? 'cursor-not-allowed opacity-70' : undefined}
                      label={task.title}
                      description={[
                        formatRwf(task.budgetRwf),
                        t('closes', { date: formatDate(task.deadlineOn) }),
                        task.applied ? t('applied') : task.invited ? t('invited') : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    />
                  );
                })}
              </fieldset>
              {available.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">{t('allTaken', { name })}</p>
              ) : null}
              {error ? <Alert tone="error">{error}</Alert> : null}
            </>
          ) : null}
        </div>
      </Dialog>
    </>
  );
}
