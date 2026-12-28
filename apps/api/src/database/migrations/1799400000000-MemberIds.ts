import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * SRD 5.1 Trainee and Intern IDs (FR-ID-01..06):
 * USH-{YEAR}-{TRA|INT}-{CODE}-{NNNN}.
 *
 * - Programs get the SRD 5.1 codes; English and French levels carry EN / FR.
 * - Registrations and internship enrolments get the internship area
 *   (ICT, BM, OF). Older ones have none, so it is guessed from the field of
 *   study (anything unrecognised is OF); admins can correct it later.
 * - Existing accounts get a new ID, numbered in order of creation within
 *   each year, type and code; the old ID is kept in legacy_member_id and
 *   still signs in (FR-ID-05). Trainees with no program have no code to
 *   build an ID from and keep their old ID.
 */
const PROGRAM_CODES: Record<string, string> = {
  'software-engineering': 'SE',
  'frontend-development': 'FD',
  'backend-development': 'BD',
  'full-stack-development': 'FS',
  'api-development-integration': 'API',
  'database-management': 'DBM',
  'software-testing-qa': 'QA',
  'e-commerce-development': 'ECD',
  'mobile-app-development': 'MAD',
  'devops-cloud-computing': 'DVO',
  'cloud-administration': 'CLA',
  'cybersecurity-fundamentals-ethical-hacking': 'CEH',
  'web-network-security-digital-forensics': 'WNF',
  'soc-analyst-incident-response': 'SOC',
  'ai-for-business': 'AIB',
  'generative-ai-prompt-engineering': 'GAI',
  'ai-engineering': 'AIE',
  'machine-learning': 'ML',
  'e-commerce-digital-selling': 'EDS',
  'power-bi-data-analysis': 'PBI',
  'microsoft-excel-for-business': 'MEB',
  'graphic-ui-ux-design-branding': 'GUX',
  'web-design': 'WD',
  'canva-visual-design': 'CVD',
  'modern-marketing': 'MM',
  'social-media-management': 'SMM',
  'multimedia-content-creation': 'MCC',
  'ai-automation-for-business': 'AAB',
  'global-project-management-mastery': 'GPM',
  'microsoft-office': 'MO',
  'professional-presentation-communication': 'PPC',
  'wordpress-development': 'WPD',
  'business-technology-digital-transformation': 'BDT',
  'entrepreneurship-digital-business': 'EDB',
  'sales-copywriting-prompting': 'SCP',
  'accounting-bookkeeping-taxation-quickbooks': 'ABT',
  'cpa-examination-preparation': 'CPA',
  'english-exam-preparation': 'EEP',
  'french-exam-preparation': 'FEP',
};

/** SQL that guesses the internship area from a field of study. */
const guessTrack = (column: string) => `
  CASE
    WHEN ${column} ~* '(software|comput|informat|\\mict\\M|\\mit\\M|tech|network|data|engineer|cyber|program)' THEN 'ICT'
    WHEN ${column} ~* '(business|financ|account|admin|manag|econom|market|commerce|bank|entrepreneur)' THEN 'BM'
    ELSE 'OF'
  END::"internship_track"`;

type ProfileRow = {
  id: string;
  member_id: string;
  kind: 'TRAINEE' | 'INTERN';
  year: number;
  code: string | null;
};

