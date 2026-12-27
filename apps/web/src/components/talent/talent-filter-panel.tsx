'use client';

import { COURSE_CATEGORIES, TALENT_SORTS, type TalentSkillCount } from '@up-skills-hub/shared';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Checkbox, Radio } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Stars } from '@/components/ui/stars';
import { cn } from '@/lib/cn';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';
import { MIN_RATINGS } from './talent-filters';
import { useTalentParams } from './use-talent-params';

const SEARCH_DEBOUNCE_MS = 300;

/**
 * M1's filters (FR-TAL-02): search, skills, program category and minimum
 * rating, all kept in the URL. A side card on desktop; a disclosure above
 * the results on phones.
 */
export function TalentFilterPanel({
  skills,
  categoryLabels,
}: {
  skills: TalentSkillCount[];
  categoryLabels: Record<string, string>;
}) {
  const t = useTranslations('Talent.filters');
  const { get, getAll, setParam, toggle, clear, pending } = useTalentParams();
  const chosen = getAll('skill');
  const category = fromUrlValue(COURSE_CATEGORIES, get('category'));
  const rating = get('rating') ?? '';
  const filtered = Boolean(chosen.length || category || rating || get('q'));
  const [open, setOpen] = useState(false);

  const body = (
    <div className="flex flex-col gap-lg">
      <TalentSearch />
      <div className="border-t border-outline pt-lg">
        <fieldset className="flex flex-col">
          <legend className="pb-sm text-label text-on-surface">{t('skills')}</legend>
          {skills.length ? (
            skills.map((skill) => (
              <div key={skill.id} className="flex items-center justify-between gap-md">
                <Checkbox
                  className="flex-1 items-center"
                  id={`talent-skill-${skill.id}`}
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
      <div className="flex flex-col gap-sm border-t border-outline pt-lg">
        <label htmlFor="talent-category" className="text-label text-on-surface">
          {t('category')}
        </label>
        <Select
          id="talent-category"
          value={category ?? ''}
          onChange={(event) =>
            setParam('category', event.target.value ? toUrlValue(event.target.value) : null)
          }
        >
          <option value="">{t('allCategories')}</option>
          {COURSE_CATEGORIES.map((value) => (
            <option key={value} value={value}>
              {categoryLabels[value]}
            </option>
          ))}
        </Select>
      </div>
      <div className="border-t border-outline pt-lg">
        <fieldset className="flex flex-col">
          <legend className="pb-sm text-label text-on-surface">{t('rating')}</legend>
          <Radio
            id="talent-rating-any"
            name="talent-rating"
            label={t('anyRating')}
            checked={!rating}
            onChange={() => setParam('rating', null)}
          />
          {MIN_RATINGS.map((value) => (
            <Radio
              key={value}
              id={`talent-rating-${value}`}
              name="talent-rating"
              checked={rating === String(value)}
              onChange={() => setParam('rating', String(value))}
              label={
                <span className="inline-flex items-center gap-sm">
                  <Stars value={value} />
                  <span aria-hidden>{t('ratingAtLeast', { rating: value.toFixed(1) })}</span>
                  <span className="sr-only">{t('ratingStars', { rating: value })}</span>
                </span>
              }
            />
          ))}
        </fieldset>
      </div>
    </div>
  );

  const heading = (
    <div className="flex items-center justify-between gap-md">
      <h2 className="text-h4 text-on-surface">{t('title')}</h2>
      {filtered ? (
        <button
          type="button"
          onClick={clear}
          className="min-h-11 rounded-sm px-xs text-label text-primary hover:underline focus-ring"
        >
          {t('clear')}
        </button>
      ) : null}
    </div>
  );

  const count = chosen.length + (category ? 1 : 0) + (rating ? 1 : 0) + (get('q') ? 1 : 0);
  return (
    <div className="flex flex-col gap-md">
      <p className="sr-only" role="status">
        {pending ? t('updating') : ''}
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="talent-filters"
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
        id="talent-filters"
        aria-label={t('title')}
        className={cn(
          'flex-col gap-lg rounded-lg border border-outline bg-surface p-lg lg:flex',
          open ? 'flex' : 'hidden',
        )}
      >
        {heading}
        {body}
      </aside>
    </div>
  );
}

function TalentSearch() {
  const t = useTranslations('Talent.filters');
  const { get, setParam } = useTalentParams();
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
      <label htmlFor="talent-search" className="text-label text-on-surface">
        {t('search')}
      </label>
      <Input
        id="talent-search"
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
export function TalentSortSelect() {
  const t = useTranslations('Talent.filters');
  const { get, setParam } = useTalentParams();
  const value = fromUrlValue(TALENT_SORTS, get('sort')) ?? 'TOP_RATED';
  return (
    <div className="flex items-center gap-sm">
      <label htmlFor="talent-sort" className="text-body-sm text-on-surface-variant">
        {t('sortLabel')}
      </label>
      <Select
        id="talent-sort"
        className="w-56"
        value={value}
        onChange={(event) =>
          setParam(
            'sort',
            event.target.value === 'TOP_RATED' ? null : toUrlValue(event.target.value),
          )
        }
      >
        {TALENT_SORTS.map((sort) => (
          <option key={sort} value={sort}>
            {t(`sort.${sort}`)}
          </option>
        ))}
      </Select>
    </div>
  );
}
