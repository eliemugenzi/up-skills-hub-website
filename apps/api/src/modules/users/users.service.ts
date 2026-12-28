import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Role, type SessionUser } from '@up-skills-hub/shared';
import { Repository, In } from 'typeorm';
import { User } from './user.entity';

/**
 * The name shown for a user: a trainee's full name, an employer's contact
 * person, a staff member's name, else the first part of the email (staff
 * created before names were asked for).
 * Needs traineeProfile and employerProfile loaded to use the names.
 */
export function displayNameOf(user: User): string {
  return (
    user.traineeProfile?.fullName ??
    user.employerProfile?.contactPerson ??
    user.name ??
    user.email?.split('@')[0] ??
    'Up Skills Hub'
  );
}

/** The public shape of a signed-in user (never the password hash). */
export function toSessionUser(user: User): SessionUser {
  const trainee = user.traineeProfile ?? null;
  return {
    id: user.id,
    role: user.role,
    displayName: displayNameOf(user),
    email: user.email,
    mustChangePassword: user.mustChangePassword,
    memberId: trainee?.memberId ?? null,
    memberKind: trainee?.kind ?? null,
    program: trainee?.program ?? null,
  };
}

/** Account lookups used by authentication and, later, the admin user screens. */
@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  findById(id: string): Promise<User | null> {
    return this.users.findOne({
      where: { id },
      relations: { traineeProfile: true, employerProfile: true },
    });
  }

  /** Trainees and interns log in with their member ID (FR-AUTH-01). */
  /** FR-ID-05: the current ID, or an ID issued before SRD 5.1 (kept as an alias). */
  findByMemberId(memberId: string): Promise<User | null> {
    return this.users.findOne({
      where: [
        { role: Role.TRAINEE, traineeProfile: { memberId } },
        { role: Role.TRAINEE, traineeProfile: { legacyMemberId: memberId } },
      ],
      relations: { traineeProfile: true },
    });
  }

  findByEmail(role: Role, email: string): Promise<User | null> {
    return this.users.findOne({
      where: { role, email: email.toLowerCase() },
      relations: { traineeProfile: true, employerProfile: true },
    });
  }

  /** Admins and trainers (SRD 5.2): emails are unique across all accounts. */
  findStaffByEmail(email: string): Promise<User | null> {
    return this.users.findOne({
      where: { role: In([Role.ADMIN, Role.TRAINER]), email: email.toLowerCase() },
    });
  }

  async emailInUse(email: string): Promise<boolean> {
    return this.users.existsBy({ email: email.toLowerCase() });
  }

  async markLoggedIn(id: string, at = new Date()): Promise<void> {
    await this.users.update(id, { lastLoginAt: at });
  }

  async setPassword(id: string, passwordHash: string, mustChangePassword: boolean): Promise<void> {
    await this.users.update(id, { passwordHash, mustChangePassword });
  }
}
