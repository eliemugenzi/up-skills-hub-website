import { formatDate, formatRwf, type TaskCompletion } from '@up-skills-hub/shared';
import { CalendarCheck, CircleCheck, Clock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';

const bold = (chunks: React.ReactNode) => (
  <strong className="font-semibold text-on-surface">{chunks}</strong>
);

/** E5 task card: who was hired, the agreed budget, and when the work was marked done. */
export async function CompletionSummary({ completion }: { completion: TaskCompletion }) {
  const t = await getTranslations('Completion.summary');
  return (
    <Card className="flex flex-col gap-lg p-lg">
      <div className="flex flex-col gap-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-md">
          <Avatar
            name={completion.trainee.fullName}
            src={completion.trainee.photoUrl}
            size="md"
            unoptimized
          />
          <div className="min-w-0">
            <h2 className="text-h4 text-on-surface">{completion.title}</h2>
            <p className="text-body-sm text-on-surface-variant">
              {t('trainee', { name: completion.trainee.fullName })}
            </p>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-caption text-on-surface-variant">{t('agreed')}</p>
          <p className="text-h4 text-on-surface tabular-nums">
            {formatRwf(completion.agreedBudgetRwf)}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-sm border-t border-outline pt-md text-body-sm text-on-surface-variant sm:grid-cols-2">
        <p className="flex items-center gap-xs">
          <CalendarCheck className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span>{t.rich('hiredOn', { date: formatDate(completion.hiredAt), b: bold })}</span>
        </p>
        {completion.doneMarkedAt ? (
          <p className="flex items-center gap-xs">
            <CircleCheck className="size-4 shrink-0 text-success" strokeWidth={1.75} aria-hidden />
            <span>
              {t.rich('markedDone', { date: formatDate(completion.doneMarkedAt), b: bold })}
            </span>
          </p>
        ) : (
          <p className="flex items-center gap-xs">
            <Clock className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
            <span>{t('notMarkedDone')}</span>
          </p>
        )}
      </div>
    </Card>
  );
}
