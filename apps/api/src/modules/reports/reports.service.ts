import { Injectable } from '@nestjs/common';
import {
  ReportKey,
  type reportsExportQuerySchema,
  type reportsQuerySchema,
  type ReportsResponse,
} from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';
import { type z } from 'zod';
import { csvCell } from '../registrations/registrations-csv';
import {
  type Bucket,
  bucketFor,
  bucketStarts,
  type Period,
  previousPeriod,
  resolvePeriod,
  trendMonths,
} from './report-period';

type Query = z.output<typeof reportsQuerySchema>;
type ExportQuery = z.output<typeof reportsExportQuerySchema>;

/** The Kigali calendar date of a timestamp column. */
const day = (column: string) => `(${column} AT TIME ZONE 'Africa/Kigali')::date`;
const bucketOf = (column: string, bucket: Bucket) =>
  `to_char(date_trunc('${bucket === 'WEEK' ? 'week' : 'month'}', ${column}), 'YYYY-MM-DD')`;

const TOP_PROGRAMS = 8;
const TOP_SKILLS = 5;

/**
 * AD8 Reports (FR-ADM-09): registrations, accounts, fees, tasks, ratings and
 * skills for a period, with the period of the same length before it for the
 * "vs previous" figures. All dates are Kigali calendar days.
 */
@Injectable()
export class ReportsService {
  constructor(private readonly dataSource: DataSource) {}

  async report(query: Query, now = new Date()): Promise<ReportsResponse> {
    const period = resolvePeriod(query, now);
    const previous = previousPeriod(period);
    const bucket = bucketFor(period);
    const starts = bucketStarts(period, bucket);
    const months = trendMonths(period);
    const [
      registrations,
      programs,
      accounts,
      registrationFees,
      tasks,
      postingFees,
      traineeRating,
      skills,
    ] = await Promise.all([
      this.registrations(period, previous, bucket, starts),
      this.programs(period, previous),
      this.accounts(period, previous, months),
      this.registrationFees(period, previous, months),
      this.tasks(period, previous, months),
      this.postingFees(period, previous, months),
      this.traineeRating(period, previous, months),
      this.skills(period, previous),
    ]);
    return {
      period: { preset: period.preset, from: period.from, to: period.to },
      registrations: { ...registrations, bucket },
      programs,
      accounts,
      registrationFees,
      tasks,
      postingFees,
      traineeRating,
      skills,
    };
  }

  /** One CSV with a titled section per chosen report. */
  async csv(query: ExportQuery, now = new Date()): Promise<{ csv: string; filename: string }> {
    const data = await this.report(query, now);
    const sections: string[][][] = [];
    const add = (title: string, header: string[], rows: (string | number | null)[][]) =>
      sections.push([[title], header, ...rows.map((row) => row.map((cell) => csvCell(cell)))]);
    for (const key of query.reports) {
      switch (key) {
        case ReportKey.REGISTRATIONS:
          add(
            'Registrations',
            [data.registrations.bucket === 'WEEK' ? 'Week of' : 'Month', 'Registrations'],
            data.registrations.series.map((p) => [p.start, p.value]),
          );
          break;
        case ReportKey.PROGRAMS:
          add(
            'Registrations by program',
            ['Program', 'Registrations'],
            data.programs.top.map((p) => [p.name, p.count]),
          );
          break;
        case ReportKey.ACCOUNTS:
          add(
            'New accounts (last six months)',
            ['Month', 'Trainees', 'Interns', 'Employers'],
            data.accounts.series.map((p) => [p.start, p.trainees, p.interns, p.employers]),
          );
          break;
        case ReportKey.REGISTRATION_FEES:
          add(
            'Registration fees recorded (RWF)',
            ['Month', 'Amount (RWF)'],
            data.registrationFees.series.map((p) => [p.start, p.value]),
          );
          break;
        case ReportKey.TASKS:
          add(
            'Tasks',
            ['Month', 'Posted', 'Approved', 'Completed'],
            data.tasks.series.map((p) => [p.start, p.posted, p.approved, p.completed]),
          );
          break;
        case ReportKey.POSTING_FEES:
          add(
            'Posting fees collected (RWF)',
            ['Month', 'Amount (RWF)'],
            data.postingFees.series.map((p) => [p.start, p.value]),
          );
          break;
        case ReportKey.TRAINEE_RATING:
          add(
            'Average rating given to trainees',
            ['Month', 'Average stars'],
            data.traineeRating.series.map((p) => [p.start, p.value]),
          );
          break;
        case ReportKey.SKILLS:
          add(
            'Most requested skills in tasks',
            ['Skill', 'Tasks'],
            data.skills.top.map((p) => [p.name, p.count]),
          );
          break;
      }
    }
    const head = [
      [csvCell('Up Skills Hub report')],
      [csvCell(`${data.period.from} to ${data.period.to}`)],
    ];
    const lines = [head, ...sections].map((block) =>
      block.map((row) => row.join(',')).join('\r\n'),
    );
    return {
      csv: `${lines.join('\r\n\r\n')}\r\n`,
      filename: `up-skills-hub-report-${data.period.from}-to-${data.period.to}.csv`,
    };
  }

