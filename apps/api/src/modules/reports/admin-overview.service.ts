import { Injectable } from '@nestjs/common';
import {
  type AdminOverview,
  MemberKind,
  OVERVIEW_ACTIVITY,
  OVERVIEW_TOP_PROGRAMS,
  OVERVIEW_WEEKS,
  type OverviewActivity,
  RegistrationStatus,
  Role,
  UserStatus,
} from '@up-skills-hub/shared';
import { TrainerAssignmentsService } from '../trainers/trainer-assignments.service';
import { DataSource, In } from 'typeorm';
import { AuditLog } from '../audit/audit-log.entity';
import {
  Registration,
  RegistrationChoice,
  RegistrationPayment,
} from '../registrations/registration.entity';
import { activityDetail } from '../trainees/admin-trainees.service';
import { TraineeProfile } from '../trainees/trainee-profile.entity';
import { User } from '../users/user.entity';
import { displayNameOf } from '../users/users.service';
import { lastWeeks, monthStart, quarterStart } from './kigali-calendar';

const toInt = (value: unknown) => Number(value ?? 0) || 0;

/**
 * AD1 Admin overview: what is waiting for an admin, this month's figures,
 * registrations per week and per program, and the latest admin actions.
 * Everything is counted in Kigali time.
 */
@Injectable()
export class AdminOverviewService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly trainers: TrainerAssignmentsService,
  ) {}

  async overview(now = new Date()): Promise<AdminOverview> {
    const month = monthStart(now);
    const lastMonth = monthStart(now, 1);
    const quarter = quarterStart(now);
    const weeks = lastWeeks(now, OVERVIEW_WEEKS);

    const [queue, registrations, accountsCreated, fees, active, weekly, topPrograms, activity] =
      await Promise.all([
        this.queue(),
        this.registrationCounts(month.start, lastMonth.start),
        this.dataSource
          .getRepository(TraineeProfile)
          .createQueryBuilder('profile')
          .where('profile.createdAt >= :since', { since: month.start })
          .getCount(),
        this.dataSource
          .getRepository(RegistrationPayment)
          .createQueryBuilder('payment')
          .select('COALESCE(SUM(payment.amount), 0)', 'total')
          .addSelect('COUNT(*)', 'count')
          .where('payment.paidOn >= :since', { since: month.date })
          .getRawOne<{ total: string; count: string }>(),
        this.activeMembers(),
        this.weekly(weeks[0]!.start),
        this.topPrograms(quarter.start),
        this.activity(),
      ]);

    const perWeek = new Map(weekly.map((row) => [row.week, toInt(row.count)]));
    return {
      queue,
      month: {
        month: month.date,
        registrations: registrations.thisMonth,
        registrationsLastMonth: registrations.lastMonth,
        accountsCreated,
        feesRecorded: toInt(fees?.total),
        feesCount: toInt(fees?.count),
        activeTrainees: active.get(MemberKind.TRAINEE) ?? 0,
        activeInterns: active.get(MemberKind.INTERN) ?? 0,
      },
      weekly: weeks.map((week) => ({ weekStart: week.date, count: perWeek.get(week.date) ?? 0 })),
      topPrograms,
      quarter: quarter.date,
      activity,
    };
  }

  private async queue(): Promise<AdminOverview['queue']> {
    const rows = await this.dataSource
      .getRepository(Registration)
      .createQueryBuilder('registration')
      .select('registration.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('registration.status IN (:...open)', {
        open: [
          RegistrationStatus.NEW,
          RegistrationStatus.PAYMENT_RECEIVED,
          RegistrationStatus.CONFIRMED,
        ],
      })
      .groupBy('registration.status')
      .getRawMany<{ status: RegistrationStatus; count: string }>();
    const byStatus = new Map(rows.map((row) => [row.status, toInt(row.count)]));
    const employersToApprove = await this.dataSource
      .getRepository(User)
      .count({ where: { role: Role.EMPLOYER, status: UserStatus.PENDING } });
    return {
      newRegistrations: byStatus.get(RegistrationStatus.NEW) ?? 0,
      paymentsToConfirm: byStatus.get(RegistrationStatus.PAYMENT_RECEIVED) ?? 0,
      readyForAccount: byStatus.get(RegistrationStatus.CONFIRMED) ?? 0,
      employersToApprove,
      unassignedTrainees: await this.trainers.unassignedCount(),
    };
  }

  private async registrationCounts(monthStartAt: Date, lastMonthStartAt: Date) {
    const row = await this.dataSource
      .getRepository(Registration)
      .createQueryBuilder('registration')
      .select('COUNT(*) FILTER (WHERE registration.createdAt >= :month)', 'thisMonth')
      .addSelect(
        'COUNT(*) FILTER (WHERE registration.createdAt >= :lastMonth AND registration.createdAt < :month)',
        'lastMonth',
      )
      .where('registration.createdAt >= :lastMonth')
      .setParameters({ month: monthStartAt, lastMonth: lastMonthStartAt })
      .getRawOne<{ thisMonth: string; lastMonth: string }>();
    return { thisMonth: toInt(row?.thisMonth), lastMonth: toInt(row?.lastMonth) };
  }

  /** Trainee and intern accounts that can sign in. */
  private async activeMembers() {
    const rows = await this.dataSource
      .getRepository(TraineeProfile)
      .createQueryBuilder('profile')
      .innerJoin('profile.user', 'user')
      .select('profile.kind', 'kind')
      .addSelect('COUNT(*)', 'count')
      .where('user.status = :active', { active: UserStatus.ACTIVE })
      .groupBy('profile.kind')
      .getRawMany<{ kind: MemberKind; count: string }>();
    return new Map(rows.map((row) => [row.kind, toInt(row.count)]));
  }

  /** Registrations per Kigali week (Monday first), from `since`. */
  private weekly(since: Date) {
    return this.dataSource
      .getRepository(Registration)
      .createQueryBuilder('registration')
      .select(
        "to_char(date_trunc('week', registration.createdAt AT TIME ZONE 'Africa/Kigali'), 'YYYY-MM-DD')",
        'week',
      )
      .addSelect('COUNT(*)', 'count')
      .where('registration.createdAt >= :since', { since })
      .groupBy('week')
      .getRawMany<{ week: string; count: string }>();
  }

  /** Programs chosen most in registrations this quarter (cancelled ones left out). */
  private async topPrograms(since: Date) {
    const rows = await this.dataSource
      .getRepository(RegistrationChoice)
      .createQueryBuilder('choice')
      .innerJoin('choice.registration', 'registration')
      .innerJoin('choice.program', 'program')
      .select('program.name', 'name')
      .addSelect('COUNT(*)', 'count')
      .where('registration.createdAt >= :since', { since })
      .andWhere('registration.status != :cancelled', { cancelled: RegistrationStatus.CANCELLED })
      .groupBy('program.id')
      .addGroupBy('program.name')
      .orderBy('count', 'DESC')
      .addOrderBy('program.name', 'ASC')
      .limit(OVERVIEW_TOP_PROGRAMS)
      .getRawMany<{ name: string; count: string }>();
    return rows.map((row) => ({ name: row.name, count: toInt(row.count) }));
  }

  /** The latest admin actions on records (sign-ins left out), with who and what. */
  private async activity(): Promise<OverviewActivity[]> {
    const logs = await this.dataSource
      .getRepository(AuditLog)
      .createQueryBuilder('log')
      .where("log.action NOT LIKE 'auth.%'")
      .orderBy('log.createdAt', 'DESC')
      .limit(OVERVIEW_ACTIVITY)
      .getMany();
    const ids = (entity: string) => [
      ...new Set(
        logs
          .filter((log) => log.entity === entity && log.entityId)
          .map((log) => log.entityId as string),
      ),
    ];
    const userIds = [
      ...new Set([
        ...logs.map((log) => log.actorId).filter((id): id is string => !!id),
        ...ids('user'),
      ]),
    ];
    const [users, profiles, registrations] = await Promise.all([
      userIds.length
        ? this.dataSource.getRepository(User).find({
            where: { id: In(userIds) },
            relations: { traineeProfile: true, employerProfile: true },
          })
        : [],
      ids('trainee').length
        ? this.dataSource.getRepository(TraineeProfile).findBy({ id: In(ids('trainee')) })
        : [],
      ids('registration').length
        ? this.dataSource.getRepository(Registration).findBy({ id: In(ids('registration')) })
        : [],
    ]);
    const userNames = new Map(users.map((user) => [user.id, displayNameOf(user)]));
    const subjects = new Map<string, string>([
      ...users.map((user) => [`user:${user.id}`, displayNameOf(user)] as const),
      ...profiles.map((profile) => [`trainee:${profile.id}`, profile.fullName] as const),
      ...registrations.map(
        (registration) => [`registration:${registration.id}`, registration.fullName] as const,
      ),
    ]);
    return logs.map((log) => ({
      id: log.id,
      at: log.createdAt.toISOString(),
      actor: log.actorId ? (userNames.get(log.actorId) ?? null) : null,
      action: log.action,
      subject: log.entityId ? (subjects.get(`${log.entity}:${log.entityId}`) ?? null) : null,
      detail: activityDetail(log.metadata ?? {}),
    }));
  }
}
