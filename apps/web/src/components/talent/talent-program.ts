import { MemberKind, type TalentProgram } from '@up-skills-hub/shared';

type Translate = (key: string, values: { program: string }) => string;

/** "Frontend Development graduate", "Power BI & Data intern" (M1, M2). */
export function talentProgramLabel(
  program: TalentProgram,
  kind: MemberKind,
  t: Translate,
): string | null {
  if (!program) return null;
  const prefix = kind === MemberKind.INTERN ? 'INTERN_' : '';
  return t(`${prefix}${program.status}`, { program: program.name });
}
