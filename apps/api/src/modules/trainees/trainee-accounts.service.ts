import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type InternshipTrack,
  MemberKind,
  type CourseMode,
  Role,
  UserStatus,
} from '@up-skills-hub/shared';
import { type EntityManager, In } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { Program } from '../programs/program.entity';
import { TrainerAssignmentsService } from '../trainers/trainer-assignments.service';
import { User } from '../users/user.entity';
import { Enrolment } from './enrolment.entity';
import { type MemberIdBasis, MemberIdService } from './member-id.service';
import { TraineeProfile } from './trainee-profile.entity';

export type NewTraineeAccount = {
  fullName: string;
  email: string;
  phone: string;
  kind: MemberKind;
  /** SRD 5.1: what the ID is built from (see `idBasis`). */
  idBasis: MemberIdBasis;
  /** First program, shown on the first-login screen. */
  program: string | null;
};

export type EnrolmentChoice = {
  programId: string;
  programOptionId: string | null;
  mode: CourseMode | null;
};

/**
 * FR-ID-03: one ID per person, from their first program; interns' IDs use
 * their internship area. Older internship registrations without an area
 * count as Other Fields.
 */
export function idBasis(
  kind: MemberKind,
  choices: Pick<EnrolmentChoice, 'programId' | 'programOptionId'>[],
  track: InternshipTrack | null | undefined,
): MemberIdBasis {
  if (kind === MemberKind.INTERN) return { kind, track: track ?? 'OF' };
  const first = choices[0];
  if (!first) {
    throw new ApiException(
      HttpStatus.BAD_REQUEST,
      ErrorCode.VALIDATION_FAILED,
      'Choose at least one program.',
    );
  }
  return { kind, programId: first.programId, programOptionId: first.programOptionId };
}

/**
 * Creates trainee and intern accounts (FR-AUTH-01/02) for every way they
 * start: a website registration, the Admin's manual form and CSV import.
 * Call inside a transaction; the caller emails the password after commit.
 */
@Injectable()
export class TraineeAccountsService {
  constructor(
    private readonly memberIds: MemberIdService,
    private readonly assignments: TrainerAssignmentsService,
  ) {}

  /** The trainee who already uses this email, or null. Staff and employer emails are refused. */
  async findByEmail(manager: EntityManager, email: string): Promise<TraineeProfile | null> {
    const user = await manager.getRepository(User).findOne({
      where: { email: email.trim().toLowerCase() },
      relations: { traineeProfile: true },
    });
    if (!user) return null;
    if (user.role !== Role.TRAINEE || !user.traineeProfile) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        ErrorCode.EMAIL_TAKEN,
        'This email belongs to an employer or staff account.',
      );
    }
    return user.traineeProfile;
  }

  async create(
    manager: EntityManager,
    account: NewTraineeAccount,
    passwordHash: string,
  ): Promise<TraineeProfile> {
    const memberId = await this.memberIds.next(account.idBasis, new Date(), manager);
    const users = manager.getRepository(User);
    const user = await users.save(
      users.create({
        role: Role.TRAINEE,
        email: account.email.trim().toLowerCase(),
        phone: account.phone,
        passwordHash,
        status: UserStatus.ACTIVE,
        mustChangePassword: true,
      }),
    );
    const profiles = manager.getRepository(TraineeProfile);
    return profiles.save(
      profiles.create({
        userId: user.id,
        memberId,
        kind: account.kind,
        fullName: account.fullName,
        program: account.program?.slice(0, 120) ?? null,
      }),
    );
  }

  /** Adds the programs the trainee is not enrolled in yet; returns how many were added. */
  async enrol(
    manager: EntityManager,
    traineeProfileId: string,
    choices: EnrolmentChoice[],
    registrationId: string | null,
    /** Stored on the Academic Internship enrolment (SRD 5.1). */
    internshipTrack: InternshipTrack | null = null,
    /**
     * FR-TRA-02/03: who is enrolling them (for the assignment history) and the
     * Admin's trainer per program; programs left out get the suggested trainer.
     */
    trainers: { actorId: string | null; picks?: Map<string, string | null> } = { actorId: null },
  ): Promise<number> {
    const enrolments = manager.getRepository(Enrolment);
    const internshipIds = new Set(
      (
        await manager.getRepository(Program).find({
          select: { id: true },
          where: { id: In(choices.map((choice) => choice.programId)), kind: 'INTERNSHIP' },
        })
      ).map((program) => program.id),
    );
    const added: string[] = [];
    for (const choice of choices) {
      const already = await enrolments.existsBy({
        traineeProfileId,
        programId: choice.programId,
        ...(choice.programOptionId ? { programOptionId: choice.programOptionId } : {}),
      });
      if (already) continue;
      const inserted = await enrolments.insert({
        traineeProfileId,
        programId: choice.programId,
        programOptionId: choice.programOptionId,
        mode: choice.mode,
        internshipTrack: internshipIds.has(choice.programId) ? (internshipTrack ?? 'OF') : null,
        registrationId,
      });
      added.push(inserted.identifiers[0]!.id as string);
    }
    await this.assignments.assignNew(manager, added, trainers.picks ?? null, trainers.actorId);
    return added.length;
  }
}
