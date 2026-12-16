import { formatRwf, type InternshipLevel, type SiteContent } from '@up-skills-hub/shared';
import { Info } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { Section, SectionHeader } from '@/components/ui/section';
import { cn } from '@/lib/cn';

type Level = InternshipLevel;

/** A free programme fee is shown in green emphasis ("0 RWF"), other amounts in ink. */
function Fee({ amount, className }: { amount: number; className?: string }) {
  return (
    <span
      className={cn(
        'text-label tabular-nums',
        amount === 0 ? 'text-secondary' : 'text-on-surface',
        className,
      )}
    >
      {formatRwf(amount)}
    </span>
  );
}

/**
 * FR-INT-01 "Program & fees": fees by level (Admin-editable, whole RWF), then
 * the registration fee and intake note. Stacked cards on small screens and a
 * table from 640px, like the course schedule (DESIGN.md §7 Tables).
 */
export async function InternshipFees({
  internship,
  levels,
}: {
  internship: SiteContent['internship'];
  /** Fees by level, from the program catalogue (program 42). */
  levels: InternshipLevel[];
}) {
  const t = await getTranslations('Internship.fees');
  const { registrationFee, flexibleIntake } = internship;
  const columns = ['duration', 'programFee', 'mentorshipFee', 'requirements'] as const;
  const cell = (level: Level, column: (typeof columns)[number]) =>
    column === 'programFee' || column === 'mentorshipFee' ? (
      <Fee amount={level[column]} />
    ) : (
      <span className="text-body-sm text-on-surface-variant">{level[column]}</span>
    );

  return (
    <Section tone="alt" aria-labelledby="fees-title" containerClassName="flex flex-col gap-2xl">
      <SectionHeader id="fees-title" overline={t('overline')} title={t('title')} />

      {levels.length ? (
        <>
          <ul className="flex flex-col gap-md sm:hidden">
            {levels.map((level) => (
              <li
                key={level.level}
                className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg"
              >
                <h3 className="text-h4 text-on-surface">{level.level}</h3>
                <dl className="grid grid-cols-1 gap-sm">
                  {columns.map((column) => (
                    <div key={column} className="flex flex-col gap-xs">
                      <dt className="text-caption text-on-surface-variant uppercase">
                        {t(column)}
                      </dt>
                      <dd>{cell(level, column)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface sm:block">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">{t('caption')}</caption>
              <thead>
                <tr className="border-b border-outline bg-surface-alt">
                  {(['level', ...columns] as const).map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className="px-xl py-md text-caption text-on-surface-variant uppercase"
                    >
                      {t(column)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {levels.map((level) => (
                  <tr
                    key={level.level}
                    className="h-14 border-b border-outline transition-colors duration-120 ease-out last:border-b-0 hover:bg-surface-alt"
                  >
                    <th
                      scope="row"
                      className="px-xl py-lg text-label whitespace-nowrap text-on-surface"
                    >
                      {level.level}
                    </th>
                    {columns.map((column) => (
                      <td
                        key={column}
                        className={cn(
                          'px-xl py-lg',
                          (column === 'programFee' || column === 'mentorshipFee') &&
                            'whitespace-nowrap',
                        )}
                      >
                        {cell(level, column)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <div className="flex flex-col items-start gap-md rounded-lg border border-primary/20 bg-primary-container px-lg py-md text-on-primary-container sm:flex-row sm:items-center">
        <div className="flex flex-1 items-start gap-sm">
          <Info className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
          <p className="text-body-md tabular-nums">
            {t.rich('registration', {
              fee: formatRwf(registrationFee),
              strong: (chunks) => <strong className="font-semibold">{chunks}</strong>,
            })}
            {flexibleIntake ? <> {t('flexibleIntakeText')}</> : null}
          </p>
        </div>
        {flexibleIntake ? (
          <Badge aria-hidden tone="growth">
            {t('flexibleIntake')}
          </Badge>
        ) : null}
      </div>
    </Section>
  );
}
