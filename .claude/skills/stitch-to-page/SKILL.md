---
name: stitch-to-page
description: Build Up Skills Hub pages and components from the Google Stitch exports in design/ (one folder per screen, e.g. design/P2-courses/code.html, design/M1-browse-talent, design/AD4-task-approvals). Use this whenever the user asks to build, implement, code, convert, port or "do" a screen, page, dashboard view or form that has a Stitch export, names a screen ID such as P3, A1, M4, T2, E3 or AD9, says "build the courses page", "next screen" or "turn the designs into pages", or points at a file under design/, even if they never say "Stitch". It turns the exported Tailwind HTML into clean, reusable Next.js components that follow CLAUDE.md, DESIGN.md and the SRD.
---

# Stitch export → Next.js page

Each folder in `design/` is one screen from `docs/stitch-screens.md`, exported by Google Stitch as a static `code.html` (sometimes with a second state such as `feedback.html`). The exports are **visual references, not code**: they load Tailwind and Lucide from CDNs, contain sample content and AI placeholder photos, and wire behaviour with inline scripts. Your job is to rebuild what they show as production code in `apps/web`, the way the rest of the codebase is built.

When the export disagrees with `DESIGN.md`, `docs/SRD.md` or `CLAUDE.md`, the docs win (CLAUDE.md: "If code and docs disagree, the docs win"). Stitch is good at layout and hierarchy, and unreliable on exact rules: nav order, one primary button per view, accessibility, and what content is admin-editable. Record every deviation so the user can see it.

