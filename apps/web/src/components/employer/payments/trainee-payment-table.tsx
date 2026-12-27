import { type EmployerTraineePaymentRow, formatDate, formatRwf } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

const columns = ['task', 'trainee', 'amount', 'method', 'paidOn', 'confirmation'] as const;

/** E6 Payments to trainees (FR-EMP-04, FR-HIR-04): recorded at completion, confirmed by the trainee. */
export async function TraineePaymentTable({ rows }: { rows: EmployerTraineePaymentRow[] }) {
  const t = await getTranslations('EmployerPayments');
  const tMethods = await getTranslations('Completion.methods');
  const confirmation = (row: EmployerTraineePaymentRow) =>
    row.confirmedAt ? (
      <Badge tone="success">{t('trainees.confirmed')}</Badge>
    ) : (
      <Badge tone="warning">{t('trainees.waiting')}</Badge>
    );
  const trainee = (row: EmployerTraineePaymentRow) => (
    <span className="flex items-center gap-sm">
      <Avatar name={row.traineeName} src={row.traineePhotoUrl} size="sm" unoptimized />
      <span>{row.traineeName}</span>
    </span>
  );
  return (
    <div className="overflow-hidden rounded-lg border border-outline bg-surface">
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t('trainees.caption')}</caption>
          <thead className="border-b border-outline bg-surface-alt">
            <tr className="text-overline text-on-surface-variant uppercase">
              {columns.map((column) => (
                <th key={column} scope="col" className="px-md py-md">
                  {t(`trainees.${column}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {rows.map((row) => (
              <tr key={row.taskId} className="text-body-sm text-on-surface">
                <th scope="row" className="max-w-56 px-md py-md text-label font-semibold">
                  {row.taskTitle}
                </th>
                <td className="px-md py-md">{trainee(row)}</td>
                <td className="px-md py-md font-semibold whitespace-nowrap tabular-nums">
                  {formatRwf(row.amountRwf)}
                </td>
                <td className="px-md py-md whitespace-nowrap">{tMethods(row.method)}</td>
                <td className="px-md py-md whitespace-nowrap tabular-nums">
                  {formatDate(row.paidOn)}
                </td>
                <td className="px-md py-md">{confirmation(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col divide-y divide-outline lg:hidden">
        {rows.map((row) => (
          <li key={row.taskId} className="flex flex-col gap-sm p-lg">
            <span className="flex flex-wrap items-start justify-between gap-sm">
              <span className="text-label font-semibold text-on-surface">{row.taskTitle}</span>
              {confirmation(row)}
            </span>
            <span className="text-body-sm text-on-surface">{trainee(row)}</span>
            <span className="text-body-sm font-semibold text-on-surface tabular-nums">
              {formatRwf(row.amountRwf)} · {tMethods(row.method)}
            </span>
            <span className="text-caption text-on-surface-variant">{formatDate(row.paidOn)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
