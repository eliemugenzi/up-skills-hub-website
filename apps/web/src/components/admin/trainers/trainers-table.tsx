'use client';

import {
  AdminUserStatus,
  formatDate,
  type Trainer,
  type TrainerSubjectView,
} from '@up-skills-hub/shared';
import { KeyRound, Pencil, UserCheck, UserX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { type TrainerAction, trainerAction } from '@/app/admin/settings/actions';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Menu } from '@/components/ui/menu';
import { useToast } from '@/components/ui/toast';
import { SubjectTags } from './subject-tags';
import { TrainerForm, useSubjectLabel } from './trainer-form';

const STATUS_TONES: Record<AdminUserStatus, BadgeTone> = {
  ACTIVE: 'success',
  INVITED: 'info',
  DEACTIVATED: 'neutral',
};

/**
 * AD11 Staff → Trainers (SRD 5.2): what each trainer teaches, how many active
 * trainees they have (Q20: no limit, the count is shown), and the actions:
 * edit, resend login details, deactivate (their people become Unassigned,
 * FR-TRA-08) and reactivate.
 */
export function TrainersTable({
  trainers,
  subjects,
}: {
  trainers: Trainer[];
  subjects: TrainerSubjectView[];
}) {
  const t = useTranslations('AdminTrainers');
  const label = useSubjectLabel();
  if (!trainers.length) {
    return (
      <p className="rounded-lg border border-dashed border-outline bg-surface p-lg text-body-sm text-on-surface-variant">
        {t('table.empty')}
      </p>
    );
  }
  const teaches = (trainer: Trainer, className?: string) => (
    <SubjectTags
      labels={trainer.subjects.map(label)}
      label={t('table.teaches')}
      className={className}
    />
  );
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface lg:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t('table.label')}</caption>
          <thead className="border-b border-outline bg-surface-alt">
            <tr className="text-overline text-on-surface-variant uppercase">
              <th scope="col" className="px-md py-md">
                {t('table.name')}
              </th>
              <th scope="col" className="w-full px-md py-md">
                {t('table.teaches')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.active')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.status')}
              </th>
              <th scope="col" className="px-md py-md text-right">
                <span className="sr-only">{t('table.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {trainers.map((trainer) => (
              <tr key={trainer.id} className="align-top text-body-sm text-on-surface">
                <th scope="row" className="min-w-56 px-md py-md text-left font-normal">
                  <span className="block text-label font-semibold">{trainer.name}</span>
                  <span className="block break-all text-caption text-on-surface-variant">
                    {trainer.email}
                  </span>
                </th>
                <td className="min-w-64 px-md py-md">{teaches(trainer)}</td>
                <td className="px-md py-md whitespace-nowrap tabular-nums">
                  {trainer.activeCount}
                </td>
                <td className="px-md py-md whitespace-nowrap">
                  <Badge tone={STATUS_TONES[trainer.status]}>
                    {t(`statuses.${trainer.status}`)}
                  </Badge>
                  <span className="mt-xs block text-caption text-on-surface-variant">
                    {trainer.lastLoginAt
                      ? t('table.lastSignIn', { date: formatDate(trainer.lastLoginAt) })
                      : t('table.neverSignedIn')}
                  </span>
                </td>
                <td className="px-md py-md text-right">
                  <TrainerActions trainer={trainer} subjects={subjects} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-sm lg:hidden">
        {trainers.map((trainer) => (
          <li
            key={trainer.id}
            className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-md"
          >
            <div className="flex flex-wrap items-center gap-sm">
              <span className="text-label text-on-surface">{trainer.name}</span>
              <Badge tone={STATUS_TONES[trainer.status]} className="ml-auto">
                {t(`statuses.${trainer.status}`)}
              </Badge>
            </div>
            <span className="break-all text-caption text-on-surface-variant">{trainer.email}</span>
            {teaches(trainer)}
            <p className="text-caption text-on-surface-variant">
              {t('table.activeCount', { count: trainer.activeCount })}
            </p>
            <TrainerActions trainer={trainer} subjects={subjects} />
          </li>
        ))}
      </ul>
    </>
  );
}

