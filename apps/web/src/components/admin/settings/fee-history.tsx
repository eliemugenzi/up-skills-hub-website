import { type FeeChange, formatDate } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { kigaliTime } from '@/components/admin/registrations/registration-format';
import { feeValue } from './fee-value';

/** AD11 Fees → Change history: who changed which posting rule, and from what to what. */
export async function FeeHistory({ history }: { history: FeeChange[] }) {
  const t = await getTranslations('AdminSettings');
  const formats = {
    percent: (value: number) => t('fees.percentValue', { value }),
    day: (value: number) => t('fees.dayValue', { value }),
  };
  if (history.length === 0) {
    return <p className="text-body-sm text-on-surface-variant">{t('fees.historyEmpty')}</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-outline bg-surface">
      <table className="w-full text-left">
        <caption className="sr-only">{t('fees.historyLabel')}</caption>
        <thead className="border-b border-outline bg-surface-alt">
          <tr className="text-label text-on-surface-variant">
            <th scope="col" className="px-md py-md">
              {t('fees.historyDate')}
            </th>
            <th scope="col" className="px-md py-md">
              {t('fees.historyAdmin')}
            </th>
            <th scope="col" className="px-md py-md">
              {t('fees.historyField')}
            </th>
            <th scope="col" className="px-md py-md">
              {t('fees.historyChange')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline">
          {history.map((change, index) => (
            <tr
              key={`${change.at}-${change.field}-${index}`}
              className="text-body-sm text-on-surface"
            >
              <td className="px-md py-md whitespace-nowrap tabular-nums">
                {formatDate(change.at)} · {kigaliTime(change.at)}
              </td>
              <td className="px-md py-md">{change.admin ?? t('fees.unknownAdmin')}</td>
              <td className="px-md py-md">{t(`fees.fields.${change.field}`)}</td>
              <td className="px-md py-md whitespace-nowrap tabular-nums">
                <span className="text-on-surface-variant">
                  {feeValue(change.field, change.from, formats)}
                </span>
                <span aria-hidden> → </span>
                <span className="sr-only"> to </span>
                <span className="font-semibold">{feeValue(change.field, change.to, formats)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
