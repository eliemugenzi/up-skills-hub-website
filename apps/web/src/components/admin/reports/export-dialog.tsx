'use client';

import { REPORT_KEYS, type ReportKey } from '@up-skills-hub/shared';
import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/cn';

/**
 * AD8 "Export": choose reports and download one CSV with a section each
 * (FR-ADM-09). The period is the one on screen. PDF is left out (CSV only).
 */
export function ExportDialog({
  baseHref,
  periodText,
}: {
  /** The export URL for this period, without `reports`. */
  baseHref: string;
  periodText: string;
}) {
  const t = useTranslations('AdminReports');
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<ReportKey[]>([...REPORT_KEYS]);
  const all = chosen.length === REPORT_KEYS.length;
  const href = `${baseHref}&reports=${chosen.join(',')}`;

  const toggle = (key: ReportKey) =>
    setChosen((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : REPORT_KEYS.filter((item) => item === key || current.includes(item)),
    );

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Download className="size-5" strokeWidth={1.75} aria-hidden />
        {t('exportAll')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('exportDialog.title')}
        closeLabel={t('exportDialog.close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('exportDialog.cancel')}
            </Button>
            {chosen.length ? (
              <a
                href={href}
                download
                onClick={() => setOpen(false)}
                className={cn(buttonVariants({ variant: 'primary' }), 'focus-ring')}
              >
                <Download className="size-5" strokeWidth={1.75} aria-hidden />
                {t('exportDialog.submit')}
              </a>
            ) : (
              <Button type="button" disabled>
                {t('exportDialog.submit')}
              </Button>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-lg">
          <p className="text-body-sm text-on-surface-variant">{periodText}</p>
          <fieldset className="flex flex-col">
            <legend className="mb-xs text-label text-on-surface">
              {t('exportDialog.reports')}
            </legend>
            <Checkbox
              id="export-all"
              label={t('exportDialog.all')}
              checked={all}
              onChange={() => setChosen(all ? [] : [...REPORT_KEYS])}
            />
            <div className="flex flex-col border-t border-outline pt-xs">
              {REPORT_KEYS.map((key) => (
                <Checkbox
                  key={key}
                  id={`export-${key}`}
                  label={t(`cards.${key}`)}
                  checked={chosen.includes(key)}
                  onChange={() => toggle(key)}
                />
              ))}
            </div>
          </fieldset>
          <p className="text-caption text-on-surface-variant">
            {chosen.length ? t('exportDialog.format') : t('exportDialog.none')}
          </p>
        </div>
      </Dialog>
    </>
  );
}
