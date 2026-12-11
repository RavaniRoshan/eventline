# Test report

Generated from actual command output, not hand-written expectations.

- **Tested code commit**: `606f428a0df7037a79710a830228c04bcae4309f`
- **Execution date**: 2026-12-11 (UTC)
- **Report commit**: documentation-only; no source changed after the tested commit.
- **Working tree at test time**: clean.

## Environment

| Item              | Value                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------- |
| OS                | Linux x86_64                                                                                |
| Node.js           | v24.21.0                                                                                    |
| npm               | 11.19.0                                                                                     |
| PostgreSQL        | 16.16 (`postgres:16-alpine`, rootless Podman on this machine; Docker Compose file provided) |
| TypeScript        | 5.9.3                                                                                       |
| API               | Express 5.3.0, Prisma 6.19.3, Zod 4.6.7                                                     |
| Web               | React 19.3.1, Vite 8.4.2, Tailwind CSS 4.3.5, TanStack Query 5.108.7                        |
| Test tools        | Vitest 5.1.2, Supertest 7.3.2, Testing Library 16.3.3, Playwright 1.66.0                    |
| Web test timezone | `Asia/Kolkata` (explicit in Vitest config)                                                  |

## Command results

Run from the repository root on the tested commit.

| #   | Command                          | Result | Observed                                     |
| --- | -------------------------------- | ------ | -------------------------------------------- |
| 1   | `npm run format:check`           | PASS   | All matched files use Prettier style         |
| 2   | `npm run lint`                   | PASS   | ESLint exits 0 with no findings              |
| 3   | `npm run typecheck`              | PASS   | `tsc --noEmit` in both workspaces            |
| 4   | `npm run test -w @eventline/api` | PASS   | 122 tests, 20 files, ~50 s                   |
| 5   | `npm run test -w @eventline/web` | PASS   | 61 tests, 11 files, ~4.5 s                   |
| 6   | `npm run build`                  | PASS   | API `tsc`; web `tsc` + Vite production build |
| 7   | `npm run test:e2e`               | PASS   | 3 Playwright journeys, 9.9 s                 |

Skipped: none in the suites above.

## Coverage

Measured with `npm run test:coverage` in each workspace. The API source did not
change during the UI redesign, so its numbers are from the same source.

| Scope | Statements | Branches | Functions | Lines  | Target                                                        |
| ----- | ---------- | -------- | --------- | ------ | ------------------------------------------------------------- |
| API   | 91.79%     | 83.70%   | 92.42%    | 92.53% | >=85 statements, >=80 branches: met                           |
| Web   | 85.68%     | 79.70%   | 83.33%    | 86.32% | No PDF target; branch coverage below 80% is reported honestly |

Notable uncovered code: `src/scripts/create-admin.ts` (CLI glue exercised manually
through `npm run admin:create`/`db:seed`), the invalid-environment branch in
`env.ts`, and some form/error branches in the web pages. No hard files were
excluded; only type declarations, the server bootstrap and (for web)
`main.tsx`/test helpers sit outside measurement.

## Concurrency and adversarial evidence

- Multi-session PostgreSQL tests use independent connections, row-lock waiting
  detected through `pg_stat_activity` (no arbitrary sleeps), and assert exact
  statuses plus persisted state: competing bookings, 30 parallel one-ticket
  requests for 10 seats, booking vs add-seats, booking vs deletion, cancellation
  vs booking, double cancellation, a clock change while waiting on the event
  lock, and forced insert/update failures proving rollback.
- Repeat runs: `bookings-concurrency.test.ts` 10/10 passed;
  `bookings-cancel-concurrency.test.ts` 10/10 passed (each run includes several
  database races).
- Hostile input: injection-shaped query/code values stay inert; HTML-shaped
  event fields are stored verbatim and rendered as text (no `<img>`/`<b>`
  elements created).

## Browser (E2E)

Chromium (Playwright headless shell), desktop 1280x720 and phone 390x844, with
reduced motion emulated so captures show settled states. Journeys: user
registration → filter → book → history → cancel; admin login → create → add
seats → edit → delete; mobile catalogue with no horizontal overflow. All 3
passed.

Screenshots captured from the running app in `docs/screenshots/`:
`events-desktop.png`, `book-dialog.png`, `my-bookings.png`, `admin-events.png`,
`events-mobile.png`. Each was opened and checked against its intended state.

## Marketing and documentation site

The Astro workspace builds 10 static pages (marketing home, eight docs pages,
404). It was inspected in Chromium at 390, 768 and 1280 px: no horizontal
overflow at any width, and the docs three-column layout holds at 1280 px. The
`astro check` reports 0 errors, 0 warnings. Captures:
`docs/screenshots/site-home.png`, `site-home-mobile.png`, `site-docs.png`.

The Impeccable design detector (`detect --json --changed`) returned no findings
for the redesigned web surface.

## Persistence restart check (X08)

Manual end-to-end check: seeded the development database, started the API,
registered a user, booked 2 tickets, stopped the API, restarted the PostgreSQL
container, restarted the API, logged in again. The same booking
(`46230b02-…`, CONFIRMED, 2 tickets) and its event were still returned. Passed.

## Fresh clone (P01)

Cloned the pushed repository (`git@github.com:RavaniRoshan/eventline.git`) at the
tested commit into an empty directory, copied only the local `.env`, and ran:
`npm ci` → `npm run typecheck` → web tests → API tests (122) → `npm run build`
(including the Astro site) → E2E (3). All passed. This check previously found and fixed a
real gap: the Prisma client was not generated by `npm ci` because the schema
lives in the API workspace; a root `postinstall` now handles it.

## Submission audit

`npm audit` reports 4 high-severity advisories, all in the Prisma CLI's
development-time dependency chain (`@prisma/config` → `deepmerge-ts`, `effect`).
They are not in the running Express/React code; the offered fix is a major Prisma
7 upgrade, deliberately not performed mid-kata. No `--force` upgrade was applied.

## Remote verification (GitHub)

- Repository: `https://github.com/RavaniRoshan/eventline` (public).
- GitHub Actions `CI` run on commit `f56f210`: **all steps green** (format, lint,
  typecheck, API tests, web tests, build, Playwright install, E2E).
- GitHub Pages `Deploy site` workflow: succeeded; the site is live at
  `https://ravaniroshan.github.io/eventline/` and was verified in Chromium
  (200, correct title and heading, docs navigation, zero console errors or
  failed requests).
- Two failures that only reproduced on GitHub were fixed: the API test harness
  required a local `.env` file (CI supplies env directly), and an E2E hydration
  race filled the register email before the page mounted.

## Not run / unverified

- **Live deployment**: none (no authorization, account or billing access; local
  delivery is sufficient under the PDF).
- **Docker Compose**: not run locally because this machine has no Docker daemon;
  the same `compose.yaml` was exercised with rootless Podman (`podman-compose`).
  CI uses a PostgreSQL service container instead.
- **Firefox/WebKit**: not required; Chromium only.
- **AI session archive (`prompts/`)**: cannot be produced by the implementing
  agent; the owner must export every session (see `prompts/README.md`).
