import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Phase 3, PR 3: posting and paying. The marketplace fee settings (AD11,
 * one row seeded with the SRD defaults), the company profile fields (E7),
 * tasks with their skills and attachments (M5), and posting-fee payments
 * with the provider events that confirmed them (M6, AD6). Payments are
 * simulated (no provider), but stored exactly as real ones would be.
 */
export class PostAndPay1798520000000 implements MigrationInterface {
  name = 'PostAndPay1798520000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "marketplace_settings" (
        "id" smallint NOT NULL DEFAULT 1,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "fee_percent" numeric(4,1) NOT NULL,
        "minimum_fee_rwf" integer NOT NULL,
        "minimum_budget_rwf" integer NOT NULL,
        CONSTRAINT "PK_marketplace_settings" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_marketplace_settings_single" CHECK ("id" = 1)
      )`);
    await queryRunner.query(
      `INSERT INTO "marketplace_settings" ("fee_percent", "minimum_fee_rwf", "minimum_budget_rwf")
       VALUES (1, 500, 10000)`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."industry" AS ENUM('INFORMATION_TECHNOLOGY', 'FINANCIAL_SERVICES',
        'RETAIL_ECOMMERCE', 'HOSPITALITY_TOURISM', 'AGRICULTURE', 'EDUCATION', 'CREATIVE_MEDIA',
        'LOGISTICS', 'HEALTHCARE', 'NGO_PUBLIC', 'OTHER')`,
    );
    await queryRunner.query(`
      ALTER TABLE "employer_profiles"
        ADD "logo_url" character varying(80),
        ADD "industry" "public"."industry",
        ADD "district" character varying(20)`);

    await queryRunner.query(
      `CREATE TYPE "public"."task_status" AS ENUM('PENDING_PAYMENT', 'PENDING_APPROVAL', 'OPEN',
        'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'DISPUTED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."task_reject_reason" AS ENUM('UNCLEAR_DESCRIPTION', 'BUDGET_TOO_LOW',
        'NOT_ALLOWED', 'OTHER')`,
    );
    await queryRunner.query(`CREATE SEQUENCE "task_reference_seq"`);
    await queryRunner.query(`
      CREATE TABLE "tasks" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "reference" character varying(20) NOT NULL,
        "employer_profile_id" uuid NOT NULL,
        "title" character varying(100) NOT NULL,
        "description" text NOT NULL,
        "budget_rwf" integer NOT NULL,
        "fee_rwf" integer NOT NULL,
        "deadline_days" integer,
        "deadline_on" date,
        "status" "public"."task_status" NOT NULL DEFAULT 'PENDING_PAYMENT',
        "attachments" jsonb NOT NULL DEFAULT '[]',
        "submitted_at" TIMESTAMP WITH TIME ZONE,
        "approved_at" TIMESTAMP WITH TIME ZONE,
        "reviewed_at" TIMESTAMP WITH TIME ZONE,
        "reviewed_by" uuid,
        "reject_reason" "public"."task_reject_reason",
        "reject_message" text,
        CONSTRAINT "PK_tasks" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_tasks_reference" UNIQUE ("reference"),
        CONSTRAINT "CHK_tasks_money" CHECK ("budget_rwf" > 0 AND "fee_rwf" >= 0),
        CONSTRAINT "CHK_tasks_deadline" CHECK ("deadline_days" IS NOT NULL OR "deadline_on" IS NOT NULL),
        CONSTRAINT "FK_tasks_employer" FOREIGN KEY ("employer_profile_id")
          REFERENCES "employer_profiles"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_tasks_reviewed_by" FOREIGN KEY ("reviewed_by")
          REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_tasks_employer" ON "tasks" ("employer_profile_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_tasks_status" ON "tasks" ("status")`);
    await queryRunner.query(`
      CREATE TABLE "task_skills" (
        "task_id" uuid NOT NULL,
        "skill_id" uuid NOT NULL,
        CONSTRAINT "PK_task_skills" PRIMARY KEY ("task_id", "skill_id"),
        CONSTRAINT "FK_task_skills_task" FOREIGN KEY ("task_id")
          REFERENCES "tasks"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_task_skills_skill" FOREIGN KEY ("skill_id")
          REFERENCES "skills"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_task_skills_skill" ON "task_skills" ("skill_id")`);

    await queryRunner.query(
      `CREATE TYPE "public"."payment_status" AS ENUM('PENDING', 'PAID', 'FAILED', 'REFUNDED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."fee_payment_method" AS ENUM('MTN_MOMO', 'AIRTEL_MONEY', 'CARD')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."payment_failure" AS ENUM('DECLINED', 'TIMED_OUT', 'CANCELLED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."refund_reason" AS ENUM('TASK_REJECTED', 'DUPLICATE', 'OTHER')`,
    );
    await queryRunner.query(`CREATE SEQUENCE "payment_reference_seq"`);
    await queryRunner.query(`
      CREATE TABLE "payments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "reference" character varying(20) NOT NULL,
        "task_id" uuid NOT NULL,
        "amount_rwf" integer NOT NULL,
        "method" "public"."fee_payment_method" NOT NULL,
        "phone" character varying(13),
        "status" "public"."payment_status" NOT NULL DEFAULT 'PENDING',
        "failure" "public"."payment_failure",
        "provider" character varying(20) NOT NULL,
        "provider_ref" character varying(64) NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE,
        "paid_at" TIMESTAMP WITH TIME ZONE,
        "refunded_at" TIMESTAMP WITH TIME ZONE,
        "refund_reason" "public"."refund_reason",
        "refund_note" character varying(500),
        "refunded_by" uuid,
        CONSTRAINT "PK_payments" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_payments_reference" UNIQUE ("reference"),
        CONSTRAINT "UQ_payments_provider_ref" UNIQUE ("provider", "provider_ref"),
        CONSTRAINT "CHK_payments_amount" CHECK ("amount_rwf" >= 0),
        CONSTRAINT "FK_payments_task" FOREIGN KEY ("task_id")
          REFERENCES "tasks"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_payments_refunded_by" FOREIGN KEY ("refunded_by")
          REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_payments_task" ON "payments" ("task_id")`);
    await queryRunner.query(
      `CREATE INDEX "IDX_payments_created" ON "payments" ("created_at" DESC)`,
    );
    // At most one live attempt per task: a pending prompt or a payment that counts.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_payments_task_live" ON "payments" ("task_id")
       WHERE "status" IN ('PENDING', 'PAID')`,
    );

    // Webhook events already applied, so a repeated delivery changes nothing.
    await queryRunner.query(`
      CREATE TABLE "payment_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "received_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "provider" character varying(20) NOT NULL,
        "event_id" character varying(64) NOT NULL,
        "payment_id" uuid,
        "type" character varying(40) NOT NULL,
        CONSTRAINT "PK_payment_events" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_payment_events_event" UNIQUE ("provider", "event_id"),
        CONSTRAINT "FK_payment_events_payment" FOREIGN KEY ("payment_id")
          REFERENCES "payments"("id") ON DELETE SET NULL
      )`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "payment_events"`);
    await queryRunner.query(`DROP TABLE "payments"`);
    await queryRunner.query(`DROP SEQUENCE "payment_reference_seq"`);
    await queryRunner.query(`DROP TYPE "public"."refund_reason"`);
    await queryRunner.query(`DROP TYPE "public"."payment_failure"`);
    await queryRunner.query(`DROP TYPE "public"."fee_payment_method"`);
    await queryRunner.query(`DROP TYPE "public"."payment_status"`);
    await queryRunner.query(`DROP TABLE "task_skills"`);
    await queryRunner.query(`DROP TABLE "tasks"`);
    await queryRunner.query(`DROP SEQUENCE "task_reference_seq"`);
    await queryRunner.query(`DROP TYPE "public"."task_reject_reason"`);
    await queryRunner.query(`DROP TYPE "public"."task_status"`);
    await queryRunner.query(`
      ALTER TABLE "employer_profiles"
        DROP COLUMN "district", DROP COLUMN "industry", DROP COLUMN "logo_url"`);
    await queryRunner.query(`DROP TYPE "public"."industry"`);
    await queryRunner.query(`DROP TABLE "marketplace_settings"`);
  }
}
