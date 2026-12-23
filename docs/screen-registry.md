# Screen registry and next screens

This is the **source of truth for screen codes**. Stitch prompts, the folders in `design/`, the build skill (`.claude/skills/stitch-to-page/references/screen-map.md`), commit messages and pull requests all use the codes in this file. If `docs/stitch-screens.md` gives a screen a different code, this file wins.

Last updated 22 Dec 2026.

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
| AD2 | Trainees & Interns, account page | `/admin/trainees`, `/admin/trainees/[id]` | `AD2-admin-trainees-interns` | |
| AD7 | Registrations | `/admin/registrations` | `AD7-admin-registrations` | AD7 was planned as a single "Leads inbox". It now means Registrations; contact messages and service requests moved to AD10. |
| T1 | Trainee home | `/trainee` | `AD3-trainee-dashboard` | **exported as AD3.** T1 no longer includes the profile; that is T6. |
| I1 | Intern home | `/trainee` (intern account) | `AD4-intern-dashboard` | **exported as AD4** |
| E1 | Employer home | `/employer` | `AD5-employer-dashboard` | **exported as AD5** |

## 3. Where we are in the build plan

The SRD (section 12.1) builds in five phases:

| Phase | Scope | State |
| --- | --- | --- |
| 1. Foundation | Setup, design system, database, sign-in for all roles, admin user management | **Almost done.** Two pieces are missing: **employer approvals** (employers who sign up cannot be approved, so they can never sign in) and **admin users** (today only from the command line). |
| 2. Public site | All public pages and forms, **admin content management** | **Half done.** The pages and registrations work. But the site text, services, stories and partners still come from sample files in the code. The contact and service-request forms don't save anything. Phase 2 counts as done only when "every public page is editable from the Admin Dashboard and forms reach the Admin inbox". |
| 3. Marketplace | Trainee profiles, browse talent, post a job and pay the fee, task approval, browse jobs, applications | Not started |
| 4. Hiring and dashboards | Selection, messaging, completion, ratings, disputes, the rest of both dashboards, reports | Not started |
| 5. Launch | Content loading, QA, security, go-live | Not started |

**Next stage: finish Phase 1, then Phase 2.** That means seven admin screens (section 4). They need no marketplace and give the client what they need to run the site themselves. The marketplace (Phase 3) comes after; its codes are already reserved in section 5 so its prompts can be prepared early.

## 4. Batch 1: exported, being built

All seven screens below were exported on 23 Dec 2026 under the right codes. They are built in this order, one pull request each: **AD3 → AD11 → AD10 → AD13 → AD9 → AD12 → AD5**.

| Code | Export folder | Notes on the export |
| --- | --- | --- |
| AD3 | `AD3-employer-approvals` | `admin-employers-empty-state.html` is a copy of `deactivate-employer-dialog.html`, so the empty state is missing (built from the description below). The folder also holds two **E1** states, `employer-dashboard.html` and `employer-dashboard-pending-review.html`, built with AD3. |
| AD5 | `AD5-programs` | |
| AD9 | `AD9-site-content` | Tabs differ from the brief: Home hero · Home stats · What is Up Skills Hub · About: mission & vision · About: training approach · Team members · Contact details · Footer & social links. No Internship-page tab yet. |
| AD10 | `AD10-inbox` | |
| AD11 | `AD11-settings` | Shows Owner/Admin roles and "authenticator app or SMS"; see the decisions below. |
| AD12 | `AD12-success-stories` | Has a "Submissions (Soon)" tab, kept greyed out. |
| AD13 | `AD13-services-partners` | |

**Decisions (23 Dec 2026):**
- **AD9:** "Publish changes" saves and the public page updates at once. There are no drafts; "Discard" undoes unsaved edits.
- **AD9 Team:** built, and the About page gets a team section (FR-ADM-08, FR-ABT-01). This answers the open question below.
- **AD11:** one admin role (no Owner). Staff keep the emailed 6-digit code; no authenticator app or SMS. The security settings are shown, not edited.

The briefs below are what the designs were made from.


Every screen below is in the **admin dashboard**. The admin screens already built set the pattern; reuse it rather than redesigning:

- **Frame:**
  - Left sidebar, 248px wide, with groups: Overview · People · Learning · Content · Inbox · Marketplace · Reports/Settings.
  - Links to unbuilt pages are greyed out with a "Soon" tag.
  - Below 1024px the sidebar becomes a menu button.
  - No top bar: the page title is the first heading.
- **Lists:**
  - A toolbar with status tabs or a filter, then a search box (360px), then the page's single primary button on the right.
  - A table on wide screens and stacked cards on phones.
  - Every status badge shows its word, never colour alone.
- **Create and edit** open in a **right-side drawer**. A **confirm dialog** is used for anything destructive (deactivate, reject, delete). Reject, cancel and deactivate actions ask for a reason.
- **Files** (logos, PDFs, photos) open in a centred preview dialog. They never open in a new tab.
- **Every list** needs four states: empty, loading, error, and no results for a search.
- **Every action** is recorded in an activity log, shown on detail pages as "who did what, when".
- **Sample data:** realistic but invented Rwandan names, `+250 78x xxx xxx` numbers, and amounts in RWF written as `70,000 RWF`.

