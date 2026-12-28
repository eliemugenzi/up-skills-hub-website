# Screen map: Stitch ID → route, requirements, data

> **Codes:** `docs/screen-registry.md` is the source of truth for screen codes, export folder names and what is built. Several folders in `design/` were exported under a wrong code (A1–A3, AD3–AD5, Ad7); the registry maps each to its canonical code. Read it before building a screen, and use the registry's code in plans, commits and PRs.

Use the row for the screen you are building. Routes follow CLAUDE.md's project layout; routes marked *(proposed)* are not fixed by any doc, so mention them in your plan. Requirement IDs point to `docs/SRD.md`. The phase is from SRD §12.1: building a screen from a later phase is fine when the user asked for it, but say which earlier features it depends on (for example, a page that needs login when auth is not built yet).

"Data" says where the content comes from. **API** means the content is managed in the Admin Dashboard (SRD §2.1: no code change is needed to update it), so it must come from the NestJS API, never from message files or hard-coded arrays.

## Public website (`src/app/(public)/`, shared header and footer in `(public)/layout.tsx`)

| ID | Route | Requirements | Data | Phase | Notes |
| --- | --- | --- | --- | --- | --- |
| P1 | `/` | FR-HOME-01–09, FR-GLB-01–06 | API: hero text and image, published courses (max 9), featured testimonials, services, achievements | 2 | Builds the site header and footer used by every public page. |
| P2 | `/courses` | FR-CRS-01–03 | API: published courses in admin order | 2 | Mode, category, search and sort in URL search params. |
| P3 | `/courses/[slug]` | FR-CRD-01–04 | API: course by slug, related courses | 2 | Mode toggle changes the fee; outline button hidden when there is no PDF. |
| P4 | `/courses/[slug]/apply` *(proposed)* | FR-CRD-05 | API: course; submit creates a CourseApplication | 2 | `code.html` is the form, `feedback.html` the success state. |
| P5 | `/internship` | FR-INT-01, FR-INT-02 | API: editable programme text | 2 | |
| P6 | `/internship/apply` *(proposed)* | FR-INT-03 | Submit creates an InternshipApplication with CV upload | 2 | 3-step form; CV PDF max 5 MB. |
| P7 | `/services` | FR-SRV-01 | API: services | 2 | |
| P8 | Dialog on `/services` (`?request=<service-slug>` deep link) | FR-SRV-02 | Submit creates a ServiceRequest | 2 | The export shows the dialog over the Services page. |
| P9 | `/success-stories` | FR-STR-01–03 | API: testimonials, internship stories, projects | 2 | Tabs in a `?tab=` search param. |
| P10 | `/about` | FR-ABT-01 | API: mission, vision, team, achievements, approach | 2 | |
| P11 | `/contact` | FR-CNT-01–03 | API: contact details; submit creates a ContactMessage | 2 | Spam protection (honeypot); WhatsApp button is "Could". |

## Login and accounts (`src/app/(auth)/`)

| ID | Route | Requirements | Data | Phase | Notes |
| --- | --- | --- | --- | --- | --- |
| A1 | `/login` (`?as=trainee` or `employer`), `/admin/login` | FR-AUTH-01, 04, 07, 08 | Auth endpoints | 1 | Admin login reuses the form and is not linked from the site. |
| A2 | `/register/employer` | FR-AUTH-05 | Submit creates a pending employer | 1 | Includes the "under review" state. |
| A3 | `/forgot-password`, `/reset-password` | FR-AUTH-06 | Auth endpoints | 1 | Reset link valid 60 minutes. |
| A4 | `/first-login` | FR-AUTH-03 | Auth endpoints | 1 | Password rules: 8+ characters, letters and numbers. |

## Talent Marketplace (`src/app/(marketplace)/`, shared tabs header)

| ID | Route | Requirements | Data | Phase | Notes |
| --- | --- | --- | --- | --- | --- |
| M1 | `/talent` | FR-TAL-01–03 | API: public trainee profiles | 3 | Filters and page in URL params; 12 per page. |
| M2 | `/talent/[slug]` | FR-PRF-01–04, FR-PRF-02 | API: public profile (never phone or email) | 3 | Hire Now: visitors sign in as an employer and return; the invite dialog comes with PR 4. |
| M3 | `/jobs` | FR-JOB-01, 02 | API: open tasks | 3 (built) | Budget as ranges, not a slider. |
| M4 | `/jobs/[id]` | FR-JOB-03, 04 | API: task; apply creates an Application | 3 (built) | Apply drawer for trainees and interns; withdraw and apply again; banner for others. |
| M5 | `/jobs/new`, `/jobs/new/[id]` | FR-PST-01, 02, 05 | API: skills list, fee settings | 3 (built) | Fee preview uses fee settings from the API (never constants). Plain textarea, not rich text. |
| M6 | `/jobs/new/[id]/pay`, `/pay/simulated/[ref]` | FR-PST-03, NFR-05 | Payments API | 3 (built) | Simulated provider in every environment (labelled; never asks for a PIN or card number). Status changes only from signed webhooks; the page polls. |
| M7 | `/jobs/new/[id]/done`, `/receipts/[paymentId]` | FR-PST-03, 04, FR-EMP-04 | Payments API | 3 (built) | Printable receipt page. |

