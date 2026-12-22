import {
  MemberKind,
  type RegistrationChoice as RegistrationChoiceView,
  type RegistrationDetail,
  type RegistrationSummary,
} from '@up-skills-hub/shared';
import { type Registration, type RegistrationChoice } from './registration.entity';

/** Needs the choice loaded with its program and option. */
export function toChoiceView(choice: RegistrationChoice): RegistrationChoiceView {
  return {
    programSlug: choice.program?.slug ?? '',
    programName: choice.program?.name ?? '',
    optionSlug: choice.programOption?.slug ?? null,
    optionLabel: choice.programOption?.label ?? null,
    mode: choice.mode,
    fee: choice.fee,
    paymentFrequency: choice.paymentFrequency,
  };
}

/** Needs the registration loaded with choices (and their program and option) and trainee profile. */
export function toRegistrationSummary(registration: Registration): RegistrationSummary {
  return {
    id: registration.id,
    status: registration.status,
    createdAt: registration.createdAt.toISOString(),
    fullName: registration.fullName,
    email: registration.email,
    phone: registration.phone,
    track: registration.academicInternship ? MemberKind.INTERN : MemberKind.TRAINEE,
    choices: (registration.choices ?? [])
      .toSorted((a, b) => a.sortOrder - b.sortOrder)
      .map(toChoiceView),
    memberId: registration.traineeProfile?.memberId ?? null,
  };
}

export function toRegistrationDetail(registration: Registration): RegistrationDetail {
  return {
    ...toRegistrationSummary(registration),
    gender: registration.gender,
    country: registration.country,
    homeAddress: registration.homeAddress,
    institution: registration.institution,
    fieldOfStudy: registration.fieldOfStudy,
    educationLevel: registration.educationLevel,
    hasLaptop: registration.hasLaptop,
    referralSource: registration.referralSource,
    message: registration.message,
    consentAt: registration.consentAt.toISOString(),
    files: {
      paymentProof: registration.paymentProofKey !== null,
      recommendationLetter: registration.recommendationLetterKey !== null,
    },
  };
}

/** The name an email shows for a choice: the level for language levels, else the program. */
export function choiceName(choice: Pick<RegistrationChoiceView, 'programName' | 'optionLabel'>) {
  return choice.optionLabel ?? choice.programName;
}
