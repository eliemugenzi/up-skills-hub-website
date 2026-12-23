# Up Skills Hub - Stitch screen list and prompts

Dec 14, 2026 · @Elie Mugenzi

> **Screen codes:** `docs/screen-registry.md` is the source of truth for screen codes and export folder names, and lists the next screens to design. Where a code below differs from it, the registry wins.

Design 48 screens in Stitch, in the order below. Each prompt is ready to paste and assumes the Up Skills Hub DESIGN.md is already imported, so prompts describe structure, content and behaviour, not colours or fonts.

## How to work in Stitch

### Setup (once)

1. Create a new Stitch project, choose **Web**, and import DESIGN.md as the project design system so every new screen inherits it.
2. Upload the logo SVG as a reference image and say "use the attached logo in the header" on the first screen.
3. Generate the **Home page first**. Once it looks right, every later prompt says "reuse the header and footer from the Home screen", which keeps navigation identical.
4. For dashboards, generate one dashboard screen per role first, then say "reuse the sidebar and top bar from the Employer Overview screen" for the rest.

### Prompt rules that get the best results

- **One screen per prompt.** Stitch quality drops when you ask for many screens at once; send a group of 2–3 related screens only for simple states.
- **Edits: one or two changes per prompt**, and name the element ("make the course card price bold and move it above the button"), never "make it better".
- **Use UI vocabulary**: navbar, hero, card grid, sticky summary card, data table, tabs, stepper, empty state, toast.
- **Give real content**: real course names, RWF prices, Rwandan names, task titles. Stitch designs around the content you give, and placeholder text produces generic layouts.
- **List sections top to bottom** in the order you want them.
- **Fix drift with multi-select**: shift-click screens whose headers or sidebars differ and prompt "make the header, sidebar and page padding identical across the selected screens".
- **Web is harder than mobile for Stitch**, so be explicit about desktop width (1440px), grid columns and what sits left and right.

### Prompt structure used below

Every prompt follows the same order: page and user goal → layout and width → sections top to bottom with real content → interactions and states → what to reuse. Copy the text inside each grey block.

