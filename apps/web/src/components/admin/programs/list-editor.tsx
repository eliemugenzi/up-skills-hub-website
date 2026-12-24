'use client';

import { Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { get, useFieldArray, useFormContext } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/**
 * An editable list of short lines (skills, jobs, tools…): one box per line,
 * add and remove. The form stores `{ value }` objects, as useFieldArray needs;
 * empty boxes are dropped when saving.
 */
export function ListEditor({ name, label, max }: { name: string; label: string; max: number }) {
  const t = useTranslations('AdminPrograms.form');
  const id = useId();
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext();
  const { fields, append, remove } = useFieldArray({ control, name });
  const listError = (get(errors, name) as { message?: string; root?: { message?: string } })
    ?.message;

  return (
    <fieldset className="flex flex-col gap-sm">
      <legend className="text-label text-on-surface">{label}</legend>
      <p id={`${id}-helper`} className="text-body-sm text-on-surface-variant">
        {t('listHelper', { max })}
      </p>
      <ul className="flex flex-col gap-sm">
        {fields.map((field, index) => {
          const error = (get(errors, `${name}.${index}`) as { message?: string } | undefined)
            ?.message;
          return (
            <li key={field.id} className="flex flex-col gap-xs">
              <div className="flex items-start gap-sm">
                <Input
                  aria-label={t('item', { list: label, number: index + 1 })}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={`${id}-helper`}
                  className="min-w-0 flex-1"
                  autoComplete="off"
                  maxLength={300}
                  {...register(`${name}.${index}.value`)}
                />
                <button
                  type="button"
                  className="inline-flex size-12 shrink-0 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-alt hover:text-error focus-ring"
                  aria-label={t('removeItem', { number: index + 1, list: label })}
                  onClick={() => remove(index)}
                >
                  <X className="size-5" strokeWidth={1.75} aria-hidden />
                </button>
              </div>
              {error ? <p className="text-body-sm text-error">{error}</p> : null}
            </li>
          );
        })}
      </ul>
      {listError ? <p className="text-body-sm text-error">{listError}</p> : null}
      {fields.length < max ? (
        <Button
          type="button"
          variant="ghost"
          size="compact"
          className="self-start"
          aria-label={t('addItemTo', { list: label })}
          onClick={() => append({ value: '' })}
        >
          <Plus className="size-4" strokeWidth={1.75} aria-hidden />
          {t('addItem')}
        </Button>
      ) : null}
    </fieldset>
  );
}
