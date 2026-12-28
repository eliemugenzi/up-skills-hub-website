# Up Skills Hub Website - Software Requirements Document

Dec 14, 2026 · @Elie Mugenzi

This document specifies everything a software engineer needs to build the new Up Skills Hub website: a public marketing site, a course catalogue, an internship programme, and a Talent Marketplace where employers post paid tasks for trainees. It is derived from the brief "Up Skills Hub Full Website Updated" and adds the detail, rules and acceptance criteria that the brief leaves open.

## Document control

| Item | Value |
| --- | --- |
| Product | Up Skills Hub website and Talent Marketplace |
| Document type | Software Requirements Document (SRD) |
| Version | 0.2 (draft for supervisor review). Adds the Trainer role, trainer assignment and online certificates. |
| Source | Up Skills Hub Full Website Updated (5-page brief) |
| Audience | Developers, designer, QA, Up Skills Hub management |
| Requirement IDs | Every requirement has an ID (for example FR-CRS-03). "Must" = required for launch; "Should" = expected, can slip to phase 2; "Could" = nice to have. |

## 1. Introduction

### 1.1 Purpose

The website has two jobs. It presents Up Skills Hub as an IT training centre that sells courses, internships and services. It also runs a Talent Marketplace where employers hire trained youth for paid tasks, which lets trainees build a public, rated portfolio.

### 1.2 Scope

In scope for this release:

- Public pages: Home, Courses, Course Details, Internship Program, Talent Marketplace, Job/Task details, Services, Success Stories, About Us, Contact, Login.
- Three authenticated areas: Employer Dashboard, Trainee Dashboard, Admin Dashboard.
- Lead capture forms: course applications, internship applications, service requests, contact messages.
- Marketplace workflow: task posting, 1% posting fee, admin approval, applications, selection, messaging, completion and two-way ratings.
- Trainer staff role and trainer assignment: every trainee and intern gets a trainer, suggested from their program or internship track when the account is created and changeable by the Admin at any time (section 5.2).
- Online certificates: certificate requests, Trainer review, Admin approval, PDF generation from the official template, My Certificates and public verification (section 8.5 and the Online Certificates SRD).

Out of scope (unless confirmed later):

- A learning management system (video lessons, quizzes, grading).
- Escrow: the platform does not hold the task budget; employer and trainee settle the main payment privately (see section 11, open question Q1).
- Native mobile apps. The site must be fully responsive instead.

### 1.3 Definitions

| Term | Meaning |
| --- | --- |
| Trainee | A person enrolled in a professional skills training program. Accounts are created only by the Admin, after registration and the registration fee. Also called "talent" on the marketplace. |
| Intern | A secondary, university or Master's student on the Academic Internship & Mentorship Program. Same platform rights as a trainee. |
| Employer | A company or individual who posts tasks and hires trainees and interns. Must be approved by the Admin. |
| Admin | Up Skills Hub staff member who manages all content, accounts, approvals, testimonials and payments. |
| Visitor | Any person browsing the public site without logging in. |
| Program | A training course from the Professional Course & Career Guide (41 programs, e.g. Frontend Development). The brief calls them "courses"; both words mean the same. |
| Task / Job | A piece of paid work posted by an employer (title, budget, deadline, required skills). |
| Posting fee | 1% of the task budget, paid by the employer when posting. Example: a 300,000 RWF task costs 3,000 RWF to post. |
| Registration fee | 5,000 RWF paid once by every trainee and intern to receive their Trainee ID or Intern ID and officially enroll. |
| Trainee ID / Intern ID | Unique login identifier generated when the Admin creates the account, in the format USH-{year}-{TRA or INT}-{program code}-{4-digit number}, e.g. USH-2026-TRA-FD-0001 (Frontend Development trainee) or USH-2026-INT-ICT-0001 (ICT & Technology intern). See 5.1. |
| Testimonial | A designed image (made by the trainee or intern) with their name, program and quote, shown on the Success Stories page after Admin approval. |
| RWF | Rwandan franc, the platform currency. |
| Trainer | Up Skills Hub staff member who teaches one or more programs or mentors an internship track. Reviews certificate requests from the trainees and interns assigned to them. Created by an Admin through a staff invitation. |
| Trainer assignment | The link between a trainee’s program (or an intern’s track) and one trainer. Suggested automatically when the account is created, changeable by the Admin at any time. See 5.2. |
| Certificate | Certificate of Completion issued online after Trainer review and Admin approval, with a unique ID (e.g. USH-2026-WD-000004) and a QR code that anyone can verify on the website. See 8.5. |

### 1.4 References

- Up Skills Hub Full Website Updated (project brief, 5 pages).
- Rwanda Law N° 058/2021 relating to the Protection of Personal Data and Privacy (applies to trainee, employer and applicant data).
- Up Skills Hub Online Certificates SRD (companion document: certificate request, review, approval, template, verification), and the certificate feature request with the official certificate template.

## 2. Overall description

### 2.1 Product perspective

This is a new, standalone web application that replaces the current Up Skills Hub website. It consists of a public site anyone can browse and a role-based application behind a login. All content shown on public pages (courses, services, testimonials, team, trainee profiles, approved tasks) is managed from the Admin Dashboard, so no code change is needed to update it.

### 2.2 User classes and permissions

| Capability | Visitor | Trainee | Employer | Admin |
| --- | --- | --- | --- | --- |
| Browse public pages, courses, talent, tasks | Yes | Yes | Yes | Yes |
| Apply for a course or internship, request a service, contact | Yes | Yes | Yes | n/a |
| Register | Employer sign-up request only | No (created by Admin) | Via sign-up request | n/a |
| Edit own profile, skills, portfolio | No | Yes | Company profile only | All profiles |
| Apply for a task | No | Yes | No | No |
| Post a task, pay posting fee | No | No | Yes | Can post on behalf |
| Select / hire a trainee, message | No | Reply only | Yes | View for disputes |
| Rate the other party after completion | No | Yes | Yes | Moderate |
| Approve employers and tasks | No | No | No | Yes |
| Manage courses, services, stories, team, site content | No | No | No | Yes |
| Create trainee accounts, view reports, manage payments | No | No | No | Yes |

**Trainer** (staff role, not shown as a column above): can log in to a Trainer Dashboard, see only the trainees and interns assigned to them, and review their certificate requests (recommend for approval or send back with a note). A Trainer cannot change assignments, approve certificates, or use any Admin, Employer or Trainee capability in the table. Trainer accounts are created by an Admin (Owner) through a staff invitation that lists the programs they teach and the internship tracks they mentor.

### 2.3 Operating environment

- Web browsers: latest two versions of Chrome, Edge, Firefox and Safari, on desktop and mobile.
- Screen widths from 360 px (small phones) to 1920 px.
- Hosting: any Linux cloud host with HTTPS. The stack is the engineer's choice; a suggested stack is React or Next.js front end, Node.js or Laravel back end, PostgreSQL or MySQL database, and S3-compatible file storage.
- Payments: a Rwandan mobile money gateway (MTN MoMo and Airtel Money) plus card, through a provider such as Flutterwave, IremboPay or a direct MoMo API. Final choice to be confirmed (Q2).

### 2.4 Constraints

- Currency is RWF only. Amounts are whole numbers (no decimals) and display with thousands separators, e.g. 300,000 RWF.
- Trainees cannot self-register; only the Admin creates trainee accounts.
- Employers cannot post tasks until the Admin has approved their account.
- Personal data must be handled according to Rwanda Law N° 058/2021 (consent on forms, access limited by role, deletion on request).
- Interface language: English at launch, with text kept in translation files so Kinyarwanda and French can be added later.

