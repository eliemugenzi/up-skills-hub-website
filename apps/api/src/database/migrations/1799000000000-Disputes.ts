import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Phase 4, PR 4: disputes (FR-HIR-07) and review moderation (FR-ADM-06).
 * - disputes: one per opening; at most one OPEN per task. `task_status_before`
 *   lets a withdrawn dispute return the task to where it was.
 * - ratings.hidden_reason: why an admin hid a review.
 * - message lines for a dispute being opened and resolved.
 */
export class Disputes1799000000000 implements MigrationInterface {
  name = 'Disputes1799000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE "message_event" ADD VALUE IF NOT EXISTS 'DISPUTE_OPENED'`);
    await queryRunner.query(
      `ALTER TYPE "message_event" ADD VALUE IF NOT EXISTS 'DISPUTE_RESOLVED'`,
    );
    await queryRunner.query(
      `CREATE TYPE "dispute_reason" AS ENUM ('WORK_NOT_DELIVERED', 'PAYMENT_NOT_RECEIVED', 'QUALITY', 'OTHER')`,
    );
    await queryRunner.query(`CREATE TYPE "dispute_status" AS ENUM ('OPEN', 'RESOLVED')`);
    await queryRunner.query(
      `CREATE TYPE "dispute_outcome" AS ENUM ('EMPLOYER', 'TRAINEE', 'SHARED', 'WITHDRAWN')`,
    );
    await queryRunner.query(`CREATE TYPE "dispute_party" AS ENUM ('EMPLOYER', 'TRAINEE')`);
    await queryRunner.query(`CREATE SEQUENCE "dispute_reference_seq"`);
    await queryRunner.query(`
      CREATE TABLE "disputes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "reference" varchar(20) NOT NULL,
        "task_id" uuid NOT NULL,
        "opened_by_user_id" uuid,
        "opened_by_party" "dispute_party" NOT NULL,
        "reason" "dispute_reason" NOT NULL,
        "description" varchar(1000) NOT NULL,
        "task_status_before" "task_status" NOT NULL,
        "status" "dispute_status" NOT NULL DEFAULT 'OPEN',
        "outcome" "dispute_outcome",
        "resolution_note" varchar(1000),
        "ratings_hidden" boolean NOT NULL DEFAULT false,
        "resolved_at" TIMESTAMP WITH TIME ZONE,
        "resolved_by" uuid,
        CONSTRAINT "PK_disputes" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_disputes_reference" UNIQUE ("reference"),
        CONSTRAINT "FK_disputes_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_disputes_opened_by" FOREIGN KEY ("opened_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_disputes_resolved_by" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_disputes_open_task" ON "disputes" ("task_id") WHERE "status" = 'OPEN'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_disputes_status" ON "disputes" ("status", "created_at")`,
    );
    await queryRunner.query(
      `CREATE TYPE "review_hide_reason" AS ENUM ('RESOLVED_DISPUTE', 'ABUSIVE', 'CONTACT_INFO')`,
    );
    await queryRunner.query(`ALTER TABLE "ratings" ADD "hidden_reason" "review_hide_reason"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "ratings" DROP COLUMN "hidden_reason"`);
    await queryRunner.query(`DROP TYPE "review_hide_reason"`);
    await queryRunner.query(`DROP TABLE "disputes"`);
    await queryRunner.query(`DROP SEQUENCE "dispute_reference_seq"`);
    await queryRunner.query(`DROP TYPE "dispute_party"`);
    await queryRunner.query(`DROP TYPE "dispute_outcome"`);
    await queryRunner.query(`DROP TYPE "dispute_status"`);
    await queryRunner.query(`DROP TYPE "dispute_reason"`);
    // Postgres can't drop enum values; the two message_event values stay.
  }
}
