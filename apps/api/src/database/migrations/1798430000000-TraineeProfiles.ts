import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Phase 3, PR 1: the skills list (AD9), the public profile fields (T6) and
 * trainees' skills and portfolio projects (T2). The skills list starts with
 * a starter set drawn from the programs Up Skills Hub teaches; admins rename,
 * hide, merge and add skills afterwards, so it is seeded here once and never
 * again.
 */
export class TraineeProfiles1798430000000 implements MigrationInterface {
  name = 'TraineeProfiles1798430000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "skills" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "name" character varying(60) NOT NULL,
        "category" "public"."course_category" NOT NULL,
        "visible" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_skills" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_skills_category" CHECK ("category" <> 'ACADEMIC_INTERNSHIP')
      )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_skills_name" ON "skills" (lower("name"))`);

    await queryRunner.query(`
      ALTER TABLE "trainee_profiles"
        ADD "photo_url" character varying(300),
        ADD "headline" character varying(60),
        ADD "bio" character varying(500),
        ADD "district" character varying(20),
        ADD "show_publicly" boolean NOT NULL DEFAULT false,
        ADD "slug" character varying(140)`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_trainee_profiles_slug" ON "trainee_profiles" ("slug")`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."skill_level" AS ENUM('BEGINNER', 'INTERMEDIATE', 'ADVANCED')`,
    );
    await queryRunner.query(`
      CREATE TABLE "trainee_skills" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "trainee_profile_id" uuid NOT NULL,
        "skill_id" uuid NOT NULL,
        "level" "public"."skill_level" NOT NULL,
        "sort_order" integer NOT NULL,
        CONSTRAINT "PK_trainee_skills" PRIMARY KEY ("id"),
        CONSTRAINT "FK_trainee_skills_profile" FOREIGN KEY ("trainee_profile_id")
          REFERENCES "trainee_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_trainee_skills_skill" FOREIGN KEY ("skill_id")
          REFERENCES "skills"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_trainee_skills_profile_skill" ON "trainee_skills" ("trainee_profile_id", "skill_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_trainee_skills_skill" ON "trainee_skills" ("skill_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "portfolio_projects" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "trainee_profile_id" uuid NOT NULL,
        "title" character varying(80) NOT NULL,
        "description" character varying(300) NOT NULL,
        "link" character varying(300),
        "image_urls" character varying(300) array NOT NULL DEFAULT '{}',
        "sort_order" integer NOT NULL,
        CONSTRAINT "PK_portfolio_projects" PRIMARY KEY ("id"),
        CONSTRAINT "FK_portfolio_projects_profile" FOREIGN KEY ("trainee_profile_id")
          REFERENCES "trainee_profiles"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_portfolio_projects_profile_order" ON "portfolio_projects" ("trainee_profile_id", "sort_order")`,
    );
    await queryRunner.query(`
      CREATE TABLE "portfolio_project_skills" (
        "project_id" uuid NOT NULL,
        "skill_id" uuid NOT NULL,
        CONSTRAINT "PK_portfolio_project_skills" PRIMARY KEY ("project_id", "skill_id"),
        CONSTRAINT "FK_portfolio_project_skills_project" FOREIGN KEY ("project_id")
          REFERENCES "portfolio_projects"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_portfolio_project_skills_skill" FOREIGN KEY ("skill_id")
          REFERENCES "skills"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_portfolio_project_skills_skill" ON "portfolio_project_skills" ("skill_id")`,
    );

    const rows = Object.entries(STARTER_SKILLS).flatMap(([category, names]) =>
      names.map((name) => [name, category]),
    );
    await queryRunner.query(
      `INSERT INTO "skills" ("name", "category")
       SELECT * FROM unnest($1::varchar[], $2::"public"."course_category"[])`,
      [rows.map((row) => row[0]), rows.map((row) => row[1])],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "portfolio_project_skills"`);
    await queryRunner.query(`DROP TABLE "portfolio_projects"`);
    await queryRunner.query(`DROP TABLE "trainee_skills"`);
    await queryRunner.query(`DROP TYPE "public"."skill_level"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_trainee_profiles_slug"`);
    await queryRunner.query(`
      ALTER TABLE "trainee_profiles"
        DROP COLUMN "slug",
        DROP COLUMN "show_publicly",
        DROP COLUMN "district",
        DROP COLUMN "bio",
        DROP COLUMN "headline",
        DROP COLUMN "photo_url"`);
    await queryRunner.query(`DROP TABLE "skills"`);
  }
}

/** The starter skills list, by training category (Programs page order). */
const STARTER_SKILLS: Record<string, string[]> = {
  SOFTWARE_DEVELOPMENT: [
    'HTML & CSS',
    'JavaScript',
    'TypeScript',
    'React',
    'Next.js',
    'Vue.js',
    'Tailwind CSS',
    'Node.js',
    'Express',
    'Python',
    'Django',
    'PHP',
    'Laravel',
    'Java',
    'REST APIs',
    'SQL',
    'PostgreSQL',
    'MySQL',
    'MongoDB',
    'Git & GitHub',
    'Software Testing',
    'Flutter',
    'React Native',
    'WordPress',
    'Shopify',
  ],
  CLOUD_DEVOPS: [
    'AWS',
    'Microsoft Azure',
    'Google Cloud',
    'Docker',
    'Kubernetes',
    'Linux',
    'CI/CD',
  ],
  CYBERSECURITY: [
    'Network Security',
    'Ethical Hacking',
    'Web Application Security',
    'Digital Forensics',
    'Incident Response',
    'SOC Monitoring',
  ],
  AI_DATA: [
    'Power BI',
    'Data Analysis',
    'Machine Learning',
    'Generative AI',
    'Prompt Engineering',
    'AI Automation',
  ],
  BUSINESS_MARKETING: [
    'Digital Marketing',
    'Social Media Management',
    'SEO',
    'Copywriting',
    'E-Commerce',
    'Content Strategy',
  ],
  DESIGN_MEDIA: [
    'Graphic Design',
    'UI/UX Design',
    'Figma',
    'Canva',
    'Adobe Photoshop',
    'Adobe Illustrator',
    'Video Editing',
    'Branding',
  ],
  OFFICE_PROFESSIONAL: [
    'Microsoft Excel',
    'Microsoft Word',
    'Microsoft PowerPoint',
    'Project Management',
    'Presentation Skills',
  ],
  ACCOUNTING_FINANCE: ['QuickBooks', 'Bookkeeping', 'Taxation', 'Financial Reporting'],
  LANGUAGES_EXAMS: ['English', 'French', 'Business English'],
};
