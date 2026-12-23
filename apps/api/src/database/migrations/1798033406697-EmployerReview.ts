import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * AD3 Employer approvals (FR-ADM-02): a REJECTED account status, and who
 * rejected a request, when and why (the reason is emailed to the applicant).
 */
export class EmployerReview1798033406697 implements MigrationInterface {
  name = 'EmployerReview1798033406697';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TYPE "public"."user_status" ADD VALUE IF NOT EXISTS 'REJECTED'
        `);
    await queryRunner.query(`
            ALTER TABLE "employer_profiles"
            ADD "rejected_by" uuid,
            ADD "rejected_at" TIMESTAMP WITH TIME ZONE,
            ADD "rejection_reason" text
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "employer_profiles"
            DROP COLUMN "rejection_reason",
            DROP COLUMN "rejected_at",
            DROP COLUMN "rejected_by"
        `);
    // Postgres cannot drop an enum value: rebuild the type without it.
    await queryRunner.query(`
            UPDATE "users" SET "status" = 'PENDING' WHERE "status" = 'REJECTED'
        `);
    await queryRunner.query(`
            ALTER TYPE "public"."user_status" RENAME TO "user_status_old"
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."user_status" AS ENUM('PENDING', 'ACTIVE', 'DEACTIVATED')
        `);
    await queryRunner.query(`
            ALTER TABLE "users" ALTER COLUMN "status" DROP DEFAULT
        `);
    await queryRunner.query(`
            ALTER TABLE "users"
            ALTER COLUMN "status" TYPE "public"."user_status" USING "status"::text::"public"."user_status"
        `);
    await queryRunner.query(`
            ALTER TABLE "users" ALTER COLUMN "status" SET DEFAULT 'ACTIVE'
        `);
    await queryRunner.query(`
            DROP TYPE "public"."user_status_old"
        `);
  }
}
