import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Phase 4, PR 1: hiring (FR-HIR-01, FR-HIR-04). The task keeps the terms
 * agreed at hire (budget, due date) and when the work was marked done; an
 * application records when the employer decided on it. At most one
 * application per task can be SELECTED.
 */
export class Hiring1798700000000 implements MigrationInterface {
  name = 'Hiring1798700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "tasks"
        ADD "agreed_budget_rwf" integer,
        ADD "hired_at" TIMESTAMP WITH TIME ZONE,
        ADD "due_on" date,
        ADD "done_marked_at" TIMESTAMP WITH TIME ZONE,
        ADD "done_marked_by" uuid,
        ADD CONSTRAINT "CHK_tasks_agreed_budget" CHECK ("agreed_budget_rwf" IS NULL OR "agreed_budget_rwf" > 0),
        ADD CONSTRAINT "FK_tasks_done_marked_by" FOREIGN KEY ("done_marked_by")
          REFERENCES "users"("id") ON DELETE SET NULL`);
    await queryRunner.query(`ALTER TABLE "applications" ADD "decided_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_applications_one_selected" ON "applications" ("task_id") WHERE "status" = 'SELECTED'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_applications_one_selected"`);
    await queryRunner.query(`ALTER TABLE "applications" DROP COLUMN "decided_at"`);
    await queryRunner.query(`
      ALTER TABLE "tasks"
        DROP CONSTRAINT "FK_tasks_done_marked_by",
        DROP CONSTRAINT "CHK_tasks_agreed_budget",
        DROP COLUMN "done_marked_by",
        DROP COLUMN "done_marked_at",
        DROP COLUMN "due_on",
        DROP COLUMN "hired_at",
        DROP COLUMN "agreed_budget_rwf"`);
  }
}
