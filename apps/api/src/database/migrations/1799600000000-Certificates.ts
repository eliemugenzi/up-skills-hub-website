import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Certificates of completion (docs/certificate-generation.md, FR-CRT-18..36).
 *
 * - certificates: one row per certificate, numbered with the holder's Trainee
 *   or Intern ID (decided 28 Dec 2026), so the number is not unique; at most
 *   one VALID certificate per enrolment. Certificates are never deleted
 *   (RESTRICT): revoking keeps them on record.
 * - certificate_events: the history (issued, edited, revoked, restored), with
 *   the stored PDF of every version (FR-CRT-21).
 */
export class Certificates1799600000000 implements MigrationInterface {
  name = 'Certificates1799600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "certificate_status" AS ENUM ('VALID', 'REVOKED')`);
    await queryRunner.query(
      `CREATE TYPE "certificate_event" AS ENUM ('ISSUED', 'EDITED', 'REVOKED', 'RESTORED')`,
    );
    await queryRunner.query(`
      CREATE TABLE "certificates" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "number" character varying(40) NOT NULL,
        "trainee_profile_id" uuid NOT NULL,
        "enrolment_id" uuid NOT NULL,
        "program_id" uuid NOT NULL,
        "recipient_name" character varying(80) NOT NULL,
        "program_label" character varying(160) NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "issue_date" date NOT NULL,
        "status" "certificate_status" NOT NULL DEFAULT 'VALID',
        "version" integer NOT NULL DEFAULT 1,
        "pdf_key" character varying(200) NOT NULL,
        "issued_by" uuid,
        "revoked_at" TIMESTAMP WITH TIME ZONE,
        "revoke_reason" character varying(300),
        CONSTRAINT "PK_certificates" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_certificates_dates" CHECK ("end_date" >= "start_date"),
        CONSTRAINT "FK_certificates_profile" FOREIGN KEY ("trainee_profile_id") REFERENCES "trainee_profiles"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_certificates_enrolment" FOREIGN KEY ("enrolment_id") REFERENCES "enrolments"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_certificates_program" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_certificates_issued_by" FOREIGN KEY ("issued_by") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_certificates_number" ON "certificates" ("number")`);
    await queryRunner.query(
      `CREATE INDEX "IDX_certificates_profile" ON "certificates" ("trainee_profile_id")`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_certificates_valid_enrolment" ON "certificates" ("enrolment_id")
        WHERE "status" = 'VALID'`);

    await queryRunner.query(`
      CREATE TABLE "certificate_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "certificate_id" uuid NOT NULL,
        "event" "certificate_event" NOT NULL,
        "version" integer,
        "pdf_key" character varying(200),
        "changes" jsonb NOT NULL DEFAULT '{}',
        "reason" character varying(300),
        "actor_id" uuid,
        CONSTRAINT "PK_certificate_events" PRIMARY KEY ("id"),
        CONSTRAINT "FK_certificate_events_certificate" FOREIGN KEY ("certificate_id") REFERENCES "certificates"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_certificate_events_actor" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_certificate_events_certificate" ON "certificate_events" ("certificate_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "certificate_events"`);
    await queryRunner.query(`DROP TABLE "certificates"`);
    await queryRunner.query(`DROP TYPE "certificate_event"`);
    await queryRunner.query(`DROP TYPE "certificate_status"`);
  }
}
