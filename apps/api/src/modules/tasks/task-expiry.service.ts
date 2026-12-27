import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { type Env } from '../../config/env';
import { MailerService } from '../mailer/mailer.service';
import { taskExpiredEmail } from '../mailer/templates';
import { KIGALI_TODAY } from './jobs.service';

/**
 * FR-JOB-05: an open task whose deadline has passed with no one selected
 * becomes EXPIRED (OPEN → EXPIRED in task-status.ts) and its employer is
 * told. Runs just after midnight in Kigali; Browse Jobs already hides
 * overdue tasks before this runs.
 */
@Injectable()
export class TaskExpiryService {
  private readonly logger = new Logger(TaskExpiryService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Cron('5 0 * * *', { name: 'expire-tasks', timeZone: 'Africa/Kigali' })
  async run(): Promise<void> {
    const expired = await this.expireOverdue();
    if (expired) this.logger.log(`Expired ${expired} task(s) past their deadline.`);
  }

  /** Marks overdue open tasks EXPIRED and emails their employers; returns how many. */
  async expireOverdue(): Promise<number> {
    const [rows] = (await this.dataSource.query(
      `UPDATE tasks t SET status = 'EXPIRED', updated_at = now()
       FROM employer_profiles e JOIN users u ON u.id = e.user_id
       WHERE e.id = t.employer_profile_id AND t.status = 'OPEN' AND t.deadline_on < ${KIGALI_TODAY}
       RETURNING t.id, t.title, e.contact_person, u.email,
         (SELECT count(*)::int FROM applications a
          WHERE a.task_id = t.id AND a.status <> 'WITHDRAWN') AS applicants`,
    )) as [
      { id: string; title: string; contact_person: string; email: string; applicants: number }[],
      number,
    ];
    const dashboard = `${this.config.get('WEB_ORIGIN', { infer: true })}/employer/jobs`;
    for (const row of rows) {
      try {
        await this.mailer.send(
          row.email,
          taskExpiredEmail(
            { title: row.title, applicants: row.applicants },
            row.contact_person,
            dashboard,
          ),
        );
      } catch {
        this.logger.warn(`The expiry email for task ${row.id} was not sent.`);
      }
    }
    return rows.length;
  }
}
