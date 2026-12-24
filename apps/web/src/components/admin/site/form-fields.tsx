'use client';

import { CONTENT_ICONS } from '@up-skills-hub/shared';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentProps } from 'react';
import { get, useFormContext, useWatch } from 'react-hook-form';
import { ContentIcon } from '@/components/ui/content-icon';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

const idFor = (name: string) => `site-${name.replace(/\./g, '-')}`;

/** A labelled text input or textarea bound to `name` in the section form. */
export function TextField({
  name,
  label,
  helper,
  required = true,
  multiline = false,
  rows,
  ...input
}: {
  name: string;
  label: string;
  helper?: string;
  required?: boolean;
  multiline?: boolean;
  rows?: number;
} & Pick<
  ComponentProps<'input'>,
  'maxLength' | 'type' | 'inputMode' | 'placeholder' | 'autoComplete'
>) {
  const t = useTranslations('AdminSite');
  const {
    register,
    formState: { errors },
  } = useFormContext();
  const error = (get(errors, name) as { message?: string } | undefined)?.message;
  const id = idFor(name);
  const props = {
    id,
    'aria-required': required || undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy(id, { helper, error }),
    ...register(name),
  };
  return (
    <Field
      id={id}
      label={label}
      helper={helper}
      error={error}
      required={required}
      optionalLabel={required ? undefined : t('optional')}
    >
      {multiline ? (
        <Textarea rows={rows ?? 3} maxLength={input.maxLength} {...props} />
      ) : (
        <Input autoComplete="off" {...input} {...props} />
      )}
    </Field>
  );
}

/** The icon shown beside a counter or pillar, from the site's icon set. */
export function IconSelect({ name, label }: { name: string; label: string }) {
  const { register, control } = useFormContext();
  const icon = useWatch({ control, name }) as (typeof CONTENT_ICONS)[number];
  const id = idFor(name);
  return (
    <Field id={id} label={label}>
      <div className="flex items-center gap-sm">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
          <ContentIcon name={icon} className="size-5" />
        </span>
        <Select id={id} className="min-w-0 flex-1" {...register(name)}>
          {CONTENT_ICONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </Select>
      </div>
    </Field>
  );
}

const iconButton =
  'inline-flex size-11 items-center justify-center rounded-md text-on-surface-variant transition-colors duration-120 ease-out hover:bg-surface-alt hover:text-on-surface focus-ring disabled:pointer-events-none disabled:opacity-40';

/**
 * Move up / Move down (and Remove) for one item of a list in a form, such as
 * a counter or a step. Changes apply when the section is published.
 */
export function ItemControls({
  label,
  index,
  count,
  onMove,
  onRemove,
}: {
  /** The item's name for screen readers, e.g. "Counter 2". */
  label: string;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove?: () => void;
}) {
  const t = useTranslations('AdminSite');
  return (
    <div className="flex items-center" role="group" aria-label={t('itemControls', { label })}>
      <button
        type="button"
        className={iconButton}
        disabled={index === 0}
        aria-label={t('moveUp', { label })}
        onClick={() => onMove(index, index - 1)}
      >
        <ArrowUp className="size-5" strokeWidth={1.75} aria-hidden />
      </button>
      <button
        type="button"
        className={iconButton}
        disabled={index === count - 1}
        aria-label={t('moveDown', { label })}
        onClick={() => onMove(index, index + 1)}
      >
        <ArrowDown className="size-5" strokeWidth={1.75} aria-hidden />
      </button>
      {onRemove ? (
        <button
          type="button"
          className={iconButton}
          aria-label={t('remove', { label })}
          onClick={onRemove}
        >
          <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/** A bordered group of fields for one item of a list. */
export function ItemCard({
  title,
  controls,
  children,
}: {
  title: string;
  controls: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-md rounded-md border border-outline p-md">
      {/* The legend must be the fieldset's first child to name the group. */}
      <legend className="sr-only">{title}</legend>
      <div className="flex items-center justify-between gap-sm">
        <span aria-hidden className="text-label text-on-surface">
          {title}
        </span>
        {controls}
      </div>
      {children}
    </fieldset>
  );
}

/** The error for a whole list (e.g. "Keep at least 3 steps."), if any. */
export function useListError(name: string): string | undefined {
  const {
    formState: { errors },
  } = useFormContext();
  const error = get(errors, name) as { message?: string; root?: { message?: string } } | undefined;
  return error?.message ?? error?.root?.message;
}
