'use client';

import { formatDate, TraineeBulkAction, type TraineeSummary } from '@up-skills-hub/shared';
import { KeyRound, UserCheck, UserCog, UserX, X } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { bulkTraineesAction } from '@/app/admin/trainees/actions';
import { submittedWhen } from '@/components/admin/registrations/registration-format';
import {
  ChangeTrainerDialog,
  type TrainerChangeGroup,
} from '@/components/admin/trainers/change-trainer-dialog';
import { TrainerCell } from '@/components/admin/trainers/trainer-cell';
import { targetKey, type TrainerOption } from '@/components/admin/trainers/trainer-format';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/cn';
import { ACCOUNT_STATUS_TONES, KIND_TONES } from './trainee-format';

type Pending = { action: TraineeBulkAction; ids: string[] } | null;

/**
 * Ad2 list: a table on wide screens and cards on phones, with a checkbox per
 * person and a bar of bulk actions once someone is selected. Opening a
 * person goes to their account page.
 */
export function TraineeTable({
  trainees,
  trainers = [],
}: {
  trainees: TraineeSummary[];
  /** SRD 5.2: active trainers, for bulk assign. */
  trainers?: TrainerOption[];
}) {
  const t = useTranslations('AdminTrainees');
  const [assigning, setAssigning] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<Pending>(null);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [working, startWork] = useTransition();

  // Drop selections of people no longer on this page (after a filter or a page change).
  const visible = new Set(trainees.map((trainee) => trainee.id));
  const chosen = [...selected].filter((id) => visible.has(id));
  const allChosen = trainees.length > 0 && chosen.length === trainees.length;

  const toggle = (id: string, on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const toggleAll = (on: boolean) => setSelected(on ? new Set(visible) : new Set());

  const lastLogin = (iso: string | null) => {
    if (!iso) return t('never');
    const when = submittedWhen(iso);
    return when.day === 'date' ? formatDate(iso) : t(when.day, { time: when.time });
  };

  const run = () => {
    if (!pending) return;
    startWork(async () => {
      const response = await bulkTraineesAction(pending);
      setPending(null);
      if (response.ok) {
        setSelected(new Set());
        setResult({ tone: 'success', text: t('bulk.result', response.data) });
      } else setResult({ tone: 'error', text: response.message });
    });
  };

  const actionLabel = (action: TraineeBulkAction) =>
    action === TraineeBulkAction.RESEND_LOGIN
      ? t('bulk.resend')
      : action === TraineeBulkAction.DEACTIVATE
        ? t('bulk.deactivate')
        : t('bulk.reactivate');
  const actionText = (action: TraineeBulkAction) =>
    action === TraineeBulkAction.RESEND_LOGIN
      ? t('bulk.confirmResend')
      : action === TraineeBulkAction.DEACTIVATE
        ? t('bulk.confirmDeactivate')
        : t('bulk.confirmReactivate');

  /** FR-TRA-05 bulk assign: the programs every selected person has (Only programs shared by all…). */
  const sharedGroups = (): TrainerChangeGroup[] => {
    const people = trainees.filter((trainee) => chosen.includes(trainee.id));
    if (!people.length) return [];
    const groups = new Map<string, TrainerChangeGroup & { people: Set<string> }>();
    for (const person of people) {
      for (const assignment of person.trainers) {
        const key = targetKey(assignment);
        const group = groups.get(key) ?? {
          key,
          label: assignment.code
            ? `${assignment.programName} (${assignment.code})`
            : assignment.programName,
          target: assignment,
          enrolmentIds: [],
          currentTrainerId: assignment.trainer?.id ?? null,
          people: new Set<string>(),
        };
        group.enrolmentIds.push(assignment.enrolmentId);
        group.people.add(person.id);
        if ((assignment.trainer?.id ?? null) !== group.currentTrainerId)
          group.currentTrainerId = null;
        groups.set(key, group);
      }
    }
    return [...groups.values()]
      .filter((group) => group.people.size === people.length)
      .map(({ people: _people, ...group }) => group);
  };

  const programs = (trainee: TraineeSummary) =>
    trainee.programs.length === 0
      ? t('noPrograms')
      : trainee.programs.length === 1
        ? trainee.programs[0]
        : `${trainee.programs[0]} ${t('morePrograms', { count: trainee.programs.length - 1 })}`;

  return (
    <div className="flex flex-col gap-md">
      {result ? (
        <Alert tone={result.tone}>
          <span role={result.tone === 'success' ? 'status' : undefined}>{result.text}</span>
        </Alert>
      ) : null}

      {chosen.length ? (
        <div
          role="region"
          aria-label={t('bulk.selected', { count: chosen.length })}
          className="sticky top-0 z-10 flex flex-wrap items-center gap-sm rounded-lg border border-primary/30 bg-primary-container px-lg py-sm lg:top-lg"
        >
          <p className="mr-auto text-label text-on-primary-container" aria-live="polite">
            {t('bulk.selected', { count: chosen.length })}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="compact"
            onClick={() => setAssigning(true)}
          >
            <UserCog className="size-4" strokeWidth={1.75} aria-hidden />
            {t('bulk.assignTrainer')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="compact"
            onClick={() => setPending({ action: TraineeBulkAction.RESEND_LOGIN, ids: chosen })}
          >
            <KeyRound className="size-4" strokeWidth={1.75} aria-hidden />
            {t('bulk.resend')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="compact"
            onClick={() => setPending({ action: TraineeBulkAction.REACTIVATE, ids: chosen })}
          >
            <UserCheck className="size-4" strokeWidth={1.75} aria-hidden />
            {t('bulk.reactivate')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="compact"
            className="text-error"
            onClick={() => setPending({ action: TraineeBulkAction.DEACTIVATE, ids: chosen })}
          >
            <UserX className="size-4" strokeWidth={1.75} aria-hidden />
            {t('bulk.deactivate')}
          </Button>
          <Button type="button" variant="ghost" size="compact" onClick={() => toggleAll(false)}>
            <X className="size-4" strokeWidth={1.75} aria-hidden />
            {t('bulk.clear')}
          </Button>
        </div>
      ) : null}

      {/* Wide screens: the table. */}
      <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface xl:block">
        <table className="w-full text-left text-body-sm">
          <thead className="border-b border-outline bg-surface-alt text-overline text-on-surface-variant uppercase">
            <tr>
              <th scope="col" className="w-12 px-lg py-md">
                <input
                  type="checkbox"
                  aria-label={t('selectAll')}
                  checked={allChosen}
                  ref={(box) => {
                    if (box) box.indeterminate = chosen.length > 0 && !allChosen;
                  }}
                  onChange={(event) => toggleAll(event.target.checked)}
                  className="size-5 cursor-pointer rounded-sm accent-primary focus-ring"
                />
              </th>
              <th scope="col" className="px-md py-md">
                {t('columns.person')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('columns.id')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('columns.programs')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('columns.trainer')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('columns.status')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('columns.created')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('columns.lastLogin')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {trainees.map((trainee) => (
              <tr
                key={trainee.id}
                className={cn(
                  'hover:bg-surface-alt',
                  selected.has(trainee.id) && 'bg-primary-container/40',
                )}
              >
                <td className="px-lg py-md">
                  <input
                    type="checkbox"
                    aria-label={t('selectPerson', { name: trainee.fullName })}
                    checked={selected.has(trainee.id)}
                    onChange={(event) => toggle(trainee.id, event.target.checked)}
                    className="size-5 cursor-pointer rounded-sm accent-primary focus-ring"
                  />
                </td>
                <td className="px-md py-md">
                  <div className="flex items-center gap-md">
                    <Avatar name={trainee.fullName} src={null} size="sm" />
                    <div className="flex max-w-48 min-w-0 flex-col 2xl:max-w-64">
                      <Link
                        href={`/admin/trainees/${trainee.id}`}
                        className="truncate text-label text-on-surface hover:text-primary hover:underline focus-ring"
                      >
                        {trainee.fullName}
                      </Link>
                      <span className="truncate text-caption text-on-surface-variant">
                        {trainee.email}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="px-md py-md">
                  <div className="flex flex-col items-start gap-xs">
                    <MemberId value={trainee.memberId} />
                    <Badge tone={KIND_TONES[trainee.kind]}>{t(`kind.${trainee.kind}`)}</Badge>
                  </div>
                </td>
                <td className="px-md py-md text-on-surface">{programs(trainee)}</td>
                <td className="px-md py-md">
                  <TrainerCell assignments={trainee.trainers} />
                </td>
                <td className="px-md py-md">
                  <Badge tone={ACCOUNT_STATUS_TONES[trainee.status]}>
                    {t(`statuses.${trainee.status}`)}
                  </Badge>
                </td>
                <td className="px-md py-md whitespace-nowrap text-on-surface-variant">
                  {formatDate(trainee.createdAt)}
                </td>
                <td className="px-md py-md whitespace-nowrap text-on-surface-variant">
                  {lastLogin(trainee.lastLoginAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phones and tablets: cards. */}
      <ul className="flex flex-col gap-sm xl:hidden">
        {trainees.map((trainee) => (
          <li
            key={trainee.id}
            className={cn(
              'flex gap-md rounded-lg border border-outline bg-surface p-md',
              selected.has(trainee.id) && 'border-primary/40 bg-primary-container/40',
            )}
          >
            <input
              type="checkbox"
              aria-label={t('selectPerson', { name: trainee.fullName })}
              checked={selected.has(trainee.id)}
              onChange={(event) => toggle(trainee.id, event.target.checked)}
              className="mt-0.5 size-5 shrink-0 cursor-pointer rounded-sm accent-primary focus-ring"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-xs">
              <div className="flex flex-wrap items-center gap-sm">
                <Link
                  href={`/admin/trainees/${trainee.id}`}
                  className="text-label text-on-surface hover:text-primary hover:underline focus-ring"
                >
                  {trainee.fullName}
                </Link>
                <Badge tone={ACCOUNT_STATUS_TONES[trainee.status]} className="ml-auto">
                  {t(`statuses.${trainee.status}`)}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-sm">
                <MemberId value={trainee.memberId} />
                <Badge tone={KIND_TONES[trainee.kind]}>{t(`kind.${trainee.kind}`)}</Badge>
              </div>
              <p className="text-body-sm text-on-surface">{programs(trainee)}</p>
              <TrainerCell assignments={trainee.trainers} />
              <p className="text-caption text-on-surface-variant">
                {t('columns.lastLogin')}: {lastLogin(trainee.lastLoginAt)}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {assigning ? (
        <ChangeTrainerDialog
          open
          onClose={() => setAssigning(false)}
          groups={sharedGroups()}
          trainers={trainers}
          people={chosen.length}
          onDone={(text) => {
            setSelected(new Set());
            setResult({ tone: 'success', text });
          }}
        />
      ) : null}

      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={
          pending
            ? t('bulk.confirmTitle', {
                action: actionLabel(pending.action),
                count: pending.ids.length,
              })
            : ''
        }
        closeLabel={t('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setPending(null)}>
              {t('bulk.cancel')}
            </Button>
            <Button
              type="button"
              variant={pending?.action === TraineeBulkAction.DEACTIVATE ? 'destructive' : 'primary'}
              disabled={working}
              onClick={run}
            >
              {working ? t('bulk.working') : t('bulk.confirm')}
            </Button>
          </div>
        }
      >
        <p className="text-body-md text-on-surface">
          {pending ? actionText(pending.action) : null}
        </p>
      </Dialog>
    </div>
  );
}

/** The Trainee or Intern ID in the monospace chip from the design. */
export function MemberId({ value, className }: { value: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm border border-outline bg-surface-alt px-sm py-0.5 font-mono text-caption whitespace-nowrap text-on-surface',
        className,
      )}
    >
      {value}
    </span>
  );
}