function TrainerActions({
  trainer,
  subjects,
}: {
  trainer: Trainer;
  subjects: TrainerSubjectView[];
}) {
  const t = useTranslations('AdminTrainers');
  const toast = useToast();
  const [open, setOpen] = useState<'edit' | 'resend' | 'deactivate' | null>(null);
  const [pending, startTransition] = useTransition();
  const active = trainer.status !== AdminUserStatus.DEACTIVATED;

  const run = (action: TrainerAction) =>
    startTransition(async () => {
      const result = await trainerAction(trainer.id, action);
      setOpen(null);
      if (!result.ok) {
        toast(result.message, 'error');
        return;
      }
      const data = result.data as { unassigned?: number; assigned?: number };
      toast(
        action === 'resend-login'
          ? t('actions.resent', { email: trainer.email })
          : action === 'deactivate'
            ? t('actions.deactivated', { name: trainer.name, count: data.unassigned ?? 0 })
            : t('actions.reactivated', { name: trainer.name, count: data.assigned ?? 0 }),
      );
    });

  const confirm = (label: string, action: TrainerAction, destructive = false) => (
    <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
      <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
        {t('actions.cancel')}
      </Button>
      <Button
        type="button"
        variant={destructive ? 'destructive' : 'primary'}
        disabled={pending}
        onClick={() => run(action)}
      >
        {pending ? t('actions.working') : label}
      </Button>
    </div>
  );

  return (
    <div className="flex items-center justify-end gap-xs">
      {active ? (
        <>
          <Button
            type="button"
            variant="ghost"
            size="compact"
            onClick={() => setOpen('edit')}
            aria-label={t('actions.editLabel', { name: trainer.name })}
          >
            <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
            {t('actions.edit')}
          </Button>
          <Menu
            label={t('actions.more', { name: trainer.name })}
            disabled={pending}
            items={[
              {
                label: t('actions.resend'),
                icon: <KeyRound className="size-4" strokeWidth={1.75} aria-hidden />,
                onSelect: () => setOpen('resend'),
              },
              {
                label: t('actions.deactivate'),
                tone: 'danger',
                icon: <UserX className="size-4" strokeWidth={1.75} aria-hidden />,
                onSelect: () => setOpen('deactivate'),
              },
            ]}
          />
        </>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="compact"
          disabled={pending}
          onClick={() => run('reactivate')}
          aria-label={t('actions.reactivateLabel', { name: trainer.name })}
        >
          <UserCheck className="size-4" strokeWidth={1.75} aria-hidden />
          {pending ? t('actions.working') : t('actions.reactivate')}
        </Button>
      )}
      {open === 'edit' ? (
        <TrainerForm subjects={subjects} trainer={trainer} open onClose={() => setOpen(null)} />
      ) : null}
      <Dialog
        open={open === 'resend'}
        onClose={() => setOpen(null)}
        title={t('actions.resendTitle', { name: trainer.name })}
        closeLabel={t('actions.cancel')}
        footer={confirm(t('actions.resend'), 'resend-login')}
      >
        <p className="text-body-md text-on-surface">
          {t('actions.resendText', { email: trainer.email })}
        </p>
      </Dialog>
      <Dialog
        open={open === 'deactivate'}
        onClose={() => setOpen(null)}
        title={t('actions.deactivateTitle', { name: trainer.name })}
        closeLabel={t('actions.cancel')}
        footer={confirm(t('actions.deactivate'), 'deactivate', true)}
      >
        <p className="text-body-md text-on-surface">
          {t('actions.deactivateText', { count: trainer.activeCount })}
        </p>
      </Dialog>
    </div>
  );
}
