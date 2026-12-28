import {
  type TrainerPlanItem,
  MemberKind,
  type RegistrationChoice as RegistrationChoiceView,
  type RegistrationDetail,
  type RegistrationPayment as RegistrationPaymentView,
  type RegistrationSummary,
} from '@up-skills-hub/shared';
import { displayNameOf } from '../users/users.service';
import {
  type Registration,
  type RegistrationChoice,
  type RegistrationPayment,
} from './registration.entity';

const CONTENT_TYPES = { png: 'image/png', jpg: 'image/jpeg', pdf: 'application/pdf' } as const;

/** The stored file's type, from the extension the API gave its key when saving it. */
export function storedFileType(key: string | null) {
  if (!key) return null;
  const extension = key.slice(key.lastIndexOf('.') + 1) as keyof typeof CONTENT_TYPES;
  return CONTENT_TYPES[extension] ?? null;
}

function fileView(key: string | null) {
  const contentType = storedFileType(key);
  return contentType ? { contentType } : null;
}

/** Needs the payment loaded with recordedBy. */
export function toPaymentView(payment: RegistrationPayment): RegistrationPaymentView {
  return {
    amount: payment.amount,
    method: payment.method,
    reference: payment.reference,
    paidOn: payment.paidOn,
    recordedAt: payment.createdAt.toISOString(),
    recordedBy: payment.recordedBy ? displayNameOf(payment.recordedBy) : 'Up Skills Hub',
  };
}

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

/** Needs the registration loaded with choices (and their program and option), trainee profile and payment. */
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
    hasPaymentProof: registration.paymentProofKey !== null,
  };
}

export function toRegistrationDetail(
  registration: Registration,
  nextMemberId: string | null = null,
  trainerPlan: TrainerPlanItem[] = [],
): RegistrationDetail {
  return {
    ...toRegistrationSummary(registration),
    gender: registration.gender,
    country: registration.country,
    homeAddress: registration.homeAddress,
    institution: registration.institution,
    fieldOfStudy: registration.fieldOfStudy,
    internshipTrack: registration.internshipTrack,
    nextMemberId,
    trainerPlan,
    educationLevel: registration.educationLevel,
    hasLaptop: registration.hasLaptop,
    referralSource: registration.referralSource,
    message: registration.message,
    consentAt: registration.consentAt.toISOString(),
    files: {
      paymentProof: fileView(registration.paymentProofKey),
      recommendationLetter: fileView(registration.recommendationLetterKey),
    },
    payment: registration.payment ? toPaymentView(registration.payment) : null,
    internalNotes: registration.internalNotes,
  };
}

/** The name an email shows for a choice: the level for language levels, else the program. */
export function choiceName(choice: Pick<RegistrationChoiceView, 'programName' | 'optionLabel'>) {
  return choice.optionLabel ?? choice.programName;
}
