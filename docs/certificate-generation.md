# Up Skills Hub - Online Certificates SRD

Dec 28, 2026 · @Elie Mugenzi

Trainees and interns will request their certificate of completion online; a trainer confirms the work, an admin gives final approval, and the platform issues a PDF certificate with a unique ID and a QR code that anyone can verify at `/verify`. This document specifies that feature for the Up Skills Hub website and extends the main SRD.

## 1. Introduction

### 1.1 Purpose

Today certificates are prepared by hand. The feature replaces that with one online flow: request → trainer review → admin approval → automatic PDF → public verification. It gives Up Skills Hub a record of every certificate issued and lets employers check that a certificate is genuine in seconds.

### 1.2 Scope

In scope:

- A certificate request form for trainees and interns, with status tracking, editing and cancelling.
- Trainer review and admin approval of requests.
- Automatic generation of the certificate PDF from the official template, with dynamic fields, a unique certificate ID and a QR code.
- A “My Certificates” area for trainees and interns: list, details, download, verify and share.
- An admin certificate management area: view, search, filter, generate, edit, revoke and download.
- A public verification page at `/verify` (certificate number or QR code).

Out of scope: online payment of any certificate fee, printed certificates and delivery, and certificates for employers.

### 1.3 Definitions

| Term | Meaning |
| --- | --- |
| Certificate request | What a trainee or intern submits to ask for a certificate. Has its own status until a certificate is issued. |
| Certificate | The issued document: a PDF generated from the official template, with a unique certificate ID, issue date and QR code. |
| Certificate ID | Unique, permanent number printed on the certificate, e.g. `USH-2026-WD-000004`. |
| Trainer | Up Skills Hub staff member who teaches or mentors trainees and interns and confirms that their work is complete. |
| Program label | The text printed after “For successfully completing the”, e.g. “Training Program / Web Design” or “Academic Internship / ICT & Technology”. |
| Revocation | Cancelling an issued certificate. It stays in the records but verifies as “Revoked”. |

### 1.4 Source documents

- “Up Skills Hub Online Certificate Add Feature” (4-page feature request, Dec 2026).
- The official certificate template image (Dec 2026).
- Up Skills Hub Website SRD, the main requirements document this one extends.

Requirement IDs in this document start with `FR-CRT` (functional) and `NFR-CRT` (non-functional).

## 2. Roles and permissions

The feature request adds one role the main SRD does not have: the **Trainer**, who reviews requests before the Admin. Trainers sign in through the staff login and see only the requests of the programs or interns assigned to them.

| Capability | Trainee / Intern | Trainer | Admin | Public visitor |
| --- | --- | --- | --- | --- |
| Submit a certificate request | Own requests | No | No | No |
| View, edit (while Pending Review) or cancel a request | Own requests | No | View all | No |
| Review a request: approve for admin, ask for changes, reject | No | Assigned requests | All requests | No |
| Give final approval and issue the certificate | No | No | Yes | No |
| Generate a certificate without a request | No | No | Yes | No |
| Edit an issued certificate (re-issues the PDF) | No | No | Yes | No |
| Revoke a certificate | No | No | Yes | No |
| View, download and share own certificates | Yes | No | All | No |
| Verify a certificate at `/verify` | Yes | Yes | Yes | Yes |
| Manage trainers and their assignments | No | No | Yes (AD11 Settings) | No |

### 2.1 Trainer accounts

Trainer is a confirmed user role (decided on 28 Dec 2026). Trainers are Up Skills Hub staff who teach programs or mentor interns; they review certificate requests and have no access to admin pages.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CRT-44 | An Owner or Admin creates trainer accounts in AD11 Settings (Invite → role “Trainer”): full name, email, the programs they teach and the interns they mentor. The trainer receives an email to set a password and turn on two-step verification. | Must |
| FR-CRT-45 | Trainers sign in through the staff login (`/admin/login`) and land on their own area at `/trainer`, never on admin pages. | Must |
| FR-CRT-46 | The trainer area has a sidebar with: Review queue (home, with a pending count), My trainees & interns (people in their assigned programs, with their request status), Reviewed (their past decisions), and My account. | Must |
| FR-CRT-47 | A trainer sees only the requests and people assigned to them. Reassigning a program moves its open requests to the new trainer. | Must |
| FR-CRT-48 | Admins can deactivate a trainer; their open requests move to the admin approval queue until reassigned. | Must |

