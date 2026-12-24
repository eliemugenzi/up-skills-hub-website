'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';

export interface StoryFilterCounts {
  all: number;
  published: number;
  hidden: number;
  featured: number;
}

/** AD12 filters; the choice lives in the URL so the list renders on the server. */
export function StoryFilters({
  programs,
  counts,
  status,
  program,
  featured,
}: {
  programs: string[];
  counts: StoryFilterCounts;
  status: string;
  program: string;
  featured: string;
}) {
  const t = useTranslations('AdminStories.filters');
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <div role="group" aria-label={t('label')} className="grid gap-md sm:grid-cols-3">
      <Field id="story-filter-status" label={t('status')}>
        <Select
          id="story-filter-status"
          value={status}
          onChange={(event) => set('status', event.target.value)}
        >
          <option value="">{t('allStatuses', { count: counts.all })}</option>
          <option value="published">{t('published', { count: counts.published })}</option>
          <option value="hidden">{t('hidden', { count: counts.hidden })}</option>
        </Select>
      </Field>
      <Field id="story-filter-program" label={t('program')}>
        <Select
          id="story-filter-program"
          value={program}
          onChange={(event) => set('program', event.target.value)}
        >
          <option value="">{t('allPrograms')}</option>
          {programs.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="story-filter-featured" label={t('featured')}>
        <Select
          id="story-filter-featured"
          value={featured}
          onChange={(event) => set('featured', event.target.value)}
        >
          <option value="">{t('allItems')}</option>
          <option value="yes">{t('featuredOnly', { count: counts.featured })}</option>
          <option value="no">{t('notFeatured')}</option>
        </Select>
      </Field>
    </div>
  );
}