### AD3 Employer approvals → `/admin/employers`, `/admin/employers/[id]`
**Requirement:** FR-ADM-02. **Phase:** 1. **Sidebar:** People → Employers.

**Purpose.** Companies and individuals who registered on A2 wait here as *Pending*. The admin approves them, and the system emails a sign-in password. The admin can also reject them, with a reason that is emailed to them. Approved employers can be deactivated later.

**Content:**
- **Status tabs:** Pending (with a count) · Approved · Rejected · Deactivated.
- **Search** by company name, contact person or email.
- **Table columns:**
  - Employer: the name, with the type (*Company* or *Individual*) under it
  - Contact person, email, phone
  - TIN (companies only)
  - Requested on
  - Status
  - Actions
- **Detail page:**
  - Company details: name, type, TIN, website, description, contact person, email, phone.
  - Request date, and who approved it and when.
  - Activity log.
  - Buttons: **Approve** (primary), **Reject**, and **Deactivate** for approved accounts.

**States to export:**
- `code.html`: list with the Pending tab
- `detail.html`: a pending request
- `approve-dialog.html`: confirm, saying a password will be emailed
- `reject-dialog.html`: reason required
- `empty.html`: no pending requests

### AD10 Inbox: contact messages and service requests → `/admin/inbox`
**Requirement:** FR-ADM-07 (the part AD7 does not cover). **Phase:** 2. **Sidebar:** the Inbox group's two links open the two tabs.

**Purpose.** Messages from the Contact page (P11) and service requests from the Services page (P8) arrive here. Today those forms only pretend to send, so this screen is what makes them reach the office.

**Content:**
- **Tabs:** Contact messages · Service requests, each with a "new" count.
- **Status filter** for each item: New · In progress · Closed.
- **Contact message row:** name, email, phone (optional), subject, the first line of the message, received date, status.
- **Service request row:**
  - Name and organisation (optional)
  - The service requested (from the services list)
  - Budget in RWF (optional)
  - The first line of the description
  - Received date and status
- **Detail drawer (opens from a row):**
  - The full message or request
  - Buttons to change the status
  - Internal notes (a list plus "Add note")
  - "Reply by email" and "Call" links
  - Activity log
- **Export CSV** as the page's secondary button.

**States to export:**
- `code.html`: contact messages
- `service-requests.html`: the service requests tab
- `detail-drawer.html`
- `empty.html`

### AD5 Programs → `/admin/programs`, `/admin/programs/[slug]`
**Requirement:** FR-ADM-03. **Phase:** 2. **Sidebar:** Learning → Programs; Learning → Academic Internship opens the internship program's page.

**Purpose.** The catalogue has 41 training programs and the Academic Internship. Admins edit it here; today it can only be changed through a seed file.

**List:**
- Columns:
  - Number, name
  - Category (Software Development, Data & BI, …)
  - Modes (Online, Onsite)
  - Duration ("3 months")
  - Fee with frequency ("70,000 RWF / month", or "… once" for exam preparation)
  - Published / Hidden
  - How many people are enrolled
- Filters by category and published state, and search.
- Drag handles to reorder.

**Edit page (training program), in sections:**
- **Basics:** name, slug, category, icon, short description, level
- **Fees and duration:**
  - duration (number + weeks/months)
  - fee in RWF
  - payment frequency: Monthly or Once
  - option list (e.g. language levels)
- **Delivery:** modes, and the schedule per mode (days, time, campus for Onsite); "Start anytime" switch
- **Content** (each list editable with add/remove/reorder): overview, skills learned, jobs, tools, business ideas, requirements, FAQs
- **Media:** image, outline PDF (upload, preview, replace)
- **Publish switch,** and a "View on site" link

**Internship program:**
- Same basics, plus levels.
- Each level has: level, duration, program fee, mentorship fee, requirements.

**States to export:**
- `code.html`: list
- `edit.html`: a training program
- `internship.html`: internship edit
- `unpublish-dialog.html`

### AD9 Site content → `/admin/content`
**Requirement:** FR-ADM-08. **Phase:** 2. **Sidebar:** Content → Site content.

**Purpose.** Edit the text, figures and images shown on the public pages, without a developer.

**Layout.** One tab per page. Each tab is a form with "Save changes" and "View page" links. Unsaved changes are flagged.

**Tabs:**
- **Home:**
  - hero (overline, headline, highlighted words, subtext, image and its description)
  - intro heading and pillars (icon, title, text)
  - achievement figures (icon, value, label, short line)
- **About:** intro paragraphs, image, mission, vision, approach steps (title, text)
- **Internship page:**
  - intro, registration fee (RWF), flexible intake switch
  - steps (title, text) in order. These steps are also the stages interns see on their home.
  - benefits, accepted fields of study by area, journey words, image
- **Contact and social:**
  - phone, email, address, opening hours, map search text, area name, WhatsApp number
  - social links (LinkedIn, Instagram, YouTube, Facebook, X)

