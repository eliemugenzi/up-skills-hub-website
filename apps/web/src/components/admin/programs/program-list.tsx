import { type AdminProgramSummary } from '@up-skills-hub/shared';
import { BookOpen } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { formatDuration, formatFee } from '@/components/courses/program-format';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { TRAINING_CATEGORIES } from './categories';
import { ProgramActions } from './program-actions';

/**
 * AD5 Training programs: grouped by category in website order, each row with
 * number, name, fee, duration, modes, enrolments, status and actions. Moving
 * works within a category, so the arrows are left out while a filter is on.
 */
export async function ProgramList({
  programs,
  filtered,
}: {
  programs: AdminProgramSummary[];
  filtered: boolean;
}) {
  const t = await getTranslations('AdminPrograms');
  const tCard = await getTranslations('CourseCard');
  const groups = TRAINING_CATEGORIES.map((category) => ({
    category,
    programs: programs.filter((program) => program.category === category),
  })).filter((group) => group.programs.length > 0);

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={<BookOpen className="size-6" strokeWidth={1.75} aria-hidden />}
        title={t('list.emptyTitle')}
        description={t('list.emptyText')}
        action={
          <Link
            href="/admin/programs"
            className="inline-flex min-h-11 items-center rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
          >
            {t('list.clear')}
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-2xl">
      {groups.map((group) => {
        const name = tCard(`categories.${group.category}`);
        return (
          <section key={group.category} aria-labelledby={`category-${group.category}`}>
            <div className="mb-md flex items-baseline gap-sm">
              <h2 id={`category-${group.category}`} className="text-h4 text-on-surface">
                {name}
              </h2>
              <span className="text-body-sm text-on-surface-variant">
                {t('list.programsInCategory', { count: group.programs.length })}
              </span>
            </div>
            <div className="rounded-lg border border-outline bg-surface">
              <div
                aria-hidden
                className="hidden grid-cols-[3rem_minmax(0,1fr)_11rem_9rem_7rem_7.5rem] items-center gap-md rounded-t-lg border-b border-outline bg-surface-alt px-lg py-sm text-caption text-on-surface-variant xl:grid"
              >
                <span>{t('list.number')}</span>
                <span>{t('list.program')}</span>
                <span>{t('list.fee')}</span>
                <span>{t('list.duration')}</span>
                <span>{t('list.status')}</span>
                <span className="text-right">{t('list.actions')}</span>
              </div>
              <ol
                aria-label={t('list.label', { category: name })}
                className="flex flex-col divide-y divide-outline"
              >
                {group.programs.map((program, index) => (
                  <li
                    key={program.id}
                    className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-md gap-y-xs px-lg py-md xl:grid-cols-[3rem_minmax(0,1fr)_11rem_9rem_7rem_7.5rem]"
                  >
                    <span className="self-start text-label tabular-nums text-on-surface-variant xl:self-center">
                      {program.number}
                    </span>
                    <div className="flex min-w-0 flex-col gap-xs">
                      <h3 className="text-label text-on-surface">
                        <Link
                          href={`/admin/programs/${program.id}`}
                          className="rounded-sm hover:text-primary focus-ring"
                        >
                          {program.name}
                        </Link>
                      </h3>
                      <p className="text-body-sm text-on-surface-variant">
                        {program.code || program.levelCodes.length ? (
                          <>
                            <span
                              className="font-semibold tabular-nums"
                              title={program.code ? undefined : t('list.levelCodesHint')}
                            >
                              {program.code ?? program.levelCodes.join(' / ')}
                            </span>
                            {' · '}
                          </>
                        ) : null}
                        {program.modes.map((mode) => t(`modes.${mode}`)).join(' · ')}
                        {' · '}
                        {t('list.enrolledCount', { count: program.enrolled })}
                      </p>
                      <p className="text-body-sm text-on-surface-variant xl:hidden">
                        {formatFee(tCard, program.fee, program.paymentFrequency ?? 'MONTHLY')}
                        {' · '}
                        {formatDuration(tCard, program.duration)}
                      </p>
                    </div>
                    <span className="hidden text-body-sm text-on-surface xl:block">
                      {formatFee(tCard, program.fee, program.paymentFrequency ?? 'MONTHLY')}
                    </span>
                    <span className="hidden text-body-sm text-on-surface xl:block">
                      {formatDuration(tCard, program.duration)}
                    </span>
                    <div className="col-start-2 flex items-center justify-between gap-sm xl:contents">
                      <span>
                        <Badge tone={program.published ? 'success' : 'neutral'}>
                          {t(program.published ? 'list.published' : 'list.hidden')}
                        </Badge>
                      </span>
                      <ProgramActions
                        program={program}
                        position={filtered ? null : { index, count: group.programs.length }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        );
      })}
      {filtered ? null : (
        <p className="text-body-sm text-on-surface-variant">{t('list.moveNote')}</p>
      )}
    </div>
  );
}
