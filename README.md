# Eventline

A full-stack event ticket booking system built for the Incubyte Software
Craftsperson assessment: a React single-page app over a REST API, with every
booking, cancellation and seat change executed as a real PostgreSQL
transaction.

The product is a working application, not a marketing page: browse upcoming
events, filter them, book seats, review your booking history and cancel before
the event starts. Admins manage events and seat inventory. There are no
payments and no real events; all demo content is fictional.

![Upcoming events catalogue on desktop](docs/screenshots/events-desktop.png)

![Booking dialog](docs/screenshots/book-dialog.png)

More screenshots: [My bookings](docs/screenshots/my-bookings.png),
[Admin event management](docs/screenshots/admin-events.png),
[mobile catalogue](docs/screenshots/events-mobile.png).

## Scope

Included: registration and login with token authentication, role-based admin
routes, event CRUD, upcoming listing, multi-field search, transactional
booking, seat additions, booking history and cancellation.

Deliberately out of scope: payments, refunds, assigned seats, emails, password
reset, social login, ticket PDFs/QR codes, queues, caching layers and a public
deployment.

## Quickstart

Prerequisites: Node.js 24 (see `.nvmrc`), npm 11+, and PostgreSQL 16 through
Docker/Podman or installed natively.

```bash
git clone <repository-url> eventline
cd eventline
npm ci
cp .env.example .env
```

Edit `.env`:

- set a real `JWT_SECRET` (`openssl rand -hex 32`);
- keep two different database names for `DATABASE_URL` and `TEST_DATABASE_URL`;
- set `ADMIN_EMAIL` / `ADMIN_PASSWORD` to your own local admin credentials.

Start PostgreSQL and prepare the databases:

```bash
npm run db:up           # Docker Compose
# or: npm run db:up:podman
npm run db:migrate      # creates the schema in the development database
npm run db:seed         # 11 fictional events; existing rows are never reset
npm run admin:create    # provisions an admin from ADMIN_EMAIL/ADMIN_PASSWORD
```

Run both applications:

```bash
npm run dev
# API: http://localhost:3000
# Web: http://localhost:5173
```

Open http://localhost:5173, create an account at `/register`, or sign in with
the admin credentials you provisioned to see the Admin section.

### Native PostgreSQL instead of containers

Create the role and databases, then point `.env` at them:

```bash
sudo -u postgres createuser --createdb --password eventline
sudo -u postgres createdb -O eventline eventline_dev
sudo -u postgres createdb -O eventline eventline_test
# DATABASE_URL="postgresql://eventline:<password>@localhost:5432/eventline_dev?schema=public"
# TEST_DATABASE_URL="postgresql://eventline:<password>@localhost:5432/eventline_test?schema=public"
```

The integration-test harness refuses to run unless the test database name ends
in `_test`.

### Useful commands

| Command                                  | Purpose                                      |
| ---------------------------------------- | -------------------------------------------- |
| `npm run dev`                            | API and web dev servers together             |
| `npm run dev:api` / `npm run dev:web`    | Run one side                                 |
| `npm run db:migrate` / `db:deploy`       | Apply migrations (deploy = non-interactive)  |
| `npm run db:seed`                        | Insert missing demo events and an admin      |
| `npm run admin:create`                   | Create/refresh an admin from env credentials |
| `npm test`                               | API and web test suites                      |
| `npm run test:unit` / `test:integration` | API suites by scope                          |
| `npm run test:e2e`                       | Playwright browser journeys (needs the DB)   |
| `npm run test:coverage`                  | Coverage for API and web                     |
| `npm run lint` / `typecheck` / `build`   | Static checks and production build           |
| `npm run check`                          | Format check, lint, typecheck, tests, build  |

## Walkthrough

**As a user:** register (or sign in), browse the upcoming events, narrow them
with name/venue/category/date/price filters, open _Book_ on an event, choose a
whole number of tickets and confirm. _My bookings_ shows the price snapshot,
status and event summary; _Cancel booking_ is offered only while the booking is
confirmed and the event has not started.

