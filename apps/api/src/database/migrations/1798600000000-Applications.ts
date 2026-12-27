import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Phase 3, PR 4: applications (FR-JOB-04: one per trainee per task) and
 * employer invitations from M2 Hire Now (FR-PRF-03). Also indexes Browse
 * Jobs' main filter: open tasks by deadline.
 */
export class Applications1798600000000 implements MigrationInterface {
  name = 'Applications1798600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "application_status" AS ENUM ('PENDING', 'SHORTLISTED', 'SELECTED', 'NOT_SELECTED', 'DECLINED', 'WITHDRAWN')`,
    );
    await queryRunner.query(`
      CREATE TABLE "applications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "task_id" uuid NOT NULL,
        "trainee_profile_id" uuid NOT NULL,
        "status" "application_status" NOT NULL DEFAULT 'PENDING',
        "cover_message" varchar(1000) NOT NULL,
        "proposed_price_rwf" integer,
        "delivery_days" integer,
        "applied_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "withdrawn_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_applications" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_applications_task_trainee" UNIQUE ("task_id", "trainee_profile_id"),
        CONSTRAINT "CHK_applications_price" CHECK ("proposed_price_rwf" IS NULL OR "proposed_price_rwf" > 0),
        CONSTRAINT "CHK_applications_days" CHECK ("delivery_days" IS NULL OR "delivery_days" BETWEEN 1 AND 365),
        CONSTRAINT "FK_applications_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_applications_trainee" FOREIGN KEY ("trainee_profile_id")
          REFERENCES "trainee_profiles"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_applications_trainee" ON "applications" ("trainee_profile_id")`,
    );
    await queryRunner.query(`
      CREATE TABLE "task_invites" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "task_id" uuid NOT NULL,
        "trainee_profile_id" uuid NOT NULL,
        CONSTRAINT "PK_task_invites" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_task_invites_task_trainee" UNIQUE ("task_id", "trainee_profile_id"),
        CONSTRAINT "FK_task_invites_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_task_invites_trainee" FOREIGN KEY ("trainee_profile_id")
          REFERENCES "trainee_profiles"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_tasks_open_deadline" ON "tasks" ("deadline_on") WHERE "status" = 'OPEN'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_tasks_open_deadline"`);
    await queryRunner.query(`DROP TABLE "task_invites"`);
    await queryRunner.query(`DROP TABLE "applications"`);
    await queryRunner.query(`DROP TYPE "application_status"`);
  }
}