## 3. Certificate lifecycle

A request moves through review by the trainer and the admin; only the admin’s approval creates the certificate.

![Diagram: A certificate is issued only after the trainer and the admin both approve (certificate lifecycle · 7 statuses)](images/chart-070cca7bfc0e5763.png)

+ trainee or intern submits
+ In review
  + Pending Review · trainer checks
  + Pending Approval · admin approves
+ Issued (highlighted) · certificate is valid
+ Revoked · shows as revoked
+ Cancelled · by the trainee
+ Changes Requested · edit and resubmit
+ Rejected · reason is sent
+ trainee or intern submits → Pending Review
+ Pending Review → Pending Approval
+ Pending Approval → Issued: issue
+ Issued → Revoked: revoke
+ In review → Cancelled
+ In review → Changes Requested
+ Changes Requested → In review
+ In review → Rejected

The trainer and the admin can each send a request back for changes or reject it; the person can cancel any time before the certificate is issued. Once issued, a certificate can only be revoked, never deleted.

| Status | Meaning | Who acts next |
| --- | --- | --- |
| Pending Review | Submitted; waiting for the trainer | Trainer |
| Changes Requested | Sent back with a note | Trainee / intern |
| Pending Approval | Trainer approved; waiting for the admin | Admin |
| Rejected | Refused with a reason; a new request is possible | Trainee / intern |
| Cancelled | Withdrawn by the person before issue | None |
| Issued (Valid) | Certificate generated and verifiable | None |
| Revoked | Certificate cancelled by an admin; verifies as Revoked | Admin (can restore) |

## 4. Certificate request form

The form lives in the trainee and intern dashboards at **My Certificates → Request certificate** (route `/trainee/certificates/request`). It has five sections, in the order of the feature request.

| ID | Section | Requirement | Priority |
| --- | --- | --- | --- |
| FR-CRT-01 | 1. Trainee / intern information | **Name on certificate** (required, pre-filled from the account, editable, helper “Write your name as you want it to appear on the certificate”, max 60 characters). **Trainee or Intern ID** (required, read-only, filled from the account, shown in capital letters). | Must |
| FR-CRT-02 | 1. Program | **Program** (required), one choice from a grouped list: *Training Programs* (every training program except the internship, shown as “Training Program / \<name>”), *Language & Exam Programs* (each level or exam preparation, shown as “Language Program / \<name>”), *Academic Internship* (“Academic Internship / ICT & Technology” or “Academic Internship / Business & Management”). The programs the person is enrolled in are listed first. | Must |
| FR-CRT-03 | 1. Dates | **Start date** and **End date** (required, date pickers). End date must be after start date and not in the future. Pre-filled from the enrolment when known. | Must |
| FR-CRT-04 | 2. Completion information | **Project name** (required), **Project description** (required, max 1,000 characters), **What did you accomplish during the training or internship?** (required, max 1,500 characters), **Final project / work link** (optional URL), **Live project link** (optional URL). | Must |
| FR-CRT-05 | 3. Required documents (interns only) | **Final report** and **Logbook** uploads, both required for interns (PDF or DOCX, max 10 MB each). The section is hidden for trainees. | Must |
| FR-CRT-06 | 4. Self-declaration | Required checkbox: “I confirm that I have completed my training/internship/project and that the information and documents provided are accurate.” | Must |
| FR-CRT-07 | 5. Request certificate | The button “Request certificate” submits the form and shows: **Certificate Request Submitted** — “Your certificate request has been submitted successfully and is now Pending Review. Your trainer will review your training or internship completion before the request is sent to the administrator for final approval.” | Must |
| FR-CRT-08 | Status and actions | After submitting, the person sees “Certificate Request Status: Pending Review” and three actions: **View request**, **Edit request** (only while Pending Review), **Cancel request** (with a confirmation). | Must |
| FR-CRT-09 | One request per program | A person can have only one open request per program. A new request for the same program is possible after a rejection or cancellation. | Must |
| FR-CRT-10 | Changes requested | When a trainer or admin asks for changes, the request returns to the person with the reviewer’s note; editing and resubmitting sends it back to Pending Review. | Must |

## 5. Trainer review and admin approval

