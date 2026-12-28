import 'server-only';
import { type TrainerSubjectView } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';

/** Server twin of useSubjectLabel: "Frontend Development (FD)", "English & French A1–A2 · EN", an area. */
export async function getSubjectLabel() {
  const [tracks, t] = await Promise.all([
    getTranslations('Common.internshipTracks'),
    getTranslations('AdminTrainers'),
  ]);
  return (subject: TrainerSubjectView) =>
    subject.track
      ? t('areaName', { area: tracks(subject.track) })
      : subject.levelCode
        ? `${subject.programName} · ${subject.levelCode}`
        : subject.code
          ? `${subject.programName} (${subject.code})`
          : (subject.programName ?? '');
}
