import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MemberKind } from '@up-skills-hub/shared';
import { type EntityManager, Repository } from 'typeorm';
import { TraineeProfile } from './trainee-profile.entity';

export function memberIdPrefix(kind: MemberKind, year: number): string {
  return kind === MemberKind.INTERN ? `USH-INT-${year}-` : `USH-${year}-`;
}

/** The ID after `last` in the same series, e.g. USH-2026-0041 → USH-2026-0042. */
export function nextMemberId(kind: MemberKind, year: number, last: string | null): string {
  const prefix = memberIdPrefix(kind, year);
  const lastNumber = last?.startsWith(prefix) ? Number(last.slice(prefix.length)) : 0;
  return `${prefix}${String(lastNumber + 1).padStart(4, '0')}`;
}

/**
 * FR-AUTH-01: generates Trainee IDs (USH-YYYY-NNNN) and Intern IDs
 * (USH-INT-YYYY-NNNN), numbered per year. Call inside the transaction that
 * creates the profile; the unique index on member_id rejects a race.
 */
@Injectable()
export class MemberIdService {
  constructor(
    @InjectRepository(TraineeProfile) private readonly profiles: Repository<TraineeProfile>,
  ) {}

  async next(kind: MemberKind, now = new Date(), manager?: EntityManager): Promise<string> {
    const year = now.getFullYear();
    const repo = manager ? manager.getRepository(TraineeProfile) : this.profiles;
    const latest = await repo
      .createQueryBuilder('profile')
      .select('profile.member_id', 'memberId')
      .where('profile.member_id LIKE :prefix', { prefix: `${memberIdPrefix(kind, year)}%` })
      .orderBy('profile.member_id', 'DESC')
      .limit(1)
      .getRawOne<{ memberId: string }>();
    return nextMemberId(kind, year, latest?.memberId ?? null);
  }
}
