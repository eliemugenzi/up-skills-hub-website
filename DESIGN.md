---
name: Up Skills Hub
description: Training centre and talent marketplace for young digital professionals in Rwanda.
colors:
  primary: "#0F6E56"
  primary-hover: "#0A5644"
  primary-pressed: "#08463A"
  primary-container: "#E3F2EC"
  on-primary: "#FFFFFF"
  on-primary-container: "#0A4F3E"
  accent: "#F5B700"
  accent-hover: "#E0A700"
  accent-container: "#FFF4D1"
  on-accent: "#13201C"
  surface: "#FFFFFF"
  surface-alt: "#F6F8F5"
  surface-inverse: "#0C2A23"
  on-surface: "#13201C"
  on-surface-variant: "#4A5A55"
  on-surface-inverse: "#FFFFFF"
  outline: "#DCE3DF"
  outline-strong: "#9AAAA4"
  success: "#17703D"
  success-container: "#E2F4E8"
  warning: "#9A5B00"
  warning-container: "#FFF1D6"
  error: "#C2362B"
  error-container: "#FCE5E2"
  info: "#1A63A0"
  info-container: "#E1EEF9"
typography:
  display:
    fontFamily: "Figtree"
    fontSize: 56px
    lineHeight: 64px
    fontWeight: 800
    letterSpacing: -0.02em
  h1:
    fontFamily: "Figtree"
    fontSize: 40px
    lineHeight: 48px
    fontWeight: 800
    letterSpacing: -0.015em
  h2:
    fontFamily: "Figtree"
    fontSize: 32px
    lineHeight: 40px
    fontWeight: 700
  h3:
    fontFamily: "Figtree"
    fontSize: 24px
    lineHeight: 32px
    fontWeight: 700
  h4:
    fontFamily: "Figtree"
    fontSize: 20px
    lineHeight: 28px
    fontWeight: 700
  body-lg:
    fontFamily: "Figtree"
    fontSize: 18px
    lineHeight: 28px
    fontWeight: 400
  body-md:
    fontFamily: "Figtree"
    fontSize: 16px
    lineHeight: 24px
    fontWeight: 400
  body-sm:
    fontFamily: "Figtree"
    fontSize: 14px
    lineHeight: 20px
    fontWeight: 400
  label:
    fontFamily: "Figtree"
    fontSize: 14px
    lineHeight: 20px
    fontWeight: 600
  caption:
    fontFamily: "Figtree"
    fontSize: 12px
    lineHeight: 16px
    fontWeight: 500
  overline:
    fontFamily: "Figtree"
    fontSize: 12px
    lineHeight: 16px
    fontWeight: 700
    letterSpacing: 0.08em
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  3xl: 48px
  4xl: 64px
  5xl: 96px
rounded:
  sm: 6px
  md: 10px
  lg: 16px
  xl: 24px
  full: 9999px
---

# Design System: Up Skills Hub

## 1. Visual theme and atmosphere

Up Skills Hub trains young people in digital skills and connects them with paid work. The interface should feel **ambitious, trustworthy and practical**: a serious professional platform that is still warm and youthful. Think "modern African tech campus", not "corporate bank" and not "playful kids' app".

- **Mood:** optimistic, confident, grounded. Plenty of white space, clear hierarchy, real photos of Rwandan trainees working on laptops.
- **Density:** airy on public marketing pages (large sections, 96px vertical rhythm); compact and efficient in dashboards (tables, 16px card padding).
- **Signature idea:** growth. The logo is a "U" whose right arm rises into an upward arrow, holding a yellow dot (the learner). Echo this with upward motion, step sequences (1 → 2 → 3 → 4) and progress indicators.
- **Colour story:** deep green (growth, trust) carries the brand; sun yellow (energy, opportunity) is the spark used sparingly; near-black green ink for text. These nod to Rwanda's green and yellow without copying the flag.

## 2. Colour palette and roles

| Role | Hex | Use it for |
| --- | --- | --- |
| Primary green | #0F6E56 | Primary buttons, links, active nav item, key icons, selected states. White text on it (6.2:1). |
| Primary hover / pressed | #0A5644 / #08463A | Hover and pressed states of primary elements. |
| Primary container | #E3F2EC | Soft highlight panels, selected rows, tag backgrounds, icon circles. Text on it: #0A4F3E. |
| Sun yellow accent | #F5B700 | Rating stars, "New" or "Featured" badges, one highlight word in a hero headline, small decorative dots. Always dark ink text on yellow, never white. |
| Accent container | #FFF4D1 | Callout boxes, "Start Anytime" pill backgrounds. |
| Surface | #FFFFFF | Cards, page background on most pages. |
| Surface alt | #F6F8F5 | Alternating page sections, dashboard background behind cards. |
| Surface inverse | #0C2A23 | Footer, the final call-to-action band, dark hero overlays. White text on it. |
| Ink | #13201C | Headings and body text. |
| Ink secondary | #4A5A55 | Supporting text, metadata (duration, dates), placeholders. |
| Outline | #DCE3DF | Card borders, dividers, input borders. |
| Outline strong | #9AAAA4 | Hover borders, disabled icons. |
| Success / warning / error / info | #17703D / #9A5B00 / #C2362B / #1A63A0 | Status only (task status, form validation, payments). Each has a pale container colour for its badge background. |

