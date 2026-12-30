import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ErrorCode,
  type InternshipTrack,
  MemberKind,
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
 * USH-{YEAR}-{TRA|INT}-{CODE}-{NNNNNN}. The number is one count shared by
 * every type, code and year, so it is unique on its own; it starts at 500
 * because lower numbers belong to pre-system IDs (decided 30 Dec 2026).
 * Call `next` inside the transaction that creates the profile: it takes a
 * transaction-scoped advisory lock on that count, so two accounts created at
 * once get consecutive IDs instead of the same one (FR-ID-02). Numbers are
 * never reused: deactivated accounts keep theirs, and old IDs moved to
 * legacy_member_id never match a new-format prefix.
 */
/** Advisory lock key for the one shared ID number count. */
const MEMBER_NUMBER_LOCK = 'member-id-number';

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
    // Held until the caller's transaction ends; a no-op outside one.
    if (manager) {
      await manager.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [MEMBER_NUMBER_LOCK]);
    }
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
    const repo = manager ? manager.getRepository(TraineeProfile) : this.profiles;
    // The highest number any new-format ID has used, whatever its type, code
    // or year. Compared as numbers: 4-digit and 6-digit IDs don't sort as text.
    const row = await repo
      .createQueryBuilder('profile')
      .select(`MAX(CAST(split_part(profile.member_id, '-', 5) AS integer))`, 'last')
      .where(`profile.member_id ~ :pattern`, {
        pattern: '^USH-[0-9]{4}-(TRA|INT)-[A-Z]{2,4}-([0-9]{4}|[0-9]{6})$',
      })
      .getRawOne<{ last: number | string | null }>();
    const last = row?.last === null || row?.last === undefined ? null : Number(row.last);
    return nextMemberIdAfter(kind, code, kigaliYear(now), last);
  }
}

/** The calendar year in Kigali (UTC+2), so an account made on 31 Dec at 23:30 counts in that year. */
export function kigaliYear(now: Date): number {
  return new Date(now.getTime() + 2 * 60 * 60 * 1000).getUTCFullYear();
}
