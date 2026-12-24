import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * AD12: testimonials, internship stories and trainee projects, plus the
 * CEO's message as a site_sections row. All start empty: the stories the web
 * app showed were samples with made-up names, which must not go live as real.
 */
export class SuccessStories1798250000000 implements MigrationInterface {
  name = 'SuccessStories1798250000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "stories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "type" character varying(20) NOT NULL,
        "name" character varying(120) NOT NULL,
        "program" character varying(120) NOT NULL,
        "current_role" character varying(120),
        "cohort" character varying(40),
        "tag" character varying(40),
        "quote" character varying(300) NOT NULL,
        "photo_url" character varying(300),
        "image_url" character varying(300),
        "featured" boolean NOT NULL DEFAULT false,
        "visible" boolean NOT NULL DEFAULT false,
        "sort_order" integer NOT NULL,
        "consent_at" TIMESTAMP WITH TIME ZONE,
        "consent_by_id" uuid,
        CONSTRAINT "PK_stories" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_stories_type" CHECK ("type" IN ('TESTIMONIAL', 'INTERNSHIP')),
        CONSTRAINT "CHK_stories_consent" CHECK (NOT "visible" OR "consent_at" IS NOT NULL),
        CONSTRAINT "FK_stories_consent_by" FOREIGN KEY ("consent_by_id")
          REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_stories_type_order" ON "stories" ("type", "sort_order")`,
    );
    await queryRunner.query(`
      CREATE TABLE "success_projects" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "title" character varying(120) NOT NULL,
        "description" character varying(600) NOT NULL,
        "image_url" character varying(300),
        "technologies" jsonb NOT NULL DEFAULT '[]',
        "trainees" jsonb NOT NULL DEFAULT '[]',
        "live_url" character varying(300),
        "visible" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL,
        CONSTRAINT "PK_success_projects" PRIMARY KEY ("id")
      )`);
    await queryRunner.query(
      `INSERT INTO "site_sections" ("key", "value") VALUES ('LEADERSHIP', $1)
       ON CONFLICT ("key") DO NOTHING`,
      [JSON.stringify({ name: '', role: '', quote: '', photoUrl: null, visible: false })],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "site_sections" WHERE "key" = 'LEADERSHIP'`);
    await queryRunner.query(`DROP TABLE "success_projects"`);
    await queryRunner.query(`DROP TABLE "stories"`);
  }
}
