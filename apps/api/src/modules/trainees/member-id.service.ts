import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ErrorCode,
  type InternshipTrack,
  MemberKind,
  memberIdPrefix,
  nextMemberIdAfter,
} from '@up-skills-hub/shared';
import { type EntityManager, Repository } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { Program, ProgramOption } from '../programs/program.entity';
import { TraineeProfile } from './trainee-profile.entity';

/** What an ID is built from: a TRA program choice, or an INT internship area. */
export type MemberIdBasis =
  | { kind: typeof MemberKind.TRAINEE; programId: string; programOptionId: string | null }
  | { kind: typeof MemberKind.INTERN; track: InternshipTrack };

/**
 * SRD 5.1 (FR-ID-01..03): generates Trainee and Intern IDs,
 * USH-{YEAR}-{TRA|INT}-{CODE}-{NNNN}, numbered per year, type and code.
 * Call `next` inside the transaction that creates the profile: it takes a
 * transaction-scoped advisory lock per series, so two accounts created at
 * once get consecutive IDs instead of the same one (FR-ID-02). Numbers are
 * never reused: deactivated accounts keep theirs, and old IDs moved to
 * legacy_member_id never match a new-format prefix.
 */
@Injectable()
export class MemberIdService {
  constructor(
    @InjectRepository(TraineeProfile) private readonly profiles: Repository<TraineeProfile>,
  ) {}

  /** The code for an ID: the internship area, a language level's code or the program's code. */
  async codeFor(basis: MemberIdBasis, manager?: EntityManager): Promise<string> {
    if (basis.kind === MemberKind.INTERN) return basis.track;
    const db = manager ?? this.profiles.manager;
    const option = basis.programOptionId
      ? await db.getRepository(ProgramOption).findOneBy({ id: basis.programOptionId })
      : null;
    if (option?.code) return option.code;
    const program = await db.getRepository(Program).findOneBy({ id: basis.programId });
    if (program?.code) return program.code;
    throw new ApiException(
      HttpStatus.CONFLICT,
      ErrorCode.PROGRAM_CODE_MISSING,
      `${program?.name ?? 'This program'} has no program code yet. Add one in Programs, then create the account.`,
    );
  }

  /** The next ID in the series, reserved until the caller's transaction ends. */
  async next(basis: MemberIdBasis, now = new Date(), manager?: EntityManager): Promise<string> {
    const code = await this.codeFor(basis, manager);
    const prefix = memberIdPrefix(basis.kind, code, kigaliYear(now));
    // Held until the caller's transaction ends; a no-op outside one.
    if (manager) await manager.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [prefix]);
    return this.after(basis.kind, code, now, manager);
  }

  /** FR-ID-01: the ID an account would get now, for the Admin to see before confirming. */
  async preview(basis: MemberIdBasis, now = new Date()): Promise<string | null> {
    try {
      const code = await this.codeFor(basis);
      return await this.after(basis.kind, code, now);
    } catch (error) {
      if (error instanceof ApiException) return null;
      throw error;
    }
  }

  private async after(
    kind: MemberKind,
    code: string,
    now: Date,
    manager?: EntityManager,
  ): Promise<string> {
    const year = kigaliYear(now);
    const prefix = memberIdPrefix(kind, code, year);
    const repo = manager ? manager.getRepository(TraineeProfile) : this.profiles;
    const latest = await repo
      .createQueryBuilder('profile')
      .select('profile.member_id', 'memberId')
      .where('profile.member_id LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('profile.member_id', 'DESC')
      .limit(1)
      .getRawOne<{ memberId: string }>();
    return nextMemberIdAfter(kind, code, year, latest?.memberId ?? null);
  }
}

/** The calendar year in Kigali (UTC+2), so an account made on 31 Dec at 23:30 counts in that year. */
export function kigaliYear(now: Date): number {
  return new Date(now.getTime() + 2 * 60 * 60 * 1000).getUTCFullYear();
}