## Dashboards (`src/app/trainee/`, `src/app/employer/`, `src/app/admin/`, shared sidebar layout per role)

| ID | Route | Requirements | Phase |
| --- | --- | --- | --- |
| T1 | `/trainee` (home) | FR-TRN-01 | built |
| T6 | `/trainee/profile` | FR-TRN-01, FR-PRF-01 | 3 |
| T7 | `/trainee/program` | FR-TRN-01 | 4 (built; certificate not yet) |
| I1 | `/trainee` (intern home) | FR-INT-01 | built |
| I2 | `/trainee/internship` | FR-INT-01 | 4 (built; certificate not yet) |
| T2 | `/trainee/skills` (skills and portfolio on one page) | FR-TRN-02, 03 | 3 |
| T3 | `/trainee/jobs` | FR-TRN-04, 05 | 4 (built) |
| T4 | `/trainee/messages` | FR-TRN-07, FR-HIR-02 | 4 (built) |
| T5 | `/trainee/ratings` | FR-TRN-06, FR-HIR-05 | 4 (built) |
| E1 | `/employer` (home) | FR-EMP-01 | built |
| E7 | `/employer/company` | FR-EMP-07 | 3 (built) |
| E2 | `/employer/jobs` | FR-EMP-02, 03 | 3 (built) |
| E3 | `/employer/jobs/[id]/applicants` | FR-EMP-03, FR-HIR-01 | 4 (built) |
| E4 | `/employer/messages` | FR-EMP-05, FR-HIR-02 | 4 (built) |
| E5 | `/employer/jobs/[id]/complete` | FR-HIR-04, 05 | 4 (built) |
| E6 | `/employer/payments` | FR-EMP-04 | 4 (built) |
| AD1 | `/admin` | — | built |
| AD2 | `/admin/trainees`, `/admin/trainees/[id]` | FR-ADM-01 | built |
| AD3 | `/admin/employers`, `/admin/employers/[id]` | FR-ADM-02 | built |
| AD4 | `/admin/tasks`, `/admin/tasks/[id]` | FR-ADM-04 | 3 (built) |
| AD5 | `/admin/programs`, `/admin/programs/[id]`, `/admin/programs/internship` | FR-ADM-03 | built |
| AD6 | `/admin/payments` | FR-ADM-05 | 3 (built) |
| AD7 | `/admin/registrations` | FR-ADM-07 | built |
| AD8 | `/admin/reports` | FR-ADM-09 | 4 (built) |
| AD9 | `/admin/content` | FR-ADM-08 | built |
| AD10 | `/admin/inbox` (contact messages, service requests) | FR-ADM-07 | built |
| AD11 | `/admin/settings` (admin users, fees, my account) | FR-ADM-10, FR-ADM-05 | built (posting fees editable) |
| AD12 | `/admin/stories` | FR-ADM-08 | built |
| AD13 | `/admin/services` (services, partners) | FR-ADM-08 | built |
| AD14 | `/admin/disputes`, `/admin/disputes/[id]`, `/admin/disputes/reviews` | FR-ADM-06, FR-HIR-07 | 4 (built) |

All dashboard data comes from the API behind the role's login. Tables follow DESIGN.md §6 (Tables) and every list needs empty, loading and error states.

## Shared and mobile screens

| ID | What to build |
| --- | --- |
| S1–S4 | Not new routes. Mobile references for P1, P3, M3/M4 and the trainee dashboard: use them to check your responsive layout at 360px. |
| S5 | `src/app/not-found.tsx`, `src/app/error.tsx` and `(public)/error.tsx` (built, components in `src/components/errors/`); maintenance page `src/app/maintenance/page.tsx` (built), shown by `src/proxy.ts` while AD11 maintenance mode is on. |
| S6 | `src/components/ui/empty-state.tsx`, used by every list. |
