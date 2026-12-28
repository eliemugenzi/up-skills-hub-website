import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * SRD 5.2 and FR-ADM-14: trainers and trainer assignment.
 *
 * - user_role gains TRAINER: staff who sign in like admins and see only the
 *   people assigned to them (FR-TRA-09).
 * - trainer_subjects: what each trainer teaches, a program (or one language
 *   of a program whose levels have codes, e.g. EN) or an internship area.
 * - trainer_assignments: one trainer per enrolment; no row, or a row with no
 *   trainer, means Unassigned (FR-TRA-01, FR-TRA-04).
 * - trainer_assignment_history: every assignment and change (FR-TRA-07).
 * - internships.mentor_id goes: the intern's mentor is now their trainer.
 */
export class Trainers1799500000000 implements MigrationInterface {
  name = 'Trainers1799500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Allowed inside a transaction (PostgreSQL 12+) as long as it isn't used in it.
    await queryRunner.query(`ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'TRAINER'`);

    await queryRunner.query(`
      CREATE TABLE "trainer_subjects" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "trainer_id" uuid NOT NULL,
        "program_id" uuid,
        "level_code" character varying(4),
        "internship_track" "internship_track",
        CONSTRAINT "PK_trainer_subjects" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_trainer_subjects_one" CHECK (("program_id" IS NULL) <> ("internship_track" IS NULL)),
        CONSTRAINT "FK_trainer_subjects_trainer" FOREIGN KEY ("trainer_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_trainer_subjects_program" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_trainer_subjects" ON "trainer_subjects"
        ("trainer_id", "program_id", "level_code", "internship_track") NULLS NOT DISTINCT`);
    await queryRunner.query(
      `CREATE INDEX "IDX_trainer_subjects_program" ON "trainer_subjects" ("program_id")`,
    );

    await queryRunner.query(
      `CREATE TYPE "trainer_assignment_source" AS ENUM ('SUGGESTED', 'MANUAL', 'BULK', 'AUTO')`,
    );
    await queryRunner.query(`
      CREATE TABLE "trainer_assignments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "enrolment_id" uuid NOT NULL,
        "trainer_id" uuid,
        "assigned_by" uuid,
        "assigned_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "source" "trainer_assignment_source",
        CONSTRAINT "PK_trainer_assignments" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_trainer_assignments_enrolment" UNIQUE ("enrolment_id"),
        CONSTRAINT "FK_trainer_assignments_enrolment" FOREIGN KEY ("enrolment_id") REFERENCES "enrolments"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_trainer_assignments_trainer" FOREIGN KEY ("trainer_id") REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_trainer_assignments_by" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_trainer_assignments_trainer" ON "trainer_assignments" ("trainer_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "trainer_assignment_history" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "assignment_id" uuid NOT NULL,
        "from_trainer_id" uuid,
        "to_trainer_id" uuid,
        "changed_by" uuid,
        "reason" character varying(300),
        "source" "trainer_assignment_source",
        "moved_pending_requests" boolean NOT NULL DEFAULT false,
        "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_trainer_assignment_history" PRIMARY KEY ("id"),
        CONSTRAINT "FK_trainer_history_assignment" FOREIGN KEY ("assignment_id") REFERENCES "trainer_assignments"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_trainer_history_from" FOREIGN KEY ("from_trainer_id") REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_trainer_history_to" FOREIGN KEY ("to_trainer_id") REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_trainer_history_by" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_trainer_history_assignment" ON "trainer_assignment_history" ("assignment_id")`,
    );

    // The mentor is now the trainer of the intern's area (SRD 5.2).
    await queryRunner.query(`ALTER TABLE "internships" DROP CONSTRAINT "FK_internships_mentor"`);
    await queryRunner.query(`ALTER TABLE "internships" DROP COLUMN "mentor_id"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "internships" ADD "mentor_id" uuid`);
    await queryRunner.query(
      `ALTER TABLE "internships" ADD CONSTRAINT "FK_internships_mentor" FOREIGN KEY ("mentor_id") REFERENCES "team_members"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(`DROP TABLE "trainer_assignment_history"`);
    await queryRunner.query(`DROP TABLE "trainer_assignments"`);
    await queryRunner.query(`DROP TYPE "trainer_assignment_source"`);
    await queryRunner.query(`DROP TABLE "trainer_subjects"`);
    // PostgreSQL cannot drop an enum value: trainer accounts become deactivated admins.
    await queryRunner.query(
      `UPDATE "users" SET "role" = 'ADMIN', "status" = 'DEACTIVATED' WHERE "role" = 'TRAINER'`,
    );
  }
}
