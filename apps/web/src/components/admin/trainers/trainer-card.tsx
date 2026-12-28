'use client';

import { formatDate, type TrainerAssignmentView } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { kigaliTime } from '@/components/admin/registrations/registration-format';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChangeTrainerDialog } from './change-trainer-dialog';
import { targetKey, type TrainerOption } from './trainer-format';

/**
 * AD2 profile Trainer card (SRD 5.2): the trainer of each program (or the
 * intern's area), a Change button, and the assignment history (FR-TRA-07).
 */
export function TrainerCard({
  assignments,
  trainers,
}: {
  assignments: TrainerAssignmentView[];
  trainers: TrainerOption[];
}) {
  const t = useTranslations('AdminTrainers');
  const [changing, setChanging] = useState<TrainerAssignmentView | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const history = assignments
    .flatMap((assignment) =>
      assignment.history.map((entry) => ({ ...entry, program: label(assignment) })),
    )
    .sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="flex flex-col gap-lg">
      {done ? (
        <Alert tone="success">
          <span role="status">{done}</span>
        </Alert>
      ) : null}
      {assignments.length ? (
        <ul className="flex flex-col divide-y divide-outline rounded-lg border border-outline">
          {assignments.map((assignment) => (
            <li
              key={assignment.enrolmentId}
              className="flex flex-col gap-sm p-md sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-col gap-xs">
                <span className="text-label text-on-surface">{label(assignment)}</span>
                {assignment.trainer ? (
                  <span className="text-body-sm text-on-surface">{assignment.trainer.name}</span>
                ) : (
                  <Badge tone="warning" className="self-start">
                    {t('unassigned')}
                  </Badge>
                )}
              </div>
              <Button
                type="button"
                variant="secondary"
                size="compact"
                onClick={() => setChanging(assignment)}
                aria-label={t('card.changeLabel', { program: label(assignment) })}
              >
                {assignment.trainer ? t('card.change') : t('card.assign')}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('card.noPrograms')}</p>
      )}

      <div className="flex flex-col gap-sm">
        <h3 className="text-label text-on-surface">{t('card.history')}</h3>
        {history.length ? (
          <ol className="flex flex-col gap-md">
            {history.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="flex gap-md">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
                <div className="flex flex-col gap-xs text-body-sm">
                  <span className="text-on-surface">
                    {entry.from && entry.to
                      ? t('card.moved', { from: entry.from, to: entry.to })
                      : entry.to
                        ? t('card.assigned', { to: entry.to })
                        : t('card.madeUnassigned', { from: entry.from ?? '—' })}
                  </span>
                  <span className="text-caption text-on-surface-variant">
                    {[
                      `${formatDate(entry.at)}, ${kigaliTime(entry.at)}`,
                      entry.program,
                      entry.by ? t('card.by', { name: entry.by }) : t('card.bySystem'),
                      entry.reason,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-body-sm text-on-surface-variant">{t('card.noHistory')}</p>
        )}
      </div>

      {changing ? (
        <ChangeTrainerDialog
          open
          onClose={() => setChanging(null)}
          groups={[
            {
              key: targetKey(changing),
              label: label(changing),
              target: changing,
              enrolmentIds: [changing.enrolmentId],
              currentTrainerId: changing.trainer?.id ?? null,
            },
          ]}
          trainers={trainers}
          people={1}
          onDone={setDone}
        />
      ) : null}
    </div>
  );
}

function label(assignment: TrainerAssignmentView): string {
  const name = assignment.optionLabel
    ? `${assignment.programName} · ${assignment.optionLabel}`
    : assignment.programName;
  return assignment.code ? `${name} (${assignment.code})` : name;
}
