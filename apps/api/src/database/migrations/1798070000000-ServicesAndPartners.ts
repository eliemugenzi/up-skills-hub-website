import { type MigrationInterface, type QueryRunner } from 'typeorm';
import { INITIAL_PARTNERS } from '../seed-data/partners';
import { INITIAL_SERVICES } from '../seed-data/services';

/**
 * AD13: services and partners move from the web app's sample files into the
 * database, starting with exactly what the site showed, so nothing changes
 * for visitors. From now on admins edit them; this runs once.
 */
export class ServicesAndPartners1798070000000 implements MigrationInterface {
  name = 'ServicesAndPartners1798070000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "services" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "slug" character varying(80) NOT NULL,
        "name" character varying(80) NOT NULL,
        "icon" character varying(40) NOT NULL,
        "summary" character varying(200) NOT NULL,
        "description" text NOT NULL,
        "benefits" jsonb NOT NULL DEFAULT '[]',
        "image_url" character varying(300),
        "visible" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL,
        CONSTRAINT "PK_services" PRIMARY KEY ("id")
      )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_services_slug" ON "services" ("slug")`);
    await queryRunner.query(`
      CREATE TABLE "partners" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "name" character varying(120) NOT NULL,
        "logo_url" character varying(300) NOT NULL,
        "website_url" character varying(300),
        "visible" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL,
        CONSTRAINT "PK_partners" PRIMARY KEY ("id")
      )`);

    for (const service of INITIAL_SERVICES) {
      await queryRunner.query(
        `INSERT INTO "services" ("slug", "name", "icon", "summary", "description", "benefits", "image_url", "sort_order")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          service.slug,
          service.name,
          service.icon,
          service.summary,
          service.description,
          JSON.stringify(service.benefits),
          service.imageUrl,
          service.sortOrder,
        ],
      );
    }
    for (const [index, partner] of INITIAL_PARTNERS.entries()) {
      await queryRunner.query(
        `INSERT INTO "partners" ("name", "logo_url", "website_url", "sort_order") VALUES ($1, $2, $3, $4)`,
        [partner.name, partner.logoUrl, partner.websiteUrl, index + 1],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "partners"`);
    await queryRunner.query(`DROP TABLE "services"`);
  }
}
