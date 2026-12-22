import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * FR-ADM-07 workflow (Ad7): registration statuses New → Payment received →
 * Confirmed → Account created (or Cancelled), the registration fee payment
 * an Admin records, and staff notes. Existing rows keep their meaning:
 * IN_PROGRESS was never set by the app and becomes NEW; CLOSED becomes
 * ACCOUNT_CREATED when an account was made from it, else CANCELLED.
 */
export class RegistrationWorkflow1797951578786 implements MigrationInterface {
  name = 'RegistrationWorkflow1797951578786';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TYPE "public"."payment_method" AS ENUM('MTN_MOMO', 'AIRTEL_MONEY', 'CASH', 'BANK')
        `);
    await queryRunner.query(`
            CREATE TABLE "registration_payments" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "registration_id" uuid NOT NULL,
                "amount" integer NOT NULL,
                "method" "public"."payment_method" NOT NULL,
                "reference" character varying(60),
                "paid_on" date NOT NULL,
                "recorded_by_id" uuid,
                CONSTRAINT "REL_f527cb7e69700fd3742c54ccf2" UNIQUE ("registration_id"),
                CONSTRAINT "PK_e52bbb25cafce4b2cbc9d8ca433" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "registrations"
            ADD "internal_notes" text
        `);
    await queryRunner.query(`
            ALTER TYPE "public"."registration_status"
            RENAME TO "registration_status_old"
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."registration_status" AS ENUM(
                'NEW',
                'PAYMENT_RECEIVED',
                'CONFIRMED',
                'ACCOUNT_CREATED',
                'CANCELLED'
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "registrations"
            ALTER COLUMN "status" DROP DEFAULT
        `);
    await queryRunner.query(`
            ALTER TABLE "registrations"
            ALTER COLUMN "status" TYPE "public"."registration_status" USING (
                CASE "status"::text
                    WHEN 'IN_PROGRESS' THEN 'NEW'
                    WHEN 'CLOSED' THEN CASE WHEN "trainee_profile_id" IS NOT NULL THEN 'ACCOUNT_CREATED' ELSE 'CANCELLED' END
                    ELSE "status"::text
                END
            )::"public"."registration_status"
        `);
    await queryRunner.query(`
            ALTER TABLE "registrations"
            ALTER COLUMN "status"
            SET DEFAULT 'NEW'
        `);
    await queryRunner.query(`
            DROP TYPE "public"."registration_status_old"
        `);
    await queryRunner.query(`
            ALTER TABLE "registration_payments"
            ADD CONSTRAINT "FK_f527cb7e69700fd3742c54ccf2f" FOREIGN KEY ("registration_id") REFERENCES "registrations"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "registration_payments"
            ADD CONSTRAINT "FK_6be86c76af061c718f681ab31ce" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "registration_payments" DROP CONSTRAINT "FK_6be86c76af061c718f681ab31ce"
        `);
    await queryRunner.query(`
            ALTER TABLE "registration_payments" DROP CONSTRAINT "FK_f527cb7e69700fd3742c54ccf2f"
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."registration_status_old" AS ENUM('NEW', 'IN_PROGRESS', 'CLOSED')
        `);
    await queryRunner.query(`
            ALTER TABLE "registrations"
            ALTER COLUMN "status" DROP DEFAULT
        `);
    await queryRunner.query(`
            ALTER TABLE "registrations"
            ALTER COLUMN "status" TYPE "public"."registration_status_old" USING (
                CASE "status"::text
                    WHEN 'PAYMENT_RECEIVED' THEN 'IN_PROGRESS'
                    WHEN 'CONFIRMED' THEN 'IN_PROGRESS'
                    WHEN 'ACCOUNT_CREATED' THEN 'CLOSED'
                    WHEN 'CANCELLED' THEN 'CLOSED'
                    ELSE "status"::text
                END
            )::"public"."registration_status_old"
        `);
    await queryRunner.query(`
            ALTER TABLE "registrations"
            ALTER COLUMN "status"
            SET DEFAULT 'NEW'
        `);
    await queryRunner.query(`
            DROP TYPE "public"."registration_status"
        `);
    await queryRunner.query(`
            ALTER TYPE "public"."registration_status_old"
            RENAME TO "registration_status"
        `);
    await queryRunner.query(`
            ALTER TABLE "registrations" DROP COLUMN "internal_notes"
        `);
    await queryRunner.query(`
            DROP TABLE "registration_payments"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."payment_method"
        `);
  }
}
