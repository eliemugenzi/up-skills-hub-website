'use client';

import {
  type AdminSkill,
  createSkillSchema,
  SKILL_CATEGORIES,
  type SkillCategory,
} from '@up-skills-hub/shared';
import { GitMerge, Pencil, Plus, Search, Tags } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import {
  createSkillAction,
  mergeSkillAction,
  updateSkillAction,
} from '@/app/admin/content/actions';
import { filterOptions } from '@/components/ui/combobox';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Menu } from '@/components/ui/menu';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';

type Editing = { mode: 'add' } | { mode: 'edit'; skill: AdminSkill } | null;

/**
 * AD9 Skills list (FR-ADM-08): the skills trainees pick for their profiles
 * and, from the next release, employers pick for tasks. Admins add, rename,
 * move, hide and merge skills. Hidden skills stay on the profiles that list
 * them but can't be added again; merging moves every profile to the target.
 */
export function SkillsAdmin({ skills }: { skills: AdminSkill[] }) {
  const t = useTranslations('AdminSite.skills');
  const notify = useToast();
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Editing>(null);
  const [merging, setMerging] = useState<AdminSkill | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startToggle] = useTransition();
  const categories = new Set(skills.map((skill) => skill.category)).size;

  const matchingIds = query.trim()
    ? new Set(
        filterOptions(
          skills.map((skill) => ({
            value: skill.id,
            label: `${skill.name} ${t(`categories.${skill.category}`)}`,
          })),
          query,
        ).map((option) => option.value),
      )
    : null;
  const groups = SKILL_CATEGORIES.map((category) => ({
    category,
    skills: skills.filter(
      (skill) => skill.category === category && (!matchingIds || matchingIds.has(skill.id)),
    ),
  })).filter((group) => group.skills.length);

  const toggle = (skill: AdminSkill) =>
    startToggle(async () => {
      const result = await updateSkillAction(skill.id, { visible: !skill.visible });
      if (result.ok) {
        setError(null);
        notify(t(skill.visible ? 'hidden' : 'shown', { name: skill.name }), 'success');
      } else {
        setError(result.message);
      }
    });

  return (
    <div className="flex flex-col gap-lg p-xl">
      <div className="flex flex-wrap items-start justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h2 className="text-h3 text-on-surface">{t('title')}</h2>
          <p className="text-body-sm text-on-surface-variant">
            {t('summary', { skills: skills.length, categories })}
          </p>
        </div>
        <Button type="button" onClick={() => setEditing({ mode: 'add' })}>
          <Plus className="size-5" strokeWidth={1.75} aria-hidden />
          {t('add')}
        </Button>
      </div>

      <Alert tone="info">{t('howItWorks')}</Alert>

      <div className="flex flex-col gap-sm">
        <label htmlFor={searchId} className="sr-only">
          {t('search')}
        </label>
        <Input
          id={searchId}
          type="search"
          autoComplete="off"
          value={query}
          placeholder={t('search')}
          prefix={<Search strokeWidth={1.75} aria-hidden />}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      {groups.length ? (
        <div className="overflow-x-auto rounded-md border border-outline">
          <table className="w-full min-w-[36rem] text-left">
            <caption className="sr-only">{t('title')}</caption>
            <thead className="bg-surface-alt text-caption text-on-surface-variant">
              <tr>
                <th scope="col" className="px-md py-sm font-semibold">
                  {t('columns.name')}
                </th>
                <th scope="col" className="px-md py-sm font-semibold">
                  {t('columns.usedBy')}
                </th>
                <th scope="col" className="px-md py-sm font-semibold">
                  {t('columns.tasks')}
                </th>
                <th scope="col" className="px-md py-sm font-semibold">
                  {t('columns.visible')}
                </th>
                <th scope="col" className="px-md py-sm">
                  <span className="sr-only">{t('columns.actions')}</span>
                </th>
              </tr>
            </thead>
            {groups.map((group) => (
              <tbody key={group.category} className="divide-y divide-outline">
                <tr className="bg-surface-alt">
                  <th
                    scope="colgroup"
                    colSpan={5}
                    className="px-md py-xs text-overline uppercase text-on-surface-variant"
                  >
                    {t(`categories.${group.category}`)}
                  </th>
                </tr>
                {group.skills.map((skill) => (
                  <tr key={skill.id} className="text-body-sm text-on-surface">
                    <th scope="row" className="px-md py-sm font-normal">
                      <span className={cn(!skill.visible && 'text-on-surface-variant')}>
                        {skill.name}
                      </span>
                    </th>
                    <td className="px-md py-sm text-on-surface-variant">
                      {t('trainees', { count: skill.traineeCount })}
                    </td>
                    <td className="px-md py-sm text-on-surface-variant">{skill.taskCount}</td>
                    <td className="px-md py-sm">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={skill.visible}
                        aria-label={t('visibleFor', { name: skill.name })}
                        disabled={pending}
                        onClick={() => toggle(skill)}
                        className={cn(
                          'relative inline-flex h-7 w-12 items-center rounded-full border-2 transition-colors duration-120 ease-out focus-ring disabled:opacity-50',
                          skill.visible
                            ? 'border-success bg-success'
                            : 'border-outline-strong bg-surface-alt',
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'inline-block size-5 rounded-full transition-transform duration-120 ease-out motion-reduce:transition-none',
                            skill.visible
                              ? 'translate-x-5.5 bg-surface'
                              : 'translate-x-0.5 bg-outline-strong',
                          )}
                        />
                      </button>
                    </td>
                    <td className="px-md py-sm text-right">
                      <Menu
                        label={t('actionsFor', { name: skill.name })}
                        items={[
                          {
                            label: t('edit'),
                            icon: <Pencil className="size-4" strokeWidth={1.75} aria-hidden />,
                            onSelect: () => setEditing({ mode: 'edit', skill }),
                          },
                          {
                            label: t('merge'),
                            icon: <GitMerge className="size-4" strokeWidth={1.75} aria-hidden />,
                            onSelect: () => setMerging(skill),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      ) : (
        <EmptyState
          icon={<Tags className="size-6" strokeWidth={1.75} aria-hidden />}
          title={query.trim() ? t('noMatch', { query: query.trim() }) : t('empty')}
        />
      )}

      {editing ? (
        <SkillDialog
          key={editing.mode === 'edit' ? editing.skill.id : 'new'}
          skill={editing.mode === 'edit' ? editing.skill : null}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {merging ? (
        <MergeDialog
          key={merging.id}
          skill={merging}
          skills={skills}
          onClose={() => setMerging(null)}
        />
      ) : null}
    </div>
  );
}

/** "Add skill" or "Edit skill": the name and the category. */
function SkillDialog({ skill, onClose }: { skill: AdminSkill | null; onClose: () => void }) {
  const t = useTranslations('AdminSite.skills');
  const notify = useToast();
  const [name, setName] = useState(skill?.name ?? '');
  const [category, setCategory] = useState<SkillCategory>(
    skill?.category ?? 'SOFTWARE_DEVELOPMENT',
  );
  const [errors, setErrors] = useState<{ name?: string; category?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startSaving] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = createSkillSchema.safeParse({ name, category });
    if (!parsed.success) {
      setErrors({ name: parsed.error.issues.find((issue) => issue.path[0] === 'name')?.message });
      return;
    }
    startSaving(async () => {
      const result = skill
        ? await updateSkillAction(skill.id, parsed.data)
        : await createSkillAction(parsed.data);
      if (result.ok) {
        notify(t(skill ? 'saved' : 'added', { name: parsed.data.name }), 'success');
        onClose();
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setServerError(result.fieldErrors?.name ? null : result.message);
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t(skill ? 'editTitle' : 'addTitle')}
      closeLabel={t('close')}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <Field id="skill-name" label={t('name')} required error={errors.name}>
          <Input
            id="skill-name"
            autoComplete="off"
            maxLength={60}
            value={name}
            aria-required
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy('skill-name', { error: errors.name })}
            onChange={(event) => {
              setName(event.target.value);
              setErrors({});
            }}
          />
        </Field>
        <Field id="skill-category" label={t('category')} required error={errors.category}>
          <Select
            id="skill-category"
            value={category}
            aria-required
            onChange={(event) => setCategory(event.target.value as SkillCategory)}
          >
            {SKILL_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {t(`categories.${item}`)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? t('saving') : t(skill ? 'save' : 'addConfirm')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** "Merge 'ReactJS' into 'React'?": every profile and project moves to the target. */
function MergeDialog({
  skill,
  skills,
  onClose,
}: {
  skill: AdminSkill;
  skills: AdminSkill[];
  onClose: () => void;
}) {
  const t = useTranslations('AdminSite.skills');
  const notify = useToast();
  const targets = skills.filter((item) => item.id !== skill.id);
  const [intoId, setIntoId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startMerging] = useTransition();
  const target = targets.find((item) => item.id === intoId);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!target) {
      setError(t('mergeChoose'));
      return;
    }
    startMerging(async () => {
      const result = await mergeSkillAction(skill.id, target.id);
      if (result.ok) {
        notify(t('merged', { from: skill.name, into: target.name }), 'success');
        onClose();
      } else {
        setError(result.message);
      }
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('mergeTitle', { name: skill.name })}
      closeLabel={t('close')}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
        <p className="text-body-md text-on-surface">
          {t('mergeText', { name: skill.name, count: skill.traineeCount })}
        </p>
        <Field id="merge-into" label={t('mergeInto')} required error={error ?? undefined}>
          <Select
            id="merge-into"
            value={intoId}
            aria-required
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy('merge-into', { error })}
            onChange={(event) => {
              setIntoId(event.target.value);
              setError(null);
            }}
          >
            <option value="">{t('mergePlaceholder')}</option>
            {targets.map((item) => (
              <option key={item.id} value={item.id}>
                {t('mergeOption', {
                  name: item.name,
                  category: t(`categories.${item.category}`),
                  count: item.traineeCount,
                })}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" variant="destructive" disabled={pending}>
            {pending ? t('merging') : t('mergeConfirm')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
