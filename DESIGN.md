---
name: Up Skills Hub
description: IT, Business & AI professional skills training, academic internships and a talent marketplace in Kigali, Rwanda.
colors:
  primary: "#0048A8"
  primary-hover: "#003A8A"
  primary-pressed: "#002F70"
  primary-container: "#E3ECF8"
  on-primary: "#FFFFFF"
  on-primary-container: "#00336F"
  secondary: "#1B4D33"
  secondary-hover: "#153D28"
  secondary-container: "#E4EFE8"
  on-secondary: "#FFFFFF"
  on-secondary-container: "#1B4D33"
  accent: "#1A7585"
  accent-container: "#E0F1F3"
  on-accent-container: "#0F5560"
  accent-on-dark: "#7FD4DF"
  star: "#E0A100"
  surface: "#FFFFFF"
  surface-alt: "#F7F5EC"
  surface-inverse: "#143D29"
  on-surface: "#14202B"
  on-surface-variant: "#4A5866"
  on-surface-inverse: "#F7F5EC"
  outline: "#DDE2E6"
  outline-strong: "#9AA6B0"
  success: "#17703D"
  success-container: "#E2F4E8"
  warning: "#9A5B00"
  warning-container: "#FFF1D6"
  error: "#C2362B"
  error-container: "#FCE5E2"
  info: "#0048A8"
  info-container: "#E3ECF8"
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

Up Skills Hub offers IT, Business & AI professional skills training, academic internships for empowerment and entrepreneurship, and a talent marketplace where trained youth do real paid work. The interface should feel **ambitious, trustworthy and practical**: a serious professional institution that is still warm and youthful. Think "modern African tech campus", not "corporate bank" and not "playful kids' app".

