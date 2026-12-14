'use client';

import { COURSE_CATEGORIES, COURSE_MODES } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { cn } from '@/lib/cn';
import { useCourseParams } from './use-course-params';

/**
 * Mode and category chips (FR-CRS-02). Each group is a set of toggle buttons;
 * the pressed one is shown in green and announced as pressed. Chips look 32px
 * tall but have a 44px tap area (DESIGN.md §9).
 */
export function CourseFilterChips() {
  const t = useTranslations('Courses.filters');
  const common = useTranslations('Common');
  const categories = useTranslations('CourseCard.categories');
  const { get, setParam } = useCourseParams();

  return (
    <div className="flex flex-wrap items-center gap-x-xl gap-y-md">
      <ChipGroup
        label={t('mode')}
        allLabel={t('all')}
        options={COURSE_MODES.map((mode) => ({ value: mode, label: common(`modes.${mode}`) }))}
        selected={get('mode')}
        onSelect={(value) => setParam('mode', value)}
      />
      <ChipGroup
        label={t('category')}
        allLabel={t('all')}
        options={COURSE_CATEGORIES.map((category) => ({
          value: category,
          label: categories(category),
        }))}
        selected={get('category')}
        onSelect={(value) => setParam('category', value)}
      />
    </div>
  );
}

function ChipGroup({
  label,
  allLabel,
  options,
  selected,
  onSelect,
}: {
  label: string;
  allLabel: string;
  options: { value: string; label: string }[];
  selected: string | null;
  onSelect: (value: string | null) => void;
}) {
  const labelId = useId();
  const known = options.some((option) => option.value === selected);
  const chips = [{ value: null, label: allLabel }, ...options];
  return (
    <div
      className="flex flex-wrap items-center gap-x-sm gap-y-md"
      role="group"
      aria-labelledby={labelId}
    >
      <span id={labelId} className="mr-xs text-label text-on-surface-variant">
        {label}
      </span>
      {chips.map((chip) => {
        const pressed = chip.value === null ? !known : chip.value === selected;
        return (
          <button
            key={chip.value ?? 'all'}
            type="button"
            aria-pressed={pressed}
            onClick={() => onSelect(chip.value)}
            className={cn(
              'relative inline-flex h-8 min-w-11 items-center justify-center rounded-full px-md text-caption whitespace-nowrap transition-colors duration-120 ease-out focus-ring',
              'after:absolute after:-inset-y-1.5 after:inset-x-0',
              pressed
                ? 'bg-primary text-on-primary'
                : 'bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary',
            )}
          >
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}
