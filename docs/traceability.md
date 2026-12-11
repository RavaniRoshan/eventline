# Requirement traceability

Source: `TDD Kata: Event Ticket Booking System` (Incubyte assessment PDF, 4 pages).
Status values: **verified** (implemented and exercised by tests), **implemented**
(no independent sign-off yet), **blocked**, **omitted**.

| ID | Requirement | Implementation | Tests / evidence | Commit(s) | Status |
| --- | --- | --- | --- | --- | --- |
| R01 | Supported backend stack + real persistent DB | `apps/api` (Node/TS/Express), `prisma/schema.prisma`, `compose.yaml` | API integration suites on PostgreSQL 16; persistence across requests | `3c33d9e`, `c2ce999` | verified |
| R02 | Register, login, token auth | `apps/api/src/auth/{routes,service,tokens,middleware}.ts` | `auth-register`, `auth-login`, `auth-validation`, `auth-duplicate`, `middleware` | `5649d64`, `0c28fcf` | verified |
| R03 | Admin POST/PUT/DELETE events | `apps/api/src/events/routes.ts`, `service.ts` | `events-create*`, `events-update`, `events-delete`, RBAC cases | `328b62a`..`83a1603` | verified |
| R04 | Authenticated upcoming list | `listUpcomingEvents` | `events-list` (fixed clock, ordering, sold-out, deleted) | `c4b6c27` | verified |
| R05 | Search by name/venue/category/date/price | `searchEvents`, `searchEventsQuerySchema` | `events-search` (each filter, combinations, bounds, empty) | `2288b23` | verified |
| R06 | Book tickets; admin adds seats | `bookings/service.ts`, `addSeats` | `bookings-create`, `bookings-concurrency`, `events-add-seats` | `4c170a8`, `5dd943f`, `651d3e5` | verified |
| R07 | My bookings; owner cancellation | `listMyBookings`, `cancelBooking` | `bookings-me`, `bookings-cancel`, `bookings-cancel-concurrency` | `5d7845b`, `f8750bf`, `c4c76bd` | verified |
| R08 | Event ID, code, name, venue, category, datetime, price, availability | `Event` model + DTO + DB checks | `events-create`, migration constraints | `328b62a` | verified |
| R09 | Unique event code on create/update | DB unique index; `isUniqueConstraintError` mapping | Duplicate and concurrent creates/updates | `328b62a`, `d6f3bfd` | verified |
| R10 | Positive whole tickets <= available; invalid leaves seats unchanged | `bookTicketsSchema`, locked service checks, DB checks | `bookings-create` (8 invalid shapes), exact-capacity case | `4c170a8` | verified |
| R11 | Cannot book started events | Post-lock clock check in `bookTickets` | Start-boundary test; lock-wait clock test | `4c170a8`, `5dd943f` | verified |
| R12 | Booking stores owner, event, count, total, time, status | `Booking` model + price snapshot | `bookings-create` persistence assertions | `4c170a8` | verified |
| R13 | Cancel before start, once, return seats | `cancelBooking` (event → booking lock order) | `bookings-cancel`, `bookings-cancel-concurrency` | `f8750bf`, `c4c76bd` | verified |
| R14 | React + Tailwind + HTML5/CSS3 responsive SPA with all screens | `apps/web/src` | 50 component tests; Playwright journeys; screenshots in `docs/screenshots` | `15e8a83`..`c286ddc`, `1c63bb0` | verified |
| R15 | Red-Green-Refactor, clean code, meaningful tests | Commit history | `docs/tdd-log.md` with real RED/GREEN pairs and honest characterization entries | all | verified |
| R16 | Frequent commits; AI co-author trailers | Git history | `git log --format='%h %s%n%b'`; every AI commit carries the Kimi Code trailer | all | implemented |
| R17 | README: setup, explanation, screenshots, My AI Usage | `README.md` | Human review of the README | this phase | implemented |
| R18 | Unedited AI history for every session in `prompts/` | `prompts/README.md` | Owner must export all sessions; this agent cannot export its own running session | — | **blocked** |
| R19 | Fresh repo, first commit after receipt, no copied code, GitHub link or bundle, test report | New repo from `git init`; `TEST_REPORT.md` | Receipt date cannot be verified by the agent; no repository published or bundle created without owner authorization | all | partially verified |
| R20 | Optional live deployment | none | Deliberately omitted: no deployment authorization or account access, and local-first delivery is sufficient per the PDF | — | omitted |

## Adversarial matrix mapping

| Matrix IDs | Evidence |
| --- | --- |
| A01–A06 | `apps/api/tests/integration/auth-*.test.ts`, `events-update` (403), `bookings-cancel` (admin 404) |
| E01–E09 | `events-create*.test.ts`, `events-list`, `events-search`, `events-update`, `events-delete`, `events-add-seats` |
| B01–B09 | `bookings-create.test.ts`, `bookings-me.test.ts` |
| C01–C06 | `bookings-cancel.test.ts`, `bookings-cancel-concurrency.test.ts` |
| X01–X07 | `bookings-concurrency.test.ts`, `bookings-cancel-concurrency.test.ts` |
| X08 | Restart persistence: manual check over PostgreSQL volume (see TEST_REPORT) |
| S01–S02 | `security-input.test.ts`, `http-hardening.test.ts`, `rendering-safety.test.tsx` |
| S03 | Health readiness 503 test; DB outage during requests maps to 500 with request id |
| F01–F07 | `apps/web/tests/features/*.test.tsx`, `e2e/*.spec.ts` |
| P01 | Fresh-clone check recorded in TEST_REPORT |