### 2.5 Assumptions

- Up Skills Hub will supply all text, photos, logos, course outlines (PDF), prices and team details before launch.
- The 1% posting fee is the only money that flows through the platform; the task budget itself is paid directly between employer and trainee.
- A trainee may hold several skills and apply to many tasks, but only one trainee is selected per task.

## 3. Site map

The site has eight top-level public pages plus Course Details, Trainee Profile and Task Details pages, and three role dashboards reached through one Login page.

![Diagram: Every page is public; three dashboards sit behind one login (site map · public pages, login, three dashboards)](images/chart-d0cf27565de645b5.png)

+ Public website: anyone can browse
  + Home · Hero, courses, steps, · stories, CTA, footer
  + Courses · 41 programs · + Course Details page · for each course
  + Academic Internship · Fees, 7-step process, · Apply for Internship
  + Talent Marketplace · Tabs: Browse Talent, · Browse Jobs, Post Job · + Profile, Task pages
  + Services · Service list, · Request Service form
  + Success Stories · Admin-published · testimonials
  + About Us · Mission, vision, · team, achievements
  + Contact · Phone, email, form, · Google map
+ Login · Trainee/Intern ID or email
+ Trainee / Intern Dashboard · Profile, My Skills, Portfolio · Applied and Completed Jobs · Ratings, Messages, Testimonials
+ Employer Dashboard · My Jobs, Applicants · Payments, Messages · Ratings, Company profile
+ Admin Dashboard · Trainees, employers, courses · Task approval, payments · Registrations, testimonials · Own login URL: /admin/login
+ Public website: anyone can browse → Login
+ Login → Trainee / Intern Dashboard
+ Login → Employer Dashboard
+ Login → Admin Dashboard

Every public page is reachable from the top menu; the Admin signs in through a separate URL that is not linked from the site.

## 4. Functional requirements: public website

### 4.1 Global layout (all pages)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-GLB-01 | Top navigation shows, in order: Home, Courses, Internship Program, Talent Marketplace, Services, Success Stories, About Us, Contact, Login. | Must |
| FR-GLB-02 | Two highlighted buttons sit on the right of the navigation: "Hire Talent" (goes to Talent Marketplace, Browse Talent tab) and "Apply / Join Training" (goes to Courses). | Must |
| FR-GLB-03 | On screens under 1024 px the menu collapses into a hamburger menu that keeps both buttons visible. | Must |
| FR-GLB-04 | When a user is logged in, "Login" is replaced by their name with a menu: My Dashboard, Logout. | Must |
| FR-GLB-05 | Every page uses the same footer: quick links, contact information (phone, email, address), social media icons, and an embedded location map. | Must |
| FR-GLB-06 | Each page has its own title and meta description for search engines, and an Open Graph image for link previews. | Should |

### 4.2 Home page

The home page explains the whole offer in nine sections, top to bottom.

