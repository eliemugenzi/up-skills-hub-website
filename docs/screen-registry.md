# Screen registry and next screens

This is the **source of truth for screen codes**. Stitch prompts, the folders in `design/`, the build skill (`.claude/skills/stitch-to-page/references/screen-map.md`), commit messages and pull requests all use the codes in this file. If `docs/stitch-screens.md` gives a screen a different code, this file wins.

Last updated 25 Dec 2026.

## 1. Naming rules

1. **A code is an area prefix plus a number:** `AD3`, `T6`, `P11`. Write it in capitals with no leading zero and no space.

   | Prefix | Area | Who sees it | Route |
   | --- | --- | --- | --- |
   | `P` | Public website | everyone | `/…` |
   | `A` | Sign-in and accounts | visitors | `/login`, `/register/…` |
   | `M` | Talent marketplace | visitors, trainees, employers | `/talent`, `/jobs` |
   | `T` | Trainee dashboard, also used by interns | trainees and interns | `/trainee/…` |
   | `I` | Pages that only interns see | interns | `/trainee/…` |
   | `E` | Employer dashboard | employers | `/employer/…` |
   | `AD` | Admin dashboard | admins | `/admin/…` |
   | `S` | Shared states (404, error, empty) | everyone | none |

2. **Codes are permanent.**
   - A code is never reused or renumbered, even if its screen is dropped. A dropped code is marked *retired*.
   - A new screen takes the **next free number** in its area (see section 5). Add it to this file before writing its prompt.
3. **One code is one page, meaning one route.**
   - The page's dialogs, drawers, tabs and states belong to the same code.
   - A list and the detail page it opens may share a code (for example AD2 covers `/admin/trainees` and `/admin/trainees/[id]`).
4. **Export folder:** `design/<CODE>-<area>-<screen-name-in-kebab-case>`, for example `design/AD3-admin-employer-approvals`. The code is always in capitals (`AD7`, never `Ad7`).
5. **Files inside a folder:**
   - `code.html` is the main state.
   - Every other state or variant is a separate named file: `detail.html`, `reject-dialog.html`, `empty.html`, `mobile.html`.
6. **Stitch screen name:** start it with the code (`AD3 Employer approvals`) so exports can be matched to their folder.

## 2. Screens already built

Every export in this table has been built. Six folders were exported under a wrong code. Their canonical codes are below. Renaming those folders is optional; always use the canonical code in new work.

| Code | Screen | Route | Export folder | Note |
| --- | --- | --- | --- | --- |
| P1 | Home | `/` | `P1-home` | |
| P2 | Programs list | `/courses` | `P2-courses` | |
| P3 | Program details | `/courses/[slug]` | `P3-course-details` | |
| P4 | Registration form (trainee) | `/register` | `P4-course-application` | |
| P5 | Academic Internship | `/internship` | `P5-internship-program` | |
| P6 | Registration form (intern) | `/register?track=internship` | `P6-internship-application` | Built as the same form as P4, with the internship preselected |
| P7 | Services | `/services` | `P7-services` | |
| P8 | Request a service (dialog) | `/services?request=<slug>` | `P8-request-service` | |
| P9 | Success stories | `/success-stories` | `P9-success-stories` | |
| P10 | About us | `/about` | `P10-about-us` | |
| P11 | Contact | `/contact` | `P11-contact` | |
| A1 | Sign in (trainee/intern, employer, staff) | `/login`, `/admin/login` | `A1-login-trainee`, `A1-login-trainee-employer`, `A1-staff-login` | |
| A2 | Register as employer | `/register/employer` | `A3-register-as-employer` | **exported as A3** |
| A3 | Forgot and reset password | `/forgot-password`, `/reset-password` | `A2-forgot-reset-password` | **exported as A2** |
| A4 | First sign-in: set a new password | `/first-login` | `A1-trainee-first-login` | **exported as A1** |
| AD1 | Admin overview | `/admin` | `AD1-admin-overview` | |
| AD2 | Trainees & Interns, account page | `/admin/trainees`, `/admin/trainees/[id]` | `Ad2-admin-trainees-interns` | |
| AD7 | Registrations | `/admin/registrations` | `Ad7-admin-registrations` | AD7 was planned as a single "Leads inbox". It now means Registrations; contact messages and service requests moved to AD10. |
| T1 | Trainee home | `/trainee` | `AD3-trainee-dashboard` | **exported as AD3.** T1 no longer includes the profile; that is T6. |
| I1 | Intern home | `/trainee` (intern account) | `AD4-intern-dashboard` | **exported as AD4** |
| E1 | Employer home | `/employer` | `AD5-employer-dashboard` | **exported as AD5.** The pending-review and approved states come from `AD3-employer-approvals` |
| AD3 | Employer approvals | `/admin/employers`, `/admin/employers/[id]` | `AD3-employer-approvals` | PR #17 |
| AD11 | Settings: admin users, my account, security, fees | `/admin/settings` | `AD11-settings` | PR #18; posting fees editable with history in Phase 3 PR 3 |
| AD10 | Inbox: contact messages and service requests | `/admin/inbox` | `AD10-inbox` | PR #19 |
| AD13 | Services and partners | `/admin/services` | `AD13-services-partners` | PR #20 |
| AD9 | Site content and team | `/admin/content` | `AD9-site-content` | PR #21. Skills list tab added in Phase 3 (batch 2, PR 1) |
| AD12 | Success stories | `/admin/stories` | `AD12-success-stories` | PR #22. The "Submissions" tab stays greyed out ("Soon") |
| AD5 | Programs and Academic Internship | `/admin/programs`, `/admin/programs/[id]`, `/admin/programs/internship` | `AD5-programs` | PR #23 |

