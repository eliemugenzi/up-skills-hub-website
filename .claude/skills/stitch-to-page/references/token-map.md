# Stitch classes → project classes

Stitch exports use Tailwind v3 from a CDN with a config generated from DESIGN.md. Our theme (`apps/web/src/app/globals.css`, Tailwind v4) uses the same DESIGN.md token names, so **most classes carry over unchanged**. This file lists what does not.

Run `scripts/inspect-export.mjs` first: its "Classes to translate" section counts every case below that appears in the export.

## Carry over unchanged

| Kind | Examples |
| --- | --- |
| Colours, including opacity modifiers | `bg-primary`, `text-on-surface-variant`, `border-outline`, `hover:bg-primary-hover`, `border-outline-strong/20` |
| Font sizes | `text-display`, `text-h1` to `text-h4`, `text-body-lg`, `text-body-md`, `text-body-sm`, `text-label`, `text-caption`, `text-overline` |
| Named spacing for padding, margin, gap and inset | `p-lg`, `px-xl`, `py-5xl`, `gap-sm`, `mt-md`, `top-xl`, `-mt-lg` |
| Radius | `rounded-sm` (6px), `rounded-md` (10px), `rounded-lg` (16px), `rounded-xl` (24px), `rounded-full` |
| Numeric sizes on the 4px grid | `h-11`, `h-12`, `size-12`, `w-18` |
| Layout, flex, grid, breakpoints `sm:` `lg:` `xl:` | `grid-cols-3`, `lg:grid-cols-12`, `sm:flex-row` |

Breakpoints: our theme has only `sm` (640), `lg` (1024) and `xl` (1280), per DESIGN.md. Replace any `md:` with `sm:` or `lg:`, whichever matches the intent (2-column tablet layouts are usually `sm:`).

## Translate

| Stitch | Use instead | Why |
| --- | --- | --- |
| `font-display`, `font-h1`…`font-h4`, `font-body`, `font-label`, `font-caption`, `font-overline` | delete | Figtree is the global `font-sans`; the font-size token already sets weight. |
| `text-display-mobile lg:text-display`, `text-h1-mobile lg:text-h1` | keep | Values come from DESIGN.md (display mobile is 36px, not Stitch's 32px). |
| `text-h2` on a section title | `text-h2-mobile lg:text-h2` | DESIGN.md gives H2 a 26px mobile size; Stitch omits it. |
| `max-w-[1200px]` | `max-w-content` | Named layout widths replace Tailwind's container sizes. |
| `max-w-[640px]` | `max-w-prose` (also dialogs) | |
| `max-w-[720px]` | `max-w-form` | Single-card forms (P4). |
| `max-w-[760px]` | `max-w-form-wide` | Multi-step forms (P6). |
| `max-w-[420px]` | `max-w-auth` | Login and password forms. |
| `max-w-[680px]`, `max-w-[520px]`, other one-off widths | the nearest named width by role | Add a new `--container-*` token only if a width really repeats. |
| `max-w-xl`, `max-w-md`, `w-lg`, `h-xl` … (named sizes on width or height) | a named container width or a numeric size | **Trap:** in Stitch these are Tailwind's container sizes (36rem, 28rem…). Here named sizes resolve to spacing tokens, so `max-w-xl` would be 24px. |
| `shadow-[0_8px_24px_rgba(19,32,28,0.08)]` (or `rgba(20,32,43,…)`) | `shadow-card-hover` | Card hover (DESIGN.md §6). |
| `shadow-[0_16px_40px_rgba(19,32,28,0.16)]`, `shadow-[0_8px_24px_rgba(19,32,28,0.16)]` | `shadow-overlay` | Dialogs, dropdowns, drawers. |
| `focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-primary` | `focus-ring` | Utility in globals.css. |
| Same with `outline-accent-on-dark` (on dark backgrounds) | `focus-ring-on-dark` | |
| `duration-state-change ease-state-change` | `transition-colors duration-120 ease-out` (or `transition` for transforms) | Stitch motion tokens are not in DESIGN.md. |
| `duration-surface-enter ease-surface-enter` / `…-exit` | `duration-240 ease-out` / `duration-160 ease-in`, wrapped in `motion-safe:` | Respect reduced motion. |
| `min-h-[72px]` (navbar) | `h-18` | 72px on the 4px grid. |
| `min-h-[1024px]` with `data-stitch-vh="min-h-[1024px]===min-h-screen"` | the right-hand side (`min-h-screen`), or drop it | Stitch viewport hints only matter in its canvas. |
| `aspect-[4/3]`, `aspect-[16/9]` | `aspect-4/3`, `aspect-video` | Tailwind v4 fraction syntax. |
| `border-[1.5px]` | only inside `Button variant="secondary"` | Already in the primitive. Elsewhere use `border`. |
| `data-component-variant="accent"` button (`bg-secondary text-on-secondary`) | `Button`/`ButtonLink variant="hire"` | DESIGN.md §7: the green Hire button. Stitch still calls it "accent". |
| `bg-[#1E2D3D]` tiles in dark sections | `bg-on-surface-inverse/10` | The export's navy footer predates DESIGN.md's deep-green surface-inverse. |
| Rating stars (`text-star`, `fill-star`) | carry over | `star` is a token, for stars only. |
| `border-b-[3px]` (active tab underline) | only inside the `Tabs` primitive | |
| Pixel values on the 4px grid (`h-[380px]`, `w-[360px]`, `top-[96px]`) | numeric classes (`h-95`, `w-90`, `top-24`) | |
| Percent positions for decoration (`left-[12%]`) | acceptable | Not a colour or font size. |
| `bg-on-surface/55` and similar dialog backdrops | `bg-surface-inverse/60` | DESIGN.md: overlays are surface-inverse at 60–75%. |
| Hex colours in `style=""` or SVG `fill`/`stroke` | colour tokens (`fill-primary`, `stroke-accent`, `currentColor`) | Logos are the exception: use the brand files. |

## Stitch-only attributes (drop them, but read them first)

| Attribute | What it tells you |
| --- | --- |
| `data-component-type` / `data-component-variant` | Which primitive to use: `button/primary` → `<Button>` or `<ButtonLink>`; `card/action` → a card that lifts on hover; `input-field/search` → `Input` with a search icon. |
| `data-design-text-token` | The intended type style of the element. Check the class matches. |
| `data-lucide="clock"` | An icon. Use `lucide-react`'s `Clock` with `strokeWidth={1.75}` and `aria-hidden` when decorative. Sizes: `size-5` in UI, `size-6`–`size-8` in feature lists. |
| `data-category`, `data-price`, `data-modes`, `data-order`… | Fields the inline script filters or sorts on. They hint at the API data shape and which filters belong in the URL. |
| `data-stitch-vh` | A viewport hint (see above). |
| `id` attributes used only by inline scripts | Drop; React state or URL params replace them. Keep ids that labels or `aria-*` attributes point to. |