| ID | Section | Requirement | Priority |
| --- | --- | --- | --- |
| FR-HOME-01 | Hero | Full-width banner with overline "IT, Business & AI Professional Skills Training · Academic Internships for Empowerment & Entrepreneurship", headline (default: "Empowering Youth with Digital Skills & Real Job Opportunities"), sub-text, and background image of trainees on laptops. Buttons: "Explore Programs" (to Courses) and "Hire Our Talent" (to Browse Talent). Below the hero, three stats: 610+ Trainees and Interns, 110+ Projects Delivered, 13+ Partners. All text, stats and image are editable by Admin. | Must |
| FR-HOME-02 | What is Up Skills Hub | Short introduction covering four pillars: IT, Business & AI Training, Academic Internships, Real-world Projects, Talent Marketplace. Each pillar has an icon and one sentence. | Must |
| FR-HOME-03 | Programs | Category tabs (Software Development, Cloud & DevOps, Cybersecurity, AI & Data, Business/Marketing/E-Commerce, Design & Media, Office & Professional Skills, Accounting & Finance, Languages & Exam Preparation) over a card grid of featured programs. Each card shows name, short description, duration, fee per month, a "Start Anytime" label, and a "Register" button. Shows up to 9 cards plus "View all 41 programs". | Must |
| FR-HOME-04 | Academic Internship | Summary: program fee 0 RWF; mentorship & certificate fee by level (Secondary 25,000 RWF, University 35,000 RWF, Master's 60,000 RWF); every intern gets a practical project, a mentor and a completion certificate; flexible intake. Button: "Apply for Internship". | Must |
| FR-HOME-05 | Talent Marketplace | Four numbered steps shown visually: 1. Employer posts task, 2. Trainees apply, 3. Work completed, 4. Employer pays. Button: "Browse Talent". | Must |
| FR-HOME-06 | Success Stories | Carousel of approved testimonials marked "featured" by Admin. Each shows the designed testimonial image, name, program and short quote. | Must |
| FR-HOME-07 | Services | List of services with icon and one line each (initial list in 4.8). Link to Services page. | Must |
| FR-HOME-08 | Call to action | Two large buttons: "Join Training" and "Hire Our Talent". | Must |
| FR-HOME-09 | Footer | As FR-GLB-05. | Must |

### 4.3 Courses (programs) page

Up Skills Hub offers 41 programs in 9 categories, taken from the Professional Course & Career Guide (November 2026). Fees are charged per month (60,000–100,000 RWF) and durations run from 6 weeks to 5 months. Every trainee also pays a one-time 5,000 RWF registration fee. The full data for each program (what you will learn, jobs, tools, business ideas) is in the seed file `courses.json`.

| No | Program | Category | Fee per month | Duration |
| --- | --- | --- | --- | --- |
| 1 | Software Engineering | Software Development | 70,000 RWF | 5 months |
| 2 | Frontend Development | Software Development | 70,000 RWF | 3 months |
| 3 | Backend Development | Software Development | 70,000 RWF | 3 months |
| 4 | Full-Stack Development | Software Development | 70,000 RWF | 5 months |
| 5 | API Development & Integration | Software Development | 70,000 RWF | 2 months |
| 6 | Database Management | Software Development | 70,000 RWF | 2 months |
| 7 | Software Testing & QA | Software Development | 70,000 RWF | 2 months |
| 8 | E-Commerce Development | Software Development | 100,000 RWF | 3 months |
| 9 | Mobile App Development | Software Development | 70,000 RWF | 3 months |
| 10 | DevOps & Cloud Computing | Cloud & DevOps | 80,000 RWF | 3 months |
| 11 | Cloud Administration | Cloud & DevOps | 80,000 RWF | 3 months |
| 12 | Cybersecurity Fundamentals & Ethical Hacking | Cybersecurity | 80,000 RWF | 3 months |
| 13 | Web, Network Security & Digital Forensics | Cybersecurity | 80,000 RWF | 2 months |
| 14 | SOC Analyst, Incident Response & Cyber Threat Intelligence | Cybersecurity | 80,000 RWF | 2 months |
| 15 | AI for Business | AI & Data | 80,000 RWF | 2 months |
| 16 | Generative AI & Prompt Engineering | AI & Data | 80,000 RWF | 2 months |
| 17 | AI Engineering | AI & Data | 80,000 RWF | 3 months |
| 18 | Machine Learning | AI & Data | 80,000 RWF | 3 months |
| 19 | E-Commerce & Digital Selling | Business, Marketing & E-Commerce | 80,000 RWF | 2 months |
| 20 | Power BI & Data Analysis | AI & Data | 70,000 RWF | 3 months |
| 21 | Microsoft Excel for Business | Office & Professional Skills | 70,000 RWF | 2 months |
| 22 | Graphic, UI/UX Design & Branding | Design & Media | 70,000 RWF | 2 months |
| 23 | Web Design | Design & Media | 70,000 RWF | 2 months |
| 24 | Canva & Visual Design | Design & Media | 70,000 RWF | 2 months |
| 25 | Modern Marketing | Business, Marketing & E-Commerce | 100,000 RWF | 2 months |
| 26 | Social Media Management | Business, Marketing & E-Commerce | 70,000 RWF | 2 months |
| 27 | Multimedia & Content Creation | Design & Media | 70,000 RWF | 2 months |
| 28 | AI Automation for Business | AI & Data | 80,000 RWF | 2 months |
| 29 | Global Project Management Mastery | Office & Professional Skills | 70,000 RWF | 2 months |
| 30 | Microsoft Office | Office & Professional Skills | 70,000 RWF | 2 months |
| 31 | Professional Presentation & Communication | Office & Professional Skills | 80,000 RWF | 2 months |
| 32 | WordPress Development | Software Development | 70,000 RWF | 2 months |
| 33 | Business Technology & Digital Transformation | Business, Marketing & E-Commerce | 80,000 RWF | 2 months |
| 34 | Entrepreneurship & Digital Business | Business, Marketing & E-Commerce | 80,000 RWF | 2 months |
| 35 | Sales Copywriting & Prompting | Business, Marketing & E-Commerce | 70,000 RWF | 2 months |
| 36 | Accounting, Bookkeeping & Taxation with QuickBooks | Accounting & Finance | 80,000 RWF | 3 months |
| 37 | CPA Examination Preparation | Accounting & Finance | To be confirmed | To be confirmed |
| 38 | English & French A1–A2 | Languages & Exam Preparation | 60,000 RWF | 2 months |
| 39 | English & French B1–B2 | Languages & Exam Preparation | 70,000 RWF | 2 months |
| 40 | English Exam Preparation (IELTS, TOEFL iBT, Duolingo, PTE Academic, Cambridge B1–C1) | Languages & Exam Preparation | 70,000 RWF | 6 weeks |
| 41 | French Exam Preparation (DELF, DALF, TCF, TEF) | Languages & Exam Preparation | 70,000 RWF | 6 weeks |

Two further language offers are listed without a fee: Full Package – All Language Programs, and Candidat Libre Preparation (exam revision and mentorship for independent candidates).

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CRS-01 | Lists all published programs as cards showing name, category, short description, duration, fee per month (e.g. "70,000 RWF / month") and a "View Program" button. Programs with no confirmed fee show "Fee to be confirmed". | Must |
| FR-CRS-02 | Visitors can filter by category, search by name, and sort by name, fee or duration. | Must |
| FR-CRS-03 | Programs show in the order set by the Admin. Unpublished programs never appear publicly. | Must |

### 4.4 Program details page

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CRD-01 | Each program has its own page at a readable URL, e.g. /courses/frontend-development. | Must |
| FR-CRD-02 | Page sections: Overview, What you will learn, Jobs you can do, Main tools used at work, How you can start your own business, Duration, Mode (Onsite at Remera or Online self-coaching) and schedule (weekdays and weekends, editable by Admin), Requirements, Fees (fee per month, duration, estimated total = fee per month × months, plus the 5,000 RWF registration fee). | Must |
| FR-CRD-03 | "Register" opens the registration form (section 4.10) with this program pre-selected. | Must |
| FR-CRD-04 | "Download Course Outline" downloads the PDF the Admin uploaded. The button is hidden if no PDF exists. | Must |
| FR-CRD-05 | Related programs: 3 cards from the same category. | Should |

### 4.5 Academic Internship page

The Academic Internship & Mentorship Program turns classroom knowledge into workplace experience: every intern gets a practical project in their field and a mentor until completion. The program fee is 0 RWF; interns pay a mentorship & certificate fee by level plus the 5,000 RWF registration fee. Full data is in the seed file `internship.json`.

| Level | Duration | Program fee | Mentorship & certificate fee | Requirements |
| --- | --- | --- | --- | --- |
| Secondary students | Based on recommendation letter | 0 RWF | 25,000 RWF | Recommendation letter, personal laptop |
| University students | Based on recommendation letter | 0 RWF | 35,000 RWF | Recommendation letter, personal laptop |
| Master's students | Based on recommendation letter | 0 RWF | 60,000 RWF | Recommendation letter, personal laptop |

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-INT-01 | Section "About the internship": purpose, who can apply, flexible intake, the fees table above and requirements. Text editable by Admin. | Must |
| FR-INT-02 | Section "How our internship works" shows the 7 stages in order: 1 Registration (receive Intern ID and welcome email; submit the recommendation letter at the office), 2 Orientation, 3 Project Assignment, 4 Mentorship & Guidance, 5 Project Development, 6 Project Completion, 7 Certificate. | Must |
| FR-INT-03 | Section "What you will gain": Practical Experience, Project Experience, Professional Mentorship, Problem-Solving Skills, Professional Skills, Portfolio Development, Career Preparation, Certificate, each with one line. | Must |
| FR-INT-04 | Section "Available internship areas" in three groups: ICT & Tech (Software Engineering, IT & BIT, Computer Science), Business & Management (Business Administration, Finance, Public Administration), Other Fields (Education, Health Sciences, Hospitality and more). | Must |
| FR-INT-05 | Shows the approach line "Learn → Build → Get Mentored → Complete Your Project → Grow". "Apply for Internship" opens the registration form (4.10) with Internship selected. | Must |
| FR-INT-06 | Internship applications appear in the Admin Dashboard with status New, Letter received, Accepted, Rejected. Accepting an applicant whose registration fee is recorded offers one-click "Create intern account", which generates the Intern ID. | Must |

### 4.6 Success Stories page

Every trainee and intern learns to design simple materials such as testimonials. They design their own testimonial and submit it from their dashboard; only the Admin can publish, upload or delete testimonials on the site.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-STR-01 | Three tabs or sections: Testimonials, Internship experiences, Projects built by trainees. Only Admin-approved items appear. | Must |
| FR-STR-02 | A testimonial shows the designed image (JPG or PNG, square, max 5 MB), name, program or internship, and a short quote (max 300 characters). | Must |
| FR-STR-03 | Projects show title, screenshot, short description, technologies, trainee name(s) linked to their profile, and an optional live link. | Must |
| FR-STR-04 | Trainees and interns submit a testimonial from their dashboard (image, quote, program, consent to publish). It is saved as Pending and never appears publicly until the Admin publishes it. | Must |
| FR-STR-05 | Only the Admin can publish, unpublish, feature, upload and delete testimonials. Trainees can withdraw their own submission only while it is Pending. | Must |

### 4.7 About Us page

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-ABT-01 | Sections: Our Mission, Our Vision, Our Team (photo, name, role, optional LinkedIn), Our Achievements (figures such as trainees trained, interns placed, projects delivered), Our Training Approach. All editable by Admin. | Must |

### 4.8 Services page

Initial services: Training; Academic Internship; Website & App Creation; IT Support; Branding & Design; Digital Marketing for Business.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-SRV-01 | Lists each service with icon, name and description. | Must |
| FR-SRV-02 | "Request Service" opens a form: name, organisation, phone, email, service (pre-selected), description of need, approximate budget (optional), consent checkbox. Requests reach the Admin Dashboard and Admin email. | Must |

### 4.9 Contact page

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CNT-01 | Shows the official contact details: KG 173 Street, Remera (near Grand Legacy Hotel), Kigali, Rwanda; upskillshub.info@gmail.com (click to email); +250 781 796 283 (click to call on mobile); and an embedded Google Map of the address. The same details appear in the footer. All are editable by Admin. | Must |
| FR-CNT-02 | Contact form: name, email, phone (optional), subject, message. Protected against spam (CAPTCHA or honeypot). Messages appear in the Admin Dashboard inbox. | Must |
| FR-CNT-03 | WhatsApp chat button linked to +250 781 796 283. | Should |

### 4.10 Registration form (training and internships)

The website registration form replaces the current Google Form "Up Skills Hub Training & Internship Registration Form" and collects the same information. Its intro states: programs are continuous (join anytime); location Remera, KG 173 Street, near Grand Legacy Hotel; mode online and onsite; flexible schedule on weekdays and weekends; registration fee 5,000 RWF; registration is confirmed after payment.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-REG-01 | Step 1, what to register for (at least one required): one or more programs from the catalogue (multi-select, pre-filled when coming from a program page), and/or one language or exam-preparation option (English A1, A2, B1, B2; French A1, A2, B1, B2; English Exam Preparation; French Exam Preparation), or "Academic Internship". | Must |
| FR-REG-02 | Preferred mode of learning (required): Onsite (Remera, KG 173 Street) or Online (self-coaching). | Must |
| FR-REG-03 | Personal details: full name (required), email (required), phone number (required), gender (Male / Female, required), country (required; list of African countries, default Rwanda), home address (required). | Must |
| FR-REG-04 | Education: current school, university or workplace (required); department or field of study (optional for training, required for internship); level (Secondary, University, Graduate, Other with text; required). Internship applicants also confirm they have a personal laptop and will bring a recommendation letter. | Must |
| FR-REG-05 | Payment: shows "Registration fee: 5,000 RWF. Payment confirms your registration." with the payment option "Mobile Money: 1329338 (Name: UP SKILLS HUB)" (Admin-editable), and an optional upload of the payment screenshot (PDF or image, max 10 MB). | Must |
| FR-REG-06 | Questions or comments (optional textarea) and "Where did you hear about us?" (required): WhatsApp, Instagram / Facebook, Flyer, Website, Ads. | Must |
| FR-REG-07 | Confirmation & agreement checkbox (required), with the company's text: the information is correct; registration is confirmed after payment; both a registration fee and a program fee are required; the fees are non-refundable; payment confirms the commitment to participate. Plus consent to data processing. | Must |
| FR-REG-08 | On submit, the applicant sees a confirmation and receives an email copy of their answers with next steps. The registration appears in the Admin Dashboard (status New, Payment received, Confirmed, Account created, Cancelled) and the Admin gets an email notification. | Must |
| FR-REG-09 | The Admin checks the payment screenshot or MoMo reference, marks the registration fee as paid, and creates the trainee or intern account in one click, which generates the Trainee ID or Intern ID. | Must |

## 5. Functional requirements: authentication and accounts

The Login page offers two tabs: Trainee / Intern Login and Employer Login. Admins use a separate, unlinked URL (e.g. /admin/login).

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-AUTH-01 | Trainee and intern login uses Trainee ID or Intern ID + password. IDs are generated when the Admin creates the account, only after the 5,000 RWF registration fee is recorded (format in 5.1, e.g. USH-2026-TRA-FD-0001 or USH-2026-INT-BM-0001). | Must |
| FR-AUTH-02 | When the Admin creates a trainee, the system emails (and optionally texts) the trainee their Trainee ID and a one-time temporary password. | Must |
| FR-AUTH-03 | On first login, trainees and employers must set a new password (min. 8 characters, letters and numbers). | Must |
| FR-AUTH-04 | Employer login uses email + password. The password is generated and emailed by the system when the Admin approves the employer. | Must |
| FR-AUTH-05 | Employer sign-up: a public "Register as Employer" form (company or individual name, contact person, email, phone, TIN optional, company website optional, short description). The account stays Pending until the Admin approves it; the applicant is emailed on approval or rejection. | Must |
| FR-AUTH-06 | "Forgot password" sends a reset link valid for 60 minutes, by email (trainees enter their Trainee ID; employers enter their email). | Must |
| FR-AUTH-07 | After 5 failed attempts the account is locked for 15 minutes. | Must |
| FR-AUTH-08 | After login each user goes to their own dashboard. Pages are protected by role: a trainee cannot open employer or admin pages, and so on. | Must |
| FR-AUTH-09 | Admin accounts support two-factor authentication (authenticator app or email code). | Should |
| FR-AUTH-10 | The Admin can deactivate any trainee or employer account. Deactivated users cannot log in and their profiles and tasks are hidden from public pages. | Must |
| FR-AUTH-11 | Sessions expire after 2 hours of inactivity. | Should |

### 5.1 Trainee and Intern ID format

Every Trainee ID and Intern ID carries the year, the type of enrolment and the program, so staff can tell at a glance who someone is and what they study.

**Format:** `USH-{YEAR}-{TYPE}-{PROGRAM CODE}-{NUMBER}`

| Part | Values | Example |
| --- | --- | --- |
| USH | Fixed prefix for Up Skills Hub | USH |
| YEAR | Year the account is created | 2026 |
| TYPE | TRA for training programs (including language and exam programs), INT for academic internships | TRA |
| PROGRAM CODE | 2–3 letters from the table below | FD |
| NUMBER | 4 digits, counted separately for each year, type and program code, starting at 0001 | 0001 |

Examples: USH-2026-TRA-FD-0001 (first Frontend Development trainee of 2026), USH-2026-INT-ICT-0001 (first ICT & Technology intern), USH-2026-INT-BM-0001 (first Business & Management intern).

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-ID-01 | The API generates the ID when the Admin creates the account, from the program on the registration; the Admin sees a preview of the next ID before confirming. | Must |
| FR-ID-02 | Numbers are allocated inside a database transaction so two accounts can never get the same ID; numbers are never reused, even after an account is deactivated. | Must |
| FR-ID-03 | A person registered for several programs gets one ID, based on their first program; other programs are linked to the same account. | Must |
| FR-ID-04 | Login accepts the ID in any letter case and stores and displays it in capital letters. | Must |
| FR-ID-05 | Accounts created before this format keep their old ID as an alias for login and are shown their new ID; certificates use the new ID. | Must |
| FR-ID-06 | Program codes are stored on each program and editable in AD5 by Owners only; a code already used in an issued ID cannot be changed. The same code is used in certificate IDs (e.g. USH-2026-WD-000004). | Must |

**Program codes**

| No | Program | Code |
| --- | --- | --- |
| 1 | Software Engineering | SE |
| 2 | Frontend Development | FD |
| 3 | Backend Development | BD |
| 4 | Full-Stack Development | FS |
| 5 | API Development & Integration | API |
| 6 | Database Management | DBM |
| 7 | Software Testing & QA | QA |
| 8 | E-Commerce Development | ECD |
| 9 | Mobile App Development | MAD |
| 10 | DevOps & Cloud Computing | DVO |
| 11 | Cloud Administration | CLA |
| 12 | Cybersecurity Fundamentals & Ethical Hacking | CEH |
| 13 | Web, Network Security & Digital Forensics | WNF |
| 14 | SOC Analyst, Incident Response & Cyber Threat Intelligence | SOC |
| 15 | AI for Business | AIB |
| 16 | Generative AI & Prompt Engineering | GAI |
| 17 | AI Engineering | AIE |
| 18 | Machine Learning | ML |
| 19 | E-Commerce & Digital Selling | EDS |
| 20 | Power BI & Data Analysis | PBI |
| 21 | Microsoft Excel for Business | MEB |
| 22 | Graphic, UI/UX Design & Branding | GUX |
| 23 | Web Design | WD |
| 24 | Canva & Visual Design | CVD |
| 25 | Modern Marketing | MM |
| 26 | Social Media Management | SMM |
| 27 | Multimedia & Content Creation | MCC |
| 28 | AI Automation for Business | AAB |
| 29 | Global Project Management Mastery | GPM |
| 30 | Microsoft Office | MO |
| 31 | Professional Presentation & Communication | PPC |
| 32 | WordPress Development | WPD |
| 33 | Business Technology & Digital Transformation | BDT |
| 34 | Entrepreneurship & Digital Business | EDB |
| 35 | Sales Copywriting & Prompting | SCP |
| 36 | Accounting, Bookkeeping & Taxation with QuickBooks | ABT |
| 37 | CPA Examination Preparation | CPA |
| 38–39 | English (A1, A2, B1, B2) | EN |
| 38–39 | French (A1, A2, B1, B2) | FR |
| 40 | English Exam Preparation | EEP |
| 41 | French Exam Preparation | FEP |
| Internship | Academic Internship / ICT & Technology | ICT |
| Internship | Academic Internship / Business & Management | BM |
| Internship | Academic Internship / Other Fields (Education, Health Sciences, Hospitality…) | OF (to confirm) |

The language level (A1–B2) is stored on the enrolment, not in the ID. Codes ICT, BM and FD come from the supervisor; the others are proposed and need confirmation (Q19).

### 5.2 Trainer assignment

Every trainee and intern has a responsible trainer, who reviews their certificate requests. The match is made by program: each trainer’s staff profile lists the programs they teach (by program code, e.g. FD, WD) and the internship tracks they mentor (ICT, BM, OF).

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-TRA-01 | Each program a trainee is enrolled in, and each intern’s internship track, has exactly one assigned trainer at a time. “Unassigned” is allowed only as a temporary state. | Must |
| FR-TRA-02 | When the Admin creates an account from a registration (FR-ADM-12), the system suggests a trainer for each program or track: a trainer who teaches that program or mentors that track. If several match, it suggests the one with the fewest active trainees. The Admin can accept or pick any other trainer before confirming. | Must |
| FR-TRA-03 | A person registered for several programs (e.g. Web Design + English B1) gets one trainer per program. | Must |
| FR-TRA-04 | If no trainer teaches the program, the account is still created and marked “Unassigned”. Unassigned trainees are counted on the Admin overview and filterable in the Trainees list, with a link to invite a trainer. | Must |
| FR-TRA-05 | The Admin can change a trainer at any time from the Trainees list or the trainee’s profile, for one person or in bulk (same program). A reason is required. | Must |
| FR-TRA-06 | On a change, pending certificate requests move to the new trainer by default (the Admin can untick this). Certificates already issued are not changed. | Must |
| FR-TRA-07 | The old trainer, the new trainer and the trainee are notified by email and in-app. Every assignment and change is kept in an assignment history (date, from, to, by, reason) and written to the audit log. | Must |
| FR-TRA-08 | When a trainer is deactivated, their trainees and interns become Unassigned and the Admin is asked to reassign them. | Should |
| FR-TRA-09 | A trainer sees only the trainees and interns currently assigned to them, and cannot change assignments. | Must |

## 6. Functional requirements: Talent Marketplace and tasks

The Talent Marketplace page has three tabs: Browse Talent, Browse Jobs and Post a Job. Browsing is public; applying, hiring and posting need a login.

### 6.1 Browse Talent

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-TAL-01 | Shows active trainees who have a published profile, as cards: photo, name, main skill, experience (e.g. "Intern, 6 months" or number of completed tasks), average rating (1–5 stars, with count), "View Profile" button. | Must |
| FR-TAL-02 | Filter by skill and minimum rating; search by name or skill; sort by rating or number of completed tasks. Paged at 12 cards per page. | Must |
| FR-TAL-03 | A trainee profile is publicly visible only after the trainee has a photo, bio and at least one skill, and has switched "Show my profile publicly" on. | Should |

### 6.2 Trainee profile page

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-PRF-01 | Sections: profile photo, bio, skills (with level: Beginner, Intermediate, Advanced), portfolio projects (title, image, description, link), completed tasks (task title, employer name, date, rating received), ratings and reviews. | Must |
| FR-PRF-02 | Trainee contact details (phone, email) are never shown publicly. Contact happens through platform messages. | Must |
| FR-PRF-03 | "Hire Now" button. A logged-in, approved employer can invite the trainee to one of their approved open tasks or create a new task with this trainee invited. A visitor is sent to Employer Login / Register. | Must |
| FR-PRF-04 | Badges shown on the profile: courses completed at Up Skills Hub and internship certificate, added by Admin. | Could |

### 6.3 Browse Jobs and task details

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-JOB-01 | Lists tasks with status Open (approved and before deadline): title, budget (RWF), deadline, required skills, employer name, posted date, number of applicants. | Must |
| FR-JOB-02 | Filter by skill and budget range; sort by newest, budget or deadline. | Must |
| FR-JOB-03 | Task details page shows title, full description, budget, deadline (duration in days and the end date), required skills, attachments, and employer name and rating. | Must |
| FR-JOB-04 | "Apply for Task" is available to logged-in trainees only. The application has a cover message (max 1,000 characters), optional proposed price and optional proposed delivery time. A trainee can apply only once per task and can withdraw before selection. | Must |
| FR-JOB-05 | Tasks close to applications automatically when a trainee is selected or the application deadline passes. | Must |

### 6.4 Post a Job

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-PST-01 | Only approved employers can post. Form fields: title, description, budget (RWF, minimum 10,000), deadline (in days or a date), required skills (from the skills list), attachments (max 3 files, 10 MB each). | Must |
| FR-PST-02 | Before submitting, the employer sees the posting fee: 1% of the budget, rounded up to the nearest franc, with a minimum fee set by Admin (proposed 500 RWF). Example: budget 300,000 RWF → fee 3,000 RWF. | Must |
| FR-PST-03 | The employer pays the fee online (mobile money or card). The task is saved as Pending Payment until payment is confirmed by the gateway, then becomes Pending Approval. | Must |
| FR-PST-04 | The Admin approves or rejects each task. Rejection needs a reason that is emailed to the employer. Refund rule for rejected tasks to be confirmed (Q3). | Must |
| FR-PST-05 | The employer can edit a task while it is Pending Approval. Editing an Open task's budget or scope sends it back to approval; any extra fee from a higher budget is charged. | Should |

### 6.5 Selection, messaging, completion and ratings

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-HIR-01 | The employer reviews applicants (profile, cover message, proposed price) and selects one. The selected trainee is notified; other applicants are told the task is filled. | Must |
| FR-HIR-02 | Selection opens a private message thread between employer and trainee, with text and file attachments (10 MB each). Email notification on new messages. | Must |
| FR-HIR-03 | Task statuses: Pending Payment → Pending Approval → Open → In Progress → Completed (also Rejected, Cancelled, Expired, Disputed). Section 7 shows the full flow. | Must |
| FR-HIR-04 | Either party can mark the work done; the task becomes Completed when the employer confirms. The employer records that they paid the trainee (amount, method, date); the trainee confirms receipt. | Must |
| FR-HIR-05 | After completion, the employer rates the trainee and the trainee rates the employer: 1–5 stars plus an optional comment (max 500 characters). Ratings can be given within 14 days and cannot be edited after 48 hours. | Must |
| FR-HIR-06 | Ratings update the average shown on profiles. The Admin can hide an abusive review but cannot change its stars. | Must |
| FR-HIR-07 | Either party can open a dispute on an In Progress or Completed task, with a reason. The Admin sees the message history and records a resolution. | Should |

## 7. Task lifecycle workflow

A task moves through seven steps and changes hands between employer, Admin and trainee; the status shown at each step is the value stored on the Task record.

![Diagram: A task goes live only after the fee is paid and the Admin approves it (task lifecycle · 7 steps, 4 exception paths)](images/chart-26b3d99a61e3c5d8.png)

+ 1\. Employer posts a task · Title, budget, deadline, required skills · Status: Pending Payment
+ 2\. Employer pays the 1% posting fee · Mobile money or card, e.g. 3,000 RWF on 300,000 RWF · Status: Pending Approval
+ 3\. Admin reviews the task · Approve, or reject with a reason · Status: Open (if approved)
+ 4\. Trainees apply · Cover message, optional price and delivery time · Status: Open
+ 5\. Employer selects one trainee · Others are notified; a private message thread opens · Status: In Progress
+ 6\. Work is done and the employer confirms · Employer records paying the trainee directly · Status: Completed
+ 7\. Employer and trainee rate each other (highlighted) · 1 to 5 stars plus a comment, within 14 days · Ratings update public profiles
+ Payment fails · Task stays Pending Payment; employer can retry
+ Rejected · Reason emailed to employer; fee refund per open question Q3
+ Expired or Cancelled · No one selected by the deadline, or employer cancels first
+ Disputed · Either party opens one; Admin reviews messages, records outcome
+ 1\. Employer posts a task → 2. Employer pays the 1% posting fee
+ 2\. Employer pays the 1% posting fee → 3. Admin reviews the task
+ 3\. Admin reviews the task → 4. Trainees apply: approved
+ 4\. Trainees apply → 5. Employer selects one trainee
+ 5\. Employer selects one trainee → 6. Work is done and the employer confirms
+ 6\. Work is done and the employer confirms → 7. Employer and trainee rate each other
+ 2\. Employer pays the 1% posting fee → Payment fails
+ 3\. Admin reviews the task → Rejected
+ 4\. Trainees apply → Expired or Cancelled
+ 6\. Work is done and the employer confirms → Disputed

Dashed boxes are exception paths that end the normal flow. Every status change sends an email and in-app notification to the people involved.

## 8. Functional requirements: dashboards

### 8.1 Employer Dashboard

| ID | Section | Requirement | Priority |
| --- | --- | --- | --- |
| FR-EMP-01 | Overview | Counts of open tasks, tasks in progress, completed tasks, new applicants and unread messages. | Should |
| FR-EMP-02 | My Jobs | All the employer's tasks with status, budget, deadline and applicant count. Actions: post new, edit (per FR-PST-05), cancel before selection, mark complete. | Must |
| FR-EMP-03 | Applicants | Applicants per task with profile link, cover message, proposed price and rating. Actions: shortlist, select (hire), decline. | Must |
| FR-EMP-04 | Payments | Posting fees paid (date, task, amount, gateway reference, downloadable receipt) and payments to trainees recorded under FR-HIR-04. | Must |
| FR-EMP-05 | Messages | Conversations with selected trainees, grouped by task. | Must |
| FR-EMP-06 | Ratings | Ratings given and received. Pending ratings are highlighted. | Must |
| FR-EMP-07 | Company profile | Edit logo, description, contact person, phone, website. Change password. | Must |

### 8.2 Trainee Dashboard

| ID | Section | Requirement | Priority |
| --- | --- | --- | --- |
| FR-TRN-01 | Profile | Edit photo, bio, headline, location, public-visibility switch. Change password. Name and Trainee ID are set by Admin and read-only. | Must |
| FR-TRN-02 | My Skills | Add or remove skills from the skills list and set a level for each. | Must |
| FR-TRN-03 | Portfolio | Add, edit, delete and reorder portfolio projects (title, description, up to 5 images, link, technologies). | Must |
| FR-TRN-04 | Applied Jobs | Tasks applied for, with status: Pending, Selected, Not selected, Withdrawn. Withdraw action. | Must |
| FR-TRN-05 | Active and Completed Jobs | Tasks in progress (with link to messages) and completed tasks (with payment-received confirmation). | Must |
| FR-TRN-06 | Ratings | Ratings received and given; pending ratings to give. | Must |
| FR-TRN-07 | Messages | Conversations with employers. | Must |
| FR-TRN-08 | Recommended tasks | Open tasks matching the trainee's skills. | Could |
| FR-TRN-09 | My Testimonials | Submit a testimonial (designed image, quote up to 300 characters, program, consent to publish); see each submission's status (Pending, Published, Not published, Removed) and the Admin's note; withdraw while Pending. Includes a short guide and a downloadable template for designing the testimonial. | Must |

### 8.3 Admin Dashboard

The Admin controls everything on the platform.

| ID | Area | Requirement | Priority |
| --- | --- | --- | --- |
| FR-ADM-01 | Trainees | Create trainee accounts (single, or bulk via CSV upload), edit, deactivate, reset password, add badges. | Must |
| FR-ADM-02 | Employers | Review pending employer requests; approve (system emails login) or reject with reason; deactivate. | Must |
| FR-ADM-03 | Courses | Create, edit, publish/unpublish, reorder courses; upload outline PDF; set price per mode, schedule, skills, requirements. | Must |
| FR-ADM-04 | Tasks | Queue of tasks Pending Approval; approve or reject with reason; view, cancel or close any task. | Must |
| FR-ADM-05 | Payments | List of all posting-fee payments with status (Pending, Paid, Failed, Refunded) and gateway reference; mark refunds; set fee percentage (default 1%) and minimum fee. | Must |
| FR-ADM-06 | Disputes and reviews | Handle disputes (view messages, record outcome); hide abusive reviews. | Should |
| FR-ADM-07 | Leads and inbox | Course applications, internship applications, service requests and contact messages, each with status (New, In progress, Closed), notes and CSV export. | Must |
| FR-ADM-08 | Site content | Edit home hero, intro text, services, testimonials and success stories, projects, team, mission/vision/achievements/approach, contact details, social links, skills list. | Must |
| FR-ADM-09 | Reports | Date-range reports: new trainees, employers, tasks posted/approved/completed, fees collected (RWF), applications by course, average ratings. Export to CSV. | Must |
| FR-ADM-10 | Admin users | Create other admin users. Every admin action is written to an audit log (who, what, when). | Should |
| FR-ADM-11 | Testimonials | Only role that can publish, unpublish, feature, upload and delete testimonials. Review queue of Pending submissions with image preview; publish, reject with a note, or edit the quote's spelling. Upload a testimonial directly for any trainee or intern. Every action is written to the audit log. | Must |
| FR-ADM-12 | Registrations | Inbox of training and internship registrations from the website form; record the 5,000 RWF registration fee (amount, method, date, reference) and the internship recommendation letter; create the trainee or intern account in one click; export to CSV. | Must |
| FR-ADM-13 | Programs and internship | Manage the 41 programs (category, fee per month, duration, learning outcomes, jobs, tools, business ideas, outline PDF) and the internship levels and fees. | Must |
| FR-ADM-14 | Trainers and assignment | Invite trainers (programs they teach, internship tracks they mentor), edit or deactivate them; assign a trainer when creating an account and change trainers at any time, singly or in bulk, as set out in 5.2. | Must |
| FR-ADM-15 | Certificates | Approval queue of trainer-recommended certificate requests with a live preview; approve, edit, reject, generate a certificate directly, revoke with a reason; list all certificates. Details in the Online Certificates SRD. | Must |

### 8.4 Trainer Dashboard

A separate staff area for trainers, with two screens: a review queue of certificate requests from their assigned trainees and interns (recommend for approval, or send back with a note), and a list of the people assigned to them with their programs and review history. The trainer cannot see anyone who is not assigned to them (FR-TRA-09).

### 8.5 Online certificates

Trainees and interns who finish a program request a Certificate of Completion from their dashboard. The request goes to their assigned trainer (5.2), then to an Admin for approval. On approval the system generates the PDF from the official template with a certificate ID in the format USH-{YEAR}-{PROGRAM CODE}-{6 digits} (e.g. USH-2026-WD-000004, using the codes in 5.1) and a QR code. The person downloads and shares it from My Certificates, and anyone can check it on the public /verify page. The full requirements (FR-CRT-01 to 48), template fields, statuses and screens are in the companion Online Certificates SRD.

## 9. Data model

The core entities below are the minimum the engineer should model. Every table also has id, created\_at and updated\_at. Money is stored as an integer in RWF.

| Entity | Key fields | Relationships |
| --- | --- | --- |
| User | role (admin, trainer, trainee, employer), email, phone, password\_hash, status (pending, active, deactivated), must\_change\_password, last\_login\_at | One TraineeProfile or one EmployerProfile |
| TraineeProfile | trainee\_id (USH-{YEAR}-{TRA\|INT}-{CODE}-{NNNN}, see 5.1), legacy\_id, full\_name, photo\_url, headline, bio, location, is\_public, avg\_rating, rating\_count | User; many TraineeSkill, PortfolioProject, Application, Badge |
| EmployerProfile | name, type (company / individual), contact\_person, logo\_url, description, website, tin, approved\_by, approved\_at, avg\_rating | User; many Task |
| Skill | name, category | Many-to-many with trainees (TraineeSkill with level) and tasks (TaskSkill) |
| PortfolioProject | trainee\_id, title, description, images, link, technologies, sort\_order | TraineeProfile |
| Course | slug, name, category, short\_description, overview, skills\_learned, duration, schedule, modes, price\_online, price\_onsite, requirements, outline\_pdf\_url, start\_anytime, is\_published, sort\_order | Many CourseApplication |
| CourseApplication | course\_id, full\_name, phone, email, mode, preferred\_start, education\_level, message, consent, status | Course |
| InternshipApplication | full\_name, phone, email, institution, field\_of\_study, type, track, cv\_url, letter\_url, availability, consent, status, created\_trainee\_id | Optional link to TraineeProfile |
| Task | employer\_id, title, description, budget, deadline\_date, attachments, status, approved\_by, rejection\_reason, selected\_trainee\_id | EmployerProfile; many TaskSkill, Application, Message; one or more Payment |
| Application | task\_id, trainee\_id, cover\_message, proposed\_price, proposed\_days, status | Task, TraineeProfile (unique per pair) |
| Payment | task\_id, employer\_id, type (posting\_fee, extra\_fee, refund), amount, method, gateway, gateway\_ref, status | Task |
| OffPlatformPayment | task\_id, amount, method, paid\_on, employer\_confirmed, trainee\_confirmed | Task |
| Message | task\_id, sender\_id, body, attachment\_url, read\_at | Task, User |
| Rating | task\_id, from\_user\_id, to\_user\_id, stars (1–5), comment, is\_hidden | Task (one per direction per task) |
| Dispute | task\_id, opened\_by, reason, status, resolution, resolved\_by | Task |
| Service, ServiceRequest | Service: name, icon, description, sort\_order. Request: service\_id, name, organisation, contact, description, budget, status |  |
| Testimonial, SuccessProject | photo, name, course/role, text, type, featured; project title, image, description, tech, trainee\_ids, link |  |
| TeamMember, SiteContent | Team: photo, name, role, linkedin, sort\_order. SiteContent: key/value pairs for editable page text |  |
| ContactMessage | name, email, phone, subject, message, status |  |
| Notification, AuditLog | Notification: user\_id, type, payload, read\_at. AuditLog: admin\_id, action, entity, entity\_id, timestamp |  |
| Program (replaces Course fields) | slug, no, name, code (2–3 letters, unique, see 5.1), category, fee\_per\_month (nullable = to be confirmed), duration\_value, duration\_unit (weeks/months), overview, what\_you\_will\_learn, jobs, tools, start\_your\_own\_business, schedule, requirements, outline\_pdf\_url, is\_published, sort\_order | Many Registration |
| InternshipLevel | level (secondary, university, masters), program\_fee (0), mentorship\_certificate\_fee, requirements | Many Registration |
| Registration (replaces CourseApplication and InternshipApplication) | path (training/internship), personal fields, program\_id or internship\_level\_id, school, field\_of\_study, internship\_area, laptop\_confirmed, consent, status, registration\_fee\_paid, fee\_method, fee\_reference, fee\_paid\_at, letter\_received, created\_user\_id | Program or InternshipLevel; optional User |
| Testimonial (updated) | author\_user\_id (nullable for Admin uploads), image\_url, quote, program\_label, type (testimonial/internship\_experience), status (pending, published, rejected, withdrawn, removed), featured, admin\_note, consent\_to\_publish, reviewed\_by, published\_at | User |
| TrainerProfile | user\_id, full\_name, photo\_url, title, is\_active | User; many TrainerProgram, TrainerTrack, TrainerAssignment |
| TrainerProgram, TrainerTrack | trainer\_id + program\_id (programs taught); trainer\_id + internship\_track (ICT, BM, OF) | TrainerProfile; Program |
| TrainerAssignment | trainee\_profile\_id, program\_id or internship\_track, trainer\_id (nullable = Unassigned), assigned\_by, assigned\_at, source (suggested, manual, bulk) | TraineeProfile; TrainerProfile. Unique per trainee + program/track |
| TrainerAssignmentHistory | assignment\_id, from\_trainer\_id, to\_trainer\_id, changed\_by, reason, moved\_pending\_requests, changed\_at | TrainerAssignment |
| CertificateRequest, Certificate | Fields as defined in the Online Certificates SRD (section 10); a request stores the trainer\_id it was routed to | TraineeProfile; TrainerProfile; Program |

## 10. Non-functional requirements

| ID | Area | Requirement |
| --- | --- | --- |
| NFR-01 | Performance | Public pages load in under 3 seconds on a 4G mobile connection; Lighthouse performance score of 80 or more on Home and Courses. Images are compressed and lazy-loaded. |
| NFR-02 | Responsiveness | Every page and dashboard works from 360 px to 1920 px wide without horizontal scrolling. |
| NFR-03 | Security | HTTPS everywhere; passwords hashed with bcrypt or Argon2; protection against SQL injection, XSS and CSRF; rate limiting on login and forms; uploaded files checked for type and size and stored outside the web root. |
| NFR-04 | Privacy | Consent checkbox on every form that collects personal data; a privacy policy page; trainee contact details hidden from the public; users can request account and data deletion (Rwanda Law N° 058/2021). |
| NFR-05 | Payments | Payment status is set only from verified gateway callbacks (webhooks), never from the browser. No card data is stored on Up Skills Hub servers. |
| NFR-06 | Availability | 99.5% monthly uptime. Daily automated database and file backups, kept for 30 days, with a tested restore. |
| NFR-07 | Accessibility | WCAG 2.1 level AA: keyboard navigation, alt text on images, sufficient colour contrast, labelled form fields. |
| NFR-08 | SEO | Readable URLs, sitemap.xml, robots.txt, structured data for courses and the organisation. |
| NFR-09 | Usability | Consistent brand colours and fonts across pages; every form shows clear inline errors and a success message. |
| NFR-10 | Maintainability | Code in a Git repository with a README; environment settings in config files, not in code; separate staging and production environments. |
| NFR-11 | Notifications | Transactional emails (account created, approval, application received, selected, new message, payment receipt) sent through a reliable provider and logged. |
| NFR-12 | Scalability | Designed for at least 2,000 trainees, 500 employers and 200 concurrent users at launch without redesign. |

## 11. Open questions

The brief leaves these points open. Each has a proposed default used in this document; confirm or change them with the supervisor before development starts.

| # | Question | Proposed default in this SRD |
| --- | --- | --- |
| Q1 | The Home page says "Employer pays", but the workflow says work is completed "privately". Does the task budget pass through the platform (escrow), or only the 1% fee? | Only the 1% fee is paid online; the budget is paid directly and recorded in the dashboard. Escrow can be phase 2. |
| Q2 | Which payment provider and methods? | MTN MoMo, Airtel Money and card through one aggregator (e.g. Flutterwave or IremboPay). |
| Q3 | Is the 1% fee refunded if the Admin rejects a task, or if no trainee is selected before the deadline? | Refunded in full on rejection; not refunded after the task was Open. |
| Q4 | Is there a minimum posting fee, and a minimum task budget? | Minimum fee 500 RWF; minimum budget 10,000 RWF. |
| Q5 | The brief says employer login uses a password "sent by system". Can employers sign up themselves and wait for approval, or does the Admin create them too? | Self sign-up request, then Admin approval triggers the emailed password. |
| Q6 | Does "Enroll" on a course card take an online payment for the course fee, or only capture the application? | Application only; fees paid offline after Up Skills Hub contacts the applicant. |
| Q7 | Can external people (not trainees) apply for tasks? | No. Only trainees created by the Admin can apply. |
| Q8 | Are the trainee login ID and the public profile URL the same identifier? | No. Public URLs use a name slug; the Trainee ID stays private. |
| Q9 | Which languages are needed at launch? | English only, built ready for Kinyarwanda and French. |
| Q10 | Who supplies the brand identity (logo, colours, fonts) and the final copy and photos? | Up Skills Hub provides them before the design stage. |
| Q11 | The feedback says trainees and interns "upload" testimonials but only the Admin may upload or delete them. Which is it? | Trainees submit from their dashboard; nothing is public until the Admin publishes it; only the Admin uploads directly or deletes. |
| Q12 | Is the program fee paid monthly or in full, and is any of it paid on the website? | Shown per month with an estimated total; paid offline at the office or by MoMo, recorded by the Admin. Online payment later. |
| Q13 | Is the 5,000 RWF registration fee paid on the website? | Recorded by the Admin at launch; online payment can reuse the posting-fee gateway in phase 2. |
| Q16 | Is there a vector (SVG) or high-resolution version of the official logo? | Use the supplied 500 px image, background removed, until a vector file is provided. |
| Q17 | The Google Form lists "Data Analysis & Visualization", which is not in the Course & Career Guide, and uses short names for some programs ("Strategic Marketer Accelerate", "Project Management", "Professional Presentation", "Copywriting"). Which names are official? | Use the guide's names (Modern Marketing, Global Project Management Mastery, Professional Presentation & Communication, Sales Copywriting & Prompting); add Data Analysis & Visualization only once its fee and duration are confirmed. |
| Q18 | Accounting, Bookkeeping & Taxation and CPA Examination Preparation are in the guide but not in the Google Form. Should they be open for registration? | Yes for Accounting (fee known); CPA shown as "Fee to be confirmed" and open for registration of interest. |
| Q19 | Are the proposed program codes in 5.1 approved (FD, ICT and BM were given by the supervisor), and which code should “Other Fields” internships use? | Use the codes in 5.1; OF for Other Fields until confirmed. |
| Q20 | Who are the trainers for each program and internship track at launch, and is there a maximum number of trainees per trainer? | The Admin enters trainers before launch; no hard limit, but the active-trainee count is shown when assigning. |

## 12. Release plan and acceptance criteria

### 12.1 Suggested build phases

| Phase | Scope | Done when |
| --- | --- | --- |
| 1. Foundation | Project setup, design system, database, authentication for all three roles, Admin user management | All roles can log in and see an empty dashboard on staging |
| 2. Public site | Home, Courses, Course Details, Internship, Services, Success Stories, About, Contact, all lead forms, Admin content management | Every public page is editable from the Admin Dashboard and forms reach the Admin inbox |
| 3. Marketplace | Trainee profiles, Browse Talent, Post a Job with fee payment, Admin task approval, Browse Jobs, applications | An employer can post and pay for a task, the Admin approves it and trainees apply |
| 4. Hiring and dashboards | Selection, messaging, completion, ratings, disputes, Employer and Trainee dashboards, reports | The end-to-end scenario in 12.2 passes on staging |
| 4b. Trainers and certificates | Trainer role and dashboard, trainer assignment (5.2), certificate requests, Admin approval, PDF generation, My Certificates, /verify | A trainee requests a certificate, their assigned trainer recommends it, the Admin approves it and the QR code verifies on /verify |
| 5. Launch | Content loading, QA, security and performance checks, go-live, handover documentation | Acceptance checklist below is complete |

### 12.2 Acceptance checklist

- [ ] All "Must" requirements in sections 4–8 are implemented and tested.
- [ ] End-to-end scenario passes: an employer registers, is approved, posts a 300,000 RWF task, pays the 3,000 RWF fee by mobile money, the Admin approves it, two trainees apply, the employer selects one, they exchange messages, the task is completed, payment is recorded and both parties rate each other, and the new rating shows on the trainee's public profile.
- [ ] A trainee created by the Admin receives their Trainee ID by email, logs in, is forced to change the password, and completes a public profile.
- [ ] Role protection verified: no role can open another role's pages or data, including through direct URLs and API calls.
- [ ] Course, internship, service and contact forms each reach the Admin Dashboard and send confirmation emails.
- [ ] Every page passes the responsiveness check at 360, 768, 1280 and 1920 px.
- [ ] Lighthouse performance score 80+ and accessibility score 90+ on Home, Courses and Talent Marketplace.
- [ ] Payment status changes only through verified gateway webhooks (tested with a failed and a successful payment).
- [ ] Backups run daily and a restore has been tested once.
- [ ] Open questions Q1–Q10 are answered and this document is updated to version 1.0.
- [ ] Creating an account from a registration suggests the right trainer for each program or track, and an Unassigned trainee shows up on the Admin overview.
- [ ] Changing a trainer (single and bulk) records the reason, moves pending certificate requests, notifies both trainers and the trainee, and appears in the history.
- [ ] A trainer only sees their assigned trainees and interns.
- [ ] A certificate goes from request to trainer recommendation to Admin approval, and its QR code verifies on /verify.