**As an admin:** everything above, plus an _Admin_ section listing upcoming
events with capacity/availability. Create an event, edit its metadata, add
seats, or delete it. Deleting is logical: it disappears from listings and cannot
be booked, while existing bookings stay visible and remain cancellable.

No payment is collected anywhere; the booking total is a record only.

## Architecture

```
apps/
  api/   Express 5 + TypeScript + Prisma + PostgreSQL 16
  web/   React 19 + Vite 8 + Tailwind CSS 4 + React Router 7 + TanStack Query 5
  site/  Astro 7 marketing + documentation site
e2e/     Playwright journeys against the real API and test database
docs/    API contract, decisions, TDD log, traceability, screenshots
```

Request flow in the API: router → strict Zod validation → application service →
Prisma/PostgreSQL. Policy lives in services; controllers only translate HTTP.
Domain errors are mapped once at the error boundary into a stable envelope with
a request id.

### Booking under concurrency

A naive read-then-write oversells seats: two requests can both read
`seatsAvailable = 5` and both insert a booking for 4. Eventline serializes all
mutations of an event on the event row:

1. Validate the payload and identity outside the transaction.
2. `SELECT ... FOR UPDATE` the event row (PostgreSQL row lock).
3. Re-read the locked row, then check deletion, the start time (using the
   injected clock **after** the lock) and availability.
4. Snapshot the unit price, decrement `seatsAvailable`, insert the booking, and
   commit together. Any failure rolls both back.

Cancellation takes the same event lock first, then the booking row, re-checks
ownership/status/start time, marks the booking cancelled and returns the exact
tickets in one transaction. A second cancellation waits, observes `CANCELLED`
and returns `409` without returning seats again. Admin edits, seat additions and
deletion use the same event lock, so booking, cancellation and inventory
changes serialize consistently.

### Interface design

The SPA follows an editorial "listings desk" system: warm paper, dark ink, one
deep teal, serif display type, hairline rules and a deterministic geometric
poster for every event (derived from its code and category, with no external
images). The system is documented in `apps/web/DESIGN.md`, with product context
in `apps/web/PRODUCT.md` and the elevation direction in `docs/ui-redesign.md`.
Interaction details include URL-backed filters with removable chips and quick
presets, skeleton loading with stable results, seat meters, receipt-style
booking confirmation, countdowns and accessible dialogs with focus management.

### Marketing and documentation site

