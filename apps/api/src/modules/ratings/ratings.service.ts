import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import {
  ErrorCode,
  RATING_EDIT_HOURS,
  RATING_REMINDER_DAYS_LEFT,
  RATING_TAGS,
  RATING_WINDOW_DAYS,
  RatingDirection,
  type Rating as RatingDto,
  type RatingSummary,
  type RatingTag,
  type rateSchema,
  type ReviewCard,
  Role,
  TaskStatus,
  type TraineeRatingsResponse,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { logoUrl } from '../employers/company-profile.service';
import { MailerService } from '../mailer/mailer.service';
import { ratedEmail, ratingReminderEmail } from '../mailer/templates';
import { Rating } from './rating.entity';

type RateInput = z.output<typeof rateSchema>;

const DAY_MS = 86_400_000;
const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Task not found.');
const conflict = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.CONFLICT, message);

/** The two people of a task, as the rater sees them. */
interface Parties {
  task_id: string;
  title: string;
  status: TaskStatus;
  completed_at: Date | null;
  employer_user_id: string;
  employer_name: string;
  employer_contact: string;
  employer_email: string | null;
  employer_logo: string | null;
  trainee_user_id: string;
  trainee_name: string;
  trainee_email: string | null;
}

const PARTIES = `
  SELECT t.id AS task_id, t.title, t.status, t.completed_at,
         e.user_id AS employer_user_id, e.name AS employer_name, e.contact_person AS employer_contact,
         eu.email AS employer_email, e.logo_url AS employer_logo,
         p.user_id AS trainee_user_id, p.full_name AS trainee_name, pu.email AS trainee_email
  FROM tasks t
  JOIN employer_profiles e ON e.id = t.employer_profile_id
  JOIN users eu ON eu.id = e.user_id
  JOIN applications a ON a.task_id = t.id AND a.status = 'SELECTED'
  JOIN trainee_profiles p ON p.id = a.trainee_profile_id
  JOIN users pu ON pu.id = p.user_id`;

export const rateUntil = (completedAt: Date) =>
  new Date(completedAt.getTime() + RATING_WINDOW_DAYS * DAY_MS);

export function toRatingDto(rating: Rating): RatingDto {
  const until = rating.createdAt.getTime() + RATING_EDIT_HOURS * 3_600_000;
  return {
    id: rating.id,
    direction: rating.direction,
    stars: rating.stars,
    comment: rating.comment,
    tags: rating.tags,
    createdAt: rating.createdAt.toISOString(),
    editableUntil: new Date(until).toISOString(),
    editable: Date.now() < until,
  };
}

/** An average rounded to one decimal. */
const round = (value: number) => Math.round(value * 10) / 10;

/**
 * FR-HIR-05: ratings both ways after a task is completed, within 14 days,
 * editable for 48 hours; visible at once. Averages count visible ratings
 * only (an admin can hide a review in AD14).
 */
