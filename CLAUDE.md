# Up Skills Hub

Website and talent marketplace for Up Skills Hub, an IT training centre in Kigali, Rwanda. It has three parts:

1. Public marketing site: courses, internship programme, services, success stories, about, contact.
2. Talent Marketplace: employers post paid tasks, trainees apply, employers hire, and both sides rate each other.
3. Three role dashboards: Trainee, Employer, Admin.

## Source of truth

Read these before changing behaviour or UI. If code and docs disagree, the docs win; ask before deviating.

- `docs/SRD.md`: full requirements. Requirement IDs (e.g. `FR-PST-02`) appear in commit messages, tests and code comments where useful.
- `DESIGN.md`: design system (colours, Figtree type scale, spacing, radius, components). UI must use its tokens only.
- `docs/stitch-screens.md`: list of the 48 screens and what each contains.
- `design/`: Stitch exports (HTML/Tailwind and images). Use them as visual reference and rebuild them as clean, reusable components. Never paste exported HTML in as-is. Build screens from them with the `stitch-to-page` skill (`.claude/skills/stitch-to-page`).
- `apps/web/public/brand/`: logo files. Never redraw or recolour the logo.

## Architecture

A pnpm + Turborepo monorepo with two apps and shared packages:

- `apps/api`: **NestJS** REST API, the only layer that owns business logic and talks to the database.
- `apps/web`: **Next.js** (App Router) frontend: public site, marketplace and the three dashboards. It holds no business rules and no database access; it calls the API.
- `packages/shared`: Zod schemas, DTO types, enums (roles, task statuses), constants, and the money formatter, used by both apps so validation and types never drift.
- `packages/config`: shared ESLint, Prettier and tsconfig.

The flow is browser → Next.js (server components and server actions call the API) → NestJS → PostgreSQL. Payment providers call NestJS webhooks directly.

## Stack

**Backend (`apps/api`)**