  // Cards

  private async registrations(
    period: Period,
    previous: { from: string; to: string },
    bucket: Bucket,
    starts: string[],
  ) {
    const totals = await this.periodCounts(
      `SELECT ${day('created_at')} AS d FROM registrations`,
      period,
      previous,
    );
    const rows = (await this.dataSource.query(
      `SELECT ${bucketOf(day('created_at'), bucket)} AS start, count(*)::int AS value
       FROM registrations WHERE ${day('created_at')} BETWEEN $1 AND $2 GROUP BY 1`,
      [period.from, period.to],
    )) as { start: string; value: number }[];
    return { ...totals, series: fill(starts, rows) };
  }

  private async programs(period: Period, previous: { from: string; to: string }) {
    const base = `FROM registration_choices c JOIN registrations r ON r.id = c.registration_id
                  JOIN programs p ON p.id = c.program_id
                  WHERE r.status <> 'CANCELLED' AND ${day('r.created_at')} BETWEEN $1 AND $2`;
    const [top, [current], [before]] = await Promise.all([
      this.dataSource.query(
        `SELECT p.name, count(*)::int AS count ${base}
         GROUP BY p.id, p.name ORDER BY count DESC, p.name LIMIT ${TOP_PROGRAMS}`,
        [period.from, period.to],
      ) as Promise<{ name: string; count: number }[]>,
      this.dataSource.query(
        `SELECT count(*)::int AS total, count(DISTINCT p.id)::int AS programs ${base}`,
        [period.from, period.to],
      ) as Promise<{ total: number; programs: number }[]>,
      this.dataSource.query(`SELECT count(*)::int AS total ${base}`, [
        previous.from,
        previous.to,
      ]) as Promise<{ total: number }[]>,
    ]);
    return {
      programCount: current!.programs,
      total: current!.total,
      previous: before!.total,
      top,
    };
  }

  /** New trainee and intern accounts, and employers approved (FR-ADM-09 "new employers"). */
  private async accounts(period: Period, previous: { from: string; to: string }, months: string[]) {
    const source = `
      SELECT ${day('created_at')} AS d, kind::text AS kind FROM trainee_profiles
      UNION ALL
      SELECT ${day('approved_at')} AS d, 'EMPLOYER' AS kind FROM employer_profiles
      WHERE approved_at IS NOT NULL`;
    const [counts] = (await this.dataSource.query(
      `SELECT count(*) FILTER (WHERE d BETWEEN $1 AND $2)::int AS total,
              count(*) FILTER (WHERE d BETWEEN $3 AND $4)::int AS previous,
              count(*) FILTER (WHERE d BETWEEN $1 AND $2 AND kind = 'TRAINEE')::int AS trainees,
              count(*) FILTER (WHERE d BETWEEN $1 AND $2 AND kind = 'INTERN')::int AS interns,
              count(*) FILTER (WHERE d BETWEEN $1 AND $2 AND kind = 'EMPLOYER')::int AS employers
       FROM (${source}) a`,
      [period.from, period.to, previous.from, previous.to],
    )) as {
      total: number;
      previous: number;
      trainees: number;
      interns: number;
      employers: number;
    }[];
    const rows = (await this.dataSource.query(
      `SELECT to_char(date_trunc('month', d), 'YYYY-MM-DD') AS start, kind, count(*)::int AS value
       FROM (${source}) a WHERE d BETWEEN $1 AND $2 GROUP BY 1, 2`,
      [months[0], period.to],
    )) as { start: string; kind: string; value: number }[];
    const of = (start: string, kind: string) =>
      rows.find((row) => row.start === start && row.kind === kind)?.value ?? 0;
    return {
      ...counts!,
      series: months.map((start) => ({
        start,
        trainees: of(start, 'TRAINEE'),
        interns: of(start, 'INTERN'),
        employers: of(start, 'EMPLOYER'),
      })),
    };
  }

