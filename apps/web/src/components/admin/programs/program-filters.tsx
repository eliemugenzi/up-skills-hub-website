import { TRAINING_CATEGORIES } from './categories';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

/** AD5 filters as a plain search form: the choice lives in the URL, no script needed. */
export async function ProgramFilters({
  category,
  status,
  q,
}: {
  category: string;
  status: string;
  q: string;
}) {
  const t = await getTranslations('AdminPrograms.filters');
  const tc = await getTranslations('CourseCard.categories');
  return (
    <form
      method="get"
      role="search"
      aria-label={t('label')}
      className="grid items-end gap-md sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.5fr_auto]"
    >
      <Field id="program-filter-category" label={t('category')}>
        <Select id="program-filter-category" name="category" defaultValue={category}>
          <option value="">{t('allCategories')}</option>
          {TRAINING_CATEGORIES.map((key) => (
            <option key={key} value={key}>
              {tc(key)}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="program-filter-status" label={t('status')}>
        <Select id="program-filter-status" name="status" defaultValue={status}>
          <option value="">{t('allStatuses')}</option>
          <option value="published">{t('published')}</option>
          <option value="hidden">{t('hidden')}</option>
        </Select>
      </Field>
      <Field id="program-filter-q" label={t('search')}>
        <Input
          id="program-filter-q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={t('searchPlaceholder')}
          autoComplete="off"
        />
      </Field>
      <Button type="submit" variant="secondary">
        {t('apply')}
      </Button>
    </form>
  );
}
