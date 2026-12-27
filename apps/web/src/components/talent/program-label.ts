import { EnrolmentStatus, type MyProfile } from '@up-skills-hub/shared';

type Translate = (key: string, values?: Record<string, string>) => string;

const monthYear = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  year: 'numeric',
  timeZone: 'Africa/Kigali',
});

/** "Frontend Development · Graduated Dec 2026", from the latest program (T6). */
export function programLabel(program: MyProfile['program'], t: Translate): string | null {
  if (!program) return null;
  if (program.status === EnrolmentStatus.COMPLETED) {
    return program.completedOn
      ? t('program.status.COMPLETED', {
          program: program.name,
          date: monthYear.format(new Date(`${program.completedOn}T12:00:00Z`)),
        })
      : t('program.status.COMPLETED_NO_DATE', { program: program.name });
  }
  return t(`program.status.${program.status}`, { program: program.name });
}