Every request passes two checks: the trainer confirms the training or internship was really completed, then the admin gives final approval, which issues the certificate.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CRT-11 | Trainers see a review queue of Pending Review requests for their assigned programs and interns, with the person, ID, program, dates, project, accomplishments, links and (for interns) the final report and logbook. | Must |
| FR-CRT-12 | A trainer can: **Approve for admin** (status becomes Pending Approval), **Request changes** (a note is required; status becomes Changes Requested), or **Reject** (a reason is required; status becomes Rejected). | Must |
| FR-CRT-13 | The admin sees an approval queue of Pending Approval requests with the trainer’s decision, name and comment, and a live preview of the certificate exactly as it will be printed. | Must |
| FR-CRT-14 | The admin can: **Approve and issue** (generates the certificate and PDF, status Issued), **Request changes** or **Reject**, with the same note rules. The admin may correct the name, program label or dates before issuing; corrections are logged. | Must |
| FR-CRT-15 | If no trainer is assigned to a program, its requests go straight to the admin queue, and the admin can review them in the trainer’s place. | Should |
| FR-CRT-16 | Every decision records who made it, when and the note, and is shown to the person on their request page (except internal admin notes). | Must |
| FR-CRT-17 | Queues show waiting time; requests waiting more than 5 working days are highlighted. | Should |

## 6. Certificate template and generation

The PDF reproduces the official template exactly: A4 landscape, cream background, a navy outer frame with a thin gold inner frame and gold corner accents, a serif title, and the signatures, seal, logo and QR code along the bottom.

### 6.1 Layout, top to bottom

| Zone | Content | Style |
| --- | --- | --- |
| Top corners | Left: “Certificate ID: USH-2026-WD-000004”. Right: “Issue Date: 27 Sept 2026”. | Small bold sans serif, navy |
| Title | “Certificate of Completion”, with a gold rule and a small gold ornament beneath | Large bold serif, navy |
| Award line | “THIS CERTIFICATE IS AWARDED TO” | Small caps sans serif, wide letter spacing, grey |
| Name | The recipient’s name | Large bold serif, navy |
| Body | “For successfully completing the {Program label} at Up Skills Hub. The recipient has successfully fulfilled all program requirements, including practical training, project-based learning, assessments, and competency evaluations, demonstrating the knowledge, technical skills, and professional standards expected of the program.” | Serif, centred, 4 lines |
| Dates | “Start Date: 17 Sept 2026” and “End Date: 20 Sept 2026” | Bold labels, regular values |
| Bottom row | Left: CEO signature over a line, “Clarisse Uwizeyimana · FOUNDER & CEO”. Centre: company seal, logo badge, QR code with “Scan to verify”. Right: Program Director signature, “Christophe Nshimiyimana · PROGRAM DIRECTOR”. | Names bold, titles small caps |
| Footer | “Up Skills Hub, Remera, Kigali, Rwanda” and “website · email · +250 781 796 283” under a thin rule | Small grey sans serif |

### 6.2 Dynamic and fixed content

| Content | Dynamic? | Source |
| --- | --- | --- |
| Recipient name | Yes | “Name on certificate” from the request (admin can correct it) |
| Program label | Yes | The program chosen in the request |
| Start date, end date | Yes | The request |
| Certificate ID | Yes | Generated at issue (6.3) |
| Issue date | Yes | Date the admin approves |
| QR code | Yes | Points to the certificate’s verification page |
| CEO signature, Program Director signature | No | Fixed image files with the printed names and titles |
| Logo, company seal | No | Fixed image files |
| Website, email, phone, location | No | Fixed text, editable only by a developer |

### 6.3 Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CRT-18 | **Certificate ID** format `USH-{YEAR}-{PROGRAM CODE}-{NUMBER}`: issue year, the program’s code from main SRD 5.1 (e.g. WD for Web Design, FD for Frontend Development, ICT or BM for internships), and a 6-digit sequence that never repeats (e.g. `USH-2026-WD-000004`). IDs are never reused, even after revocation. | Must |
| FR-CRT-19 | **Program label** text: “Training Program / {program}”, “Language Program / {level or exam}”, or “Academic Internship / ICT & Technology” or “/ Business & Management”. | Must |
| FR-CRT-20 | **QR code** encodes the public URL `https://{site}/verify/{certificate ID}`; scanning it opens the verification result directly. | Must |
| FR-CRT-21 | The PDF is generated on the server from an HTML template at A4 landscape (297 × 210 mm), with fonts embedded, and stored; downloads always return the stored file. Editing a certificate regenerates and replaces the stored PDF and keeps the old version in history. | Must |
| FR-CRT-22 | Long names shrink to fit one line (minimum 28 pt); long program labels wrap without moving the bottom row. | Must |
| FR-CRT-23 | Dates print as “17 Sept 2026” (day, short month, year). | Must |
| FR-CRT-24 | Signatures, seal and logo are transparent PNG or SVG files at print resolution (at least 300 dpi), stored as fixed template assets. | Must |