`apps/site` is an Astro site with a marketing home page and a full documentation
section (setup, architecture, transactions, API, testing, design system,
decisions). It shares Eventline's editorial language, uses hand-authored CSS
with no external fonts or images, and adds a dark "stage" section, a CSS
marquee, scroll-driven reveals where supported, and cross-document view
transitions. Run it with `npm run dev:site` (http://localhost:4321).

![Marketing site](docs/screenshots/site-home.png)

### Data model

- `users` — normalized unique email, bcrypt hash, `USER`/`ADMIN` role.
- `events` — unique code, metadata, `startsAt` (`timestamptz`), integer paise,
  `capacity`, `seatsAvailable`, logical `deletedAt`. Database checks enforce
  `0 <= seatsAvailable <= capacity`, non-negative bounded prices and normalized
  code/category formats.
- `bookings` — owner, event, ticket count, unit/total price snapshot, booked
  and cancelled timestamps, `CONFIRMED`/`CANCELLED`. Database checks enforce the
  total equals unit price × tickets and status/timestamp consistency.

Money is integer paise everywhere (no floating point). Times are stored in UTC
and displayed in the browser's local timezone. Seat conservation
(`seatsAvailable = capacity - confirmed tickets`) is a cross-row invariant
enforced by the transaction protocol and asserted by tests.

## API

The full contract with examples is in [docs/api.md](docs/api.md). Summary:

| Method       | Path                                    | Access        |
| ------------ | --------------------------------------- | ------------- |
| POST         | `/api/auth/register`, `/api/auth/login` | public        |
| GET          | `/api/events`, `/api/events/search`     | authenticated |
| POST         | `/api/events`                           | admin         |
| PUT / DELETE | `/api/events/:id`                       | admin         |
| POST         | `/api/events/:id/book`                  | authenticated |
| POST         | `/api/events/:id/add-seats`             | admin         |
| GET          | `/api/bookings/me`                      | authenticated |
| POST         | `/api/bookings/:id/cancel`              | booking owner |
| GET          | `/api/health`                           | public        |

```bash
curl -s http://localhost:3000/api/health
# {"data":{"status":"ok"}}
```

## Testing

The suite is behavior-focused and runs against a real PostgreSQL database:

- API: 122 tests across 20 files (unit + integration with Supertest), including
  real multi-session concurrency races, rollback injection and fixed-clock
  boundaries.
- Web: 50 component/unit tests with React Testing Library and jsdom.
- E2E: 3 Playwright journeys (user booking/cancel, admin lifecycle, mobile
  overflow) against the running API, web app and test database.

Measured coverage on the final run: API 91.79% statements / 83.70% branches;
web 86.98% statements / 78.34% branches. Exact commands, counts and environment
are in [TEST_REPORT.md](TEST_REPORT.md).

CI is defined in `.github/workflows/ci.yml` (PostgreSQL service, full checks,
Playwright). It has **not** been executed on GitHub from this environment, so
its remote status is unverified; all local checks are reported as run.

## Known limitations

- Authentication is a 1-hour bearer JWT kept in memory: a reload signs out, and
  there is no refresh, revocation, password reset or email verification.
- No payments, refunds, emails, PDFs, QR codes or assigned seating.
- Rate limiting is per process (single instance), not shared.
- Search uses simple substring/exact matching, not full-text ranking.
- Upcoming events are returned in full; there is no pagination.
- Logical deletion only; no hard purge of history.
- Event codes stay reserved after deletion.
- Single currency (INR) and one general-admission seat pool per event.
- No live deployment was produced; the app is delivered locally.
- The `prompts/` archive of AI sessions is an owner-supplied artifact and is
  not complete in this repository yet.
- `npm audit` reports high-severity advisories in the dev dependency tree; they
  were reviewed rather than force-upgraded (see TEST_REPORT).

## My AI Usage

**Tools.** Kimi Code (Moonshot AI's CLI coding agent) was used for the
implementation, tests, debugging and documentation of this repository. The
engineering plan that organized the work was supplied by the project owner, and
the assessment PDF was the source of truth.

**How it was used.** Every feature slice started from a written test: failing
tests were run and their actual failures recorded before implementation
(`docs/tdd-log.md`). The agent wrote the Express/Prisma/PostgreSQL backend, the
React/Tailwind frontend, the concurrency and rollback tests, the Playwright
journeys and the documentation. It was also used to debug real failures: the
test database harness wiping Prisma's migration table, PostgreSQL row-lock
coordination in concurrency tests, and a browser-only missing `AuthProvider`
that jsdom tests could not catch. Commit messages attribute AI assistance with
`Co-authored-by: Kimi Code <kimi@users.noreply.github.com>`.

**Reflection.** AI made the red-green cadence cheap: generating a focused test
and running it immediately was faster than any manual loop, and the transaction
work benefited from quickly iterating on real PostgreSQL races rather than
mocked ones. The limits were equally clear. AI-generated structure can look
correct while being wrong (the seat overbooking risk, the migration-table
truncation, the app entry missing a provider), so every claim had to be verified
by an executed command, not by the model's confidence. The business rules were
cross-checked against the PDF, the test assertions were treated as claims to
audit, and concurrency behavior was proven with independent database sessions.
The most valuable habit was refusing to accept "it should work": run it, read
the failure, and only then change the code.

> Owner note: this section must be reviewed and personalized by the human
> owner, and every AI session must be exported into `prompts/` before
> submission. See `prompts/README.md`.
