import { type MigrationInterface, type QueryRunner } from 'typeorm';

/** AD11: staff accounts get a name (trainees and employers keep theirs on their profiles). */
export class StaffName1798050000000 implements MigrationInterface {
  name = 'StaffName1798050000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD "name" character varying(120)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "name"`);
  }
}