The gold ornament under the title appears as a stray “V” character in the supplied template image; the built template will use a proper vector ornament.

## 7. My Certificates, certificate details and sharing

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CRT-25 | A **My Certificates** item in the trainee and intern sidebar opens `/trainee/certificates`, with two sections: **Certificates** (issued) and **Requests** (open, changes requested, rejected, cancelled), and a “Request certificate” button. | Must |
| FR-CRT-26 | Each issued certificate shows as a card with a thumbnail of the PDF, program label, certificate ID, issue date and status (Valid or Revoked), and the actions **View details**, **Download**, **Verify**, **Share**. | Must |
| FR-CRT-27 | The **certificate details page** (`/trainee/certificates/{id}`) shows student name, course (program label), certificate number, issue date, start and end dates, status, the QR code, a full-size preview and a **Download PDF** button. | Must |
| FR-CRT-28 | **Share** offers: copy the verification link, share to LinkedIn (“Add to profile” with the certificate name, issuing organisation Up Skills Hub, issue date, credential ID and URL), WhatsApp and email. | Must |
| FR-CRT-29 | **Verify** opens the public verification result for that certificate in a new tab. | Must |
| FR-CRT-30 | A revoked certificate stays listed with a “Revoked” badge and the reason; it cannot be downloaded or shared. | Must |

## 8. Admin certificate management

A **Certificates** item in the admin sidebar (route `/admin/certificates`) has three tabs: Requests (the approval queue in section 5), Certificates (all issued), and Trainers (who reviews which program).

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CRT-31 | **View all certificates** in a table: certificate ID, recipient, Trainee or Intern ID, program label, issue date, issued by, status (Valid, Revoked). | Must |
| FR-CRT-32 | **Search** by certificate ID, name or Trainee/Intern ID; **filter** by program, kind (trainee, intern), status and issue-date range. Export to CSV. | Must |
| FR-CRT-33 | **Generate certificate** without a request (for example for past graduates): choose the person or type a name, program, dates; preview; issue. | Must |
| FR-CRT-34 | **Edit certificate**: correct the name, program label or dates with a required reason; the PDF is regenerated, the certificate ID stays the same, and the change is logged. | Must |
| FR-CRT-35 | **Revoke certificate** with a required reason and confirmation (“This certificate will show as Revoked to anyone who verifies it.”). Revocation can be undone by the Owner only. | Must |
| FR-CRT-36 | **Download PDF** of any certificate, singly or as a ZIP for a filtered list. | Must |
| FR-CRT-37 | **Trainers tab**: add a trainer (name, email; they sign in with the staff login) and assign programs and interns to them. | Must |

## 9. Public verification page

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CRT-38 | `/verify` is public (no sign-in) and offers two ways to check a certificate: type the **certificate number**, or **scan the QR code** with the device camera. Scanning with a phone camera app also works, because the QR opens `/verify/{certificate ID}` directly. | Must |
| FR-CRT-39 | A valid result shows only: **student name**, **course** (program label), **issue date** and **certificate status** (“Valid”), with a clear green confirmation and the Up Skills Hub logo. It also shows the certificate number checked. | Must |
| FR-CRT-40 | A revoked certificate shows the same fields with a red “Revoked” status and the revocation date (not the internal reason). | Must |
| FR-CRT-41 | An unknown number shows **“Certificate Not Found”** with a hint to check the format (`USH-2026-WD-000004`) and a contact link. | Must |
| FR-CRT-42 | Input is case-insensitive and trims spaces; lookups are rate-limited (e.g. 30 per minute per IP) to stop number guessing. | Must |
| FR-CRT-43 | The page never shows email, phone, Trainee/Intern ID, project details or documents. | Must |

## 10. Data model, notifications and quality

### 10.1 Data model