export class MemberIds1799400000000 implements MigrationInterface {
  name = 'MemberIds1799400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "internship_track" AS ENUM ('ICT', 'BM', 'OF')`);
    await queryRunner.query(`ALTER TABLE "programs" ADD "code" character varying(4)`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_programs_code" ON "programs" ("code") WHERE "code" IS NOT NULL`,
    );
    await queryRunner.query(`ALTER TABLE "program_options" ADD "code" character varying(4)`);
    await queryRunner.query(
      `ALTER TABLE "registrations" ADD "internship_track" "internship_track"`,
    );
    await queryRunner.query(`ALTER TABLE "enrolments" ADD "internship_track" "internship_track"`);
    await queryRunner.query(`
      ALTER TABLE "trainee_profiles"
        ALTER COLUMN "member_id" TYPE character varying(24),
        ADD "legacy_member_id" character varying(24)`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_trainee_profiles_legacy_member_id"
        ON "trainee_profiles" ("legacy_member_id") WHERE "legacy_member_id" IS NOT NULL`);

    // Program codes (SRD 5.1); programs an admin added since keep none until set in AD5.
    for (const [slug, code] of Object.entries(PROGRAM_CODES)) {
      await queryRunner.query(`UPDATE "programs" SET "code" = $1 WHERE "slug" = $2`, [code, slug]);
    }
    await queryRunner.query(`
      UPDATE "program_options" SET "code" = CASE WHEN "slug" LIKE 'english-%' THEN 'EN' ELSE 'FR' END
      WHERE "slug" ~ '^(english|french)-[abc][12]$'`);

    // Internship areas for what exists already.
    await queryRunner.query(`
      UPDATE "registrations" SET "internship_track" = ${guessTrack('"field_of_study"')}
      WHERE "academic_internship"`);
    await queryRunner.query(`
      UPDATE "enrolments" e SET "internship_track" = COALESCE(r."internship_track", 'OF')
      FROM "programs" p, "enrolments" e2
      LEFT JOIN "registrations" r ON r."id" = e2."registration_id"
      WHERE e2."id" = e."id" AND p."id" = e."program_id" AND p."kind" = 'INTERNSHIP'`);

    // New IDs, in order of creation. Interns: their internship area; trainees:
    // their first program (a language level's own code first).
    const rows: ProfileRow[] = await queryRunner.query(`
      SELECT tp."id", tp."member_id", tp."kind",
        EXTRACT(YEAR FROM tp."created_at" AT TIME ZONE 'Africa/Kigali')::int AS "year",
        CASE WHEN tp."kind" = 'INTERN' THEN COALESCE(
          (SELECT e."internship_track"::text FROM "enrolments" e
             WHERE e."trainee_profile_id" = tp."id" AND e."internship_track" IS NOT NULL
             ORDER BY e."created_at" LIMIT 1),
          'OF')
        ELSE (
          SELECT COALESCE(o."code", p."code") FROM "enrolments" e
            JOIN "programs" p ON p."id" = e."program_id"
            LEFT JOIN "program_options" o ON o."id" = e."program_option_id"
            LEFT JOIN "registration_choices" rc ON rc."registration_id" = e."registration_id"
              AND rc."program_id" = e."program_id"
              AND rc."program_option_id" IS NOT DISTINCT FROM e."program_option_id"
            WHERE e."trainee_profile_id" = tp."id" AND p."kind" = 'TRAINING'
              AND COALESCE(o."code", p."code") IS NOT NULL
            ORDER BY e."created_at", rc."sort_order" NULLS LAST
            LIMIT 1)
        END AS "code"
      FROM "trainee_profiles" tp
      ORDER BY tp."created_at", tp."member_id"`);
    const counters = new Map<string, number>();
    for (const row of rows) {
      if (!row.code) continue;
      const prefix = `USH-${row.year}-${row.kind === 'INTERN' ? 'INT' : 'TRA'}-${row.code}-`;
      const next = (counters.get(prefix) ?? 0) + 1;
      counters.set(prefix, next);
      await queryRunner.query(
        `UPDATE "trainee_profiles" SET "legacy_member_id" = "member_id", "member_id" = $1 WHERE "id" = $2`,
        [`${prefix}${String(next).padStart(4, '0')}`, row.id],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "trainee_profiles" SET "member_id" = "legacy_member_id"
      WHERE "legacy_member_id" IS NOT NULL`);
    await queryRunner.query(`DROP INDEX "public"."UQ_trainee_profiles_legacy_member_id"`);
    await queryRunner.query(`
      ALTER TABLE "trainee_profiles"
        DROP COLUMN "legacy_member_id",
        ALTER COLUMN "member_id" TYPE character varying(20)`);
    await queryRunner.query(`ALTER TABLE "enrolments" DROP COLUMN "internship_track"`);
    await queryRunner.query(`ALTER TABLE "registrations" DROP COLUMN "internship_track"`);
    await queryRunner.query(`ALTER TABLE "program_options" DROP COLUMN "code"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_programs_code"`);
    await queryRunner.query(`ALTER TABLE "programs" DROP COLUMN "code"`);
    await queryRunner.query(`DROP TYPE "internship_track"`);
  }
}
