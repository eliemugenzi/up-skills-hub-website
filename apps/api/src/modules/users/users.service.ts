import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Role, type SessionUser } from '@up-skills-hub/shared';
import { Repository } from 'typeorm';
import { User } from './user.entity';

/** The public shape of a signed-in user (never the password hash). */
export function toSessionUser(user: User): SessionUser {
  const trainee = user.traineeProfile ?? null;
  const employer = user.employerProfile ?? null;
  const displayName =
    trainee?.fullName ??
    employer?.contactPerson ??
    (user.email ? user.email.split('@')[0] : 'Up Skills Hub');
  return {
    id: user.id,
    role: user.role,
    displayName: displayName ?? '',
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
  findByMemberId(memberId: string): Promise<User | null> {
    return this.users.findOne({
      where: { role: Role.TRAINEE, traineeProfile: { memberId } },
      relations: { traineeProfile: true },
    });
  }

  findByEmail(role: Role, email: string): Promise<User | null> {
    return this.users.findOne({
      where: { role, email: email.toLowerCase() },
      relations: { traineeProfile: true, employerProfile: true },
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