| Entity | Key fields | Relationships |
| --- | --- | --- |
| CertificateRequest | user\_id, name\_on\_certificate, program\_ref (program id, language option or internship track), program\_label, start\_date, end\_date, project\_name, project\_description, accomplishments, final\_project\_url, live\_project\_url, final\_report\_file, logbook\_file, declaration\_accepted, status, submitted\_at | User; many RequestReview; optional Certificate |
| RequestReview | request\_id, reviewer\_id, role (trainer, admin), decision (approve, changes, reject), note, internal\_note, created\_at | CertificateRequest, User |
| Certificate | certificate\_id (unique), request\_id (nullable for admin-generated), user\_id (nullable), recipient\_name, program\_label, program\_code, start\_date, end\_date, issue\_date, pdf\_file, status (valid, revoked), revoked\_at, revoke\_reason, issued\_by | User; many CertificateVersion |
| CertificateVersion | certificate\_id, pdf\_file, changed\_fields, reason, changed\_by, created\_at | Certificate |
| TrainerAssignment | trainer\_user\_id, program\_id or intern\_user\_id | User, Program |
| Program (existing, new field) | certificate\_code (2–4 letters, unique) | Certificate |
| CertificateCounter | year, last\_number | Used to generate the 6-digit sequence safely |

### 10.2 Notifications

| Event | Who is notified | Channel |
| --- | --- | --- |
| Request submitted | Trainee/intern (confirmation), assigned trainer | Email + in-app |
| Approved by trainer | Admins; trainee/intern | Email + in-app |
| Changes requested or rejected | Trainee/intern, with the note | Email + in-app |
| Certificate issued | Trainee/intern, with the PDF link and verification link | Email + in-app |
| Certificate edited or revoked | Trainee/intern | Email |

### 10.3 Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-CRT-01 | Certificate IDs are generated inside a database transaction so two approvals can never get the same number. |
| NFR-CRT-02 | Issued PDFs are stored privately; downloads go through signed, short-lived links for the owner and admins. The public page shows data only, never the file. |
| NFR-CRT-03 | Uploaded reports and logbooks accept PDF or DOCX up to 10 MB, are scanned for type, and are visible only to the owner, assigned trainer and admins. |
| NFR-CRT-04 | PDF generation finishes within 10 seconds; the admin sees a progress state and an error message if it fails, and can retry. |
| NFR-CRT-05 | The verification page loads in under 2 seconds on 4G and works on phones, including camera QR scanning. |
| NFR-CRT-06 | Every issue, edit, revoke and review is written to the audit log. |
| NFR-CRT-07 | The printed PDF matches the official template at 100% scale; text stays selectable and fonts are embedded. |

## 11. Conflicts with the main SRD and open questions

One point in the feature request still contradicts what is already built (CQ2) and needs a decision before development; the ID format (CQ1) and the Trainer role (CQ3) are decided. The proposed defaults are used in this document until confirmed.

| # | Question | Proposed default |
| --- | --- | --- |
| CQ1 | **Trainee and Intern ID format.** Decided on 28 Dec 2026: `USH-{YEAR}-{TRA\|INT}-{PROGRAM CODE}-{NNNN}`, e.g. `USH-2026-TRA-FD-0001`, `USH-2026-INT-ICT-0001`, `USH-2026-INT-BM-0001` (main SRD 5.1). | Agreed. Existing accounts keep their old ID as a login alias; the certificate request form shows the new ID. |
| CQ2 | **Contact details conflict.** The template footer shows www.upskillshub.com and info@upskillshub.com; the website uses upskillshub.info@gmail.com. Which email and domain are official? | Use the template’s www.upskillshub.com and info@upskillshub.com on certificates, and update the website once the domain email is live. |
| CQ3 | **New Trainer role.** Decided on 28 Dec 2026: Trainer is a new user role (see 2.1). | Agreed: trainers are staff accounts created in AD11 Settings with the role “Trainer”; admins can review in their place. |
| CQ4 | **Internship tracks.** The request lists only “ICT & Technology” and “Business & Management”, but the internship also covers Education, Health Sciences, Hospitality and other fields. | Add a third label “Academic Internship / Other Fields” until a full list is given. |
| CQ5 | **Program codes.** The same program codes are used in Trainee/Intern IDs and certificate IDs; the full list is in main SRD 5.1 (FD, ICT and BM given by the supervisor, the rest proposed). | Use the list in main SRD 5.1 until the supervisor confirms it (main SRD Q19); editable in AD5 by Owners only. |
| CQ6 | **Eligibility.** Must the program end, the fees be fully paid, or attendance be met before someone can request a certificate? | Requests open only after the program’s end date has passed; fee checks stay manual during trainer review. |
| CQ7 | **Signature and seal files.** High-resolution transparent signature images for Clarisse Uwizeyimana and Christophe Nshimiyimana, and the company seal, are needed. | Use the template image crops for development only; replace with the original files before launch. |
| CQ8 | **Certificate fee.** Is there a fee for issuing a certificate? | No fee. |
| CQ9 | **Name on certificate.** Can the person write any name, or must it match their registration? | Pre-filled from the account; changes are allowed but highlighted to the trainer and admin. |

