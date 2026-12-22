'use client';

import {
  type CourseCategory,
  type CourseMode,
  type PaymentFrequency,
  type ProgramDuration,
} from '@up-skills-hub/shared';
import { CircleAlert, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { formatDuration, formatFee } from '@/components/courses/program-format';
import { matchesQuery } from '@/components/courses/program-search';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';

export type PickerProgram = {
  slug: string;
  name: string;
  category: CourseCategory;
  duration: ProgramDuration | null;
  fee: number | null;
  paymentFrequency: PaymentFrequency;
  /** The modes the program is offered in. */
  modes: CourseMode[];
  /** Normalised search text (programKeywords): name, category, skills, tools, jobs. */
  keywords: string;
};

/** A chosen program; `mode` stays empty until the applicant picks onsite or online. */
export type PickerChoice = { slug: string; mode?: CourseMode };

/** Onsite first, as on the rest of the site. */
const MODE_ORDER: CourseMode[] = ['ONSITE', 'ONLINE'];

export function orderedModes(modes: readonly CourseMode[]): CourseMode[] {
  return MODE_ORDER.filter((mode) => modes.includes(mode));
}

/** A new choice: a program offered in one mode only gets that mode straight away. */
export function newChoice(program: Pick<PickerProgram, 'slug' | 'modes'>): PickerChoice {
  return program.modes.length === 1
    ? { slug: program.slug, mode: program.modes[0] }
    : { slug: program.slug };
}

/**
 * P4 step 1 "Select program(s)": the chosen programs, each with its own
 * Onsite / Online choice and a remove button, then a search field and a
 * scrollable list of checkboxes grouped by category. Searching only hides
 * rows; choices are kept.
 */
export function ProgramPicker({
  programs,
  selected,
  onChange,
  error,
  modeErrors = [],
  campus,
}: {
  programs: PickerProgram[];
  selected: PickerChoice[];
  onChange: (choices: PickerChoice[]) => void;
  error?: string;
  /** Per chosen program (same order as `selected`): why its mode is missing. */
  modeErrors?: (string | undefined)[];
  /** Onsite campus, e.g. "Remera, KG 173 Street", for the mode help text. */
  campus: string;
}) {
  const t = useTranslations('Registration.programs');
  const card = useTranslations('CourseCard');
  const categories = useTranslations('CourseCard.categories');
  const modeNames = useTranslations('Common.modes');
  const [query, setQuery] = useState('');
  const legendId = useId();
  const errorId = `${legendId}-error`;
  const helpId = `${legendId}-help`;

  const visible = programs.filter((program) => matchesQuery(program.keywords, query));
  const groups = new Map<CourseCategory, PickerProgram[]>();
  for (const program of visible) {
    groups.set(program.category, [...(groups.get(program.category) ?? []), program]);
  }
  const chosen = selected.flatMap((choice, index) => {
    const program = programs.find((p) => p.slug === choice.slug);
    return program ? [{ program, mode: choice.mode, error: modeErrors[index] }] : [];
  });
  const isSelected = (slug: string) => selected.some((choice) => choice.slug === slug);

  function toggle(program: PickerProgram, on: boolean) {
    onChange(
      on
        ? [...selected, newChoice(program)]
        : selected.filter((choice) => choice.slug !== program.slug),
    );
  }

  function setMode(slug: string, mode: CourseMode) {
    onChange(selected.map((choice) => (choice.slug === slug ? { ...choice, mode } : choice)));
  }

  return (
    <fieldset
      className="flex flex-col gap-sm"
      aria-describedby={[helpId, error ? errorId : null].filter(Boolean).join(' ')}
      aria-invalid={error ? true : undefined}
    >
      <legend id={legendId} className="mb-xs text-label text-on-surface">
        {t('label')}
        <span className="text-error" aria-hidden>
          {' '}
          *
        </span>
      </legend>
      <p id={helpId} className="text-caption text-on-surface-variant">
        {t('modeHelp', { campus })}
      </p>

      {chosen.length ? (
        <ul
          className="flex flex-col divide-y divide-outline rounded-lg border border-outline bg-surface"
          aria-label={t('chosen')}
        >
          {chosen.map(({ program, mode, error: modeError }) => {
            const modeErrorId = `mode-error-${program.slug}`;
            return (
              <li
                key={program.slug}
                className="flex flex-col gap-sm p-md"
                data-testid={`chosen-${program.slug}`}
              >
                <div className="flex flex-col gap-sm sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-label text-on-surface">{program.name}</span>
                    <span className="text-caption text-on-surface-variant tabular-nums">
                      {t('meta', {
                        duration: formatDuration(card, program.duration),
                        fee: formatFee(card, program.fee, program.paymentFrequency),
                      })}
                    </span>
                  </div>
                  <div className="flex items-center gap-sm">
                    <SegmentedControl
                      label={t('modeLabel', { program: program.name })}
                      options={orderedModes(program.modes).map((value) => ({
                        value,
                        label: modeNames(value),
                      }))}
                      value={mode ?? null}
                      onChange={(value) => setMode(program.slug, value)}
                      invalid={Boolean(modeError)}
                      describedBy={modeError ? modeErrorId : undefined}
                      className="grow sm:w-56 sm:grow-0"
                    />
                    <button
                      type="button"
                      onClick={() => toggle(program, false)}
                      aria-label={t('remove', { program: program.name })}
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-on-surface-variant transition-colors duration-120 ease-out hover:bg-surface-alt hover:text-on-surface focus-ring"
                    >
                      <X className="size-5" strokeWidth={1.75} aria-hidden />
                    </button>
                  </div>
                </div>
                {modeError ? (
                  <p id={modeErrorId} className="flex items-start gap-xs text-caption text-error">
                    <CircleAlert className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                    {modeError}
                  </p>
                ) : null}
              </li>
            );
          })}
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
                      checked={isSelected(program.slug)}
                      onChange={(event) => toggle(program, event.target.checked)}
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
                      fee: formatFee(card, program.fee, program.paymentFrequency),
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
