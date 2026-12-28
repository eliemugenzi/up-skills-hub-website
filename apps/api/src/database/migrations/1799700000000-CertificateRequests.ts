import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Certificate requests (docs/certificate-generation.md 3–5, FR-CRT-01..17).
 *
 * - certificate_requests: a trainee's or intern's request for one enrolment,
 *   with the project details and interns' documents. At most one open
 *   request (pending review, changes requested, pending approval) per
 *   enrolment (FR-CRT-09). The reviewing trainer is not stored: it is the
 *   enrolment's current trainer, so reassignment moves the request.
 * - certificate_request_events: who submitted, reviewed, sent back, rejected
 *   or issued it, when, with which note (FR-CRT-16).
 */
export class CertificateRequests1799700000000 implements MigrationInterface {
  name = 'CertificateRequests1799700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "certificate_request_status" AS ENUM
        ('PENDING_REVIEW', 'CHANGES_REQUESTED', 'PENDING_APPROVAL', 'REJECTED', 'CANCELLED', 'ISSUED')`);
    await queryRunner.query(`
      CREATE TYPE "certificate_request_action" AS ENUM
        ('SUBMITTED', 'EDITED', 'RESUBMITTED', 'CANCELLED', 'TRAINER_APPROVED', 'CHANGES_REQUESTED', 'REJECTED', 'ISSUED')`);
    await queryRunner.query(`
      CREATE TABLE "certificate_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "trainee_profile_id" uuid NOT NULL,
        "enrolment_id" uuid NOT NULL,
        "program_id" uuid NOT NULL,
        "status" "certificate_request_status" NOT NULL DEFAULT 'PENDING_REVIEW',
        "recipient_name" character varying(80) NOT NULL,
        "program_label" character varying(160) NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "project_name" character varying(120) NOT NULL,
        "project_description" character varying(1000) NOT NULL,
        "accomplishments" character varying(1500) NOT NULL,
        "project_link" character varying(300),
        "live_link" character varying(300),
        "documents" jsonb NOT NULL DEFAULT '{}',
        "submitted_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "status_changed_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "certificate_id" uuid,
        CONSTRAINT "PK_certificate_requests" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_certificate_requests_dates" CHECK ("end_date" >= "start_date"),
        CONSTRAINT "FK_certificate_requests_profile" FOREIGN KEY ("trainee_profile_id") REFERENCES "trainee_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_certificate_requests_enrolment" FOREIGN KEY ("enrolment_id") REFERENCES "enrolments"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_certificate_requests_program" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_certificate_requests_certificate" FOREIGN KEY ("certificate_id") REFERENCES "certificates"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_certificate_requests_trainee" ON "certificate_requests" ("trainee_profile_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_certificate_requests_status" ON "certificate_requests" ("status")`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_certificate_requests_open" ON "certificate_requests" ("enrolment_id")
        WHERE "status" IN ('PENDING_REVIEW', 'CHANGES_REQUESTED', 'PENDING_APPROVAL')`);

    await queryRunner.query(`
      CREATE TABLE "certificate_request_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "request_id" uuid NOT NULL,
        "action" "certificate_request_action" NOT NULL,
        "actor_id" uuid,
        "actor_role" character varying(10) NOT NULL,
        "note" character varying(1000),
        "internal" boolean NOT NULL DEFAULT false,
        "changes" jsonb NOT NULL DEFAULT '{}',
        CONSTRAINT "PK_certificate_request_events" PRIMARY KEY ("id"),
        CONSTRAINT "FK_certificate_request_events_request" FOREIGN KEY ("request_id") REFERENCES "certificate_requests"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_certificate_request_events_actor" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_certificate_request_events_request" ON "certificate_request_events" ("request_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_certificate_request_events_actor" ON "certificate_request_events" ("actor_id", "created_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "certificate_request_events"`);
    await queryRunner.query(`DROP TABLE "certificate_requests"`);
    await queryRunner.query(`DROP TYPE "certificate_request_action"`);
    await queryRunner.query(`DROP TYPE "certificate_request_status"`);
  }
}