## 12. Implementation plan

### 12.1 New screens

Seven new screens and one update need designs; the certificate itself is built directly from the official template image, not redesigned.

| Code | Screen | Route | States to design | Requirements |
| --- | --- | --- | --- | --- |
| T8 | My Certificates | `/trainee/certificates` | certificates, requests, empty | FR-CRT-25, 26, 30 |
| T9 | Request a certificate | `/trainee/certificates/request` | trainee form, intern form (documents section), submitted, changes requested | FR-CRT-01–10 |
| T10 | Certificate details | `/trainee/certificates/{id}` | valid, share dialog, revoked | FR-CRT-27–29 |
| TR1 | Trainer review queue | `/trainer/requests` | queue, request detail, request-changes dialog, empty | FR-CRT-11, 12, 16, 17 |
| AD15 | Certificates (admin) | `/admin/certificates` | approval queue with preview, all certificates, generate drawer, edit drawer, revoke dialog, trainers tab | FR-CRT-13–15, 31–37 |
| S7 | Verify a certificate | `/verify`, `/verify/{id}` | search, scanning, valid, revoked, not found, mobile | FR-CRT-38–43 |
| CT1 | Certificate PDF template | (server-generated) | built from the template image | FR-CRT-18–24 |
| TR2 | Trainer: My trainees & interns, Reviewed | /trainer/people, /trainer/reviewed | people list, reviewed history | FR-CRT-46, 47 |
| AD11 (update) | Settings: invite a trainer, assign programs | /admin/settings | invite-trainer drawer, trainer assignments | FR-CRT-37, 44, 48 |

### 12.2 Phases

1. **Decisions and assets (1–2 days).** Answer CQ1–CQ9 with the supervisor; collect the signature, seal and logo files and the program codes.
2. **Design (2 days).** Generate the seven screens and the AD11 update in the UI design tool with the same design system, named by code (T8, T9, T10, TR1, TR2, AD15, S7, AD11), and export them to `design/<code>-<name>/`. Add the rows to the screen tracker.
3. **Foundation build (2 days).** Data model, Trainer role and assignments, program codes, the certificate ID generator (with concurrency tests) and the PDF template CT1 with a preview endpoint; compare the PDF with the template image at 100%.
4. **Request flow (2 days).** T9 form with uploads and validation, T8 list and request actions, notifications for submission.
5. **Review and issue (2 days).** TR1 trainer queue, AD15 approval queue with live preview, issuing (PDF + email), edit and revoke with history.
6. **Verification and sharing (1 day).** S7 public page with QR scanning, T10 details page, LinkedIn and link sharing, rate limiting.
7. **Testing and review (1–2 days).** End-to-end test: an intern submits → trainer approves → admin issues → PDF downloads → QR verifies → admin revokes → QR shows Revoked. Supervisor review on the preview deployment.

### 12.3 Acceptance checklist

- [ ] A trainee and an intern can each submit, edit (while Pending Review) and cancel a request; interns cannot submit without the report and logbook.
- [ ] A trainer can approve, request changes or reject only their assigned requests.
- [ ] Issuing creates a unique ID in the agreed format, a PDF identical to the template, and an email to the recipient.
- [ ] Scanning the QR on a printed certificate opens a “Valid” result showing only name, course, issue date and status.
- [ ] Revoking changes the public result to “Revoked” immediately; unknown numbers show “Certificate Not Found”.
- [ ] Every decision, issue, edit and revocation appears in the audit log.