  private async registrationFees(
    period: Period,
    previous: { from: string; to: string },
    months: string[],
  ) {
    const starts = months;
    const bucket: Bucket = 'MONTH';
    const since = months[0]!;
    const [sums] = (await this.dataSource.query(
      `SELECT coalesce(sum(amount) FILTER (WHERE paid_on BETWEEN $1 AND $2), 0)::int AS total,
              coalesce(sum(amount) FILTER (WHERE paid_on BETWEEN $3 AND $4), 0)::int AS previous
       FROM registration_payments`,
      [period.from, period.to, previous.from, previous.to],
    )) as { total: number; previous: number }[];
    const rows = (await this.dataSource.query(
      `SELECT ${bucketOf('paid_on', bucket)} AS start, sum(amount)::int AS value
       FROM registration_payments WHERE paid_on BETWEEN $1 AND $2 GROUP BY 1`,
      [since, period.to],
    )) as { start: string; value: number }[];
    return { totalRwf: sums!.total, previousRwf: sums!.previous, series: fill(starts, rows) };
  }

  /** Posted counts tasks sent for approval (paid), not unpaid drafts. */
  private async tasks(period: Period, previous: { from: string; to: string }, months: string[]) {
    const starts = months;
    const bucket: Bucket = 'MONTH';
    const since = months[0]!;
    const [counts] = (await this.dataSource.query(
      `SELECT count(*) FILTER (WHERE ${day('submitted_at')} BETWEEN $1 AND $2)::int AS posted,
              count(*) FILTER (WHERE ${day('approved_at')} BETWEEN $1 AND $2)::int AS approved,
              count(*) FILTER (WHERE ${day('completed_at')} BETWEEN $1 AND $2)::int AS completed,
              count(*) FILTER (WHERE ${day('completed_at')} BETWEEN $3 AND $4)::int AS previous
       FROM tasks`,
      [period.from, period.to, previous.from, previous.to],
    )) as { posted: number; approved: number; completed: number; previous: number }[];
    const series = async (column: string) =>
      fill(
        starts,
        (await this.dataSource.query(
          `SELECT ${bucketOf(day(column), bucket)} AS start, count(*)::int AS value
           FROM tasks WHERE ${day(column)} BETWEEN $1 AND $2 GROUP BY 1`,
          [since, period.to],
        )) as { start: string; value: number }[],
      );
    const [posted, approved, completed] = await Promise.all([
      series('submitted_at'),
      series('approved_at'),
      series('completed_at'),
    ]);
    return {
      posted: counts!.posted,
      approved: counts!.approved,
      completed: counts!.completed,
      previousCompleted: counts!.previous,
      series: starts.map((start, index) => ({
        start,
        posted: posted[index]!.value,
        approved: approved[index]!.value,
        completed: completed[index]!.value,
      })),
    };
  }

