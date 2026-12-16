'use client';

import { type CourseCategory, type ProgramDuration } from '@up-skills-hub/shared';
import { CircleAlert, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { formatDuration, formatMonthlyFee } from '@/components/courses/program-format';
import { matchesQuery } from '@/components/courses/program-search';
import { Input } from '@/components/ui/input';

export type PickerProgram = {
  slug: string;
  name: string;
  category: CourseCategory;
  duration: ProgramDuration | null;
  monthlyFee: number | null;
  /** Normalised search text (programKeywords): name, category, skills, tools, jobs. */
  keywords: string;
};

/**
 * P4 step 1 "Select program(s)": chips for the chosen programs (each with a
 * remove button), a search field, and a scrollable list of checkboxes
 * grouped by category. Searching only hides rows; choices are kept.
 */
export function ProgramPicker({
  programs,
  selected,
  onChange,
  error,
}: {
  programs: PickerProgram[];
  selected: string[];
  onChange: (slugs: string[]) => void;
  error?: string;
}) {
  const t = useTranslations('Registration.programs');
  const card = useTranslations('CourseCard');
  const categories = useTranslations('CourseCard.categories');
  const [query, setQuery] = useState('');
  const legendId = useId();
  const errorId = `${legendId}-error`;

  const visible = programs.filter((program) => matchesQuery(program.keywords, query));
  const groups = new Map<CourseCategory, PickerProgram[]>();
  for (const program of visible) {
    groups.set(program.category, [...(groups.get(program.category) ?? []), program]);
  }
  const chosen = selected
    .map((slug) => programs.find((program) => program.slug === slug))
    .filter((program) => program !== undefined);

  function toggle(slug: string, on: boolean) {
    onChange(on ? [...selected, slug] : selected.filter((s) => s !== slug));
  }

  return (
    <fieldset
      className="flex flex-col gap-sm"
      aria-describedby={error ? errorId : undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend id={legendId} className="mb-xs text-label text-on-surface">
        {t('label')}
        <span className="text-error" aria-hidden>
          {' '}
          *
        </span>
      </legend>

      {chosen.length ? (
        <ul className="flex flex-wrap items-center gap-sm" aria-label={t('chosen')}>
          {chosen.map((program) => (
            <li
              key={program.slug}
              className="inline-flex h-8 items-center gap-xs rounded-full bg-primary-container pr-xs pl-md text-caption text-on-primary-container"
            >
              {program.name}
              <button
                type="button"
                onClick={() => toggle(program.slug, false)}
                aria-label={t('remove', { program: program.name })}
                className="relative inline-flex size-6 items-center justify-center rounded-full transition-colors duration-120 ease-out after:absolute after:-inset-2.5 hover:bg-primary hover:text-on-primary focus-ring"
              >
                <X className="size-3.5" strokeWidth={1.75} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <label htmlFor="program-search" className="sr-only">
        {t('searchLabel')}
      </label>
      <Input
        id="program-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t('searchPlaceholder', { count: programs.length })}
        autoComplete="off"
        maxLength={80}
        prefix={<Search strokeWidth={1.75} aria-hidden />}
      />

      <div className="max-h-56 divide-y divide-outline overflow-y-auto rounded-lg border border-outline bg-surface">
        {groups.size ? (
          [...groups].map(([category, items]) => (
            <div
              key={category}
              role="group"
              aria-labelledby={`group-${category}`}
              className="flex flex-col gap-xs p-md"
            >
              <span id={`group-${category}`} className="text-overline text-accent uppercase">
                {categories(category)}
              </span>
              {items.map((program) => (
                <label
                  key={program.slug}
                  className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-sm py-xs"
                >
                  <span className="flex items-center gap-sm text-body-sm text-on-surface">
                    <input
                      type="checkbox"
                      aria-labelledby={`program-${program.slug}`}
                      aria-describedby={`program-${program.slug}-meta`}
                      checked={selected.includes(program.slug)}
                      onChange={(event) => toggle(program.slug, event.target.checked)}
                      className="size-5 shrink-0 cursor-pointer rounded-sm accent-primary focus-ring"
                    />
                    <span id={`program-${program.slug}`}>{program.name}</span>
                  </span>
                  <span
                    id={`program-${program.slug}-meta`}
                    className="pl-2xl text-caption text-on-surface-variant tabular-nums"
                  >
                    {t('meta', {
                      duration: formatDuration(card, program.duration),
                      fee: formatMonthlyFee(card, program.monthlyFee),
                    })}
                  </span>
                </label>
              ))}
            </div>
          ))
        ) : (
          <p className="p-md text-body-sm text-on-surface-variant">{t('noMatch')}</p>
        )}
      </div>

      {error ? (
        <p id={errorId} className="flex items-start gap-xs text-caption text-error">
          <CircleAlert className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