- **Mood:** optimistic, confident, grounded. Plenty of white space, clear hierarchy, real photos of Rwandan trainees and interns working on laptops.
- **Density:** airy on public marketing pages (large sections, 96px vertical rhythm); compact and efficient in dashboards (tables, 16px card padding).
- **Signature idea:** learning that becomes real work. Echo the internship approach "Learn → Build → Get mentored → Complete your project → Grow" with step sequences and progress indicators.
- **Colour story:** taken from the official logo. Royal blue (trust, technology) drives actions; deep green (growth) carries dark sections; teal (the logo's lettering) highlights; the badge's warm cream gives alternating backgrounds.

## 2. Logo

The official logo is a circular badge: a cream disc with a line drawing of a learner at a laptop, "UP SKILLS HUB" arched across the top and "EXCELLENCE IN IT SERVICES" around the bottom in teal, framed by a royal-blue ring over a deep-green half circle.

- **Header:** badge at 56px tall, followed by the written name "Up Skills Hub" in Figtree 800 (20px, on-surface ink), because the badge's own lettering cannot be read at header size.
- **Footer and hero decorations:** badge at 96–160px, where its lettering is readable.
- **Favicon and app icon:** the badge alone.
- Always show the badge whole on white, cream or the dark green surface. Never crop it, recolour it, add effects, or place it on busy photos.
- Minimum size: 40px. Below 96px, always pair it with the written name.

## 3. Colour palette and roles

| Role | Hex | Use it for |
| --- | --- | --- |
| Primary blue | #0048A8 | Primary buttons, links, active nav item, key icons, selected states. White text on it (8.4:1). |
| Primary hover / pressed | #003A8A / #002F70 | Hover and pressed states of primary elements. |
| Primary container | #E3ECF8 | Soft highlight panels, selected rows, skill chips, icon circles. Text on it: #00336F. |
| Secondary green | #1B4D33 | The "Hire Talent" and "Hire Our Talent" buttons (white text), secondary emphasis, success-like highlights. |
| Secondary container | #E4EFE8 | Benefit panels, "Start Anytime" and "Flexible intake" pills. Text on it: #1B4D33. |
| Accent teal | #1A7585 | Overlines, one highlighted phrase in a headline, small decorative lines, icons in feature lists. Readable on white and cream (4.9:1+). |
| Accent on dark | #7FD4DF | Teal highlights on the dark green surface. |
| Star | #E0A100 | Rating stars only, never text or backgrounds. |
| Surface | #FFFFFF | Cards, page background on most pages. |
| Surface alt (cream) | #F7F5EC | Alternating page sections, dashboard background behind cards. |
| Surface inverse | #143D29 | Footer, final call-to-action band, dark hero overlays. Cream text on it. |
| Ink | #14202B | Headings and body text. |
| Ink secondary | #4A5866 | Supporting text, metadata (duration, dates), placeholders. |
| Outline | #DDE2E6 | Card borders, dividers, input borders. |
| Outline strong | #9AA6B0 | Hover borders, disabled icons. |
| Success / warning / error / info | #17703D / #9A5B00 / #C2362B / #0048A8 | Status only (task status, form validation, payments). Each has a pale container colour for its badge background. |

**Rules**
- One primary (blue) button per view. The green button is reserved for hiring actions.
- Teal is for accents and small text, never large backgrounds.
- No gradients except a subtle dark overlay on hero photos (#143D29 at 60–75% opacity). No blue-purple gradients, no neon, no glassmorphism.

## 4. Typography

- **One family for everything: Figtree** (free on Google Fonts, weights 300–900). Friendly geometric shapes that stay clear at small sizes in dashboards and tables.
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
| Overline | 12 / 16, uppercase, 0.08em tracking | 700 | Small eyebrow text above section titles, in accent teal |

Section headers follow the pattern: overline ("OUR PROGRAMS") → H2 ("Learn skills employers need") → body-large intro, max 640px wide.

## 5. Layout, spacing and grid

- 4px base unit. Use the spacing scale only: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Max content width 1200px, centred, 24px side padding (16px on mobile).
- 12-column grid with 24px gutters on desktop; 4 columns on mobile.
- Public page sections: 96px top and bottom padding on desktop, 64px on mobile. Alternate white and cream backgrounds between sections.
- Card grids: 3 columns desktop, 2 tablet, 1 mobile, 24px gap.
- Dashboards: fixed left sidebar (248px) on desktop, collapsible to a bottom tab bar or drawer on mobile; top bar 64px; content on cream with white cards.
- Breakpoints: 360, 640, 1024, 1280.

## 6. Shape, elevation and imagery

- Corner radius: 6px small elements (tags, inputs inside tables), 10px buttons and inputs, 16px cards, 24px large panels and images, full for pills, avatars and badges.
- Elevation is light. Cards use a 1px outline (#DDE2E6) and no shadow at rest; on hover, shadow `0 8px 24px rgba(20, 32, 43, 0.08)` and border colour outline-strong. Modals and dropdowns use `0 16px 40px rgba(20, 32, 43, 0.16)`.
- Photography: real, natural-light photos of young Rwandan trainees, interns and mentors working together: laptops, whiteboards, presentations. Avoid stock photos of suits in glass offices.
- Simple line-drawing illustrations in the style of the logo's learner sketch (thin ink lines, no fill) may decorate empty states and section corners.
- Images use 16–24px radius. Profile photos are circles.
- Icons: outlined, 1.75px stroke, rounded joins (Lucide or Phosphor style), 20px in UI, 24–32px in feature lists, placed in a 48px circle of primary-container with a primary-blue icon.

## 7. Components

**Buttons** (height 48px desktop / 44px compact, 10px radius, label style, 20–24px horizontal padding)
- Primary: blue fill, white text. "Apply Now", "Register", "Post a Job", "Apply for Internship".
- Hire: green fill (#1B4D33), white text. Only for "Hire Talent", "Hire Our Talent" and "Hire Now".
- Secondary: white fill, 1.5px blue border, blue text. "Download Course Outline", "View Profile".
- Ghost / text: blue text, no border, for tertiary actions.
- Destructive: error fill, white text, only in confirmation dialogs.
- On the dark green surface (CTA band, dark sections), filled buttons (Primary and Hire) get a 1.5px cream (#F7F5EC) border so they stand out from the background.
- Focus ring: 3px #0048A8 outline with 2px offset on light backgrounds; 3px #7FD4DF on the dark green surface.

**Top navigation**: white, 72px tall, sticky with a hairline bottom border after scrolling. Logo badge (56px) plus the written name on the left; links in label style, ink colour, active link blue with a 2px blue underline; right side "Hire Talent" (green button) and "Register / Join Training" (primary button). Mobile: logo, hamburger, full-screen drawer.

**Program (course) card**: white, 16px radius, outline border. Icon tile or image at top; category overline (teal); program name (H4); 2-line description (body small, ink secondary); meta row with icons: duration (e.g. "3 months"), fee per month in bold ("70,000 RWF / month"); a green-container "Start Anytime" pill; full-width primary button "View Program" or "Register".

**Talent profile card**: circular 72px photo, name (H4), main skill as a blue-container chip, experience text, star rating (star-coloured stars, "4.8 (12)"), secondary "View Profile" button.

**Task / job card**: title (H4), budget large and bold in ink ("300,000 RWF"), deadline with clock icon ("7 days"), skill chips, employer name with small rating, applicants count, primary "Apply for Task".

**Step sequence**: numbered circles (48px, blue fill, white numbers) joined by a dashed outline line, each with an H4 title and one line of text. On mobile, stack vertically.

**Testimonial card**: designed testimonial image (square, 16px radius) made by the trainee or intern, with name, program and short quote underneath; a teal quotation mark accent.

**Chips and badges**: full radius, 28px tall, caption or label style. Skill chips in primary-container. Status badges use status container colours with status text colour: Open (info), In Progress (warning), Completed (success), Rejected / Cancelled (error), Pending (neutral cream with ink secondary).

**Forms**: labels above inputs (label style), inputs 48px tall, 10px radius, outline border, focus border blue plus the focus ring, helper text in caption, errors in error colour with an icon. Group long forms into steps with a progress bar. Required fields marked with an asterisk.

**Tabs**: underline tabs, label style, active tab blue text with 3px blue underline.

**Tables** (dashboards): white card, header row in cream with caption-style uppercase headers, 56px rows, row hover cream, status as badges, actions in a kebab menu on the right.

**Dashboard stat tiles**: white card, small icon circle, big number (H2), label (body small, ink secondary).

**Footer**: surface-inverse background, logo badge (96px) with the written name, four columns (Quick links, Programs, Contact Us, Follow us), embedded map, social icons, bottom bar with copyright in caption. Contact Us shows: KG 173 Street, Remera (near Grand Legacy Hotel), Kigali, Rwanda · upskillshub.info@gmail.com · +250 781 796 283.

## 8. Page patterns

- **Home hero:** split layout (text left, photo of trainees right) or full-width photo with a dark green overlay. Overline in teal: "IT, BUSINESS & AI PROFESSIONAL SKILLS TRAINING · ACADEMIC INTERNSHIPS FOR EMPOWERMENT & ENTREPRENEURSHIP". Display headline "Empowering Youth with Digital Skills & Real Job Opportunities" with "Real Job Opportunities" in teal; body-large sub-text; buttons "Explore Programs" (primary) and "Hire Our Talent" (green). A row of three stats below: 610+ Trainees and Interns, 110+ Projects Delivered, 13+ Partners.
- **Section order on Home:** Hero → What is Up Skills Hub (4 pillars) → Programs (category tabs and card grid) → Academic Internship (fees by level and 7-step process) → Talent Marketplace (4-step sequence) → Success Stories (designed testimonial cards) → Services → Call-to-action band (dark green, "Join Training" and "Hire Our Talent") → Footer.
- **Program details:** two-column layout. Left: what you will learn, jobs you can do, main tools used at work, how you can start your own business. Right: sticky summary card with fee per month, duration, total estimate, registration fee note, "Register" (primary) and "Download Course Outline" (secondary).
- **Trainee profile:** header band with photo, name, headline, rating and "Hire Now"; below, sections for Bio, Skills, Portfolio, Completed tasks, Reviews.
- **Dashboards:** sidebar navigation with icons; overview stat tiles first; then tables and lists.
- **Login:** centred card on cream, logo on top, two tabs "Trainee / Intern" (ID + password) and "Employer" (email + password), link "Register as employer".

## 9. Voice and content

- Plain, encouraging, direct English. Short sentences. Speak to the learner as "you".
- Buttons start with a verb: "Register", "Apply for Internship", "Browse Talent", "Post a Job".
- Money is always in Rwandan francs with thousands separators: "70,000 RWF / month", "300,000 RWF".
- Dates: "14 Dec 2026". Durations: "3 months", "6 weeks".
- Tagline from the logo: "Excellence in IT Services". Closing line: "Gain practical skills. Build real projects. Get mentored. Prepare for your future."

## 10. Accessibility

- Text contrast at least 4.5:1 (all text colours above pass on white, cream and their containers).
- Tap targets at least 44 × 44px.
- Never rely on colour alone for status: badges always include the word.
- Visible focus ring on every interactive element (blue on light backgrounds, light teal on dark).

## 11. Do and don't

**Do**
- Use blue for action and trust, green for hiring and dark sections, teal as a small accent.
- Use real photos of local trainees and generous white space.
- Keep one clear primary action per screen.
- Show numbers and proof (610+ trainees and interns, ratings, completed projects).

**Don't**
- No blue-purple gradients, neon colours, glassmorphism, or 3D blobs.
- No emoji as icons, no cards with thick coloured left borders.
- Never alter, crop or recolour the logo badge.
- No font other than Figtree. No centred body paragraphs longer than two lines.