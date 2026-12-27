import { Injectable } from '@nestjs/common';
import {
  ADMIN_PAYMENTS_PAGE_SIZE,
  type AdminPayment,
  type AdminPaymentListResponse,
  type adminPaymentListQuerySchema,
  type FeePaymentMethod,
  type PaymentFailure,
  PaymentStatus,
  type RefundReason,
  type refundPaymentSchema,
  type TaskStatus,
} from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';
import { type z } from 'zod';
import { csvCell } from '../registrations/registrations-csv';
import { isRefundable, maskPhone, METHOD_LABEL, PaymentsService } from './payments.service';

type ListQuery = z.output<typeof adminPaymentListQuerySchema>;

interface PaymentRow {
  id: string;
  reference: string;
  amount_rwf: number;
  method: FeePaymentMethod;
  phone: string | null;
  status: PaymentStatus;
  failure: PaymentFailure | null;
  provider: string;
  created_at: Date;
  expires_at: Date | null;
  paid_at: Date | null;
  refunded_at: Date | null;
  refund_reason: RefundReason | null;
  refund_note: string | null;
  employer_id: string;
  employer_name: string;
  task_id: string;
  task_reference: string;
  task_title: string;
  task_status: TaskStatus;
}

/** Kigali dates bound the period: from 00:00 on `from` to 24:00 on `to`. */
const KIGALI = `AT TIME ZONE 'Africa/Kigali'`;

/**
 * AD6 Payments (FR-ADM-05): every posting-fee payment with its status and
 * reference, period totals, CSV export and refunds (audited).
 */
@Injectable()
export class AdminPaymentsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly payments: PaymentsService,
  ) {}

  async list(query: ListQuery): Promise<AdminPaymentListResponse> {
    // Prompts past their time count as failed everywhere, so settle them first.
    await this.dataSource.query(
      `UPDATE payments SET status = 'FAILED', failure = 'TIMED_OUT', updated_at = now()
       WHERE status = 'PENDING' AND expires_at < now()`,
    );
    const { where, params } = this.filters(query, true);
    const [{ count }] = (await this.dataSource.query(
      `SELECT count(*)::int AS count FROM payments p
       JOIN tasks t ON t.id = p.task_id JOIN employer_profiles e ON e.id = t.employer_profile_id
       WHERE ${where}`,
      params,
    )) as [{ count: number }];
    const page = Math.min(query.page, Math.max(1, Math.ceil(count / ADMIN_PAYMENTS_PAGE_SIZE)));
    const rows = await this.rows(
      where,
      params,
      ADMIN_PAYMENTS_PAGE_SIZE,
      (page - 1) * ADMIN_PAYMENTS_PAGE_SIZE,
    );

    // Totals cover the period (and method), whatever the status filter.
    const period = this.filters(query, false);
    const [totals] = (await this.dataSource.query(
      `SELECT
         coalesce(sum(amount_rwf) FILTER (WHERE p.status = 'PAID'), 0)::int AS "collectedRwf",
         coalesce(sum(amount_rwf) FILTER (WHERE p.status = 'PENDING'), 0)::int AS "pendingRwf",
         count(*) FILTER (WHERE p.status = 'FAILED')::int AS "failedCount",
         count(*) FILTER (WHERE p.status = 'REFUNDED')::int AS "refundedCount"
       FROM payments p JOIN tasks t ON t.id = p.task_id
       JOIN employer_profiles e ON e.id = t.employer_profile_id
       WHERE ${period.where}`,
      period.params,
    )) as [AdminPaymentListResponse['totals']];
    return {
      payments: rows.map(toAdminPayment),
      total: count,
      page,
      pageSize: ADMIN_PAYMENTS_PAGE_SIZE,
      totals,
    };
  }

  /** The filtered payments as CSV (Export CSV), newest first, at most 10,000 rows. */
  async csv(query: ListQuery): Promise<string> {
    const { where, params } = this.filters(query, true);
    const rows = await this.rows(where, params, 10_000, 0);
    const header = [
      'Date',
      'Employer',
      'Task',
      'Task ID',
      'Amount (RWF)',
      'Method',
      'Reference',
      'Status',
      'Simulated',
    ];
    const lines = rows.map((row) =>
      [
        new Intl.DateTimeFormat('en-GB', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Africa/Kigali',
        }).format(row.created_at),
        row.employer_name,
        row.task_title,
        row.task_reference,
        String(row.amount_rwf),
        METHOD_LABEL[row.method],
        row.reference,
        row.status,
        row.provider === 'SIMULATED' ? 'Yes' : 'No',
      ]
        .map(csvCell)
        .join(','),
    );
    // UTF-8 with a BOM and CRLF, so Excel opens it cleanly.
    return `\uFEFF${[header.join(','), ...lines].join('\r\n')}\r\n`;
  }

  async refund(
    actorId: string,
    paymentId: string,
    input: z.output<typeof refundPaymentSchema>,
  ): Promise<AdminPayment> {
    await this.dataSource.transaction((manager) =>
      this.payments.refund(manager, paymentId, actorId, input.reason, input.note),
    );
    const [row] = await this.rows('p.id = $1', [paymentId], 1, 0);
    return toAdminPayment(row!);
  }

  private filters(query: ListQuery, withStatus: boolean) {
    const where: string[] = ['true'];
    const params: unknown[] = [];
    const param = (value: unknown) => {
      params.push(value);
      return `$${params.length}`;
    };
    if (withStatus && query.status) where.push(`p.status = ${param(query.status)}`);
    if (query.method) where.push(`p.method = ${param(query.method)}`);
    if (query.from) where.push(`(p.created_at ${KIGALI})::date >= ${param(query.from)}::date`);
    if (query.to) where.push(`(p.created_at ${KIGALI})::date <= ${param(query.to)}::date`);
    return { where: where.join(' AND '), params };
  }

  private rows(where: string, params: unknown[], limit: number, offset: number) {
    return this.dataSource.query(
      `SELECT p.id, p.reference, p.amount_rwf, p.method, p.phone, p.status, p.failure, p.provider,
              p.created_at, p.expires_at, p.paid_at, p.refunded_at, p.refund_reason, p.refund_note,
              e.id AS employer_id, e.name AS employer_name,
              t.id AS task_id, t.reference AS task_reference, t.title AS task_title,
              t.status AS task_status
       FROM payments p JOIN tasks t ON t.id = p.task_id
       JOIN employer_profiles e ON e.id = t.employer_profile_id
       WHERE ${where}
       ORDER BY p.created_at DESC, p.id
       LIMIT ${limit} OFFSET ${offset}`,
      params,
    ) as Promise<PaymentRow[]>;
  }
}

function toAdminPayment(row: PaymentRow): AdminPayment {
  return {
    id: row.id,
    reference: row.reference,
    amountRwf: row.amount_rwf,
    method: row.method,
    phone: maskPhone(row.phone),
    status: row.status,
    failure: row.failure,
    simulated: row.provider === 'SIMULATED',
    createdAt: row.created_at.toISOString(),
    expiresAt:
      row.status === PaymentStatus.PENDING ? (row.expires_at?.toISOString() ?? null) : null,
    paidAt: row.paid_at?.toISOString() ?? null,
    refundedAt: row.refunded_at?.toISOString() ?? null,
    employer: { id: row.employer_id, name: row.employer_name },
    task: {
      id: row.task_id,
      reference: row.task_reference,
      title: row.task_title,
      status: row.task_status,
    },
    refundReason: row.refund_reason,
    refundNote: row.refund_note,
    refundable: row.status === PaymentStatus.PAID && isRefundable(row.task_status),
  };
}