- NestJS + TypeScript (strict), one module per domain: `auth`, `users`, `trainees`, `employers`, `courses`, `leads`, `tasks`, `applications`, `messages`, `ratings`, `payments`, `disputes`, `content`, `reports`, `settings`, `audit`, `trainers`, `certificates`, plus infrastructure modules `mailer`, `storage` and `database` (`src/database`).
- PostgreSQL + TypeORM 1.x. Entities live in their domain module (`<name>.entity.ts`, extending `BaseEntity` from `src/database/base.entity.ts`) and are registered with `TypeOrmModule.forFeature`. The schema changes only through migrations in `apps/api/src/database/migrations`; `synchronize` is always off.
- Auth: Passport strategies `trainee-local` (Trainee ID + password), `employer-local` (email + password) and `admin-local` (staff: admins and trainers, email + password, then an emailed code). Short-lived JWT access token plus rotating refresh token, both in httpOnly, Secure, SameSite cookies. Argon2 password hashing.
- Authorisation: global `JwtAuthGuard` with an `@Public()` opt-out, a `RolesGuard` with `@Roles(Role.ADMIN)`, and ownership checks in services (an employer only touches their own tasks).
- Validation: `nestjs-zod` with the schemas from `packages/shared`. Global exception filter returns `{ statusCode, code, message, details? }`.
- OpenAPI via `@nestjs/swagger` at `/docs` (not served in production). `pnpm --filter api openapi:export` writes `apps/api/openapi.json` (no database needed), and the web app's typed client (`openapi-typescript` + `openapi-fetch`) is generated from that file. Declare every response with `@ZodResponse({ status, type })` so the client is typed.
- Security: Helmet, CORS limited to the web origin, `@nestjs/throttler` on auth and public forms, login lockout after 5 failures.
- Background jobs: `@nestjs/schedule` for expiring tasks past their deadline, unread-message emails and rating-window reminders (BullMQ + Redis later if needed).
- Live messages: a Socket.IO gateway in `messages` at `/api/socket.io` (no trailing slash, so the web app's `/api` rewrite carries it), authenticated with the same access cookie. It only pushes; sending stays a REST call. One API instance for now; more would need the Socket.IO Redis adapter.
- Email: `MailerService` with templates; SMTP to Mailpit in development and tests, Resend's HTTPS API in production by default, or Brevo's (`MAIL_TRANSPORT=BREVO`, `BREVO_API_KEY`) while there is no verified domain. Templates are blocks from `src/modules/mailer/email-layout.ts` (the branded frame, colours from DESIGN.md only); `pnpm --filter api email:preview` sends every email to Mailpit. Storage: `StorageService` for S3-compatible buckets, served by our SeaweedFS image (`docker/seaweedfs`) in development and as a private service on Railway. Payments: `PaymentsService` with a provider adapter interface (MTN MoMo, Airtel Money, card aggregator) and a `FakeProvider` for dev and tests.

**Frontend (`apps/web`)**

- Next.js App Router + TypeScript (strict), React Server Components by default; client components only where interaction needs them.
- Tailwind CSS with the theme generated from DESIGN.md tokens. No hard-coded hex values or font sizes in components.
- Figtree via `next/font/google` (weights 400, 500, 600, 700, 800).
- Data: the generated typed API client; TanStack Query for client-side fetching in dashboards; React Hook Form + Zod schemas from `packages/shared`.
- Auth: the API sets cookies; `src/proxy.ts` (Next 16's name for middleware) redirects unauthenticated users away from `/trainee`, `/employer` and `/admin`, and shows everyone but admins `/maintenance` while maintenance mode (AD11) is on. This is for UX only, because the API enforces access (its `MaintenanceGuard` answers 503).
- i18n: next-intl, English only at launch; all user-facing strings in `messages/en.json`.

**Tooling and tests:** pnpm workspaces, Turborepo, Docker Compose (Postgres, SeaweedFS, Mailpit), Jest + Supertest for API unit and e2e tests, Vitest + Testing Library for web components, Playwright for full user flows across both apps.

## Project layout

```
apps/
  api/
    src/modules/<domain>/   controller, service, dto, module, *.spec.ts
    src/common/             guards, decorators, filters, interceptors
    src/database/           data source, BaseEntity, migrations/, seed.ts
    src/config/env.ts       Zod schema for every environment variable
    test/                   e2e tests (Supertest)
  web/
    src/app/(public)/       /, /courses, /courses/[slug], /internship, /services, /success-stories, /about, /contact
    src/app/(marketplace)/  /talent, /talent/[slug], /jobs, /jobs/[id], /jobs/new
    src/app/(auth)/         /login, /register/employer, /forgot-password, /reset-password, /first-login, /admin/login
    src/app/trainee/  src/app/employer/  src/app/admin/   dashboards
    src/components/ui/      design-system primitives (Button, Input, Card, Badge, Tabs, Table, Dialog, Drawer, Toast...)
    src/components/<domain>/
    src/lib/api/            schema.d.ts (generated), client.ts (browser), server.ts (server components)
    src/proxy.ts            redirects logged-out visitors away from dashboards
    messages/  public/brand/
packages/shared/  packages/config/
docs/  design/  DESIGN.md  CLAUDE.md
```

## Business rules (enforced in the API, mirrored in the UI)

- **Roles:** visitor, trainee, employer, admin, trainer. Every endpoint is protected unless marked `@Public()`. Hiding a button in the web app is not access control.
- **Trainers** (SRD 5.2) are staff invited by an admin in AD11 with the programs they teach and internship areas they mentor. Every enrolment has at most one trainer (`trainer_assignments`; none means Unassigned): a new account gets the active trainer with the fewest active trainees, a new trainer takes the Unassigned people they teach, and a deactivated trainer's people become Unassigned. Changes need a reason, are kept in `trainer_assignment_history` and emailed to both trainers and the trainee. A trainer sees only their own people, without contact details (`/trainer`). An intern's mentor is their trainer.
- **Trainees** cannot self-register. Only an admin creates them. The API generates a Trainee or Intern ID `USH-{YEAR}-{TRA|INT}-{CODE}-{NNNNNN}` (SRD 5.1: CODE is the first program's code, a language level's EN/FR, or the internship area ICT/BM/OF; YEAR is when the account was made; the 6-digit number starts at 000500, because lower numbers belong to Trainee IDs issued before the system, and is one count shared by every type, code and year (unique on its own), taken inside a transaction; the first IDs had 4 digits and stay valid), emails a temporary password and forces a password change on first login. IDs issued before SRD 5.1 stay as login aliases (`legacy_member_id`).
- **Employers** submit a sign-up request. The account stays `PENDING` until an admin approves it; on approval the API emails a generated password. Only approved employers can post tasks.
- **Phone numbers** are stored in full international form (`+250788412900`, `+5511912345678`) with `toInternationalPhone(value, country)` from `packages/shared`, and always shown with `formatPhone` (`+250 788 412 900`); call and WhatsApp links dial the full number.
- **Money:** integer RWF only, no decimals or floats. Display as `300,000 RWF` using the shared formatter.
- **Posting fee:** `ceil(budget × feePercent / 100)` with a minimum fee. Defaults: fee 1%, minimum fee 500 RWF, minimum budget 10,000 RWF. All three are admin settings stored in the database, never constants.
- **Task status machine** (allowed transitions defined once in `tasks` and unit-tested):
  `PENDING_PAYMENT → PENDING_APPROVAL → OPEN → IN_PROGRESS → COMPLETED`, plus `REJECTED` (from PENDING_APPROVAL), `CANCELLED` (employer, before selection), `EXPIRED` (deadline passed with no selection), `DISPUTED` (from IN_PROGRESS or COMPLETED).
- **Payment status** changes only from verified provider webhooks (signature checked, idempotent by gateway reference), never from the browser. No card data is stored.
- Only the posting fee goes through the platform. The task budget is paid directly between employer and trainee and recorded as an off-platform payment that the trainee confirms.
- **Applications:** one per trainee per task (unique constraint); a trainee can withdraw before selection. Exactly one trainee is selected per task; selecting one notifies the rest.
- **Certificates** (SRD 5.3, `certificates` module): A4 PDFs printed by headless Chromium from `certificate-template.ts` and stored in the bucket. The certificate ID is the holder's Trainee/Intern ID, so it is not unique per certificate (a person with two programs has two certificates under one number); at most one VALID certificate per enrolment (partial unique index). Admins issue, edit (reason required, same number, new PDF version in `certificate_events`), revoke and restore; every change is audited and emailed to the holder. Holders see theirs at `/trainee/certificates` (a revoked one stays listed but can't be downloaded or shared). Holders can also request one (`certificate_requests`, T9) for an enrolment that staff marked completed and that has no valid certificate or open request: their trainer reviews it at `/trainer/requests` (approve for the admin, request changes or reject, with a note; an approval note is staff-only), then an admin issues it from the AD15 Approval queue, with any corrections logged. Requests for a program with no active trainer go straight to the admin. The reviewer is derived from `trainer_assignments`, so reassigning or deactivating a trainer moves their pending requests. Waits over 5 working days are highlighted. Anyone checks a number at the public `/verify/{number}`: it lists every certificate under that number with only name, course, issue date and status, answers "not found" for numbers without certificates, and is limited to `VERIFY_THROTTLE_LIMIT` (30) lookups a minute per visitor.
- **Messaging** opens only between the employer and the selected trainee of a task.
- **Ratings:** 1–5 stars plus an optional comment (max 500 characters), one per direction per task, only after COMPLETED, within 14 days, editable for 48 hours. Admins can hide a review but never change its stars.
- **Privacy** (Rwanda Law N° 058/2021): consent field on every form that collects personal data; public profile endpoints never return trainee phone or email; admin actions are written to `AuditLog`.

## Conventions

- Business logic lives in NestJS services; controllers stay thin. Only services inject TypeORM repositories or the `DataSource`; controllers never touch the database.
- Never trust the client: validate every request body, query and param on the API with the shared Zod schemas.
- Enum values are UPPER_SNAKE_CASE everywhere: shared constants (`UserStatus.PENDING`), Postgres enum types, API payloads, sample data and message keys built from them. Compare against the shared constants, not string literals. Page URLs are the one exception: they keep lower kebab-case (`/courses?category=software-development`, `/login?as=employer`), converted at the edge with `toUrlValue`/`fromUrlValue` in `apps/web/src/lib/url-enum.ts`. Slugs and Lucide icon names are identifiers, not enum values, and stay as they are.
- Any change to an API contract updates `packages/shared` and regenerates the web client in the same commit.
- Web: use primitives from `components/ui` before writing new styled markup. One primary button per view. Every list has empty, loading and error states.
- Accessibility: labelled inputs, keyboard support, visible focus ring (blue on light backgrounds, light teal on dark), at least 4.5:1 text contrast, 44px tap targets, responsive from 360px.
- Secrets live in `.env` files per app (never committed); keep each `.env.example` up to date.
- Tests: unit-test every service rule (fees, status transitions, rating windows, permissions); write an API e2e test for every endpoint's auth and role rules; a Playwright test for each completed user flow.
- **E2E tests never touch the dev database.** Both suites use the test database (`TEST_DATABASE_URL`, `up_skills_hub_test`) and nothing else: Jest e2e builds its own app on it, and Playwright starts its own API on :4100 (`apps/web/e2e/start-api.mjs` rebuilds the test database from scratch: empty schema, migrations, seed) and its own web server on :3100, with a separate storage bucket and a test sender whose mail is cleared from Mailpit afterwards. Never run Playwright against the dev servers on :3000/:4000, never point test helpers at `DATABASE_URL`, and never seed test data into the dev database. Earlier runs did, and left hundreds of test accounts there. `pnpm test:e2e` runs the API suite first and Playwright after; don't run both by hand at once, as they share the test database.
- Small, focused commits written as `feat(api/tasks): enforce status transitions (FR-HIR-03)`.
- Never commit to `main`; it changes only through merged pull requests. Branch from an up-to-date `main` as `feat-<name>` (new capability), `bug-<name>` (fix) or `chore-<name>` (tooling, config, docs, deps, refactors, sample data). Skills: `new-branch`, `commit-changes`, `open-pr` (`.claude/skills/`).

## Commands

pnpm is pinned in `package.json` (`packageManager`); run `corepack enable pnpm` once if `pnpm` is not on your PATH.

Two project skills wrap the commands below: `run-project` (`.claude/skills/run-project`: diagnose, prepare, start, status and stop the stack) and `check-project` (`.claude/skills/check-project`: every check before saying work is done).

- `pnpm dev` (runs api on :4000 and web on :3000 through Turborepo), `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` (API e2e, then Playwright, both on the test database only; Playwright starts its own servers on :4100 and :3100, so the dev stack can keep running). One spec: `pnpm --filter web exec playwright test e2e/courses.spec.ts`. To watch the flows: `pnpm --filter web test:e2e:ui` (Playwright's UI: pick tests, watch each step, time-travel through them), `test:e2e:headed` (a visible browser, one test at a time) and `test:e2e:report` (the last run's HTML report, with traces of failures).
- `docker compose up -d` starts Postgres on host port 5434 (databases `up_skills_hub` and `up_skills_hub_test`), the SeaweedFS S3 API on 9100 (its file browser for uploads at http://localhost:8888/buckets/up-skills-hub/) and Mailpit on 1025 (SMTP) / 8025 (web UI). Host ports can be changed with the variables in `docker-compose.yml`.
- `pnpm --filter api db:migrate`, `pnpm --filter api db:migration:generate <Name>` (diff entities against the database), `pnpm --filter api db:migration:create <Name>` (empty migration), `pnpm --filter api db:seed` (dev accounts, and the program catalogue from `apps/api/src/database/seed-data`), `pnpm --filter api db:seed:programs` (adds missing programs only; safe in production), `pnpm --filter api db:create-admin <email>` (creates an admin and emails a temporary password; works in production), `pnpm --filter api certificates:reprint` (prints every certificate's current PDF again with the current template after a template change, keeping the REVOKED stamp; earlier files stay in storage, each reprint is audited; run once, works in production). The web app reads programs from the API, so course pages and the registration form need the API running.
- `pnpm --filter api openapi:export` then `pnpm --filter web api:generate` regenerates the typed client after an API contract change.
- `pnpm --filter web exec playwright install chromium` once before the first Playwright run.

- Deployment: Railway, described in `docs/deployment.md`. When the api starts in production it prepares the database first (`src/database/prepare-database.ts`): migrations, missing programs, and the first admin from `BOOTSTRAP_ADMIN_EMAIL`. `pnpm --filter api release` does the same as a command.

Keep this section accurate when scripts change.

## Working agreement

- Plan before large changes and wait for approval.
- Build in the SRD's phase order (section 12.1). Do not start a later phase's features without being asked.
- Open questions Q1–Q10 in SRD section 11 are not final. Use the SRD's proposed defaults, keep them configurable, and flag anything that depends on them.
- Before saying work is done, run lint, typecheck and tests for both apps, and say what you could not verify.
