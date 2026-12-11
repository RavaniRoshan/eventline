# UI/UX elevation - plan of record

Goal: make Eventline read as a designed product rather than a competent
scaffold, so it stands out among other submissions of the same assessment.

## Direction contract

**THESIS.** Eventline is a cultural listings desk, not an admin dashboard: the
event poster and its facts lead, and the chrome recedes. It refuses the
default "row of identical cards with a colored button" submission look.

**OWN-WORLD.** Warm paper ground, dark ink, one deep teal, hairline rules, serif
display with sans body and monospaced metadata, flat surfaces, and a
deterministic geometric poster for every event. Recognizable with all content
removed.

**STORY.** A visitor sees what is on, when, where, how much and whether seats
remain at a glance; books in one dialog; keeps or cancels with the consequences
spelled out. An admin manages inventory without ever overwriting booked seats.

**FIRST VIEWPORT.** A sticky masthead with wordmark and navigation, a display
headline, a single filter desk (not a card wall), and the first posters visible
above the fold on desktop with a live result count.

**FORM.** Editorial listings grid - a refinement of the established world (2nd
of 3 structures considered: list-first, poster grid, calendar-first).
`seed: none (pinned)` by the existing committed identity.

**FINISH.** Unreviewed and undocumented is unfinished; the build ends with the
finish review, the verdict, DESIGN.md, and every shipping raster carrying its
provenance.

## What will make this stand out (ranked)

1. **Generative event posters.** Every event gets a deterministic SVG
   composition derived from its code and category (arcs for concerts, dot grids
   for conferences, bands for sports, overlapping discs for theatre, stepped
   blocks for workshops). Zero external images, always coherent, and impossible
   to mistake for a template.
2. **A real design system, not Tailwind defaults.** Tokens for type, space,
   shape, status; tabular numerals for money; themed selection, caret, focus
   rings and scrollbars; one authored entrance motion with a reduced-motion
   path.
3. **Discovery depth.** Filter chips summarizing the active query with
   individual removal, quick date/price presets, live result counts, skeletons
   that keep layout stable, distinct empty states for "nothing scheduled" vs
   "no matches", and a retry path that never auto-retries auth failures.
4. **Booking choreography.** Quantity stepper with a live subtotal, a receipt
   success state with the confirmed amount and a path to history, honest
   conflict copy with refreshed availability, and no automatic mutation retry.
5. **Admin inventory clarity.** Capacity meters separating total from
   available, full-metadata forms with field-level server errors, and
   destructive actions behind explicit confirmation.
6. **Accessibility and responsive discipline.** Landmarks, skip link, labelled
   controls, focus trap/restore, `aria-live` results, 44 px targets, and a
   verified 390 px layout with no horizontal overflow.
7. **Evidence.** Component tests, real-browser journeys, screenshots, TDD log
   and a test report - not just a nice screenshot.

## Scope

In: visual system, all web screens, interaction states, motion, responsive
behavior, component tests, E2E screenshots, documentation.

Out: backend contract changes, payments, dark mode, a command palette, looping
animation, and any feature the assessment does not ask for.

## Verification

- Existing web suite (50 tests) stays green; new tests cover new behavior.
- `npm run build`, lint and typecheck pass.
- Playwright journeys pass and regenerate `docs/screenshots/` at desktop and
  phone widths.
- The render is inspected at 390 and 1280 px before the verdict.

## Marketing and documentation site (`apps/site`)

- Astro 7 static site: marketing home plus eight documentation pages, sharing
  the Eventline world but in Persuade mode (a dark "stage" section, a marquee,
  scroll-driven reveals, view transitions, fluid type scale).
- Hand-authored CSS; no external fonts, images or services. Event posters on
  the site reuse the same deterministic seed/motif idea as the app.
- `cookie@2` is pinned in the site workspace: npm hoisted Express's CommonJS
  `cookie@0.7` to the root, and Astro's ESM prerenderer resolved it instead of
  its own copy, breaking the build. The pin keeps Astro's resolution local.
- Verified in Chromium at 390, 768 and 1280 px with no horizontal overflow,
  and the docs layout at 1280 px. Captures: `docs/screenshots/site-*.png`.
