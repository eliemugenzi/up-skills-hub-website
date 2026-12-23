import type { ReactNode } from 'react';

/**
 * AD11 read-only settings (Security, Fees): a card of rows, each with a
 * title, an explanation and the value on the right. A description list, so
 * screen readers pair each setting with its value.
 */
export function SettingRows({ label, children }: { label: string; children: ReactNode }) {
  return (
    <dl
      aria-label={label}
      className="flex max-w-form flex-col divide-y divide-outline rounded-lg border border-outline bg-surface"
    >
      {children}
    </dl>
  );
}

export function SettingRow({
  icon,
  title,
  text,
  value,
}: {
  icon?: ReactNode;
  title: string;
  text?: string;
  value: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-md p-lg sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-md">
        {icon ? (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-outline text-on-surface-variant [&>svg]:size-5">
            {icon}
          </span>
        ) : null}
        <div className="flex flex-col gap-xs">
          <dt className="text-label text-on-surface">{title}</dt>
          {text ? <dd className="text-body-sm text-on-surface-variant">{text}</dd> : null}
        </div>
      </div>
      <dd className="shrink-0 text-body-md font-semibold text-on-surface tabular-nums sm:text-right">
        {value}
      </dd>
    </div>
  );
}
