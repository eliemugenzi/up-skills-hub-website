import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ADMIN_REVIEWS_PAGE_SIZE,
  type AdminReview,
  type adminReviewsQuerySchema,
  type AdminReviewsResponse,
  AdminReviewsTab,
  ErrorCode,
  type RatingDirection,
  type RatingTag,
  type ReviewHideReason,
} from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { AuditService } from '../audit/audit.service';

type ListQuery = z.output<typeof adminReviewsQuerySchema>;

interface ReviewRow {
  id: string;
  direction: RatingDirection;
  stars: number;
  comment: string | null;
  tags: RatingTag[];
  created_at: Date;
  hidden: boolean;
  hidden_reason: ReviewHideReason | null;
  hidden_at: Date | null;
  task_id: string;
  title: string;
  employer_name: string;
  trainee_name: string;
}

const SELECT = `
  SELECT r.id, r.direction, r.stars, r.comment, r.tags, r.created_at, r.hidden, r.hidden_reason,
         r.hidden_at, t.id AS task_id, t.title, e.name AS employer_name, p.full_name AS trainee_name
  FROM ratings r JOIN tasks t ON t.id = r.task_id
  JOIN employer_profiles e ON e.id = t.employer_profile_id
  JOIN applications a ON a.task_id = t.id AND a.status = 'SELECTED'
  JOIN trainee_profiles p ON p.id = a.trainee_profile_id`;

/**
 * AD14 Reviews (FR-ADM-06, FR-HIR-05): admins hide a review with a reason,
 * or restore it. Stars and words are never changed; hidden reviews drop out
 * of profiles and averages at once.
 */
@Injectable()
export class AdminReviewsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async list(query: ListQuery): Promise<AdminReviewsResponse> {
    const [counts] = (await this.dataSource.query(
      `SELECT count(*)::int AS all, count(*) FILTER (WHERE NOT hidden)::int AS visible,
              count(*) FILTER (WHERE hidden)::int AS hidden
       FROM ratings`,
    )) as [{ all: number; visible: number; hidden: number }];
    const where =
      query.tab === AdminReviewsTab.HIDDEN
        ? 'r.hidden'
        : query.tab === AdminReviewsTab.VISIBLE
          ? 'NOT r.hidden'
          : 'true';
    const total =
      query.tab === AdminReviewsTab.HIDDEN
        ? counts.hidden
        : query.tab === AdminReviewsTab.VISIBLE
          ? counts.visible
          : counts.all;
    const page = Math.min(query.page, Math.max(1, Math.ceil(total / ADMIN_REVIEWS_PAGE_SIZE)));
    const rows = (await this.dataSource.query(
      `${SELECT} WHERE ${where} ORDER BY r.created_at DESC, r.id
       LIMIT ${ADMIN_REVIEWS_PAGE_SIZE} OFFSET ${(page - 1) * ADMIN_REVIEWS_PAGE_SIZE}`,
    )) as ReviewRow[];
    return {
      reviews: rows.map(toReview),
      counts: { ALL: counts.all, VISIBLE: counts.visible, HIDDEN: counts.hidden },
      total,
      page,
      pageSize: ADMIN_REVIEWS_PAGE_SIZE,
    };
  }

  async hide(adminId: string, id: string, reason: ReviewHideReason): Promise<AdminReview> {
    return this.change(adminId, id, 'review.hide', { reason }, () =>
      this.dataSource.query(
        `UPDATE ratings SET hidden = true, hidden_at = now(), hidden_by = $2, hidden_reason = $3,
                updated_at = now()
         WHERE id = $1`,
        [id, adminId, reason],
      ),
    );
  }

  async restore(adminId: string, id: string): Promise<AdminReview> {
    return this.change(adminId, id, 'review.restore', {}, () =>
      this.dataSource.query(
        `UPDATE ratings SET hidden = false, hidden_at = NULL, hidden_by = NULL,
                hidden_reason = NULL, updated_at = now()
         WHERE id = $1`,
        [id],
      ),
    );
  }

  private async change(
    adminId: string,
    id: string,
    action: string,
    metadata: Record<string, unknown>,
    run: () => Promise<unknown>,
  ): Promise<AdminReview> {
    if (!(await this.find(id))) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Review not found.');
    }
    await run();
    await this.audit.record({ actorId: adminId, action, entity: 'rating', entityId: id, metadata });
    return (await this.find(id))!;
  }

  private async find(id: string): Promise<AdminReview | null> {
    const [row] = (await this.dataSource.query(`${SELECT} WHERE r.id = $1`, [id])) as ReviewRow[];
    return row ? toReview(row) : null;
  }
}

function toReview(row: ReviewRow): AdminReview {
  const employerRated = row.direction === 'EMPLOYER_TO_TRAINEE';
  return {
    id: row.id,
    direction: row.direction,
    raterName: employerRated ? row.employer_name : row.trainee_name,
    rateeName: employerRated ? row.trainee_name : row.employer_name,
    task: { id: row.task_id, title: row.title },
    stars: row.stars,
    comment: row.comment,
    tags: row.tags,
    createdAt: row.created_at.toISOString(),
    hidden: row.hidden,
    hiddenReason: row.hidden_reason,
    hiddenAt: row.hidden_at?.toISOString() ?? null,
  };
}
