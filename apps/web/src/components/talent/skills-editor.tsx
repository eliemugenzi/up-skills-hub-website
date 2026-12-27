'use client';

import {
  type Skill,
  SKILL_CATEGORIES,
  SKILL_LEVELS,
  type SkillLevel,
  type TraineeSkill,
  TRAINEE_SKILLS_MAX,
} from '@up-skills-hub/shared';
import { Layers, Plus, Search, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { saveSkillsAction } from '@/app/trainee/profile/actions';
import { filterOptions } from '@/components/ui/combobox';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useToast } from '@/components/ui/toast';

/** How many matches the search shows at once. */
const MAX_MATCHES = 24;

/**
 * T2 "My skills" (FR-TRN-02): up to 10 skills from the Up Skills Hub list,
 * each with a level. Every change saves at once; if it fails the list goes
 * back to what was saved.
 */
export function SkillsEditor({ initial, options }: { initial: TraineeSkill[]; options: Skill[] }) {
  const t = useTranslations('TraineeProfile.skills');
  const notify = useToast();
  const searchId = useId();
  const [skills, setSkills] = useState(initial);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startSaving] = useTransition();
  const visibleIds = new Set(options.map((skill) => skill.id));
  const full = skills.length >= TRAINEE_SKILLS_MAX;

  const save = (next: TraineeSkill[], message?: string) => {
    const previous = skills;
    setSkills(next);
    setError(null);
    startSaving(async () => {
      const result = await saveSkillsAction({
        skills: next.map((skill) => ({ skillId: skill.id, level: skill.level })),
      });
      if (result.ok) {
        setSkills(result.data.profile.skills);
        if (message) notify(message, 'success');
      } else {
        setSkills(previous);
        setError(result.fieldErrors?.skills ?? result.message);
      }
    });
  };

  const chosen = new Set(skills.map((skill) => skill.id));
  const available = options.filter((skill) => !chosen.has(skill.id));
  const matches = query.trim()
    ? filterOptions(
        available.map((skill) => ({ value: skill.id, label: skill.name })),
        query,
      )
        .slice(0, MAX_MATCHES)
        .map((option) => available.find((skill) => skill.id === option.value)!)
    : [];
  const groups = SKILL_CATEGORIES.map((category) => ({
    category,
    skills: matches.filter((skill) => skill.category === category),
  })).filter((group) => group.skills.length);

  const add = (skill: Skill) => {
    setQuery('');
    save([...skills, { ...skill, level: 'BEGINNER' }], t('saved'));
  };

  return (
    <Card as="article" className="flex flex-col gap-lg" aria-labelledby="skills-title">
      <div className="flex flex-wrap items-start justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h2 id="skills-title" className="text-h3 text-on-surface">
            {t('mine')}
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            {t('mineIntro', { max: TRAINEE_SKILLS_MAX })}
          </p>
        </div>
        <Badge>{t('count', { count: skills.length, max: TRAINEE_SKILLS_MAX })}</Badge>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      {skills.length ? (
        <ul
          className="divide-y divide-outline rounded-md border border-outline"
          aria-busy={pending}
        >
          {skills.map((skill) => (
            <li
              key={skill.id}
              className="flex flex-col gap-md p-md lg:flex-row lg:items-center lg:justify-between"
            >
              <p className="flex flex-wrap items-center gap-sm">
                <span className="text-label-lg text-on-surface">{skill.name}</span>
                <Badge>{t(`categories.${skill.category}`)}</Badge>
                {visibleIds.has(skill.id) ? null : <Badge tone="warning">{t('hiddenSkill')}</Badge>}
              </p>
              <div className="flex items-center gap-sm">
                <SegmentedControl<SkillLevel>
                  label={t('levelFor', { skill: skill.name })}
                  options={SKILL_LEVELS.map((level) => ({
                    value: level,
                    label: t(`levels.${level}`),
                  }))}
                  value={skill.level}
                  onChange={(level) =>
                    save(skills.map((item) => (item.id === skill.id ? { ...item, level } : item)))
                  }
                  className="grow lg:grow-0"
                />
                <button
                  type="button"
                  aria-label={t('remove', { skill: skill.name })}
                  disabled={pending}
                  onClick={() =>
                    save(
                      skills.filter((item) => item.id !== skill.id),
                      t('saved'),
                    )
                  }
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-on-surface-variant hover:bg-error-container hover:text-error focus-ring disabled:opacity-50"
                >
                  <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<Layers className="size-6" strokeWidth={1.75} aria-hidden />}
          title={t('emptyTitle')}
          description={t('emptyText')}
        />
      )}

      <div className="flex max-w-prose flex-col gap-sm">
        <label htmlFor={searchId} className="text-label text-on-surface">
          {t('add')}
        </label>
        {full ? (
          <p className="text-body-sm text-on-surface-variant">
            {t('full', { max: TRAINEE_SKILLS_MAX })}
          </p>
        ) : (
          <>
            <Input
              id={searchId}
              type="search"
              autoComplete="off"
              value={query}
              placeholder={t('search')}
              prefix={<Search strokeWidth={1.75} aria-hidden />}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query.trim() ? (
              groups.length ? (
                <div className="flex flex-col divide-y divide-outline rounded-md border border-outline bg-surface shadow-card-hover">
                  {groups.map((group) => (
                    <div key={group.category} className="flex flex-col py-sm">
                      <p className="px-md py-xs text-overline uppercase text-on-surface-variant">
                        {t(`categories.${group.category}`)}
                      </p>
                      <ul>
                        {group.skills.map((skill) => (
                          <li key={skill.id}>
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => add(skill)}
                              aria-label={t('addOne', { skill: skill.name })}
                              className="flex min-h-11 w-full items-center justify-between gap-md px-md text-left text-body-md text-on-surface hover:bg-surface-alt focus-ring disabled:opacity-50"
                            >
                              {skill.name}
                              <span className="inline-flex items-center gap-xs text-label text-primary">
                                <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                                {t('add')}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <p role="status" className="text-body-sm text-on-surface-variant">
                  {t('noMatch', { query: query.trim() })}
                </p>
              )
            ) : null}
          </>
        )}
      </div>
    </Card>
  );
}
