import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type MemberKind,
  type CourseMode,
  Role,
  UserStatus,
} from '@up-skills-hub/shared';
import { type EntityManager } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { User } from '../users/user.entity';
import { Enrolment } from './enrolment.entity';
import { MemberIdService } from './member-id.service';
import { TraineeProfile } from './trainee-profile.entity';

export type NewTraineeAccount = {
  fullName: string;
  email: string;
  phone: string;
  kind: MemberKind;
  /** First program, shown on the first-login screen. */
  program: string | null;
};

export type EnrolmentChoice = {
  programId: string;
  programOptionId: string | null;
  mode: CourseMode | null;
};

/**
 * Creates trainee and intern accounts (FR-AUTH-01/02) for every way they
 * start: a website registration, the Admin's manual form and CSV import.
 * Call inside a transaction; the caller emails the password after commit.
 */
@Injectable()
export class TraineeAccountsService {
  constructor(private readonly memberIds: MemberIdService) {}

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
        memberId: await this.memberIds.next(account.kind, new Date(), manager),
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
  ): Promise<number> {
    const enrolments = manager.getRepository(Enrolment);
    let added = 0;
    for (const choice of choices) {
      const already = await enrolments.existsBy({
        traineeProfileId,
        programId: choice.programId,
        ...(choice.programOptionId ? { programOptionId: choice.programOptionId } : {}),
      });
      if (already) continue;
      await enrolments.insert({
        traineeProfileId,
        programId: choice.programId,
        programOptionId: choice.programOptionId,
        mode: choice.mode,
        registrationId,
      });
      added += 1;
    }
    return added;
  }
}