**Rules**
- One primary button per view. Yellow is an accent, never a large background and never a body-text colour.
- Never put white text on yellow, or yellow text on white.
- No gradients except a subtle dark overlay on hero photos (#0C2A23 at 60–75% opacity). No blue-purple gradients, no neon, no glassmorphism.

## 3. Typography

- **One family for everything: Figtree** (free on Google Fonts, weights 300–900). Its friendly geometric shapes match the logo, and it stays clear at small sizes in dashboards and tables.
- **Headings:** Figtree 700–800 with slightly tight letter spacing.
- **Body and UI:** Figtree 400 for text, 500–600 for labels and buttons.
- Load weights 400, 500, 600, 700 and 800.

| Style | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| Display | 56 / 64 (mobile 36 / 44) | 800 | Home hero headline only |
| H1 | 40 / 48 (mobile 30 / 38) | 800 | Page titles |
| H2 | 32 / 40 (mobile 26 / 34) | 700 | Section titles |
| H3 | 24 / 32 | 700 | Card group titles, dashboard section titles |
| H4 | 20 / 28 | 700 | Card titles (course name, task title) |
| Body large | 18 / 28 | 400 | Hero sub-text, section intros |
| Body | 16 / 24 | 400 | Default text |
| Body small | 14 / 20 | 400 | Card descriptions, table cells |
| Label | 14 / 20 | 600 | Buttons, form labels, tabs |
| Caption | 12 / 16 | 500 | Metadata, helper text |
| Overline | 12 / 16, uppercase, 0.08em tracking | 700 | Small eyebrow text above section titles, in primary green |

Section headers follow the pattern: overline ("OUR COURSES") → H2 ("Learn skills employers need") → body-large intro, max 640px wide.

## 4. Layout, spacing and grid

- 4px base unit. Use the spacing scale only: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Max content width 1200px, centred, 24px side padding (16px on mobile).
- 12-column grid with 24px gutters on desktop; 4 columns on mobile.
- Public page sections: 96px top and bottom padding on desktop, 64px on mobile. Alternate white and surface-alt backgrounds between sections.
- Card grids: 3 columns desktop, 2 tablet, 1 mobile, 24px gap.
- Dashboards: fixed left sidebar (248px) on desktop, collapsible to a bottom tab bar or drawer on mobile; top bar 64px; content on surface-alt with white cards.
- Breakpoints: 360, 640, 1024, 1280.

## 5. Shape, elevation and imagery

- Corner radius: 6px small elements (tags, inputs inside tables), 10px buttons and inputs, 16px cards, 24px large panels and images, full for pills, avatars and badges.
- Elevation is light. Cards use a 1px outline (#DCE3DF) and no shadow at rest; on hover, shadow `0 8px 24px rgba(19, 32, 28, 0.08)` and border colour outline-strong. Modals and dropdowns use `0 16px 40px rgba(19, 32, 28, 0.16)`.
- Photography: real, natural-light photos of young Rwandan trainees and mentors working together, laptops, whiteboards, smiles of concentration. Avoid stock photos of suits in glass offices.
- Images use 16–24px radius. Profile photos are circles.
- Icons: outlined, 1.75px stroke, rounded joins (Lucide or Phosphor style), 20px in UI, 24–32px in feature lists, placed in a 48px circle of primary-container with a primary-green icon.

## 6. Components

**Buttons** (height 48px desktop / 44px compact, 10px radius, label style, 20–24px horizontal padding)
- Primary: green fill, white text. Hover primary-hover. "Apply Now", "Enroll", "Post a Job", "Hire Now".
- Secondary: white fill, 1.5px green border, green text. "Download Course Outline", "View Profile".
- Accent: yellow fill, ink text. Only for the single "Hire Talent" header button and the hero "Hire Our Talent".
- Ghost / text: green text, no border, for tertiary actions.
- Destructive: error fill, white text, only in confirmation dialogs.
- Focus ring: 3px #0F6E56 outline with 2px offset on light backgrounds; 3px #F5B700 outline on dark green backgrounds.

**Top navigation**: white, 72px tall, sticky with a hairline bottom border after scrolling. Logo left; links centred in label style, ink colour, active link green with a 2px green underline; right side "Hire Talent" (accent button) and "Apply / Join Training" (primary button). Mobile: logo, hamburger, full-screen drawer.

**Course card**: white, 16px radius, outline border. 16:9 image or an icon tile at top; category overline; course name (H4); 2-line description (body small, ink secondary); meta row with icons: duration, mode (Online / Onsite chips), price in bold (e.g. "120,000 RWF"); a yellow-container "Start Anytime" pill; full-width primary button "Enroll" or "View Course Details".

**Talent profile card**: circular 72px photo, name (H4), main skill as a green-container chip, experience text, star rating (yellow stars, "4.8 (12)"), secondary "View Profile" button.

**Task / job card**: title (H4), budget large and bold in ink ("300,000 RWF"), deadline with clock icon ("7 days"), skill chips, employer name with small rating, applicants count, primary "Apply for Task".

**Step sequence** (Talent Marketplace "how it works"): four numbered circles (48px, green fill, white numbers) joined by a dashed outline line, each with an H4 title and one line of text. On mobile, stack vertically.

**Testimonial card**: large quotation mark in yellow, quote in body large, circular photo, name, course and role.

**Chips and badges**: full radius, 28px tall, caption or label style. Skill chips in primary-container. Status badges use status container colours with status text colour: Open (info), In Progress (warning), Completed (success), Rejected / Cancelled (error), Pending Approval (neutral surface-alt with ink secondary).

**Forms**: labels above inputs (label style), inputs 48px tall, 10px radius, outline border, focus border green plus the focus ring, helper text in caption, errors in error colour with an icon. Group long forms into steps with a progress bar. Required fields marked with an asterisk.

**Tabs** (Talent Marketplace: Browse Talent · Browse Jobs · Post a Job): underline tabs, label style, active tab green text with 3px green underline.

**Tables** (dashboards): white card, header row in surface-alt with caption-style uppercase headers, 56px rows, row hover surface-alt, status as badges, actions in a kebab menu on the right.

**Dashboard stat tiles**: white card, small icon circle, big number (H2), label (body small, ink secondary).

**Footer**: surface-inverse background, white logo, four columns (Quick links, Courses, Contact, Follow us), embedded map, social icons, bottom bar with copyright in caption.

## 7. Page patterns

- **Home hero:** full-width photo of trainees on laptops with dark green overlay, or a split layout (text left, photo right with a yellow dot decoration). Display headline "Empowering Youth with Digital Skills & Real Job Opportunities" with "Real Job Opportunities" highlighted in yellow; body-large sub-text; buttons "Explore Courses" (primary) and "Hire Our Talent" (accent). A row of three trust stats below (e.g. trainees trained, projects delivered, partner employers).
- **Section order on Home:** Hero → What is Up Skills Hub (4 pillars with icons) → Courses (card grid) → Internship Program (split image and benefits checklist) → Talent Marketplace (4-step sequence) → Success Stories (testimonial carousel) → Services (icon grid) → Call to action band (dark, two big buttons "Join Training" and "Hire Our Talent") → Footer.
- **Course details:** two-column layout. Left: overview, "Skills you will learn" checklist with green check icons, schedule table, requirements. Right: sticky summary card with fee, duration, mode toggle (Online / Onsite), "Apply Now" (primary) and "Download Course Outline" (secondary).
- **Trainee profile:** header band with photo, name, headline, rating and "Hire Now"; below, tabs or sections for Bio, Skills, Portfolio (image cards), Completed tasks, Reviews.
- **Dashboards:** sidebar navigation with icons; overview stat tiles first; then tables and lists. Employer: My Jobs, Applicants, Payments, Messages. Trainee: Profile, My Skills, Portfolio, Applied Jobs, Completed Jobs, Ratings. Admin: Trainees, Employers, Courses, Task approvals, Payments, Reports.
- **Login:** centred card on surface-alt, logo on top, two tabs "Trainee" (Trainee ID + password) and "Employer" (email + password), link "Register as employer".

## 8. Voice and content

- Plain, encouraging, direct English. Short sentences. Speak to the learner as "you".
- Buttons start with a verb: "Apply for Internship", "Browse Talent", "Post a Job".
- Money is always in Rwandan francs with thousands separators: "300,000 RWF".
- Dates: "14 Dec 2026". Durations: "3 months", "7 days".

## 9. Accessibility

- Text contrast at least 4.5:1 (all text colours above pass on white and their containers).
- Tap targets at least 44 × 44px.
- Never rely on colour alone for status: badges always include the word.
- Visible focus ring on every interactive element (green on light backgrounds, yellow on dark).

## 10. Do and don't

**Do**
- Use green for action and trust, yellow as a small spark of energy.
- Use real photos of local trainees and generous white space.
- Keep one clear primary action per screen.
- Show numbers and proof (ratings, completed tasks, trainees trained).

**Don't**
- No blue-purple gradients, neon colours, glassmorphism, or 3D blobs.
- No emoji as icons, no cards with thick coloured left borders.
- No white text on yellow, no yellow text on white.
- No font other than Figtree. No centred body paragraphs longer than two lines.