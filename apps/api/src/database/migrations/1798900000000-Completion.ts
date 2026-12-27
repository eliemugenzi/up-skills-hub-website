import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Phase 4, PR 3: completing tasks and rating (FR-HIR-04, FR-HIR-05).
 * - tasks.completed_at, and when each side was reminded to rate.
 * - direct_payments: the budget the employer paid the trainee off the
 *   platform, which the trainee confirms (one per task).
 * - ratings: one per direction per task, 1–5 stars, optional comment and
 *   tags; admins can hide one (never change its stars).
 * - a COMPLETED line for message threads.
 */
export class Completion1798900000000 implements MigrationInterface {
  name = 'Completion1798900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE "message_event" ADD VALUE IF NOT EXISTS 'COMPLETED'`);
    await queryRunner.query(`
      ALTER TABLE "tasks"
        ADD "completed_at" TIMESTAMP WITH TIME ZONE,
        ADD "employer_rating_reminded_at" TIMESTAMP WITH TIME ZONE,
        ADD "trainee_rating_reminded_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(
      `CREATE TYPE "direct_payment_method" AS ENUM ('MTN_MOMO', 'AIRTEL_MONEY', 'BANK_TRANSFER', 'CASH')`,
    );
    await queryRunner.query(`
      CREATE TABLE "direct_payments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "task_id" uuid NOT NULL,
        "amount_rwf" integer NOT NULL,
        "method" "direct_payment_method" NOT NULL,
        "paid_on" date NOT NULL,
        "reference" varchar(60),
        "recorded_by" uuid,
        "confirmed_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_direct_payments" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_direct_payments_task" UNIQUE ("task_id"),
        CONSTRAINT "CHK_direct_payments_amount" CHECK ("amount_rwf" > 0),
        CONSTRAINT "FK_direct_payments_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_direct_payments_recorded_by" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE TYPE "rating_direction" AS ENUM ('EMPLOYER_TO_TRAINEE', 'TRAINEE_TO_EMPLOYER')`,
    );
    await queryRunner.query(`
      CREATE TABLE "ratings" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "task_id" uuid NOT NULL,
        "direction" "rating_direction" NOT NULL,
        "rater_user_id" uuid,
        "ratee_user_id" uuid NOT NULL,
        "stars" smallint NOT NULL,
        "comment" varchar(500),
        "tags" text[] NOT NULL DEFAULT '{}',
        "hidden" boolean NOT NULL DEFAULT false,
        "hidden_at" TIMESTAMP WITH TIME ZONE,
        "hidden_by" uuid,
        CONSTRAINT "PK_ratings" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_ratings_task_direction" UNIQUE ("task_id", "direction"),
        CONSTRAINT "CHK_ratings_stars" CHECK ("stars" BETWEEN 1 AND 5),
        CONSTRAINT "FK_ratings_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ratings_rater" FOREIGN KEY ("rater_user_id") REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_ratings_ratee" FOREIGN KEY ("ratee_user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ratings_hidden_by" FOREIGN KEY ("hidden_by") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_ratings_ratee" ON "ratings" ("ratee_user_id") WHERE NOT "hidden"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "ratings"`);
    await queryRunner.query(`DROP TYPE "rating_direction"`);
    await queryRunner.query(`DROP TABLE "direct_payments"`);
    await queryRunner.query(`DROP TYPE "direct_payment_method"`);
    await queryRunner.query(`
      ALTER TABLE "tasks" DROP COLUMN "trainee_rating_reminded_at",
        DROP COLUMN "employer_rating_reminded_at", DROP COLUMN "completed_at"`);
    // Postgres can't drop an enum value; COMPLETED stays in message_event.
  }
}