@Injectable()
export class RatingsService {
  private readonly logger = new Logger(RatingsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async rate(user: { id: string; role: Role }, taskId: string, input: RateInput) {
    const parties = await this.partiesFor(user, taskId);
    const direction = this.directionOf(user, parties);
    this.assertWindow(parties);
    const tags = this.checkTags(direction, input.tags);
    const repo = this.dataSource.getRepository(Rating);
    if (await repo.existsBy({ taskId, direction })) {
      throw conflict('You already rated this task. You can edit your rating for 48 hours.');
    }
    const employerRates = direction === RatingDirection.EMPLOYER_TO_TRAINEE;
    const saved = await repo
      .save(
        repo.create({
          taskId,
          direction,
          raterUserId: user.id,
          rateeUserId: employerRates ? parties.trainee_user_id : parties.employer_user_id,
          stars: input.stars,
          comment: input.comment ?? null,
          tags,
        }),
      )
      .catch((error: unknown) => {
        if ((error as { code?: string }).code === '23505') {
          throw conflict('You already rated this task.');
        }
        throw error;
      });
    const to = employerRates ? parties.trainee_email : parties.employer_email;
    if (to) {
      const web = this.config.get('WEB_ORIGIN', { infer: true });
      await this.trySend(
        to,
        ratedEmail(
          { title: parties.title },
          employerRates ? parties.employer_name : parties.trainee_name,
          employerRates ? parties.trainee_name : parties.employer_contact,
          input.stars,
          employerRates ? `${web}/trainee/ratings` : `${web}/employer/jobs/${taskId}/complete`,
        ),
      );
    }
    return toRatingDto(saved);
  }

  async edit(user: { id: string; role: Role }, taskId: string, input: RateInput) {
    const parties = await this.partiesFor(user, taskId);
    const direction = this.directionOf(user, parties);
    const repo = this.dataSource.getRepository(Rating);
    const rating = await repo.findOneBy({ taskId, direction, raterUserId: user.id });
    if (!rating) throw notFound();
    if (Date.now() > rating.createdAt.getTime() + RATING_EDIT_HOURS * 3_600_000) {
      throw conflict('Ratings can only be changed in the first 48 hours.');
    }
    rating.stars = input.stars;
    rating.comment = input.comment ?? null;
    rating.tags = this.checkTags(direction, input.tags);
    return toRatingDto(await repo.save(rating));
  }

  /** A side's own rating on a task, and whether the other side rated. */
  async onTask(taskId: string, direction: RatingDirection, manager?: EntityManager) {
    const repo = (manager ?? this.dataSource.manager).getRepository(Rating);
    const ratings = await repo.findBy({ taskId });
    return {
      mine: ratings.find((rating) => rating.direction === direction) ?? null,
      theyRated: ratings.some((rating) => rating.direction !== direction),
    };
  }

  /** Visible averages for users (trainees or employers), by user id. */
  async summaries(userIds: string[]): Promise<Map<string, RatingSummary>> {
    const result = new Map<string, RatingSummary>();
    if (!userIds.length) return result;
    const rows = (await this.dataSource.query(
      `SELECT ratee_user_id, avg(stars)::float AS average, count(*)::int AS count
       FROM ratings WHERE NOT hidden AND ratee_user_id = ANY($1::uuid[])
       GROUP BY ratee_user_id`,
      [userIds],
    )) as { ratee_user_id: string; average: number; count: number }[];
    for (const row of rows) {
      result.set(row.ratee_user_id, { average: round(row.average), count: row.count });
    }
    return result;
  }

  /** T5 My ratings for a trainee or intern. */
  async traineeRatings(userId: string): Promise<TraineeRatingsResponse> {
    const reviewRows = (await this.dataSource.query(
      `SELECT r.*, t.title AS task_title, e.name AS employer_name, e.logo_url AS employer_logo
       FROM ratings r JOIN tasks t ON t.id = r.task_id
       JOIN employer_profiles e ON e.id = t.employer_profile_id
       WHERE (r.ratee_user_id = $1 AND r.direction = 'EMPLOYER_TO_TRAINEE' AND NOT r.hidden)
          OR (r.rater_user_id = $1 AND r.direction = 'TRAINEE_TO_EMPLOYER')
       ORDER BY r.created_at DESC`,
      [userId],
    )) as (RawRating & {
      task_title: string;
      employer_name: string;
      employer_logo: string | null;
    })[];
    const card = (row: (typeof reviewRows)[number]): ReviewCard => ({
      taskId: row.task_id,
      taskTitle: row.task_title,
      name: row.employer_name,
      imageUrl: logoUrl(row.employer_logo),
      rating: toRatingDto(fromRaw(row)),
    });
    const received = reviewRows.filter((row) => row.direction === 'EMPLOYER_TO_TRAINEE');
    const given = reviewRows.filter((row) => row.direction === 'TRAINEE_TO_EMPLOYER');

    const pending = (await this.dataSource.query(
      `${PARTIES}
       WHERE p.user_id = $1 AND t.status = 'COMPLETED'
         AND t.completed_at > now() - interval '${RATING_WINDOW_DAYS} days'
         AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.task_id = t.id
                         AND r.direction = 'TRAINEE_TO_EMPLOYER')
       ORDER BY t.completed_at`,
      [userId],
    )) as Parties[];

    const distribution = [0, 0, 0, 0, 0];
    const tagCounts = new Map<RatingTag, number>();
    for (const row of received) {
      distribution[row.stars - 1]! += 1;
      for (const tag of row.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
    const total = received.reduce((sum, row) => sum + row.stars, 0);
    return {
      summary: {
        average: received.length ? round(total / received.length) : null,
        count: received.length,
        distribution,
        topTags: [...tagCounts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([tag, count]) => ({ tag, count })),
      },
      counts: { RECEIVED: received.length, GIVEN: given.length, TO_GIVE: pending.length },
      received: received.map(card),
      given: given.map(card),
      toGive: pending.map((row) => {
        const until = rateUntil(row.completed_at!);
        return {
          taskId: row.task_id,
          taskTitle: row.title,
          employerName: row.employer_name,
          employerLogoUrl: logoUrl(row.employer_logo),
          completedAt: row.completed_at!.toISOString(),
          rateUntil: until.toISOString(),
          daysLeft: Math.max(0, Math.ceil((until.getTime() - Date.now()) / DAY_MS)),
        };
      }),
    };
  }

  // Reminders

  @Cron('0 9 * * *', { name: 'rating-reminders', timeZone: 'Africa/Kigali' })
  async run(): Promise<void> {
    const sent = await this.remind();
    if (sent) this.logger.log(`Sent ${sent} rating reminder(s).`);
  }

  /**
   * Emails each side that hasn't rated once, when 3 days of the 14 are
   * left. Returns how many emails went out.
   */
  async remind(): Promise<number> {
    const web = this.config.get('WEB_ORIGIN', { infer: true });
    let sent = 0;
    for (const direction of Object.values(RatingDirection)) {
      const employer = direction === RatingDirection.EMPLOYER_TO_TRAINEE;
      const column = employer ? 'employer_rating_reminded_at' : 'trainee_rating_reminded_at';
      const [rows] = (await this.dataSource.query(
        `UPDATE tasks t SET ${column} = now()
         FROM (${PARTIES}
               WHERE t.status = 'COMPLETED'
                 AND t.completed_at <= now() - interval '${RATING_WINDOW_DAYS - RATING_REMINDER_DAYS_LEFT} days'
                 AND t.completed_at > now() - interval '${RATING_WINDOW_DAYS} days'
                 AND t.${column} IS NULL
                 AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.task_id = t.id AND r.direction = $1)
              ) x
         WHERE t.id = x.task_id
         RETURNING x.*`,
        [direction],
      )) as [Parties[], number];
      for (const row of rows) {
        const to = employer ? row.employer_email : row.trainee_email;
        if (!to) continue;
        await this.trySend(
          to,
          ratingReminderEmail(
            { title: row.title },
            employer ? row.employer_contact : row.trainee_name,
            employer ? row.trainee_name : row.employer_name,
            RATING_REMINDER_DAYS_LEFT,
            employer
              ? `${web}/employer/jobs/${row.task_id}/complete`
              : `${web}/trainee/ratings?rate=${row.task_id}`,
          ),
        );
        sent += 1;
      }
    }
    return sent;
  }

  // Helpers

  /** The task's two people, if the user is one of them. */
  private async partiesFor(user: { id: string; role: Role }, taskId: string): Promise<Parties> {
    const [row] = (await this.dataSource.query(
      `${PARTIES} WHERE t.id = $1 AND (e.user_id = $2 OR p.user_id = $2)`,
      [taskId, user.id],
    )) as Parties[];
    if (!row) throw notFound();
    return row;
  }

  private directionOf(user: { id: string; role: Role }, parties: Parties): RatingDirection {
    if (user.role === Role.EMPLOYER && parties.employer_user_id === user.id) {
      return RatingDirection.EMPLOYER_TO_TRAINEE;
    }
    if (user.role === Role.TRAINEE && parties.trainee_user_id === user.id) {
      return RatingDirection.TRAINEE_TO_EMPLOYER;
    }
    throw notFound();
  }

  private assertWindow(parties: Parties) {
    if (parties.status !== TaskStatus.COMPLETED || !parties.completed_at) {
      throw conflict('You can rate once the task is completed.');
    }
    if (Date.now() > rateUntil(parties.completed_at).getTime()) {
      throw conflict('Ratings close 14 days after a task is completed.');
    }
  }

  private checkTags(direction: RatingDirection, tags: RatingTag[]): RatingTag[] {
    const allowed = RATING_TAGS[direction];
    if (tags.some((tag) => !allowed.includes(tag))) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_FAILED,
        'Choose tags from the list.',
      );
    }
    return tags;
  }

  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn('A rating email was not sent.');
    }
  }
}

interface RawRating {
  id: string;
  created_at: Date;
  task_id: string;
  direction: RatingDirection;
  rater_user_id: string | null;
  ratee_user_id: string;
  stars: number;
  comment: string | null;
  tags: RatingTag[];
  hidden: boolean;
}

function fromRaw(raw: RawRating): Rating {
  return Object.assign(new Rating(), {
    id: raw.id,
    createdAt: raw.created_at,
    taskId: raw.task_id,
    direction: raw.direction,
    raterUserId: raw.rater_user_id,
    rateeUserId: raw.ratee_user_id,
    stars: raw.stars,
    comment: raw.comment,
    tags: raw.tags,
    hidden: raw.hidden,
  });
}
