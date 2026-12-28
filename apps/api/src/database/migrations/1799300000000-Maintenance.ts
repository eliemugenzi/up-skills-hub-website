import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * S5 maintenance mode (Phase 4, PR 5b): one switch with a return time and
 * notes. Who changed it comes from the audit log: a foreign key to users
 * here would let TRUNCATE users CASCADE empty this one-row table.
 */
export class Maintenance1799300000000 implements MigrationInterface {
  name = 'Maintenance1799300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "marketplace_settings"
        ADD "maintenance_enabled" boolean NOT NULL DEFAULT false,
        ADD "maintenance_until" TIMESTAMP WITH TIME ZONE,
        ADD "maintenance_notes" text[] NOT NULL DEFAULT '{}'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "marketplace_settings"
        DROP COLUMN "maintenance_notes",
        DROP COLUMN "maintenance_until",
        DROP COLUMN "maintenance_enabled"`);
  }
}
