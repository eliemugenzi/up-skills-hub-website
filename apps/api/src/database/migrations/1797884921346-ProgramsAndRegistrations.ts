import { MigrationInterface, QueryRunner } from 'typeorm';

export class ProgramsAndRegistrations1797884921346 implements MigrationInterface {
  name = 'ProgramsAndRegistrations1797884921346';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TYPE "public"."program_kind" AS ENUM('TRAINING', 'INTERNSHIP')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."course_category" AS ENUM(
                'SOFTWARE_DEVELOPMENT',
                'CLOUD_DEVOPS',
                'CYBERSECURITY',
                'AI_DATA',
                'BUSINESS_MARKETING',
                'DESIGN_MEDIA',
                'OFFICE_PROFESSIONAL',
                'ACCOUNTING_FINANCE',
                'LANGUAGES_EXAMS',
                'ACADEMIC_INTERNSHIP'
            )
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."duration_unit" AS ENUM('MONTHS', 'WEEKS')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."payment_frequency" AS ENUM('MONTHLY', 'ONCE')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."program_options_kind" AS ENUM('LEVELS', 'EXAMS')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."course_mode" AS ENUM('ONLINE', 'ONSITE')
        `);
    await queryRunner.query(`
            CREATE TABLE "programs" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "kind" "public"."program_kind" NOT NULL,
                "number" integer NOT NULL,
                "slug" character varying(80) NOT NULL,
                "name" character varying(160) NOT NULL,
                "category" "public"."course_category" NOT NULL,
                "icon" character varying(40) NOT NULL,
                "short_description" text NOT NULL,
                "overview" text,
                "duration_value" integer,
                "duration_unit" "public"."duration_unit",
                "duration_note" character varying(120),
                "fee" integer,
                "payment_frequency" "public"."payment_frequency",
                "options_kind" "public"."program_options_kind",
                "level" character varying(80),
                "modes" "public"."course_mode" array NOT NULL DEFAULT '{}',
                "schedule" jsonb NOT NULL DEFAULT '[]',
                "skills_learned" jsonb NOT NULL DEFAULT '[]',
                "jobs" jsonb NOT NULL DEFAULT '[]',
                "tools" jsonb NOT NULL DEFAULT '[]',
                "business_ideas" jsonb NOT NULL DEFAULT '[]',
                "requirements" jsonb NOT NULL DEFAULT '[]',
                "faqs" jsonb NOT NULL DEFAULT '[]',
                "outline_pdf_url" character varying(300),
                "image_url" character varying(300),
                "start_anytime" boolean NOT NULL DEFAULT true,
                "is_published" boolean NOT NULL DEFAULT true,
                "sort_order" integer NOT NULL,
                CONSTRAINT "PK_d43c664bcaafc0e8a06dfd34e05" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_programs_number" ON "programs" ("number")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_programs_slug" ON "programs" ("slug")
        `);
    await queryRunner.query(`
            CREATE TABLE "program_options" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "program_id" uuid NOT NULL,
                "slug" character varying(80) NOT NULL,
                "label" character varying(120) NOT NULL,
                "sort_order" integer NOT NULL,
                CONSTRAINT "PK_0ad683547f92aad13cf046d6b3c" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_program_options_program" ON "program_options" ("program_id")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_program_options_slug" ON "program_options" ("slug")
        `);
    await queryRunner.query(`
            CREATE TABLE "internship_levels" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "program_id" uuid NOT NULL,
                "level" character varying(80) NOT NULL,
                "duration" character varying(80) NOT NULL,
                "program_fee" integer NOT NULL,
                "mentorship_fee" integer NOT NULL,
                "requirements" text NOT NULL,
                "sort_order" integer NOT NULL,
                CONSTRAINT "PK_c87dab6fd42d298d53b3557792b" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_internship_levels_program" ON "internship_levels" ("program_id")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."registration_status" AS ENUM('NEW', 'IN_PROGRESS', 'CLOSED')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."gender" AS ENUM('FEMALE', 'MALE')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."education_level" AS ENUM('SECONDARY', 'UNIVERSITY', 'GRADUATE', 'OTHER')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."referral_source" AS ENUM('WHATSAPP', 'SOCIAL', 'FLYER', 'WEBSITE', 'ADS')
        `);
    await queryRunner.query(`
            CREATE TABLE "registrations" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "status" "public"."registration_status" NOT NULL DEFAULT 'NEW',
                "full_name" character varying(120) NOT NULL,
                "email" character varying(254) NOT NULL,
                "phone" character varying(30) NOT NULL,
                "gender" "public"."gender" NOT NULL,
                "country" character(2) NOT NULL,
                "home_address" character varying(200) NOT NULL,
                "institution" character varying(160) NOT NULL,
                "field_of_study" character varying(120) NOT NULL,
                "education_level" "public"."education_level" NOT NULL,
                "has_laptop" boolean NOT NULL,
                "referral_source" "public"."referral_source",
                "message" text,
                "academic_internship" boolean NOT NULL,
                "fee_terms_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "consent_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "payment_proof_key" character varying(300),
                "recommendation_letter_key" character varying(300),
                "trainee_profile_id" uuid,
                CONSTRAINT "PK_6013e724d7b22929da9cd7282d1" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_registrations_status" ON "registrations" ("status")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_registrations_email" ON "registrations" ("email")
        `);
    await queryRunner.query(`
            CREATE TABLE "registration_choices" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "registration_id" uuid NOT NULL,
                "program_id" uuid NOT NULL,
                "program_option_id" uuid,
                "mode" "public"."course_mode",
                "fee" integer,
                "payment_frequency" "public"."payment_frequency",
                "sort_order" integer NOT NULL,
                CONSTRAINT "PK_4c87abd9ecd4be5e882461e7fc0" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_registration_choices_registration" ON "registration_choices" ("registration_id")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."enrolment_status" AS ENUM('ACTIVE', 'COMPLETED', 'WITHDRAWN')
        `);
    await queryRunner.query(`
            CREATE TABLE "enrolments" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "trainee_profile_id" uuid NOT NULL,
                "program_id" uuid NOT NULL,
                "program_option_id" uuid,
                "mode" "public"."course_mode",
                "status" "public"."enrolment_status" NOT NULL DEFAULT 'ACTIVE',
                "registration_id" uuid,
                CONSTRAINT "PK_6e79971fbd26967c4da9ed52770" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_enrolments_program" ON "enrolments" ("program_id")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_enrolments_option" ON "enrolments" (
                "trainee_profile_id",
                "program_id",
                "program_option_id"
            )
            WHERE "program_option_id" IS NOT NULL
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_enrolments_program" ON "enrolments" ("trainee_profile_id", "program_id")
            WHERE "program_option_id" IS NULL
        `);
    await queryRunner.query(`
            ALTER TABLE "program_options"
            ADD CONSTRAINT "FK_9e48fe917c22609f3e6a7b8ab54" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "internship_levels"
            ADD CONSTRAINT "FK_2873d645d58d600d1a5c9eeb795" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "registrations"
            ADD CONSTRAINT "FK_19f73c4d1a784935b464929d75d" FOREIGN KEY ("trainee_profile_id") REFERENCES "trainee_profiles"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "registration_choices"
            ADD CONSTRAINT "FK_56cb5b1b789429271e4169b0b77" FOREIGN KEY ("registration_id") REFERENCES "registrations"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "registration_choices"
            ADD CONSTRAINT "FK_fa210747c5531dfedc70b1a0632" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "registration_choices"
            ADD CONSTRAINT "FK_dae3f8fbc4b2e1b9e58aa125e79" FOREIGN KEY ("program_option_id") REFERENCES "program_options"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "enrolments"
            ADD CONSTRAINT "FK_8dbe2e42db7a5bfef4fe0239b2e" FOREIGN KEY ("trainee_profile_id") REFERENCES "trainee_profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "enrolments"
            ADD CONSTRAINT "FK_25bc1290d7b0f68f3e5ba4274c9" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "enrolments"
            ADD CONSTRAINT "FK_f5d8922c02beff6ed443e44c74e" FOREIGN KEY ("program_option_id") REFERENCES "program_options"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "enrolments"
            ADD CONSTRAINT "FK_fe264c3b70d3ba47c75cd02fdfa" FOREIGN KEY ("registration_id") REFERENCES "registrations"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "enrolments" DROP CONSTRAINT "FK_fe264c3b70d3ba47c75cd02fdfa"
        `);
    await queryRunner.query(`
            ALTER TABLE "enrolments" DROP CONSTRAINT "FK_f5d8922c02beff6ed443e44c74e"
        `);
    await queryRunner.query(`
            ALTER TABLE "enrolments" DROP CONSTRAINT "FK_25bc1290d7b0f68f3e5ba4274c9"
        `);
    await queryRunner.query(`
            ALTER TABLE "enrolments" DROP CONSTRAINT "FK_8dbe2e42db7a5bfef4fe0239b2e"
        `);
    await queryRunner.query(`
            ALTER TABLE "registration_choices" DROP CONSTRAINT "FK_dae3f8fbc4b2e1b9e58aa125e79"
        `);
    await queryRunner.query(`
            ALTER TABLE "registration_choices" DROP CONSTRAINT "FK_fa210747c5531dfedc70b1a0632"
        `);
    await queryRunner.query(`
            ALTER TABLE "registration_choices" DROP CONSTRAINT "FK_56cb5b1b789429271e4169b0b77"
        `);
    await queryRunner.query(`
            ALTER TABLE "registrations" DROP CONSTRAINT "FK_19f73c4d1a784935b464929d75d"
        `);
    await queryRunner.query(`
            ALTER TABLE "internship_levels" DROP CONSTRAINT "FK_2873d645d58d600d1a5c9eeb795"
        `);
    await queryRunner.query(`
            ALTER TABLE "program_options" DROP CONSTRAINT "FK_9e48fe917c22609f3e6a7b8ab54"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_enrolments_program"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_enrolments_option"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_enrolments_program"
        `);
    await queryRunner.query(`
            DROP TABLE "enrolments"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."enrolment_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_registration_choices_registration"
        `);
    await queryRunner.query(`
            DROP TABLE "registration_choices"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_registrations_email"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_registrations_status"
        `);
    await queryRunner.query(`
            DROP TABLE "registrations"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."referral_source"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."education_level"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."gender"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."registration_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_internship_levels_program"
        `);
    await queryRunner.query(`
            DROP TABLE "internship_levels"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_program_options_slug"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_program_options_program"
        `);
    await queryRunner.query(`
            DROP TABLE "program_options"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_programs_slug"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_programs_number"
        `);
    await queryRunner.query(`
            DROP TABLE "programs"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."course_mode"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."program_options_kind"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."payment_frequency"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."duration_unit"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."course_category"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."program_kind"
        `);
  }
}