Sources: [Stitch Prompt Guide (Google AI forum)](https://discuss.ai.google.dev/t/stitch-prompt-guide/83844), [Zapier: What is Google Stitch](https://zapier.com/blog/google-stitch/), [Multi-screen app in Stitch (Medium)](https://medium.com/@cengizdonmez/i-designed-a-multi-screen-app-in-google-stitch-heres-my-entire-process-7e73c20aaf83), [UX Planet: Stitch for UI design](https://uxplanet.org/google-stitch-for-ui-design-544cf8b42d52), [Google: Prototypes in Stitch](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-gemini-3/).

## Screen inventory

48 screens cover every page and dashboard in the SRD. "Core" screens (27) are enough for a clickable demo of all four main flows; design them first, then the "Later" screens.

| ID | Screen | Purpose | Priority |
| --- | --- | --- | --- |
| P1 | Home | Explain the offer, route to courses or hiring | Core |
| P2 | Courses | Browse and filter all courses | Core |
| P3 | Course details | Decide and apply for one course | Core |
| P4 | Course application form + success | Capture an enrolment lead | Core |
| P5 | Internship Program | Explain internship, benefits | Core |
| P6 | Internship application form | Capture intern applications with CV | Later |
| P7 | Services | List services | Later |
| P8 | Request a service form | Capture business leads | Later |
| P9 | Success Stories | Testimonials, intern stories, projects | Later |
| P10 | About Us | Mission, vision, team, achievements | Later |
| P11 | Contact | Contact details, form, map | Later |
| A1 | Login (Trainee / Employer tabs) | Sign in | Core |
| A2 | Register as employer | Employer sign-up request | Core |
| A3 | Forgot and reset password | Recover access | Later |
| A4 | First login: set new password | Force password change | Later |
| M1 | Talent Marketplace: Browse Talent | Employers find trainees | Core |
| M2 | Trainee public profile | Show portfolio, ratings, Hire Now | Core |
| M3 | Talent Marketplace: Browse Jobs | Trainees find tasks | Core |
| M4 | Task details and apply | Read task, submit application | Core |
| M5 | Post a Job form | Employer creates a task | Core |
| M6 | Pay posting fee (checkout) | Pay 1% fee by MoMo, Airtel or card | Core |
| M7 | Payment success: pending approval | Confirm payment and next steps | Core |
| T1 | Trainee: Overview and profile | Dashboard home, edit profile | Core |
| T2 | Trainee: Skills and portfolio | Manage skills and projects | Core |
| T3 | Trainee: My Jobs (applied, active, completed) | Track applications and work | Core |
| T4 | Trainee: Messages | Chat with employer on a task | Later |
| T5 | Trainee: Rate employer | Two-way rating | Later |
| E1 | Employer: Overview | Dashboard home | Core |
| E2 | Employer: My Jobs | Manage all tasks | Core |
| E3 | Employer: Applicants for a task | Compare and select a trainee | Core |
| E4 | Employer: Messages | Chat with selected trainee | Core |
| E5 | Employer: Complete task and rate | Confirm work, record payment, rate | Core |
| E6 | Employer: Payments | Fee receipts and payment records | Later |
| AD1 | Admin: Overview | Platform health at a glance | Core |
| AD2 | Admin: Trainees + create trainee | Create and manage trainee accounts | Core |
| AD3 | Admin: Employer approvals | Approve or reject employers | Core |
| AD4 | Admin: Task approvals | Approve or reject paid tasks | Core |
| AD5 | Admin: Courses manager | Create and edit courses | Later |
| AD6 | Admin: Payments | All fee payments, refunds, fee settings | Later |
| AD7 | Admin: Leads inbox | Applications, service requests, messages | Later |
| AD8 | Admin: Reports | Date-range reports and exports | Later |
| AD9 | Admin: Site content | Edit homepage, services, team, testimonials | Later |
| S1 | Mobile: Home | Phone layout of the homepage | Core |
| S2 | Mobile: Course details | Phone layout with sticky Apply bar | Later |
| S3 | Mobile: Browse Jobs and task | Phone layout of the job flow | Later |
| S4 | Mobile: Trainee dashboard | Phone dashboard navigation | Later |
| S5 | 404 and error page | Lost or broken pages | Later |
| S6 | Empty states sheet | No data yet, no results, no messages | Later |

## Prompts: public website

### P1 Home

```text
Design the desktop Home page (1440px wide) for Up Skills Hub, a Rwandan IT training centre and talent marketplace. Goal: in 10 seconds a young learner understands they can train here and get real paid work, and an employer understands they can hire trained talent. Follow the imported design system exactly.

Sections, top to bottom:
1. Sticky top navbar: attached logo on the left; links Home, Courses, Internship Program, Talent Marketplace, Services, Success Stories, About Us, Contact, Login; on the right an accent "Hire Talent" button and a primary "Apply / Join Training" button.
2. Hero, split layout: left side has overline "IT TRAINING · INTERNSHIPS · REAL JOBS", display headline "Empowering Youth with Digital Skills & Real Job Opportunities" with "Real Job Opportunities" in the yellow accent, one sentence of sub-text, buttons "Explore Courses" (primary) and "Hire Our Talent" (accent). Right side: large rounded photo of young Rwandan trainees working on laptops, with a small floating card showing "1,200+ trainees trained" and a yellow dot decoration. Below the hero, a row of 3 stats: 1,200+ trainees, 300+ projects delivered, 80+ partner employers.
3. What is Up Skills Hub: overline, H2, then 4 pillar cards with icons in green circles: IT Training Centre, Internship Programs, Real-world Projects, Talent Marketplace, one sentence each.
4. Courses: H2 "Learn skills employers need", 3-column course card grid with 6 cards (Cybersecurity & Ethical Hacking, Frontend Development, Backend Development, Mobile Development, Power BI & Data Analysis, Graphic Design). Each card: icon tile, course name, 2-line description, duration (e.g. 3 months), "Start Anytime" pill, "Enroll" primary button. Link "View all 9 courses" under the grid.
5. Internship Program: split section, photo left, right side H2 and a checklist with green check icons: Real projects, Mentorship, Certificate, Your profile on our website and access to paid tasks, Job preparation. Button "Apply for Internship".
6. Talent Marketplace: surface-alt background, H2 "Hire trained talent in 4 steps", horizontal 4-step sequence with numbered green circles joined by a dashed line: 1 Employer posts a task, 2 Trainees apply, 3 Work is completed, 4 Employer pays. Button "Browse Talent".
7. Success Stories: 3 testimonial cards with circular photo, name, course, quote, e.g. Aline Uwase, Frontend Development: "Up Skills Hub helped me become a frontend developer."
8. Services: 6 compact icon cards: Training, Academic Internship, Website & App Creation, IT Support, Branding & Design, Digital Marketing for Business.
9. Call-to-action band on the dark surface: H2 "Ready to grow?" and two large buttons "Join Training" and "Hire Our Talent".
10. Footer on the dark surface: white logo, columns Quick links, Courses, Contact (phone, email, Kigali address), Follow us (social icons), a small embedded map, copyright bar.

Hover states: cards lift with the hover shadow. Keep generous white space and alternate white and surface-alt section backgrounds.
```

### P2 Courses

```text
Design the desktop Courses page for Up Skills Hub. Reuse the navbar and footer from the Home screen exactly.

1. Page header on surface-alt: breadcrumb Home / Courses, H1 "Our Courses", one line of intro, a search field "Search courses".
2. Filter bar: chips for Mode (All, Online, Onsite) and Category (All, Development, Data, Design, Security, Business, Office). Show "9 courses" count on the right and a sort dropdown.
3. 3-column grid of all 9 course cards: Cybersecurity & Ethical Hacking; Frontend Development; Backend Development; Mobile Development; Microsoft Office; Digital Marketing & SEO with WordPress; Power BI & Data Analysis; Graphic Design; Business and Project Management. Each card shows: image or icon tile, category overline, course name, short description, duration, mode chips (Online / Onsite), price in bold (e.g. 150,000 RWF), "Start Anytime" pill, and a full-width "View Course Details" button.
4. A help banner at the bottom: "Not sure which course fits you?" with a secondary "Talk to an advisor" button.
```

### P3 Course details

```text
Design the desktop Course Details page for "Frontend Development" at Up Skills Hub. Reuse the navbar and footer from Home. Goal: the visitor decides and applies.

1. Hero band: breadcrumb Courses / Frontend Development, category overline, H1 "Frontend Development", one-sentence promise, meta row with icons: 3 months, Online & Onsite, Beginner friendly, Start Anytime.
2. Two-column layout below. Left column (8 of 12 columns):
   - Course overview paragraph.
   - "Skills you will learn" as a 2-column checklist: HTML5 & CSS3, Responsive design, JavaScript, React, Git & GitHub, Deploying websites.
   - Course schedule table: Online: Mon/Wed/Fri 18:00–20:00; Onsite: Tue/Thu 09:00–12:00, Kigali campus.
   - Requirements list: own laptop, basic computer skills, secondary school level.
   - FAQ accordion with 3 questions.
3. Right column (4 of 12): sticky summary card with a segmented control Online / Onsite, fee "150,000 RWF" (changes per mode), duration, next intake "Start anytime", primary "Apply Now" button, secondary "Download Course Outline" button with a PDF icon, and a small line "Questions? Call +250 7XX XXX XXX".
4. "Related courses" row with 3 course cards before the footer.
```

### P4 Course application form and success

```text
Design two related screens for Up Skills Hub, reusing the Home navbar and footer.

Screen 1, "Apply for a course": a centred 720px white card on surface-alt. Header shows H2 "Apply for Frontend Development" and the selected course as a removable chip. Fields with labels above: Full name, Phone number (+250 prefix), Email, Course (pre-filled dropdown), Preferred mode (Online / Onsite radio cards), Preferred start date (date picker), Education level (dropdown), Message (optional textarea), and a consent checkbox "I agree that Up Skills Hub may process my data to handle this application." Primary full-width "Submit application" button. Show one field in an error state with red helper text "Enter a valid phone number".

Screen 2, "Application received": same card with a large green check icon, H2 "Application received!", text "We emailed a confirmation to aline@example.com. Our team will call you within 2 working days.", a short 3-step "What happens next" list, and buttons "Explore more courses" (secondary) and "Back to Home" (ghost).
```

### P5 Internship Program

```text
Design the desktop Internship Program page for Up Skills Hub, reusing the Home navbar and footer.

1. Hero: H1 "Internship Program", sub-text "Gain real experience on real projects with mentors who care.", primary "Apply for Internship" button, photo of interns with a mentor on the right.
2. About the internship: two-column text with who can apply (students and recent graduates), duration (3 to 6 months), academic and professional tracks, and how selection works as a 4-step horizontal stepper: Apply, Interview, Onboarding, Start projects.
3. Benefits: 6 icon cards in a 3-column grid: Hands-on experience, Real projects, Mentorship, Certificate, Your profile on our website with access to paid tasks, Job preparation.
4. Intern spotlight: 2 short testimonial cards with photos.
5. Final CTA band: "Ready to start?" with the "Apply for Internship" button.
```

### P6 Internship application form

```text
Design the Internship Application page for Up Skills Hub as a 3-step form in a centred 760px card with a progress stepper at the top (1 Personal details, 2 Studies and track, 3 Documents).
Show step 2 active: fields Institution, Field of study, Internship type (Academic / Professional radio cards), Preferred track (dropdown with the 9 course areas), Availability (start and end date). Buttons "Back" (ghost) and "Continue" (primary).
Also show, below the card as a second state, step 3: drag-and-drop upload zone for CV (PDF, max 5 MB) with one uploaded file row "Aline_Uwase_CV.pdf · 420 KB" and a remove icon, optional institution letter upload, consent checkbox, and "Submit application" primary button.
```

### P7 Services

```text
Design the desktop Services page for Up Skills Hub, reusing the Home navbar and footer.
1. Header: H1 "Our Services", intro line.
2. Six alternating rows (image on one side, text on the other, switching sides): Training, Academic Internship, Website & App Creation, IT Support, Branding & Design, Digital Marketing for Business. Each row: icon, H3, 2 sentences, 3 bullet benefits, and a "Request Service" primary button.
3. A "Trusted by" logo strip with 6 grey placeholder partner logos.
4. Final CTA band: "Have a project in mind?" and "Request a Service" button.
```

### P8 Request a service form

```text
Design a "Request a Service" modal dialog over the dimmed Services page. 640px wide white dialog, close icon top right, H3 "Request a Service". Fields: Full name, Organisation, Phone, Email, Service (pre-selected dropdown: Website & App Creation), Describe what you need (textarea), Approximate budget in RWF (optional), consent checkbox. Footer buttons "Cancel" (ghost) and "Send request" (primary). Also show the success toast at the top right: "Request sent. We will contact you within 24 hours."
```

### P9 Success Stories

```text
Design the desktop Success Stories page for Up Skills Hub, reusing the Home navbar and footer.
1. Header: H1 "Success Stories", intro, and underline tabs: Testimonials, Internship experiences, Projects by trainees.
2. Testimonials tab active: one featured large testimonial (big photo left, yellow quote mark, long quote, name, course, current job "Frontend Developer at a Kigali startup"), then a 3-column masonry grid of 6 smaller testimonial cards.
3. A "Projects by trainees" preview row: 3 project cards with screenshot, title (e.g. "Kigali Farmers Market app"), tech chips (React, Firebase), trainee avatars linked to profiles, and "View project" link.
```

### P10 About Us

```text
Design the desktop About Us page for Up Skills Hub, reusing the Home navbar and footer.
1. Hero: H1 "About Up Skills Hub", one paragraph, wide photo of the training space.
2. Mission and Vision: two side-by-side cards with icons.
3. Our Achievements: 4 large stat numbers (1,200+ trainees, 300+ projects, 80+ employers, 85% job placement).
4. Our Training Approach: 4-step horizontal process: Learn, Practise on real projects, Get mentored, Get hired.
5. Our Team: 4-column grid of team cards with circular photo, name, role, LinkedIn icon.
6. CTA band with "Join Training" and "Hire Our Talent".
```

### P11 Contact

```text
Design the desktop Contact page for Up Skills Hub, reusing the Home navbar and footer.
Two-column layout: left column has 3 contact cards with icons (Phone +250 7XX XXX XXX with "Call" link, Email info@upskillshub.rw, Visit us: Kigali address with opening hours) and social icons. Right column has a white form card: Name, Email, Phone (optional), Subject, Message, and "Send message" primary button. Below both columns, a full-width embedded Google Map with rounded corners. Add a floating WhatsApp chat button bottom right.
```

## Prompts: login and accounts

### A1 Login

```text
Design the Login page for Up Skills Hub (desktop 1440px). Split layout: left half is a dark green panel with the white logo, a short line "Train. Build. Get hired.", a rounded photo of trainees and one small testimonial. Right half on white: a centred 420px form.
Form: H2 "Welcome back", underline tabs "Trainee" and "Employer".
Show the Trainee tab active: field "Trainee ID" with placeholder "USH-2027-0042" and helper text "Your ID was sent to you by Up Skills Hub", Password field with show/hide eye icon, "Remember me" checkbox, "Forgot password?" link on the right, primary full-width "Log in" button.
Under the form: "Hiring talent? Register as an employer" link.
Also show a small second state of the form with the Employer tab active (Email and Password) and an inline error banner "Email or password is incorrect. 4 attempts left."
```

### A2 Register as employer

```text
Design the "Register as an Employer" page for Up Skills Hub. Same split layout as the Login screen (reuse its left panel). Right side: H2 "Hire trained talent", one line explaining that Up Skills Hub reviews every employer within 1 working day.
Fields: Account type as two radio cards (Company / Individual), Company or full name, Contact person, Work email, Phone (+250), TIN (optional), Website (optional), Short description of your business (textarea), consent checkbox, primary "Submit for approval" button, and "Already approved? Log in" link.
Also show the confirmation state: a card with a clock icon, H3 "Thanks! Your request is under review", text "We will email your login details to info@company.rw once approved."
```

### A3 Forgot and reset password

```text
Design two small centred-card screens on surface-alt for Up Skills Hub, logo above each card.
Screen 1 "Forgot password": tabs Trainee / Employer, one field (Trainee ID or Email), primary "Send reset link", "Back to login" link. Show the success message below: "If an account exists, we sent a reset link. It expires in 60 minutes."
Screen 2 "Set a new password": New password and Confirm password fields, a live checklist under the field (at least 8 characters, a letter, a number) with green ticks for met rules, a strength bar, primary "Save new password".
```

### A4 First login: set new password

```text
Design the first-login screen for a trainee at Up Skills Hub. Centred card on surface-alt: greeting "Welcome, Aline!" with a small yellow wave of confetti dots (subtle, not emoji), text "For your security, choose a new password before you continue.", read-only Trainee ID chip "USH-2027-0042", New password and Confirm password fields with the rule checklist, primary "Continue to my dashboard". Below, a 3-dot progress hint: Set password, Complete profile, Explore tasks.
```

## Prompts: Talent Marketplace and tasks

### M1 Browse Talent

```text
Design the desktop Talent Marketplace page, "Browse Talent" tab, for Up Skills Hub. Reuse the Home navbar and footer. Goal: an employer quickly finds a trusted trainee.
1. Header on surface-alt: H1 "Talent Marketplace", line "Hire trained Up Skills Hub talent for real tasks.", underline tabs "Browse Talent" (active), "Browse Jobs", "Post a Job".
2. Layout: left filter sidebar (280px) and results on the right.
   Sidebar: search "Name or skill", Skills checkboxes (React, Node.js, Flutter, UI/UX, Power BI, WordPress, Cybersecurity, Graphic Design) with counts, Minimum rating (star selector), Availability toggle, "Clear filters" link.
   Results: "124 trainees" count, sort dropdown (Top rated, Most tasks completed, Newest), then a 3-column grid of talent cards.
3. Talent card: 72px circular photo, name (e.g. Eric Mugisha), headline "Frontend Developer", main skill chips (React, Tailwind), experience line "Intern · 14 tasks completed", rating "4.9 (14)" with yellow stars, a small "Up Skills Hub certified" badge, secondary "View Profile" button.
4. Pagination at the bottom (12 per page).
Show 9 cards with varied Rwandan names, skills and ratings.
```

### M2 Trainee public profile

```text
Design the desktop public profile page of a trainee, Eric Mugisha, on Up Skills Hub. Reuse the Home navbar and footer. Goal: build trust and lead the employer to "Hire Now".
1. Profile header card: 120px circular photo, name, headline "Frontend Developer · Kigali", rating 4.9 (14 reviews), "14 tasks completed", badges "Frontend Development graduate" and "Internship certificate", primary "Hire Now" button and secondary "Share profile" icon button. No phone or email shown.
2. Two-column body. Left (8 columns): About (bio paragraph); Portfolio projects as a 2-column grid of image cards with title, short description, tech chips and "Live site" link; Completed tasks list (task title, employer name, date, stars received); Reviews list with employer logo, name, stars, comment.
3. Right (4 columns, sticky): Skills card with skill chips and levels (Advanced, Intermediate), Availability card "Available for new tasks", and a "Hire Eric" card repeating the Hire Now button with the note "You will invite Eric to one of your open tasks."
Also show the "Hire Now" dialog: choose one of your open tasks from a radio list or "Create a new task", optional message, "Send invitation" button.
```

### M3 Browse Jobs

```text
Design the desktop "Browse Jobs" tab of the Talent Marketplace for Up Skills Hub. Reuse the header and tabs from the Browse Talent screen with "Browse Jobs" active.
Left filter sidebar: search, Skills checkboxes, Budget range slider (10,000 to 1,000,000 RWF), Deadline (Within 7 days, 7–30 days), "Clear filters".
Results: "38 open tasks", sort (Newest, Highest budget, Deadline soonest), then a single-column list of wide task cards. Each task card: title (e.g. "Build company website"), employer name with small logo and rating, budget in large bold "300,000 RWF", deadline chip "7 days left", skills chips (React, Tailwind), 2-line description, posted "2 days ago", applicants "6 applicants", and "View & Apply" primary button on the right.
Show 5 varied tasks: Build company website (React, 300,000 RWF), Design a logo and brand kit (Graphic Design, 120,000 RWF), Power BI sales dashboard (Power BI, 200,000 RWF), Fix WordPress site speed (WordPress, 80,000 RWF), Flutter delivery app prototype (Flutter, 450,000 RWF).
```

### M4 Task details and apply

```text
Design the desktop Task Details page for "Build company website" on Up Skills Hub, reusing the Home navbar and footer.
Left column: breadcrumb Browse Jobs / Build company website, H1 title, status badge "Open", meta row (Budget 300,000 RWF, Deadline 7 days · due 21 Dec 2026, 6 applicants, posted 12 Dec 2026), full description with "What we need" bullet list, required skills chips, attachments list (brief.pdf with download icon).
Right sticky column: employer card (logo, "Imena Ltd", rating 4.7, "5 tasks posted", member since 2026) and an apply card with budget, deadline and primary "Apply for Task" button.
Also show the apply panel opened as a right-side drawer: cover message textarea with a 1,000-character counter, optional proposed price (RWF), optional delivery time (days), primary "Submit application", and a note "You can withdraw before the employer selects someone." Show the logged-out variant hint as a small banner: "Log in as a trainee to apply."
```

### M5 Post a Job

```text
Design the desktop "Post a Job" screen for an approved employer on Up Skills Hub, inside the Talent Marketplace with the "Post a Job" tab active.
Two-column layout. Left: form card with fields Title, Description (rich text with bold, bullets), Required skills (multi-select chips with search), Budget in RWF (number input with "RWF" suffix, helper "Minimum 10,000 RWF"), Deadline (segmented: number of days or a date), Attachments (drag-and-drop, max 3 files, 10 MB each).
Right: sticky "Cost summary" card that updates live: Task budget 300,000 RWF (paid directly to the trainee), Posting fee 1% = 3,000 RWF, "You pay now: 3,000 RWF" in bold, a note "Your task goes live after Up Skills Hub approves it, usually within 24 hours.", primary "Continue to payment" button, ghost "Save as draft".
Show a 3-step progress indicator at the top: 1 Task details (active), 2 Pay posting fee, 3 Approval.
```

### M6 Pay posting fee

```text
Design the checkout screen for paying the 3,000 RWF posting fee on Up Skills Hub. Progress indicator at the top with step 2 "Pay posting fee" active.
Left: payment method selection as large radio cards: MTN MoMo (selected), Airtel Money, Card (Visa/Mastercard). For MTN MoMo show a phone number field "078X XXX XXX" and helper "You will receive a prompt on your phone to approve the payment." Primary button "Pay 3,000 RWF".
Right: order summary card: task title "Build company website", budget 300,000 RWF, fee rate 1%, total due 3,000 RWF, and a lock icon line "Payments are processed securely. Up Skills Hub never stores card details."
Also show the waiting state: a modal with a phone illustration made of simple shapes, "Check your phone to approve the MoMo payment", a countdown "2:00", and "Cancel" link; and a failure state banner: "Payment failed. Your task is saved. Try again or choose another method."
```

### M7 Payment success and pending approval

```text
Design the success screen after paying the posting fee on Up Skills Hub. Centred card with a large green check, H2 "Payment received", receipt line "3,000 RWF · MTN MoMo · Ref MP2612140042", then a vertical status timeline: Task posted (done), Fee paid (done), Admin approval (in progress, "usually within 24 hours"), Trainees apply (upcoming). Buttons "Go to My Jobs" (primary) and "Download receipt" (secondary).
```

## Prompts: dashboards

Generate the first screen of each role (T1, E1, AD1) carefully, then start every other prompt in that role with "Reuse the sidebar and top bar from the \[first screen\] screen."

### Trainee dashboard

#### T1 Trainee: Overview and profile

```text
Design the Trainee Dashboard overview for Up Skills Hub (desktop 1440px). App layout: fixed left sidebar 248px on white with the logo, nav items with icons (Overview, My Profile, Skills & Portfolio, My Jobs, Messages with unread badge 2, Ratings, Settings) and the trainee's avatar, name and Trainee ID "USH-2027-0042" at the bottom; top bar 64px with page title, search, notification bell with dot, and "View public profile" link. Content area on surface-alt with white cards.
Content:
1. Greeting "Good morning, Aline" and a profile-completion card: progress bar at 70% with a checklist (Add photo done, Write bio done, Add 3 skills done, Add a portfolio project to do, Turn on public profile to do) and a "Complete profile" button.
2. Four stat tiles: Applications 5, Active jobs 1, Completed jobs 4, Rating 4.8.
3. "Recommended tasks for you" list of 3 compact task rows (title, budget, deadline, skill chips, "View" button).
4. "My active job" card: task "Power BI sales dashboard", employer Imena Ltd, due in 3 days, "Open messages" button.
5. Recent activity feed: "You were selected for Power BI sales dashboard", "Imena Ltd rated you 5 stars".
```

#### T2 Trainee: Skills and portfolio

```text
Reuse the sidebar and top bar from the Trainee Overview screen, with "Skills & Portfolio" active.
1. Skills card: list of skills as rows with a level selector (Beginner, Intermediate, Advanced) and remove icon: React, JavaScript, Tailwind CSS, Figma. An "Add skill" searchable combobox.
2. Portfolio section: H3 "Portfolio projects" with "Add project" primary button, then a 3-column grid of project cards (cover image, title, short description, tech chips, drag handle to reorder, edit and delete icons).
3. Show the "Add project" side drawer open on the right: Title, Description, Technologies (chips), Project link, image upload zone (up to 5 images) with 2 thumbnails, "Save project" button.
```

#### T3 Trainee: My Jobs

```text
Reuse the sidebar and top bar from the Trainee Overview screen, with "My Jobs" active.
Underline tabs with counts: Applied (5), Active (1), Completed (4).
Applied tab active: a data table with columns Task, Employer, Budget, Applied on, Status, Action. Status badges: Pending (neutral), Selected (success), Not selected (error), Withdrawn (neutral). Example rows: Build company website / Imena Ltd / 300,000 RWF / 12 Dec 2026 / Pending / "Withdraw" link; Design a logo and brand kit / Inzozi Café / 120,000 RWF / 8 Dec / Not selected.
Below, as a second state, show the Completed tab rows with a "Payment received" confirm button on one row and a "Rate employer" button on another.
```

#### T4 Trainee: Messages

```text
Reuse the sidebar and top bar from the Trainee Overview screen, with "Messages" active. Three-pane messaging layout: left list of conversations grouped by task (employer logo, task title, last message preview, time, unread dot); centre chat thread for "Power BI sales dashboard" with Imena Ltd showing message bubbles (trainee messages right in primary-container, employer messages left in white), a file attachment bubble "sales_data.xlsx", date separators, and a composer with attach icon and "Send" button; right panel with task summary (budget, deadline, status In Progress) and "Mark work as done" button.
```

#### T5 Trainee: Rate employer

```text
Design a rating dialog for Up Skills Hub over the dimmed Trainee My Jobs screen. Title "How was working with Imena Ltd?", task name and completion date, a large 5-star selector (yellow stars) with a label under it that changes (e.g. "Excellent"), optional comment textarea with a 500-character counter, note "Ratings can be edited for 48 hours.", buttons "Skip for now" (ghost) and "Submit rating" (primary).
```

### Employer dashboard

#### E1 Employer: Overview

```text
Design the Employer Dashboard overview for Up Skills Hub (desktop 1440px). Same app layout pattern as the trainee dashboard: left sidebar with logo, nav (Overview, My Jobs, Applicants, Messages with badge, Payments, Ratings, Company profile), company logo and name "Imena Ltd" at the bottom; top bar with title, bell, and a primary "Post a Job" button.
Content:
1. Four stat tiles: Open tasks 2, In progress 1, Completed 5, New applicants 9.
2. "Needs your attention" card with action rows: "9 new applicants on Build company website → Review", "Rate Aline for Power BI sales dashboard → Rate", "Task 'Logo redesign' is pending approval".
3. "My open tasks" compact table: Task, Status badge, Applicants, Deadline, Action.
4. "Recommended talent" row of 3 small talent cards matching the skills of the open tasks.
```

#### E2 Employer: My Jobs

```text
Reuse the sidebar and top bar from the Employer Overview screen, with "My Jobs" active.
Filter tabs with counts: All (8), Pending payment (0), Pending approval (1), Open (2), In progress (1), Completed (4). A search field and "Post a Job" button.
Data table: Task, Budget, Status badge, Applicants, Deadline, Posted, row actions menu (View, Edit, Cancel, Mark complete). Status colours: Pending approval neutral, Open info, In progress warning, Completed success, Rejected error with a tooltip showing the rejection reason.
```

#### E3 Employer: Applicants for a task

```text
Reuse the sidebar and top bar from the Employer Overview screen. Page for task "Build company website" (Open, 300,000 RWF, 6 applicants). Goal: compare applicants and select one confidently.
Layout: left list of applicant cards (photo, name, headline, rating, tasks completed, proposed price, proposed delivery days, short cover message preview, "Shortlist" star toggle); selecting a card shows the detail panel on the right with full cover message, skills, 3 portfolio thumbnails, recent reviews, and buttons "Select & hire" (primary), "Decline" (ghost), "View full profile" (link). Filter chips above the list: All, Shortlisted, Declined; sort by rating or price.
Also show the confirmation dialog: "Hire Eric Mugisha for Build company website?" with the note "Other applicants will be notified and a private chat will open." and "Confirm hire" button.
```

#### E4 Employer: Messages

```text
Reuse the sidebar and top bar from the Employer Overview screen, with "Messages" active. Use the same three-pane messaging layout as the Trainee Messages screen, from the employer's side: conversation list on the left, chat with Eric Mugisha about "Build company website" in the centre, and on the right a task panel with status In Progress, deadline, the agreed budget, and buttons "Confirm work complete" (primary) and "Open a dispute" (text link in error colour).
```

#### E5 Employer: Complete task and rate

```text
Design a 2-step dialog for Up Skills Hub over the dimmed Employer Messages screen.
Step 1 "Confirm completion and payment": text "Confirm that Eric delivered the work and that you paid him directly.", fields Amount paid (RWF, pre-filled 300,000), Payment method (MTN MoMo, Airtel Money, Bank transfer, Cash), Date paid, primary "Confirm completion".
Step 2 "Rate Eric Mugisha": large yellow 5-star selector, optional comment with a 500-character counter, "Submit rating".
Show a stepper at the top of the dialog (1 Complete, 2 Rate).
```

#### E6 Employer: Payments

```text
Reuse the sidebar and top bar from the Employer Overview screen, with "Payments" active.
Two tabs: "Posting fees" and "Payments to trainees".
Posting fees tab: summary tiles (Total fees paid 9,500 RWF, Tasks posted 8) and a table: Date, Task, Amount, Method, Reference, Status badge (Paid, Refunded), and a "Receipt" download link per row.
Payments to trainees tab (shown smaller as a second state): Task, Trainee, Amount, Method, Date, "Trainee confirmed" check badge.
```

### Admin dashboard

#### AD1 Admin: Overview

```text
Design the Admin Dashboard overview for Up Skills Hub (desktop 1440px). Left sidebar with logo and a "Staff" badge, nav groups: People (Trainees, Employers), Marketplace (Task approvals with badge 3, Payments, Disputes), Content (Courses, Services, Success stories, Team, Site content), Leads (Applications, Service requests, Messages), Reports, Settings. Top bar with search across everything, bell, admin avatar.
Content:
1. "Action queue" row of 4 attention cards with counts and buttons: Employers to approve 2, Tasks to approve 3, New course applications 12, Open disputes 1.
2. KPI tiles for this month: New trainees 46, Tasks completed 18, Fees collected 54,000 RWF, Average rating 4.7.
3. A line chart "Tasks posted vs completed, last 6 months" and a bar chart "Course applications by course".
4. Recent activity log table: time, admin, action, item.
```

#### AD2 Admin: Trainees and create trainee

```text
Reuse the sidebar and top bar from the Admin Overview screen, with "Trainees" active.
Header with H1 "Trainees", count 1,204, buttons "Import CSV" (secondary) and "Create trainee" (primary).
Data table with checkbox column: Trainee (avatar, name, Trainee ID), Course, Status badge (Active, Deactivated), Public profile (on/off), Rating, Tasks completed, Created, actions menu (Edit, Reset password, Add badge, Deactivate). Filters: course, status, search.
Show the "Create trainee" drawer open on the right: Full name, Email, Phone, Course completed or enrolled (dropdown), Internship (yes/no), and a preview line "Trainee ID will be generated: USH-2027-1205" plus checkbox "Email login details to the trainee" and "Create account" button.
```

#### AD3 Admin: Employer approvals

```text
Reuse the sidebar and top bar from the Admin Overview screen, with "Employers" active. Tabs: Pending (2), Approved (84), Rejected (5), Deactivated (1).
Pending tab: list of request cards, each with company name, type (Company/Individual), contact person, email, phone, TIN, website, description, submitted date, and buttons "Approve" (primary) and "Reject" (secondary). Show the reject dialog with a required reason textarea and the note "The reason will be emailed to the applicant."
```

#### AD4 Admin: Task approvals

```text
Reuse the sidebar and top bar from the Admin Overview screen, with "Task approvals" active. Two-pane layout: left queue list of 3 pending tasks (title, employer, budget, fee paid badge "3,000 RWF paid", submitted time); right detail panel for the selected task showing full description, skills, budget, deadline, attachments, employer card with approval date and rating, payment reference, and action buttons "Approve and publish" (primary) and "Reject" (secondary) with a reason field. Show a warning chip if the budget is below 10,000 RWF.
```

#### AD5 Admin: Courses manager

```text
Reuse the sidebar and top bar from the Admin Overview screen, with "Courses" active.
Left: list of the 9 courses with drag handles for ordering, published toggle, and edit icon. Right: edit form for "Frontend Development" in sections: Basics (name, slug, category, short description), Details (overview rich text, skills you will learn as a chip list, requirements), Schedule & fees (Online and Onsite rows each with schedule and fee in RWF), Media (cover image upload, course outline PDF upload with current file row), and a sticky footer with "Save changes" and "Preview page".
```

#### AD6 Admin: Payments

```text
Reuse the sidebar and top bar from the Admin Overview screen, with "Payments" active.
Summary tiles: Fees collected this month 54,000 RWF, Pending 3,000 RWF, Failed 2, Refunded 1. A "Fee settings" card on the right: fee percentage 1%, minimum fee 500 RWF, minimum task budget 10,000 RWF, "Save".
Table: Date, Employer, Task, Amount, Method (MoMo, Airtel, Card), Gateway reference, Status badge (Paid, Pending, Failed, Refunded), actions (View, Mark refunded). Date range picker and CSV export button.
```

#### AD7 Admin: Leads inbox

```text
Reuse the sidebar and top bar from the Admin Overview screen, with "Applications" active. Email-style inbox: left list with filter tabs (Course applications 12, Internship applications 4, Service requests 3, Contact messages 7), each item showing name, type chip, course or service, time, and status (New, In progress, Closed); right detail pane with all submitted fields, attached CV link for internships, an internal notes box, status dropdown, and buttons "Call", "Email" and, for internship applications, "Create trainee account".
```

#### AD8 Admin: Reports

```text
Reuse the sidebar and top bar from the Admin Overview screen, with "Reports" active. Date range picker and "Export CSV" button at the top. Report cards in a 2-column grid: New trainees and employers (line chart), Tasks posted, approved and completed (grouped bar chart by month), Fees collected in RWF (bar chart), Applications by course (horizontal bar chart), Average ratings (number with trend). Each card has a small "Download" icon.
```

#### AD9 Admin: Site content

```text
Reuse the sidebar and top bar from the Admin Overview screen, with "Site content" active. Left list of editable areas: Home hero, What is Up Skills Hub, Services, Testimonials, Team, Mission & Vision, Achievements, Contact details, Social links. Right: editor for "Home hero" with fields Headline, Highlighted words, Sub-text, Button labels, Background image upload, and a live preview thumbnail of the hero on the right side. Sticky footer "Save" and "View on website".
```

## Prompts: mobile versions and shared states

Most Up Skills Hub visitors will arrive on phones, so check the mobile versions of the four busiest screens. Generate them after the desktop version exists and refer to it by name.

### S1 Mobile: Home

```text
Create the mobile version (390px wide) of the Up Skills Hub Home screen, keeping the same content and design system.
Header: logo left, hamburger right; the menu opens a full-screen drawer with all nav links and the two buttons "Hire Talent" and "Apply / Join Training" stacked at the bottom.
Hero: photo on top, then headline at mobile display size (36px), sub-text, and both buttons stacked full width. Stats become a 3-column compact row.
Pillars: 2x2 grid. Courses: horizontal swipe carousel of course cards with a peek of the next card and "View all courses" link. Internship: image then checklist. Talent Marketplace steps: vertical list with numbered circles joined by a vertical dashed line. Testimonials: swipe carousel with dots. Services: 2-column grid. CTA band: buttons stacked. Footer: collapsible accordion sections.
All tap targets at least 44px.
```

### S2 Mobile: Course details

```text
Create the mobile version (390px) of the Frontend Development Course Details screen. Hero with title and meta chips that wrap. Sections stack in this order: overview, skills checklist (1 column), schedule as stacked cards per mode, requirements, FAQ accordion. The desktop summary card becomes a sticky bottom bar showing "150,000 RWF · 3 months" on the left and a primary "Apply Now" button on the right; the Online / Onsite toggle sits at the top of the page under the hero. "Download Course Outline" becomes a secondary full-width button after the requirements.
```

### S3 Mobile: Browse Jobs and task

```text
Create two mobile screens (390px) for the Up Skills Hub job flow.
Screen 1, Browse Jobs: tabs scroll horizontally (Browse Talent, Browse Jobs, Post a Job); a search field and a "Filters" button that opens a bottom sheet (skills, budget, deadline, "Show 38 results"); task cards stacked full width with title, budget, deadline chip, skills and "View" button.
Screen 2, Task details: title, status, meta grid (budget, deadline, applicants), description, skills, employer card, and a sticky bottom bar with the primary "Apply for Task" button; tapping it opens a full-height bottom sheet with the application form.
```

### S4 Mobile: Trainee dashboard

```text
Create the mobile version (390px) of the Trainee Dashboard Overview screen. Replace the sidebar with a bottom tab bar (Home, My Jobs, Messages with badge, Profile) and a top app bar with the logo mark, bell and avatar. Stack content: greeting, profile-completion card, stat tiles in a 2x2 grid, active job card, recommended tasks as stacked cards. Data tables from desktop become stacked list cards on mobile.
```

### S5 404 and error page

```text
Design two simple full-page states for Up Skills Hub, reusing the Home navbar and footer.
404: large "404" built from the logo's rising-arrow shape in primary green with the yellow dot, H2 "This page took a different path", text "The page you are looking for has moved or doesn't exist.", buttons "Go to Home" and "Browse courses", and a search field.
Server error: same layout with "Something went wrong on our side", "Try again" button and a support email link.
```

### S6 Empty states sheet

```text
Design one board showing 6 empty-state cards for Up Skills Hub, each with a simple geometric illustration in brand colours (no emoji), a short title, one helpful sentence and one action button:
1. Trainee My Jobs, nothing applied yet: "No applications yet" → "Browse jobs".
2. Employer My Jobs, no tasks: "Post your first task" → "Post a Job".
3. Messages, no conversations: "Chats open when you are hired or hire someone."
4. Browse Talent, no results for filters: "No trainees match these filters" → "Clear filters".
5. Admin task approvals, queue empty: "All caught up" with a green check.
6. Portfolio, no projects: "Show what you can build" → "Add project".
```

## Prototype flows to link in Stitch

Link these four flows with Stitch Prototypes, then press Play to click through them. A link only works if its target screen already exists, so finish every screen in a flow before linking it. Each step names the element to link and the screen it opens.

### Flow 1: Visitor enrols in a course

1. P1 Home: "Explore Courses" → P2 Courses.
2. P2 Courses: "View Course Details" on Frontend Development → P3 Course details.
3. P3 Course details: "Apply Now" → P4 Course application form.
4. P4 form: "Submit application" → P4 success state.

### Flow 2: Employer posts and pays for a task

1. P1 Home: "Hire Talent" → M1 Browse Talent.
2. M1: "Post a Job" tab → A1 Login (Employer tab), or A2 Register as employer for new employers.
3. A1: "Log in" → E1 Employer overview.
4. E1: "Post a Job" → M5 Post a Job.
5. M5: "Continue to payment" → M6 Pay posting fee.
6. M6: "Pay 3,000 RWF" → M7 Payment success.
7. M7: "Go to My Jobs" → E2 My Jobs (task shows Pending approval).

### Flow 3: Admin approves, trainee applies and is hired

1. AD1 Admin overview: "Tasks to approve" → AD4 Task approvals.
2. AD4: "Approve and publish" → AD4 with an empty queue (S6 "All caught up").
3. A1 Login (Trainee tab): "Log in" → T1 Trainee overview.
4. T1: a recommended task → M4 Task details.
5. M4: "Apply for Task" → apply drawer → "Submit application" → T3 My Jobs (Applied tab).
6. E1 Employer overview: "9 new applicants → Review" → E3 Applicants.
7. E3: "Select & hire" → confirmation → E4 Messages.

### Flow 4: Work completed and both sides rate

1. T4 Trainee messages: "Mark work as done" → E4 Employer messages.
2. E4: "Confirm work complete" → E5 step 1 → E5 step 2 (rate trainee).
3. E5: "Submit rating" → M2 Trainee public profile (new review visible).
4. T3 My Jobs (Completed tab): "Rate employer" → T5 Rate employer.

Use Flow 1 and Flow 2 for your first supervisor demo; they show both audiences of the website in under two minutes.

## Review checklist and refinement prompts

### Check every screen before moving on

- [ ] Navbar, footer or sidebar matches the first screen of its group exactly.
- [ ] Only DESIGN.md colours are used; yellow appears only as an accent and never carries white text.
- [ ] One clear primary button; every button label starts with a verb.
- [ ] Real content (course names, RWF amounts, Rwandan names), no lorem ipsum.
- [ ] Text is readable: body at least 16px on public pages, at least 14px in tables.
- [ ] Status always shows a word, not only a colour.
- [ ] Forms have labels above fields, an error example and a success state.
- [ ] Nothing in the SRD for this screen is missing (compare with the SRD section for that page).

### Refinement prompts that fix common problems

```text
Make the header, footer and page side padding identical to the Home screen. Change nothing else.
```

```text
This page feels crowded. Increase the vertical space between sections to 96px and reduce the hero sub-text to one sentence.
```

```text
The primary action is not obvious. Keep only "Apply Now" as a filled primary button and change the other buttons on this screen to secondary or text buttons.
```

```text
Replace all placeholder text with realistic Up Skills Hub content: Rwandan names, course names from our list, and prices in RWF with thousands separators.
```

```text
The cards look generic. Use 16px radius, a 1px outline border with no shadow at rest, and the hover shadow from the design system on hover.
```

```text
Make this table easier to scan: 56px rows, status shown as coloured badges with text, actions moved into a menu at the end of each row.
```

```text
The colours drifted from the design system. Re-apply the project design system to this screen without changing the layout.
```

When all Core screens pass the checklist, export them (HTML and Tailwind, or images) and attach them to the SRD as the reference designs for the developer.