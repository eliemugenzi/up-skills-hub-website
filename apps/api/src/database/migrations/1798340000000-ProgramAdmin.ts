import { type MigrationInterface, type QueryRunner } from 'typeorm';
import { INITIAL_INTERNSHIP } from '../seed-data/site-content';

/**
 * AD5 Programs: options can be hidden (registrations keep pointing to them),
 * a program's slug is locked once published (already-published programs are
 * locked now), outline PDFs keep their name, size and upload date, and the
 * Internship page's texts move from the web app into site_sections.
 */
export class ProgramAdmin1798340000000 implements MigrationInterface {
  name = 'ProgramAdmin1798340000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "program_options" ADD "visible" boolean NOT NULL DEFAULT true`,
    );
    await queryRunner.query(`
      ALTER TABLE "programs"
        ADD "slug_locked_at" TIMESTAMP WITH TIME ZONE,
        ADD "outline_name" character varying(200),
        ADD "outline_size" integer,
        ADD "outline_uploaded_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(
      `UPDATE "programs" SET "slug_locked_at" = now() WHERE "is_published" = true`,
    );
    await queryRunner.query(
      `INSERT INTO "site_sections" ("key", "value") VALUES ('INTERNSHIP', $1)
       ON CONFLICT ("key") DO NOTHING`,
      [JSON.stringify(INITIAL_INTERNSHIP)],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "site_sections" WHERE "key" = 'INTERNSHIP'`);
    await queryRunner.query(`
      ALTER TABLE "programs"
        DROP COLUMN "outline_uploaded_at",
        DROP COLUMN "outline_size",
        DROP COLUMN "outline_name",
        DROP COLUMN "slug_locked_at"`);
    await queryRunner.query(`ALTER TABLE "program_options" DROP COLUMN "visible"`);
  }
}
