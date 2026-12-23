import { type MigrationInterface, type QueryRunner } from 'typeorm';

/** AD10 Inbox: contact messages and service requests, with staff notes. */
export class Inbox1798060000000 implements MigrationInterface {
  name = 'Inbox1798060000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."inbox_kind" AS ENUM('CONTACT', 'SERVICE_REQUEST')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."inbox_status" AS ENUM('NEW', 'IN_PROGRESS', 'CLOSED')`,
    );
    await queryRunner.query(`
      CREATE TABLE "inbox_messages" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "kind" "public"."inbox_kind" NOT NULL,
        "status" "public"."inbox_status" NOT NULL DEFAULT 'NEW',
        "full_name" character varying(120) NOT NULL,
        "email" character varying(254) NOT NULL,
        "phone" character varying(32),
        "subject" character varying(160),
        "message" text NOT NULL,
        "organisation" character varying(160),
        "service_slug" character varying(80),
        "budget" integer,
        "consented_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "PK_inbox_messages" PRIMARY KEY ("id")
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_inbox_messages_kind_status" ON "inbox_messages" ("kind", "status")`,
    );
    await queryRunner.query(`
      CREATE TABLE "inbox_notes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "message_id" uuid NOT NULL,
        "author_id" uuid,
        "body" text NOT NULL,
        CONSTRAINT "PK_inbox_notes" PRIMARY KEY ("id"),
        CONSTRAINT "FK_inbox_notes_message" FOREIGN KEY ("message_id")
          REFERENCES "inbox_messages"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_inbox_notes_author" FOREIGN KEY ("author_id")
          REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_inbox_notes_message" ON "inbox_notes" ("message_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "inbox_notes"`);
    await queryRunner.query(`DROP TABLE "inbox_messages"`);
    await queryRunner.query(`DROP TYPE "public"."inbox_status"`);
    await queryRunner.query(`DROP TYPE "public"."inbox_kind"`);
  }
}
