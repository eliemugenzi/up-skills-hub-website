import { MigrationInterface, QueryRunner } from 'typeorm';

/** AD4: an intern's current stage of the Academic Internship, set by an admin. */

export class EnrolmentStage1797958388906 implements MigrationInterface {
  name = 'EnrolmentStage1797958388906';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "enrolments"
            ADD "stage" smallint
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "enrolments" DROP COLUMN "stage"
        `);
  }
}