## 3. Where we are in the build plan

The SRD (section 12.1) builds in five phases:

| Phase | Scope | State |
| --- | --- | --- |
| 1. Foundation | Setup, design system, database, sign-in for all roles, admin user management | **Done** (25 Dec 2026). Every role signs in on Railway, which runs `main`. Employer approvals (AD3) and admin users (AD11) are built. |
| 2. Public site | All public pages and forms, **admin content management** | **Done** (25 Dec 2026). The site text, team, services, partners, stories, programs and internship are edited in the admin, and the contact and service-request forms reach the admin inbox (AD10) with an email alert to the admins. Two items stay in code on purpose: the registration fee and Mobile Money details, and the language-package notes on the Programs page. Senders of contact and service forms get an on-screen confirmation, not a receipt email (protects the sender reputation and the email quota until there is a verified domain). |
| 3. Marketplace | Trainee profiles, browse talent, post a job and pay the fee, task approval, browse jobs, applications | **In progress.** Batch 2's 13 designs were exported on 27 Dec 2026 (section 5). Built in 4 pull requests: profiles and skills → browse talent → post and pay → jobs and applying. |
| 4. Hiring and dashboards | Selection, messaging, completion, ratings, disputes, the rest of both dashboards, reports | Not started |
| 5. Launch | Content loading, QA, security, go-live | Not started |

**Current stage: Phase 3, the marketplace (batch 2).** Build order, one pull request each:
1. **T6, T2 and the AD9 Skills tab:** trainee profiles, skills and portfolios. *Built (this PR).*
2. **M1, M2:** Browse talent and the public profile.
3. **E7, M5, M6, M7, AD4, AD6** and the editable AD11 fees: post a task, pay the fee, admin approval, payments.
4. **M3, M4, E2** and M2's "Hire Now" invite: browse jobs, apply, my jobs.

**Decisions for batch 2 (27 Dec 2026):**
- **Payments:** a fake provider behind the provider interface until Up Skills Hub has a merchant account (SRD Q2); production keeps posting off until then.
- **Refunds:** rejecting a task requests a refund at once; AD6 shows pending, refunded or failed, with Retry and "Mark refunded manually" (SRD Q3).
- **AD11 Fees:** only the posting fee %, minimum fee and minimum budget become editable. The registration fee and MoMo details stay in code.
- **T6/T2:** interns get the same profile and appear in Browse Talent as "Intern". The name and member ID are read-only (admins correct them). A profile is public once it has a photo, a bio and a skill and the switch is on (FR-TAL-03); its address (`/talent/<name-slug>`) is fixed the first time it goes public. Up to 10 skills; projects are reordered with Move up/down; project images up to 5, 5 MB each. Profile files are private: served to the owner now, and to the public only while the profile is public (PR 2).
- **Skills list:** seeded once with 70 skills in the 9 training categories, drawn from the programs taught; admins add, rename, move, hide and merge. Hidden skills stay on profiles but can't be added again; merging moves every profile and project to the target.

## 4. Batch 1: built (23–25 Dec 2026)