Build **one screen per run**. A screen is a full page with its sections, data, states and tests; doing several at once produces shallow work. A "screen" includes all files in its folder (P4's form and success state are one screen).

## 1. Inspect the export

```bash
node .claude/skills/stitch-to-page/scripts/inspect-export.mjs P2     # or a path: design/P2-courses
```

It prints the expected screen from the inventory, the page outline, Stitch component annotations, icons (checked against the installed `lucide-react`), images, form fields, inline-script behaviour, and the classes that need translating.

**Read the Warnings section first.** Exports are sometimes put in the wrong folder or exported twice. If it reports a duplicate or a content mismatch (the page's H1 and title do not match that screen's Stitch prompt), stop and tell the user what the folder holds and what it should hold. Building the wrong screen under the right name is worse than building nothing. The user can re-export it or confirm which screen it really is.

Then read the full HTML of every file in the folder. The summary tells you where to look; the HTML is the actual design.

## 2. Gather context

Read, in this order:

1. The screen's row in `references/screen-map.md`: route, requirement IDs, where the data comes from, phase.
2. Its prompt in `docs/stitch-screens.md` (`### <ID> …`): the intended content and states, including states the export may not show (errors, empty, logged-out).
3. The SRD requirements named in the row. They define behaviour the design cannot show: validation, permissions, what is editable by the Admin.
4. The DESIGN.md sections for the components on the page (§6) and the page pattern (§7).
5. What already exists, so you reuse it instead of duplicating it:
   - `apps/web/src/components/ui/` (primitives) and `components/layout/` (header, footer, sidebar)
   - `apps/web/src/app/` route groups and their `layout.tsx`
   - `apps/web/src/lib/api/schema.d.ts`: which API endpoints exist
   - `packages/shared/src`: schemas, enums, formatters
   - `apps/web/src/lib/data/`: `content.ts` (public content loaders) and `leads.ts` (form submissions). Until an API slice exists these read typed sample data from `lib/data/sample/`.
6. `references/token-map.md` before writing any markup.

Take reference screenshots of the export (needs network for the CDNs):

```bash
node .claude/skills/stitch-to-page/scripts/screenshot.mjs --design design/P2-courses/code.html --out <scratchpad>/shots --widths 1280
```

Look at the image. Stitch exports are desktop (1440px) designs; if a mobile export exists (S1–S4), screenshot it too.

## 3. Plan, then confirm

A screen is a large change, and CLAUDE.md asks for a plan and approval before large changes. Write a short plan and wait for the user, unless they have already told you to go ahead without checking. Cover:

- **Route and files**: the page, the components (new and reused), any new `ui/` primitive.
- **Data**: for each piece of content, where it comes from. Check `schema.d.ts` for the endpoints the screen needs. If they are missing, give the user the choice:
  - **API slice (recommended when the screen's phase allows it)**: Zod schema in `packages/shared`, TypeORM entity and migration, service and thin controller in `apps/api/src/modules/<domain>`, `@ZodResponse({ status, type })` on every response, unit and e2e tests, then `pnpm --filter api openapi:export` and `pnpm --filter web api:generate`.
  - **UI only for now**: one typed loader per domain (`apps/web/src/lib/data/<domain>.ts`) returning fixture data typed with the shared schema, marked `// TODO(<requirement ID>): replace with the API call`. Pages and components never import fixtures directly, so swapping in the API later touches one file.
- **Behaviour**: what each inline script did and how you will rebuild it (see "Interactions" below).
- **Deviations**: where you will not follow the export, and why (the doc and section).
- **Dependencies on unbuilt work or open questions**: for example, login (phase 1), or anything resting on SRD open questions Q1–Q10.

## 4. Build

### Structure

- `page.tsx` is a thin server component: fetch data, set metadata, compose sections. Put sections in `src/components/<domain>/` (for example `components/courses/course-card.tsx`) so other screens can reuse them; P1 and P2 both show course cards.
- Shared chrome is built once. The site header and footer go in `components/layout/` and are applied by the route group's `layout.tsx` (`(public)`, `(marketplace)`); dashboard sidebars go in each role's `layout.tsx`. If the header already exists, reuse it, and if this export's header differs, note the difference instead of forking a second header.
- Server components by default. Add `'use client'` only to the smallest component that needs state or browser events.

### Primitives first

Map Stitch's `data-component-type`/`variant` annotations to `components/ui`: `button/primary|secondary|accent|text` → `Button` or `ButtonLink` (Stitch's `accent` is the green `variant="hire"`, `text` is `variant="ghost"`), status chips → `Badge`. When the export needs a primitive that does not exist yet (Input, Select, Checkbox, Card, Tabs, Dialog, Drawer, Table, EmptyState…), create it in `components/ui/` following DESIGN.md §6, with variants via `cva`, `cn()` for class merging, and a Vitest test. Do this rather than styling raw elements inside a page, because the next screen will need the same primitive.

### Translate classes

Follow `references/token-map.md`. In short: colours, font sizes, named spacing (`p-lg`) and radii carry over; delete `font-*` family classes; replace arbitrary widths, shadows, focus outlines and motion tokens with theme names; watch the `max-w-xl` trap and the missing `md:` breakpoint. The finished code has no hex colours, no arbitrary font sizes and no Stitch config.

### Content

- **Admin-editable content** (courses, services, testimonials, stories, team, achievements, hero text, contact details, skills: SRD §2.1 and FR-ADM-08) comes from data (the loaders in `apps/web/src/lib/data/`), never from message files or arrays in components.
- **Interface text** (headings that are not admin content, labels, buttons, helper text, empty states) goes in a message file of its own, `apps/web/messages/en/<screen>.json` holding one namespace (`{"Courses": {…}}`); `src/i18n/request.ts` loads every file in the folder and rejects duplicate namespaces. Read it with `getTranslations` (server) or `useTranslations` (client). Shared strings are in `Common` and `Layout`.
- **Stitch's sample data** (Aline Uwase, 150,000 RWF, +250 788 000 123) never ships in components. It is fine in fixtures and tests.
- Money: `formatRwf` from `@up-skills-hub/shared`, always. Dates display as "14 Dec 2026"; add a shared formatter if one does not exist yet.

### Images and icons

- The logo is always `<Logo />` (the badge plus the written name; `tone="inverse"` on dark backgrounds). Never inline Stitch's logo SVG or image.
- Never hotlink `lh3.googleusercontent.com` images: they are AI placeholders and expire. Real photos come from the API or storage through `next/image`. Until they exist, render a neutral placeholder (a `bg-surface-alt` block with an icon, at the right aspect ratio) and list "photos needed" in your report (SRD §2.5: Up Skills Hub supplies photos).
- Icons: `lucide-react` (`data-lucide="bar-chart-3"` → `BarChart3`), `strokeWidth={1.75}`, `aria-hidden` when decorative. If the inspector says a name is missing, pick the current Lucide name. Feature icons sit in a 48px `bg-primary-container` circle (DESIGN.md §5).

### Interactions

Rebuild each inline script with React and the platform, not by porting DOM code:

- **Filters, search, sort, tabs and pagination** go in URL search params: the page renders on the server from `searchParams`, results are shareable, and the back button works. Only the controls are client components (update the URL with `useRouter`/`usePathname`; debounce search).
- **Dialogs and drawers**: a `Dialog`/`Drawer` primitive with focus trapping, Escape to close and a labelled title (native `<dialog>` works well). If the screen can be linked to (P8), drive it from a search param.
- **Forms**: React Hook Form + `zodResolver` with the schema from `packages/shared` (add it there if missing), labels above 48px inputs, required asterisks, inline errors, a consent checkbox on every form that collects personal data (Rwanda Law N° 058/2021), a honeypot field on public forms, submission through a server action that calls the API, and explicit pending, error and success states. File inputs check type and size on the client and again in the API.
- **Carousels and animations**: keyboard reachable, pause controls where they auto-advance, and `motion-safe:` on movement.

### Rules the export often breaks

- Top navigation order and buttons must match FR-GLB-01/02; mobile menu under 1024px keeps both buttons (FR-GLB-03).
- One primary button per view; the green `hire` button only for "Hire Talent", "Hire Our Talent" and "Hire Now". Repeated card buttons follow the DESIGN.md card specs.
- Public profiles never show trainee phone or email (FR-PRF-02).
- Accessibility (NFR-07): one `h1`, headings in order, labelled inputs, visible focus ring (`focus-ring`, or `focus-ring-on-dark` on dark sections), 44px tap targets, 4.5:1 contrast, alt text that describes the photo, and status shown in words and not only colour.
- Every list has empty, loading (`loading.tsx` or Suspense) and error (`error.tsx`) states.
- `generateMetadata` gives each page its own title and description (FR-GLB-06).
- Mobile-first: works from 360px with no horizontal scroll (NFR-02).

## 5. Verify

1. Start the stack (`docker compose up -d`, then `pnpm dev`; run `corepack enable pnpm` first if `pnpm` is missing) and screenshot your page next to the export:
   ```bash
   node .claude/skills/stitch-to-page/scripts/screenshot.mjs --design design/<folder>/code.html --url http://localhost:3000/<route> --out <scratchpad>/shots
   ```
   Look at both at 1280px and yours at 360 and 768px. Fix layout, spacing and hierarchy differences that are not deliberate deviations. Stop any dev server you started when you are done.
   Screens that need a signed-in user or test data (dashboards, admin): take the screenshots from a temporary spec in `apps/web/e2e/` run with plain `pnpm exec playwright test <spec>`, which uses the test servers and test database, and delete the spec afterwards. Never run Playwright against the dev servers (`PLAYWRIGHT_PORT=3000`): anything a spec creates would land in the dev database (CLAUDE.md, Conventions).
2. Tests: Vitest for each new primitive and interactive component; a Playwright spec `apps/web/e2e/<screen>.spec.ts` that loads the page and exercises its main flow (filter, submit, open the dialog…) on both the desktop and `mobile-360` projects; API unit and e2e tests for any API slice.
3. Run `pnpm lint`, `pnpm typecheck` and `pnpm test` (and `pnpm test:e2e` when you touched the API or added a Playwright spec). If an API contract changed, regenerate the client in the same change.

## 6. Report

End with a short report in this shape:

```markdown
## <ID> <Screen name> → `<route>`

**Built:** the page, components (new and reused), primitives added, API slice or fixture loader.
**Matches the export except:** each deviation, with the doc rule behind it.
**Content and assets needed:** photos, real copy, anything still on fixtures (with its TODO requirement ID).
**Depends on:** unbuilt features, open questions (Q1–Q10).
**Checks:** lint / typecheck / test / e2e results, plus the screenshot comparison. Say what you could not verify.
```

Do not commit unless the user asks. When they do, use CLAUDE.md's style, for example `feat(web/courses): build courses page from Stitch P2 (FR-CRS-01..03)`.
