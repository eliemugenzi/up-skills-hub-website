'use client';

import { type JobListResponse } from '@up-skills-hub/shared';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useTalentParams as useUrlFilters } from '@/components/talent/use-talent-params';
import { Button } from '@/components/ui/button';
import { Checkbox, Radio } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/cn';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';
import { JOB_BUDGETS, JOB_DEADLINES, JOB_SORTS } from './job-filters';

const SEARCH_DEBOUNCE_MS = 300;

/**
 * M3's filters (FR-JOB-02): search, skills, budget and time left, all kept
 * in the URL. Budget is a set of ranges instead of the design's slider:
 * easier with a keyboard and a screen reader, and the API filters by range.
 * A side card on desktop; a disclosure above the results on phones.
 */
export function JobFilterPanel({ skills }: { skills: JobListResponse['skillCounts'] }) {
  const t = useTranslations('Jobs.filters');
  const { get, getAll, setParam, toggle, clear, pending } = useUrlFilters();
  const chosen = getAll('skill');
  const budget = fromUrlValue(JOB_BUDGETS, get('budget'));
  const deadline = fromUrlValue(JOB_DEADLINES, get('deadline'));
  const count = chosen.length + (budget ? 1 : 0) + (deadline ? 1 : 0) + (get('q') ? 1 : 0);
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-md">
      <p className="sr-only" role="status">
        {pending ? t('updating') : ''}
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="job-filters"
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-12 items-center gap-sm rounded-lg border border-outline bg-surface px-lg text-label text-on-surface focus-ring lg:hidden"
      >
        <SlidersHorizontal className="size-5" strokeWidth={1.75} aria-hidden />
        {t('open')}
        {count ? (
          <span className="rounded-full bg-primary-container px-sm text-caption text-on-primary-container">
            {count}
          </span>
        ) : null}
      </button>
      <aside
        id="job-filters"
        aria-label={t('title')}
        className={cn(
          'flex-col gap-lg rounded-lg border border-outline bg-surface p-lg lg:flex',
          open ? 'flex' : 'hidden',
        )}
      >
        <div className="flex items-center justify-between gap-md">
          <h2 className="text-h4 text-on-surface">{t('title')}</h2>
          {count ? (
            <button
              type="button"
              onClick={clear}
              className="min-h-11 rounded-sm px-xs text-label text-primary hover:underline focus-ring"
            >
              {t('clear')}
            </button>
          ) : null}
        </div>
        <JobSearch />
        <div className="border-t border-outline pt-lg">
          <fieldset className="flex flex-col">
            <legend className="pb-sm text-label text-on-surface">{t('skills')}</legend>
            {skills.length ? (
              skills.map((skill) => (
                <div key={skill.id} className="flex items-center justify-between gap-md">
                  <Checkbox
                    className="flex-1 items-center"
                    id={`job-skill-${skill.id}`}
                    label={skill.name}
                    checked={chosen.includes(skill.id)}
                    onChange={() => toggle('skill', skill.id)}
                  />
                  <span className="text-caption text-on-surface-variant" aria-hidden>
                    {skill.count}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-caption text-on-surface-variant">{t('noSkills')}</p>
            )}
          </fieldset>
        </div>
        <div className="border-t border-outline pt-lg">
          <fieldset className="flex flex-col">
            <legend className="pb-sm text-label text-on-surface">{t('budget')}</legend>
            <Radio
              id="job-budget-any"
              name="job-budget"
              label={t('anyBudget')}
              checked={!budget}
              onChange={() => setParam('budget', null)}
            />
            {JOB_BUDGETS.map((value) => (
              <Radio
                key={value}
                id={`job-budget-${toUrlValue(value)}`}
                name="job-budget"
                label={t(`budgets.${value}`)}
                checked={budget === value}
                onChange={() => setParam('budget', toUrlValue(value))}
              />
            ))}
          </fieldset>
        </div>
        <div className="border-t border-outline pt-lg">
          <fieldset className="flex flex-col">
            <legend className="pb-sm text-label text-on-surface">{t('deadline')}</legend>
            <Radio
              id="job-deadline-any"
              name="job-deadline"
              label={t('anyDeadline')}
              checked={!deadline}
              onChange={() => setParam('deadline', null)}
            />
            {JOB_DEADLINES.map((value) => (
              <Radio
                key={value}
                id={`job-deadline-${toUrlValue(value)}`}
                name="job-deadline"
                label={t(`deadlines.${value}`)}
                checked={deadline === value}
                onChange={() => setParam('deadline', toUrlValue(value))}
              />
            ))}
          </fieldset>
        </div>
      </aside>
    </div>
  );
}

function JobSearch() {
  const t = useTranslations('Jobs.filters');
  const { get, setParam } = useUrlFilters();
  const urlValue = get('q') ?? '';
  const [value, setValue] = useState(urlValue);
  const [synced, setSynced] = useState(urlValue);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const setParamRef = useRef(setParam);
  useEffect(() => {
    setParamRef.current = setParam;
  }, [setParam]);
  if (urlValue !== synced) {
    setSynced(urlValue);
    if (urlValue !== value.trim()) setValue(urlValue);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <form
      role="search"
      className="flex flex-col gap-sm"
      onSubmit={(event) => {
        event.preventDefault();
        clearTimeout(timer.current);
        setParam('q', value.trim() || null);
      }}
    >
      <label htmlFor="job-search" className="text-label text-on-surface">
        {t('search')}
      </label>
      <Input
        id="job-search"
        type="search"
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          setValue(next);
          clearTimeout(timer.current);
          timer.current = setTimeout(
            () => setParamRef.current('q', next.trim() || null),
            SEARCH_DEBOUNCE_MS,
          );
        }}
        placeholder={t('searchPlaceholder')}
        autoComplete="off"
        maxLength={100}
        prefix={<Search strokeWidth={1.75} aria-hidden />}
      />
    </form>
  );
}

/** "Sort by" above the results. */
export function JobSortSelect() {
  const t = useTranslations('Jobs.filters');
  const { get, setParam } = useUrlFilters();
  const value = fromUrlValue(JOB_SORTS, get('sort')) ?? 'NEWEST';
  return (
    <div className="flex items-center gap-sm">
      <label htmlFor="job-sort" className="text-body-sm text-on-surface-variant">
        {t('sortLabel')}
      </label>
      <Select
        id="job-sort"
        className="w-56"
        value={value}
        onChange={(event) =>
          setParam('sort', event.target.value === 'NEWEST' ? null : toUrlValue(event.target.value))
        }
      >
        {JOB_SORTS.map((sort) => (
          <option key={sort} value={sort}>
            {t(`sort.${sort}`)}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** The empty state's "Clear filters" (M3). */
export function ClearJobFilters() {
  const t = useTranslations('Jobs.filters');
  const { clear } = useUrlFilters();
  return (
    <Button type="button" variant="secondary" onClick={clear}>
      {t('clear')}
    </Button>
  );
}
