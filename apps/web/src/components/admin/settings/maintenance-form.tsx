'use client';

import {
  type AdminMaintenance,
  MAINTENANCE_MAX_HOURS,
  MAINTENANCE_NOTE_MAX,
  MAINTENANCE_NOTES_MAX,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { saveMaintenanceAction } from '@/app/admin/settings/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

/** Rwanda keeps UTC+2 all year, so Kigali wall-clock times convert with a fixed offset. */
const KIGALI_OFFSET = '+02:00';
const kigaliLocal = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Africa/Kigali',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** ISO instant → "2026-12-28T22:00" in Kigali, for a datetime-local input. */
export function toKigaliInput(iso: string): string {
  return kigaliLocal.format(new Date(iso)).replace(' ', 'T');
}

/** "2026-12-28T22:00" typed as Kigali time → ISO instant. */
export function fromKigaliInput(value: string): string {
  return new Date(`${value}:00${KIGALI_OFFSET}`).toISOString();
}

/**
 * AD11 Maintenance (S5): the switch, the expected return in Kigali time and
 * up to four lines on what's changing. Turning it on asks first, because
 * visitors, trainees and employers are shut out until it's turned off.
 */
export function MaintenanceForm({ maintenance }: { maintenance: AdminMaintenance }) {
  const t = useTranslations('AdminSettings.maintenance');
  const [enabled, setEnabled] = useState(maintenance.enabled);
  const [until, setUntil] = useState(maintenance.until ? toKigaliInput(maintenance.until) : '');
  const [notes, setNotes] = useState<string[]>(
    Array.from({ length: MAINTENANCE_NOTES_MAX }, (_, index) => maintenance.notes[index] ?? ''),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      setConfirming(false);
      setErrors({});
      setMessage(null);
      const result = await saveMaintenanceAction({
        enabled,
        until: until ? fromKigaliInput(until) : null,
        notes,
      });
      if (result.ok) {
        setMessage({ tone: 'success', text: enabled ? t('savedOn') : t('savedOff') });
      } else {
        setErrors(result.fieldErrors ?? {});
        setMessage({ tone: 'error', text: result.message });
      }
    });

  const submit = () => (enabled && !maintenance.enabled ? setConfirming(true) : save());

  return (
    <div className="flex flex-col gap-lg">
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      <Switch
        id="maintenance-enabled"
        label={t('switch')}
        description={t('switchHelp')}
        checked={enabled}
        onCheckedChange={setEnabled}
      />
      <Field
        id="maintenance-until"
        label={t('until')}
        optionalLabel={t('optional')}
        helper={t('untilHelp', { hours: MAINTENANCE_MAX_HOURS })}
        error={errors.until}
        className="sm:max-w-80"
      >
        <Input
          id="maintenance-until"
          type="datetime-local"
          value={until}
          onChange={(event) => setUntil(event.target.value)}
          aria-invalid={Boolean(errors.until)}
        />
      </Field>
      <fieldset className="flex flex-col gap-sm">
        <legend className="mb-xs text-label text-on-surface">{t('notes')}</legend>
        <p className="text-caption text-on-surface-variant">{t('notesHelp')}</p>
        {notes.map((note, index) => (
          <Input
            key={index}
            id={`maintenance-note-${index}`}
            aria-label={t('noteLabel', { number: index + 1 })}
            value={note}
            maxLength={MAINTENANCE_NOTE_MAX}
            placeholder={index === 0 ? t('notePlaceholder') : undefined}
            onChange={(event) =>
              setNotes((current) =>
                current.map((item, position) => (position === index ? event.target.value : item)),
              )
            }
          />
        ))}
        {errors.notes ? <p className="text-caption text-error">{errors.notes}</p> : null}
      </fieldset>
      <div className="flex flex-wrap items-center gap-md">
        <Button type="button" onClick={submit} disabled={pending}>
          {t('save')}
        </Button>
        {maintenance.updatedAt ? (
          <span className="text-caption text-on-surface-variant">
            {t('lastChanged', {
              date: toKigaliInput(maintenance.updatedAt).replace('T', ' '),
              name: maintenance.updatedBy ?? '—',
            })}
          </span>
        ) : null}
      </div>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t('confirmTitle')}
        closeLabel={t('cancel')}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
              {t('cancel')}
            </Button>
            <Button type="button" variant="destructive" onClick={save} disabled={pending}>
              {t('confirm')}
            </Button>
          </>
        }
      >
        <p className="text-body-md text-on-surface">{t('confirmText')}</p>
      </Dialog>
    </div>
  );
}
