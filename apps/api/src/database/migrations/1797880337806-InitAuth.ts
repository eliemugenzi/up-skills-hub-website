import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitAuth1797880337806 implements MigrationInterface {
  name = 'InitAuth1797880337806';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "audit_logs" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "actor_id" uuid,
                "action" character varying(80) NOT NULL,
                "entity" character varying(60) NOT NULL,
                "entity_id" uuid,
                "metadata" jsonb,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_audit_logs_entity" ON "audit_logs" ("entity", "entity_id")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."employer_type" AS ENUM('COMPANY', 'INDIVIDUAL')
        `);
    await queryRunner.query(`
            CREATE TABLE "employer_profiles" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "user_id" uuid NOT NULL,
                "type" "public"."employer_type" NOT NULL,
                "name" character varying(160) NOT NULL,
                "contact_person" character varying(120) NOT NULL,
                "tin" character varying(9),
                "website" character varying(200),
                "description" text NOT NULL,
                "approved_by" uuid,
                "approved_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "REL_6385f0fa13fabf53036e972d7e" UNIQUE ("user_id"),
                CONSTRAINT "PK_efb68f1f0020cb3b6facedde218" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."member_kind" AS ENUM('TRAINEE', 'INTERN')
        `);
    await queryRunner.query(`
            CREATE TABLE "trainee_profiles" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "user_id" uuid NOT NULL,
                "member_id" character varying(20) NOT NULL,
                "kind" "public"."member_kind" NOT NULL,
                "full_name" character varying(120) NOT NULL,
                "program" character varying(120),
                CONSTRAINT "REL_40ddcb990aeb0d4f14c9bec661" UNIQUE ("user_id"),
                CONSTRAINT "PK_1460b88f8e9100706dead57cde7" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_trainee_profiles_member_id" ON "trainee_profiles" ("member_id")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."user_role" AS ENUM('TRAINEE', 'EMPLOYER', 'ADMIN')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."user_status" AS ENUM('PENDING', 'ACTIVE', 'DEACTIVATED')
        `);
    await queryRunner.query(`
            CREATE TABLE "users" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "role" "public"."user_role" NOT NULL,
                "email" character varying(254),
                "phone" character varying(32),
                "password_hash" character varying(255),
                "status" "public"."user_status" NOT NULL DEFAULT 'ACTIVE',
                "must_change_password" boolean NOT NULL DEFAULT true,
                "last_login_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_users_email" ON "users" ("email")
            WHERE email IS NOT NULL
        `);
    await queryRunner.query(`
            CREATE TABLE "admin_login_challenges" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "user_id" uuid NOT NULL,
                "code_hash" character(64) NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "failed_attempts" integer NOT NULL DEFAULT '0',
                "used_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_4697723336fcc49d2e76d7f3b2f" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_admin_login_challenges_user_id" ON "admin_login_challenges" ("user_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "login_attempts" (
                "identifier" character varying(280) NOT NULL,
                "failed_count" integer NOT NULL DEFAULT '0',
                "locked_until" TIMESTAMP WITH TIME ZONE,
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_5aee045e7a38bb7908bb87a056b" PRIMARY KEY ("identifier")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "password_reset_tokens" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "user_id" uuid NOT NULL,
                "token_hash" character(64) NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "used_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_d16bebd73e844c48bca50ff8d3d" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_password_reset_tokens_user_id" ON "password_reset_tokens" ("user_id")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_password_reset_tokens_token_hash" ON "password_reset_tokens" ("token_hash")
        `);
    await queryRunner.query(`
            CREATE TABLE "sessions" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "user_id" uuid NOT NULL,
                "token_hash" character(64) NOT NULL,
                "previous_token_hash" character(64),
                "remember" boolean NOT NULL DEFAULT false,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "last_used_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "revoked_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_3238ef96f18b355b671619111bc" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_sessions_user_id" ON "sessions" ("user_id")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_sessions_token_hash" ON "sessions" ("token_hash")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_sessions_previous_token_hash" ON "sessions" ("previous_token_hash")
        `);
    await queryRunner.query(`
            ALTER TABLE "employer_profiles"
            ADD CONSTRAINT "FK_6385f0fa13fabf53036e972d7e8" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "trainee_profiles"
            ADD CONSTRAINT "FK_40ddcb990aeb0d4f14c9bec6617" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "admin_login_challenges"
            ADD CONSTRAINT "FK_c58decc7a7b36a143c9b28678a4" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "password_reset_tokens"
            ADD CONSTRAINT "FK_52ac39dd8a28730c63aeb428c9c" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "sessions"
            ADD CONSTRAINT "FK_085d540d9f418cfbdc7bd55bb19" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "sessions" DROP CONSTRAINT "FK_085d540d9f418cfbdc7bd55bb19"
        `);
    await queryRunner.query(`
            ALTER TABLE "password_reset_tokens" DROP CONSTRAINT "FK_52ac39dd8a28730c63aeb428c9c"
        `);
    await queryRunner.query(`
            ALTER TABLE "admin_login_challenges" DROP CONSTRAINT "FK_c58decc7a7b36a143c9b28678a4"
        `);
    await queryRunner.query(`
            ALTER TABLE "trainee_profiles" DROP CONSTRAINT "FK_40ddcb990aeb0d4f14c9bec6617"
        `);
    await queryRunner.query(`
            ALTER TABLE "employer_profiles" DROP CONSTRAINT "FK_6385f0fa13fabf53036e972d7e8"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_sessions_previous_token_hash"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_sessions_token_hash"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_sessions_user_id"
        `);
    await queryRunner.query(`
            DROP TABLE "sessions"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_password_reset_tokens_token_hash"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_password_reset_tokens_user_id"
        `);
    await queryRunner.query(`
            DROP TABLE "password_reset_tokens"
        `);
    await queryRunner.query(`
            DROP TABLE "login_attempts"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_admin_login_challenges_user_id"
        `);
    await queryRunner.query(`
            DROP TABLE "admin_login_challenges"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_users_email"
        `);
    await queryRunner.query(`
            DROP TABLE "users"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."user_status"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."user_role"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_trainee_profiles_member_id"
        `);
    await queryRunner.query(`
            DROP TABLE "trainee_profiles"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."member_kind"
        `);
    await queryRunner.query(`
            DROP TABLE "employer_profiles"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."employer_type"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_audit_logs_entity"
        `);
    await queryRunner.query(`
            DROP TABLE "audit_logs"
        `);
  }
}
