import { z } from 'zod';

/*
 * S5 maintenance mode (Phase 4, PR 5b). Admins switch it on in AD11 with an
 * expected return time and a few lines on what's changing. Visitors then see
 * the maintenance page and the API answers 503 to everyone but admins;
 * admins can still sign in.
 */

export const MAINTENANCE_NOTE_MAX = 160;
export const MAINTENANCE_NOTES_MAX = 4;
/** A return time at most this far ahead (a maintenance window, not an outage). */
export const MAINTENANCE_MAX_HOURS = 72;

export const maintenanceSchema = z.object({
  enabled: z.boolean(),
  /** Expected return; null when unknown. */
  until: z.iso.datetime({ offset: true }).nullable(),
  /** "What's changing" lines, shown as a list. */
  notes: z.array(z.string()),
});
export type Maintenance = z.infer<typeof maintenanceSchema>;

export const siteStatusResponseSchema = z.object({ maintenance: maintenanceSchema });
export type SiteStatusResponse = z.infer<typeof siteStatusResponseSchema>;

export const maintenanceInputSchema = z
  .object({
    enabled: z.boolean(),
    until: z.iso.datetime({ offset: true, error: 'Enter a date and time.' }).nullable(),
    notes: z
      .array(
        z
          .string()
          .trim()
          .max(MAINTENANCE_NOTE_MAX, `Use at most ${MAINTENANCE_NOTE_MAX} characters per line.`),
      )
      .max(MAINTENANCE_NOTES_MAX, `Use at most ${MAINTENANCE_NOTES_MAX} lines.`)
      .transform((notes) => notes.filter(Boolean)),
  })
  .superRefine((value, ctx) => {
    if (!value.until) return;
    const until = Date.parse(value.until);
    if (value.enabled && until <= Date.now()) {
      ctx.addIssue({ code: 'custom', path: ['until'], message: 'Choose a time in the future.' });
    }
    if (until > Date.now() + MAINTENANCE_MAX_HOURS * 3_600_000) {
      ctx.addIssue({
        code: 'custom',
        path: ['until'],
        message: `Choose a time within ${MAINTENANCE_MAX_HOURS} hours.`,
      });
    }
  });
export type MaintenanceInput = z.input<typeof maintenanceInputSchema>;

export const adminMaintenanceSchema = maintenanceSchema.extend({
  updatedAt: z.iso.datetime().nullable(),
  updatedBy: z.string().nullable(),
});
export const adminMaintenanceResponseSchema = z.object({ maintenance: adminMaintenanceSchema });
export type AdminMaintenance = z.infer<typeof adminMaintenanceSchema>;
