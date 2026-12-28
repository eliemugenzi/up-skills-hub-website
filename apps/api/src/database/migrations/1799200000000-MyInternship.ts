import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Phase 4, PR 5b: I2 My internship (FR-INT-01).
 * - team_members.email: staff only, for "Message mentor".
 * - internships: one row per internship enrolment (level, length, agreement,
 *   mentor, next meeting, project).
 * - internship_deliverables: milestones staff set, with the intern's latest
 *   submission and the staff review.
 */
export class MyInternship1799200000000 implements MigrationInterface {
  name = 'MyInternship1799200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "team_members" ADD "email" varchar(254)`);
    await queryRunner.query(
      `CREATE TYPE "deliverable_status" AS ENUM ('PENDING', 'SUBMITTED', 'APPROVED', 'CHANGES_REQUESTED')`,
    );
    await queryRunner.query(`
      CREATE TABLE "internships" (
        "enrolment_id" uuid NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "level_id" uuid,
        "duration_months" smallint,
        "agreement_signed_on" date,
        "mentor_id" uuid,
        "next_meeting" varchar(80),
        "project_title" varchar(120),
        "project_description" varchar(1000),
        CONSTRAINT "PK_internships" PRIMARY KEY ("enrolment_id"),
        CONSTRAINT "CHK_internships_duration" CHECK ("duration_months" BETWEEN 1 AND 24),
        CONSTRAINT "FK_internships_enrolment" FOREIGN KEY ("enrolment_id") REFERENCES "enrolments"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_internships_level" FOREIGN KEY ("level_id") REFERENCES "internship_levels"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_internships_mentor" FOREIGN KEY ("mentor_id") REFERENCES "team_members"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(`
      CREATE TABLE "internship_deliverables" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "enrolment_id" uuid NOT NULL,
        "title" varchar(120) NOT NULL,
        "due_on" date,
        "sort_order" integer NOT NULL,
        "status" "deliverable_status" NOT NULL DEFAULT 'PENDING',
        "file_key" varchar(300),
        "file_name" varchar(200),
        "file_size" integer,
        "file_type" varchar(120),
        "note" varchar(500),
        "submitted_at" TIMESTAMP WITH TIME ZONE,
        "review_comment" varchar(500),
        "reviewed_at" TIMESTAMP WITH TIME ZONE,
        "reviewed_by" uuid,
        CONSTRAINT "PK_internship_deliverables" PRIMARY KEY ("id"),
        CONSTRAINT "FK_internship_deliverables_enrolment" FOREIGN KEY ("enrolment_id") REFERENCES "enrolments"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_internship_deliverables_reviewer" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_internship_deliverables_enrolment" ON "internship_deliverables" ("enrolment_id", "sort_order")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "internship_deliverables"`);
    await queryRunner.query(`DROP TABLE "internships"`);
    await queryRunner.query(`DROP TYPE "deliverable_status"`);
    await queryRunner.query(`ALTER TABLE "team_members" DROP COLUMN "email"`);
  }
}
