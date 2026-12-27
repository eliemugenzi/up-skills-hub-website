'use client';

import { type Skill, TASK_SKILLS_MAX } from '@up-skills-hub/shared';
import { Plus, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { filterOptions } from '@/components/ui/combobox';
import { FieldError } from '@/components/ui/field';
import { cn } from '@/lib/cn';

/** How many matches the search shows at once, and how many quick picks. */
const MAX_MATCHES = 12;
const SUGGESTIONS = 6;

/**
 * M5 "Required skills" (FR-PST-01): 1 to 5 skills from the Up Skills Hub
 * list. Chosen skills show as chips with a remove button; search finds more,
 * and a few quick picks sit under the field as in the design.
 */
export function SkillsPicker({
  options,
  value,
  onChange,
  error,
}: {
  options: Skill[];
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
}) {
  const t = useTranslations('PostJob.form');
  const id = useId();
  const [query, setQuery] = useState('');
  const byId = new Map(options.map((skill) => [skill.id, skill]));
  const chosen = value.map((skillId) => byId.get(skillId)).filter((skill) => skill !== undefined);
  const available = options.filter((skill) => !value.includes(skill.id));
  const full = value.length >= TASK_SKILLS_MAX;
  const matches = query.trim()
    ? filterOptions(
        available.map((skill) => ({ value: skill.id, label: skill.name })),
        query,
      )
        .slice(0, MAX_MATCHES)
        .map((option) => byId.get(option.value)!)
    : [];
  // Quick picks: skills from the same categories as the ones chosen, else the first ones.
  const categories = new Set(chosen.map((skill) => skill.category));
  const suggestions = [
    ...available.filter((skill) => categories.has(skill.category)),
    ...available.filter((skill) => !categories.has(skill.category)),
  ].slice(0, SUGGESTIONS);

  const add = (skillId: string) => {
    if (full) return;
    onChange([...value, skillId]);
    setQuery('');
  };
  const errorId = `${id}-error`;

  return (
    <fieldset className="flex flex-col gap-sm" aria-describedby={error ? errorId : undefined}>
      <div className="flex items-baseline justify-between gap-md">
        <legend className="text-label text-on-surface">
          {t('skills')}{' '}
          <span className="text-error" aria-hidden>
            *
          </span>
        </legend>
        <span className="text-caption text-on-surface-variant tabular-nums" aria-live="polite">
          {t('skillsCount', { count: value.length, max: TASK_SKILLS_MAX })}
        </span>
      </div>

      <div
        className={cn(
          'flex min-h-12 flex-wrap items-center gap-sm rounded-md border bg-surface p-sm focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-primary',
          error ? 'border-error' : 'border-outline',
        )}
      >
        {chosen.length ? (
          <ul className="flex flex-wrap gap-sm">
            {chosen.map((skill) => (
              <li key={skill.id}>
                <span className="inline-flex min-h-8 items-center gap-xs rounded-full bg-primary-container pl-md text-label text-primary">
                  {skill.name}
                  <button
                    type="button"
                    onClick={() => onChange(value.filter((item) => item !== skill.id))}
                    aria-label={t('removeSkill', { skill: skill.name })}
                    className="inline-flex size-8 items-center justify-center rounded-full hover:bg-surface focus-ring"
                  >
                    <X className="size-4" strokeWidth={1.75} aria-hidden />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {full ? null : (
          <span className="flex min-w-48 grow items-center gap-xs px-sm text-on-surface-variant">
            <Search className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
            <input
              id={`${id}-search`}
              type="search"
              autoComplete="off"
              aria-label={t('skillsSearch')}
              placeholder={t('skillsSearch')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-10 w-full bg-transparent text-body-md text-on-surface outline-none placeholder:text-on-surface-variant"
            />
          </span>
        )}
      </div>

      {full ? (
        <p className="text-caption text-on-surface-variant">
          {t('skillsFull', { max: TASK_SKILLS_MAX })}
        </p>
      ) : query.trim() ? (
        matches.length ? (
          <ul className="flex max-h-64 flex-col overflow-y-auto rounded-md border border-outline bg-surface py-xs shadow-card-hover">
            {matches.map((skill) => (
              <li key={skill.id}>
                <button
                  type="button"
                  onClick={() => add(skill.id)}
                  aria-label={t('addSkill', { skill: skill.name })}
                  className="flex min-h-11 w-full items-center justify-between gap-md px-md text-left text-body-md text-on-surface hover:bg-surface-alt focus-ring"
                >
                  {skill.name}
                  <Plus className="size-4 text-primary" strokeWidth={1.75} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="text-body-sm text-on-surface-variant">
            {t('skillsNoMatch', { query: query.trim() })}
          </p>
        )
      ) : suggestions.length ? (
        <div className="flex flex-wrap items-center gap-sm">
          <span className="text-caption text-on-surface-variant">{t('skillsSuggested')}</span>
          {suggestions.map((skill) => (
            <button
              key={skill.id}
              type="button"
              onClick={() => add(skill.id)}
              aria-label={t('addSkill', { skill: skill.name })}
              className="inline-flex min-h-11 items-center gap-xs rounded-full border border-outline bg-surface px-md text-caption text-on-surface hover:border-primary focus-ring"
            >
              <Plus className="size-3.5" strokeWidth={1.75} aria-hidden />
              {skill.name}
            </button>
          ))}
        </div>
      ) : null}
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}
