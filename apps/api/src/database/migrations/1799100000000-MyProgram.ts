import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Phase 4, PR 5a: T7 My program (FR-TRN-01).
 * - enrolments: start date (backfilled from when the account was created),
 *   a schedule line, and the topics covered and current (names from the
 *   program's "What you'll learn" list).
 * - enrolment_fee_payments: one recorded payment per enrolment and month.
 * - program_announcements: notices staff post for a program's trainees.
 * - marketplace_settings.training_fee_due_day: monthly fees are due by it.
 */
export class MyProgram1799100000000 implements MigrationInterface {
  name = 'MyProgram1799100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "enrolments" ADD "started_on" date`);
    await queryRunner.query(
      `UPDATE "enrolments" SET "started_on" = ("created_at" AT TIME ZONE 'Africa/Kigali')::date`,
    );
    await queryRunner.query(`ALTER TABLE "enrolments" ALTER COLUMN "started_on" SET NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "enrolments" ALTER COLUMN "started_on" SET DEFAULT ((now() AT TIME ZONE 'Africa/Kigali')::date)`,
    );
    await queryRunner.query(`ALTER TABLE "enrolments" ADD "schedule" varchar(120)`);
    await queryRunner.query(
      `ALTER TABLE "enrolments" ADD "topics_covered" text[] NOT NULL DEFAULT '{}'`,
    );
    await queryRunner.query(`ALTER TABLE "enrolments" ADD "current_topic" varchar(120)`);
    await queryRunner.query(`
      CREATE TABLE "enrolment_fee_payments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "enrolment_id" uuid NOT NULL,
        "month" date NOT NULL,
        "amount" integer NOT NULL,
        "method" "payment_method" NOT NULL,
        "reference" varchar(60),
        "paid_on" date NOT NULL,
        "recorded_by_id" uuid,
        CONSTRAINT "PK_enrolment_fee_payments" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_enrolment_fee_payments_month" UNIQUE ("enrolment_id", "month"),
        CONSTRAINT "CHK_enrolment_fee_payments_month" CHECK (extract(day FROM "month") = 1),
        CONSTRAINT "CHK_enrolment_fee_payments_amount" CHECK ("amount" > 0),
        CONSTRAINT "FK_enrolment_fee_payments_enrolment" FOREIGN KEY ("enrolment_id") REFERENCES "enrolments"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_enrolment_fee_payments_recorded_by" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(`
      CREATE TABLE "program_announcements" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "program_id" uuid NOT NULL,
        "title" varchar(120) NOT NULL,
        "body" varchar(1000) NOT NULL,
        "created_by" uuid,
        CONSTRAINT "PK_program_announcements" PRIMARY KEY ("id"),
        CONSTRAINT "FK_program_announcements_program" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_program_announcements_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_program_announcements_program" ON "program_announcements" ("program_id", "created_at")`,
    );
    await queryRunner.query(
      `ALTER TABLE "marketplace_settings" ADD "training_fee_due_day" smallint NOT NULL DEFAULT 5
       CONSTRAINT "CHK_marketplace_settings_due_day" CHECK ("training_fee_due_day" BETWEEN 1 AND 28)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "marketplace_settings" DROP COLUMN "training_fee_due_day"`,
    );
    await queryRunner.query(`DROP TABLE "program_announcements"`);
    await queryRunner.query(`DROP TABLE "enrolment_fee_payments"`);
    await queryRunner.query(`ALTER TABLE "enrolments" DROP COLUMN "current_topic"`);
    await queryRunner.query(`ALTER TABLE "enrolments" DROP COLUMN "topics_covered"`);
    await queryRunner.query(`ALTER TABLE "enrolments" DROP COLUMN "schedule"`);
    await queryRunner.query(`ALTER TABLE "enrolments" DROP COLUMN "started_on"`);
  }
}
