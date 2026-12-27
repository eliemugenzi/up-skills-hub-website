import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Phase 4, PR 2: private messages between an employer and the trainee they
 * hired (FR-HIR-02). One thread per task; each side keeps when it last read
 * the thread (unread counts, "Seen") and when it was last emailed about
 * unread messages. Tasks hired before this migration get their thread.
 */
export class Messages1798800000000 implements MigrationInterface {
  name = 'Messages1798800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "message_event" AS ENUM ('HIRED', 'MARKED_DONE')`);
    await queryRunner.query(`
      CREATE TABLE "message_threads" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "task_id" uuid NOT NULL,
        "employer_user_id" uuid NOT NULL,
        "trainee_user_id" uuid NOT NULL,
        "last_message_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "employer_read_at" TIMESTAMP WITH TIME ZONE,
        "trainee_read_at" TIMESTAMP WITH TIME ZONE,
        "employer_emailed_at" TIMESTAMP WITH TIME ZONE,
        "trainee_emailed_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_message_threads" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_message_threads_task" UNIQUE ("task_id"),
        CONSTRAINT "FK_message_threads_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_message_threads_employer" FOREIGN KEY ("employer_user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_message_threads_trainee" FOREIGN KEY ("trainee_user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_message_threads_employer" ON "message_threads" ("employer_user_id", "last_message_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_message_threads_trainee" ON "message_threads" ("trainee_user_id", "last_message_at")`,
    );
    await queryRunner.query(`
      CREATE TABLE "messages" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT clock_timestamp(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "thread_id" uuid NOT NULL,
        "sender_user_id" uuid,
        "body" varchar(2000),
        "file_key" varchar(200),
        "file_name" varchar(200),
        "file_size" integer,
        "file_type" varchar(120),
        "event" "message_event",
        CONSTRAINT "PK_messages" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_messages_content" CHECK ("body" IS NOT NULL OR "file_key" IS NOT NULL OR "event" IS NOT NULL),
        CONSTRAINT "FK_messages_thread" FOREIGN KEY ("thread_id") REFERENCES "message_threads"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_messages_sender" FOREIGN KEY ("sender_user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_messages_thread_created" ON "messages" ("thread_id", "created_at")`,
    );
    // Threads for tasks hired before messaging existed, opened with the hire line.
    await queryRunner.query(`
      INSERT INTO "message_threads" ("task_id", "employer_user_id", "trainee_user_id", "last_message_at")
      SELECT t.id, e.user_id, p.user_id, coalesce(t.hired_at, now())
      FROM tasks t
      JOIN employer_profiles e ON e.id = t.employer_profile_id
      JOIN applications a ON a.task_id = t.id AND a.status = 'SELECTED'
      JOIN trainee_profiles p ON p.id = a.trainee_profile_id`);
    await queryRunner.query(`
      INSERT INTO "messages" ("thread_id", "event", "created_at")
      SELECT id, 'HIRED', last_message_at FROM message_threads`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "messages"`);
    await queryRunner.query(`DROP TABLE "message_threads"`);
    await queryRunner.query(`DROP TYPE "message_event"`);
  }
}