  /** Fees kept: paid and not refunded (simulated payments count, as AD6 shows them). */
  private async postingFees(
    period: Period,
    previous: { from: string; to: string },
    months: string[],
  ) {
    const starts = months;
    const bucket: Bucket = 'MONTH';
    const since = months[0]!;
    const [sums] = (await this.dataSource.query(
      `SELECT coalesce(sum(amount_rwf) FILTER (WHERE ${day('paid_at')} BETWEEN $1 AND $2), 0)::int AS total,
              coalesce(sum(amount_rwf) FILTER (WHERE ${day('paid_at')} BETWEEN $3 AND $4), 0)::int AS previous
       FROM payments WHERE status = 'PAID'`,
      [period.from, period.to, previous.from, previous.to],
    )) as { total: number; previous: number }[];
    const rows = (await this.dataSource.query(
      `SELECT ${bucketOf(day('paid_at'), bucket)} AS start, sum(amount_rwf)::int AS value
       FROM payments WHERE status = 'PAID' AND ${day('paid_at')} BETWEEN $1 AND $2 GROUP BY 1`,
      [since, period.to],
    )) as { start: string; value: number }[];
    return { totalRwf: sums!.total, previousRwf: sums!.previous, series: fill(starts, rows) };
  }

  /** Visible ratings employers gave trainees. */
  private async traineeRating(
    period: Period,
    previous: { from: string; to: string },
    months: string[],
  ) {
    const starts = months;
    const bucket: Bucket = 'MONTH';
    const since = months[0]!;
    const where = `direction = 'EMPLOYER_TO_TRAINEE' AND NOT hidden`;
    const [stats] = (await this.dataSource.query(
      `SELECT round(avg(stars) FILTER (WHERE ${day('created_at')} BETWEEN $1 AND $2), 1)::float AS average,
              round(avg(stars) FILTER (WHERE ${day('created_at')} BETWEEN $3 AND $4), 1)::float AS previous,
              count(*) FILTER (WHERE ${day('created_at')} BETWEEN $1 AND $2)::int AS count
       FROM ratings WHERE ${where}`,
      [period.from, period.to, previous.from, previous.to],
    )) as { average: number | null; previous: number | null; count: number }[];
    const rows = (await this.dataSource.query(
      `SELECT ${bucketOf(day('created_at'), bucket)} AS start, round(avg(stars), 1)::float AS value
       FROM ratings WHERE ${where} AND ${day('created_at')} BETWEEN $1 AND $2 GROUP BY 1`,
      [since, period.to],
    )) as { start: string; value: number }[];
    return {
      ...stats!,
      series: starts.map((start) => ({
        start,
        value: rows.find((row) => row.start === start)?.value ?? null,
      })),
    };
  }

  /** Skills asked for in tasks posted in the period. */
  private async skills(period: Period, previous: { from: string; to: string }) {
    const base = `FROM task_skills ts JOIN tasks t ON t.id = ts.task_id JOIN skills s ON s.id = ts.skill_id
                  WHERE ${day('t.submitted_at')} BETWEEN $1 AND $2`;
    const [top, [current], [before]] = await Promise.all([
      this.dataSource.query(
        `SELECT s.name, count(*)::int AS count ${base}
         GROUP BY s.id, s.name ORDER BY count DESC, s.name LIMIT ${TOP_SKILLS}`,
        [period.from, period.to],
      ) as Promise<{ name: string; count: number }[]>,
      this.dataSource.query(`SELECT count(DISTINCT t.id)::int AS total ${base}`, [
        period.from,
        period.to,
      ]) as Promise<{ total: number }[]>,
      this.dataSource.query(`SELECT count(DISTINCT t.id)::int AS total ${base}`, [
        previous.from,
        previous.to,
      ]) as Promise<{ total: number }[]>,
    ]);
    return { total: current!.total, previous: before!.total, top };
  }

  private async periodCounts(
    source: string,
    period: Period,
    previous: { from: string; to: string },
  ) {
    const [row] = (await this.dataSource.query(
      `SELECT count(*) FILTER (WHERE d BETWEEN $1 AND $2)::int AS total,
              count(*) FILTER (WHERE d BETWEEN $3 AND $4)::int AS previous
       FROM (${source}) s WHERE d BETWEEN $3 AND $2`,
      [period.from, period.to, previous.from, previous.to],
    )) as { total: number; previous: number }[];
    return row!;
  }
}

/** Every bucket of the period, zero where nothing happened. */
function fill(starts: string[], rows: { start: string; value: number }[]) {
  const byStart = new Map(rows.map((row) => [row.start, Number(row.value)]));
  return starts.map((start) => ({ start, value: byStart.get(start) ?? 0 }));
}
