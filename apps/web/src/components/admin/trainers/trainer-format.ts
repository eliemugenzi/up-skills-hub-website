import { INTERNSHIP_TRACKS, type Trainer, type TrainerSubjectView } from '@up-skills-hub/shared';

/** A trainer to pick, as AD2's dialogs show them: "Name · 14 active trainees". */
export type TrainerOption = Pick<Trainer, 'id' | 'name' | 'activeCount' | 'subjects'>;

/** One program of a person (or the intern's area), as the change dialogs need it. */
export type AssignmentTarget = {
  enrolmentId: string;
  programId: string;
  code: string | null;
};

const isTrack = (code: string | null) =>
  Boolean(code && (INTERNSHIP_TRACKS as readonly string[]).includes(code));

/** FR-TRA-02: a trainer's subject covers this program, language or internship area. */
export function teachesTarget(subject: TrainerSubjectView, target: AssignmentTarget): boolean {
  if (subject.track) return isTrack(target.code) && subject.track === target.code;
  return (
    subject.programId === target.programId &&
    (!subject.levelCode || subject.levelCode === target.code)
  );
}

/** Trainers who teach it first, then the less busy, then by name. */
export function sortForTarget(
  trainers: TrainerOption[],
  target: AssignmentTarget | null,
): (TrainerOption & { teaches: boolean })[] {
  return trainers
    .map((trainer) => ({
      ...trainer,
      teaches: target ? trainer.subjects.some((subject) => teachesTarget(subject, target)) : false,
    }))
    .sort(
      (a, b) =>
        Number(b.teaches) - Number(a.teaches) ||
        a.activeCount - b.activeCount ||
        a.name.localeCompare(b.name),
    );
}

/** The key bulk changes group by: one program and language, or one area. */
export function targetKey(target: Pick<AssignmentTarget, 'programId' | 'code'>): string {
  return isTrack(target.code) ? `T:${target.code}` : `P:${target.programId}:${target.code ?? ''}`;
}