**States to export:**
- `code.html`: the Home tab
- `about.html`
- `internship.html`
- `contact.html`
- `unsaved-changes.html`: leaving with unsaved changes

### AD12 Success stories → `/admin/stories`
**Requirement:** FR-ADM-08 (testimonials, stories, projects). **Phase:** 2. **Sidebar:** Content → Success stories.

**Tabs:**
- **Testimonials:**
  - Fields: name, program, current role, quote, photo, testimonial graphic, cohort, track tag.
  - Type: Trainee testimonial or Internship story.
  - Switch: "Featured on Home".
- **CEO message:** name, role, quote, photo.
- **Projects:** title, description, image, technologies, trainees (name, with an optional link to their profile), live link.

Each tab is a list with add, edit (drawer), hide/show and reorder.

**States to export:**
- `code.html`: testimonials
- `projects.html`
- `testimonial-drawer.html`

### AD13 Services and partners → `/admin/services`
**Requirement:** FR-ADM-08 (services). **Phase:** 2. **Sidebar:** Content → Services.

**Tabs:**
- **Services:** name, slug, icon, summary, description, benefits, image, order, and how many requests each received (links to AD10).
- **Partners:** logo, name, website, order. Shown in the "Trusted by" strip on Home and Services.

**States to export:**
- `code.html`: services
- `service-drawer.html`
- `partners.html`

### AD11 Settings → `/admin/settings`
**Requirements:** FR-ADM-10 (admin users), FR-ADM-05 (fee settings). **Phase:** 1 for admin users; the fees tab is used from Phase 3. **Sidebar:** Settings.

**Tabs:**
- **Admin users:**
  - List: name, email, last sign-in, status.
  - **Add admin:** email and name. The system emails a temporary password; staff sign in with an emailed 6-digit code.
  - Deactivate, with a confirm dialog. You can't deactivate yourself.
- **Marketplace fees:**
  - posting fee percentage (default 1%)
  - minimum fee (500 RWF)
  - minimum budget (10,000 RWF)
  - a live example: "A 300,000 RWF task pays a 3,000 RWF fee"
- **My account:** name, email, change password.

**States to export:**
- `code.html`: admin users
- `add-admin-drawer.html`
- `fees.html`

### Open question for the client before AD9 is designed (answered: build the team section)
The sidebar has a **Team** link, but the public site no longer shows a team section, so there is nothing for it to manage. **Proposal:** retire the link. If the client wants a team section on About, it becomes P10 content and gets a tab in AD9.

## 5. Reserved codes for later phases

These codes are fixed now so later prompts and exports line up. Details come from `docs/SRD.md` and `docs/stitch-screens.md`.

| Code | Screen | Route | Requirements | Phase |
| --- | --- | --- | --- | --- |
| T6 | My profile: photo, bio, contact details, public profile switch | `/trainee/profile` | FR-TRN-01, FR-PRF-01 | 3 |
| T2 | Skills and portfolio | `/trainee/skills` | FR-TRN-02, 03 | 3 |
| M1 | Browse talent | `/talent` | FR-TAL-01–03 | 3 |
| M2 | Public trainee profile | `/talent/[slug]` | FR-PRF-01–04 | 3 |
| M5 | Post a job | `/jobs/new` | FR-PST-01, 02, 05 | 3 |
| M6 | Pay the posting fee | `/jobs/[id]/pay` | FR-PST-03 | 3 |
| M7 | Payment received, awaiting approval | `/jobs/[id]/payment-received` | FR-PST-03, 04 | 3 |
| AD4 | Task approvals | `/admin/tasks` | FR-ADM-04 | 3 |
| AD6 | Payments | `/admin/payments` | FR-ADM-05 | 3 |
| M3 | Browse jobs | `/jobs` | FR-JOB-01, 02 | 3 |
| M4 | Task details and apply | `/jobs/[id]` | FR-JOB-03, 04 | 3 |
| E2 | My jobs | `/employer/jobs` | FR-EMP-02 | 3–4 |
| E7 | Company profile | `/employer/profile` | FR-EMP-01 | 3 |
| T3 | My jobs (applications) | `/trainee/jobs` | FR-TRN-04, 05 | 4 |
| E3 | Applicants for a task | `/employer/jobs/[id]/applicants` | FR-EMP-03, FR-HIR-01 | 4 |
| T4 / E4 | Messages | `/trainee/messages`, `/employer/messages` | FR-HIR-02 | 4 |
| E5 | Complete a task and rate | `/employer/jobs/[id]/complete` | FR-HIR-04, 05 | 4 |
| T5 | Ratings | `/trainee/ratings` | FR-TRN-06, FR-HIR-05 | 4 |
| E6 | Payments | `/employer/payments` | FR-EMP-04 | 4 |
| T7 | My program | `/trainee/program` | FR-TRN-01 | 4 |
| I2 | My internship | `/trainee/internship` | FR-INT-01 | 4 |
| AD14 | Disputes and reviews | `/admin/disputes` | FR-ADM-06 | 4 |
| AD8 | Reports | `/admin/reports` | FR-ADM-09 | 4 |
| S5 | 404 and error page | none | NFR | any |
| S6 | Empty states sheet | none | NFR | any |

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