The seven admin screens exported on 23 Dec 2026 were built in this order, one pull request each: **AD3 → AD11 → AD10 → AD13 → AD9 → AD12 → AD5** (PRs #17–#23; see section 2). Their briefs are in this file's history (commit `edf3ca5`).

**Header for signed-in users (25 Dec 2026, FR-GLB-04):** "Login" becomes the user's name with My Dashboard and Log out. The header buttons depend on the role, a deviation from FR-GLB-02: visitors see both, trainees and interns only "Register / Join Training", employers only "Hire Talent", and admins neither.

**Decisions taken while building them:**
- **AD3:** the export's empty state was a copy of the deactivate dialog, so the empty state was built from the brief.
- **AD9:** "Publish changes" saves and the public page updates at once; no drafts. "Discard" undoes unsaved edits. The Team tab was built and the About page got a team section (FR-ADM-08, FR-ABT-01). The hero buttons stay fixed. The Internship page's text is edited in AD5, not AD9.
- **AD10:** stored messages, internal notes and an activity log; every active admin gets an email alert; no receipt email to the sender.
- **AD11:** one admin role (no Owner). Staff keep the emailed 6-digit code; no authenticator app or SMS. The security settings are shown, not edited. Changing your own password signs out your other sessions.
- **AD12:** stories start empty (no invented people); a story can only be published once the person's consent is recorded.
- **AD13:** the six services can be edited and hidden, not added or deleted. Logos are PNG, JPG or WebP only (no SVG). Order is changed with Move up/down.
- **AD5:** add, duplicate and unpublish; delete only when nobody registered or enrolled. The slug is fixed once published. Reordering stays within a category. Options in use can be hidden, not removed.

## 5. Reserved codes for later phases

These codes are fixed now so later prompts and exports line up. Details come from `docs/SRD.md` and `docs/stitch-screens.md`.

| Code | Screen | Route | Requirements | Phase |
| --- | --- | --- | --- | --- |
| T6 | My profile: photo, bio, location, public profile switch | `/trainee/profile` | FR-TRN-01, FR-PRF-01 | 3 (built) |
| T2 | Skills and portfolio | `/trainee/skills` | FR-TRN-02, 03 | 3 (built) |
| M1 | Browse talent | `/talent` | FR-TAL-01–03 | 3 (built) |
| M2 | Public trainee profile | `/talent/[slug]` | FR-PRF-01–04 | 3 (built; Hire Now for visitors, invites in PR 4) |
| M5 | Post a job | `/jobs/new`, `/jobs/new/[id]` | FR-PST-01, 02, 05 | 3 (built) |
| M6 | Pay the posting fee (simulated) | `/jobs/new/[id]/pay`, `/pay/simulated/[ref]` | FR-PST-03 | 3 (built) |
| M7 | Payment received, awaiting approval | `/jobs/new/[id]/done`, receipt `/receipts/[paymentId]` | FR-PST-03, 04, FR-EMP-04 | 3 (built) |
| AD4 | Task approvals | `/admin/tasks`, `/admin/tasks/[id]` | FR-ADM-04 | 3 (built) |
| AD6 | Payments (simulated) | `/admin/payments` | FR-ADM-05 | 3 (built) |
| M3 | Browse jobs | `/jobs` | FR-JOB-01, 02 | 3 (built) |
| M4 | Task details and apply | `/jobs/[id]` | FR-JOB-03, 04 | 3 (built; trainees and interns apply) |
| E2 | My jobs | `/employer/jobs` | FR-EMP-02, 03 | 3 (built; applicant counts open E3) |
| E7 | Company profile | `/employer/company` | FR-EMP-07 | 3 (built) |
| T3 | My jobs (applications) | `/trainee/jobs` | FR-TRN-04, 05 | 4 (built; payment and rating actions in PR 3) |
| E3 | Applicants for a task | `/employer/jobs/[id]/applicants`, index `/employer/applicants` | FR-EMP-03, FR-HIR-01 | 4 (built) |
| T4 / E4 | Messages | `/trainee/messages`, `/employer/messages` | FR-HIR-02 | 4 (built; live over WebSockets; the employer opens E5 from here; either side opens a dispute here) |
| E5 | Complete a task and rate | `/employer/jobs/[id]/complete` | FR-HIR-04, 05 | 4 (built; records the direct payment; "Open a dispute" up to 14 days after completion) |
| T5 | Ratings | `/trainee/ratings` | FR-TRN-06, FR-HIR-05 | 4 (built; rate dialog at `?rate=<task>`) |
| E6 | Payments | `/employer/payments` | FR-EMP-04 | 4 (built; fees and payments to trainees, CSV) |
| T7 | My program | `/trainee/program` | FR-TRN-01 | 4 (built; staff edit start date, schedule, topics and monthly fees on the admin trainee page's Program progress tab, announcements on the program edit page; fee due day in AD11 Fees; certificate pending new requirements) |
| I2 | My internship | `/trainee/internship` | FR-INT-01 | 4 (built; staff edit level, length, agreement, mentor (a Team member with a staff-only email), project, deliverables and their reviews, and the mentorship fee on the admin trainee page's Internship tab; interns upload deliverables; certificate pending new requirements) |
| AD14 | Disputes and reviews | `/admin/disputes`, `/admin/disputes/[id]`, `/admin/disputes/reviews` | FR-ADM-06, FR-HIR-07 | 4 (built; withdrawn returns the task to where it was, other outcomes close it as completed; hide/restore reviews with a reason) |
| AD8 | Reports | `/admin/reports` | FR-ADM-09 | 4 (built; SVG charts, no library; CSV per card and a combined export; no PDF) |
| S5 | 404 and error page | none | NFR | any (built: 404 with "Did you mean", search and signposts; 500 with a copyable reference on the public site and root, and the reference in the dashboard error panel; maintenance page at `/maintenance`, switched on in AD11 → Maintenance. The offline page is not built) |
| S6 | Empty states sheet | none | NFR | any (reference sheet: every list uses `EmptyState`; the admin review queues and reports use its wording) |

**Next free numbers:**

| Area | Next free | Retired |
| --- | --- | --- |
| P | P12 | |
| A | A5 | |
| M | M8 | |
| T | T8 | |
| I | I3 | |
| E | E8 | |
| AD | AD15 | |
| S | S7 | S1–S4: mobile references, not screens |
