import { type MigrationInterface, type QueryRunner } from 'typeorm';
import { INITIAL_SITE_SECTIONS } from '../seed-data/site-content';

/**
 * AD9: the site's editable sections move from the web app's sample file into
 * the database, starting with exactly what the site showed, and the team on
 * About Us gets its table (empty: the About page shows the team once an admin
 * adds people).
 */
export class SiteContent1798160000000 implements MigrationInterface {
  name = 'SiteContent1798160000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "site_sections" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "key" character varying(20) NOT NULL,
        "value" jsonb NOT NULL,
        "updated_by_id" uuid,
        CONSTRAINT "PK_site_sections" PRIMARY KEY ("id"),
        CONSTRAINT "FK_site_sections_updated_by" FOREIGN KEY ("updated_by_id")
          REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_site_sections_key" ON "site_sections" ("key")`,
    );
    await queryRunner.query(`
      CREATE TABLE "team_members" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "name" character varying(120) NOT NULL,
        "role" character varying(120) NOT NULL,
        "linkedin_url" character varying(300),
        "photo_url" character varying(300),
        "visible" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL,
        "updated_by_id" uuid,
        CONSTRAINT "PK_team_members" PRIMARY KEY ("id"),
        CONSTRAINT "FK_team_members_updated_by" FOREIGN KEY ("updated_by_id")
          REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    for (const [key, value] of Object.entries(INITIAL_SITE_SECTIONS)) {
      await queryRunner.query(`INSERT INTO "site_sections" ("key", "value") VALUES ($1, $2)`, [
        key,
        JSON.stringify(value),
      ]);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "team_members"`);
    await queryRunner.query(`DROP TABLE "site_sections"`);
  }
}
