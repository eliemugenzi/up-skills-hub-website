import { type AssignmentSummary } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';

/**
 * AD2 Trainer column (FR-TRA-04): "FD · Jean Paul Habimana" per program, or
 * an Unassigned badge. Shows two programs, then "+N more".
 */
export function TrainerCell({ assignments }: { assignments: AssignmentSummary[] }) {
  const t = useTranslations('AdminTrainers');
  if (!assignments.length) return <span className="text-on-surface-variant">—</span>;
  const shown = assignments.slice(0, 2);
  return (
    <ul className="flex flex-col items-start gap-xs">
      {shown.map((assignment) => (
        <li key={assignment.enrolmentId} className="flex items-center gap-xs text-body-sm">
          {assignment.code ? (
            <span className="font-mono text-caption text-on-surface-variant">
              {assignment.code}
            </span>
          ) : null}
          {assignment.trainer ? (
            <span className="text-on-surface">{assignment.trainer.name}</span>
          ) : (
            <Badge tone="warning">{t('unassigned')}</Badge>
          )}
        </li>
      ))}
      {assignments.length > shown.length ? (
        <li className="text-caption text-on-surface-variant">
          {t('more', { count: assignments.length - shown.length })}
        </li>
      ) : null}
    </ul>
  );
}
