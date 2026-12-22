import { MigrationInterface, QueryRunner } from 'typeorm';

/** FR-ADM-01 badges: the date a trainee completed a program. */

export class EnrolmentCompletedOn1797955388024 implements MigrationInterface {
  name = 'EnrolmentCompletedOn1797955388024';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "enrolments"
            ADD "completed_on" date
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "enrolments" DROP COLUMN "completed_on"
        `);
  }
}
