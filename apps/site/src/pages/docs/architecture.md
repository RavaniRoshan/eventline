---
layout: ../../layouts/DocsLayout.astro
title: Architecture
description: The monorepo, request flow and data model behind Eventline.
---

# Architecture

## Workspaces

```text
apps/
  api/   Express 5 + TypeScript + Prisma + PostgreSQL
  web/   React 19 + Vite 8 + Tailwind CSS 4 + React Router + TanStack Query
  site/  Astro documentation and marketing site
e2e/     Playwright journeys against the real API and test database
docs/    API contract, decisions, TDD log, traceability, screenshots
```

## Request flow

```text
HTTP router -> strict Zod validation -> application service -> Prisma / PostgreSQL
```

Routers translate HTTP only. Business policy lives in services, and domain errors are
mapped once at the error boundary into a stable envelope with a request id. Authentication
middleware verifies the token and re-loads the user (including role) from the database, so a
stale token cannot carry a stale role.

## Data model

- `users` - normalized unique email, bcrypt hash, `USER`/`ADMIN` role.
- `events` - unique code, metadata, `startsAt` (`timestamptz`), integer paise,
  `capacity`, `seatsAvailable`, logical `deletedAt`.
- `bookings` - owner, event, tickets, unit and total price snapshot, booked/cancelled
  timestamps, `CONFIRMED`/`CANCELLED`.

Database constraints are the last line of defense: seat counts stay between zero and
capacity, booking totals must equal unit price × tickets, and status must agree with the
cancellation timestamp.

## Money and time

- Money is integer paise (INR) end to end. API fields are named `pricePaise`,
  `unitPricePaise` and `totalPricePaise`.
- Input datetimes must carry an explicit offset. Values are stored in UTC and displayed in
  the browser's local timezone.
- An event is started when `startsAt <= now`; started events cannot be booked or cancelled.

## Deletion

Deleting an event sets `deletedAt`. It disappears from listing and search and rejects new
bookings and mutations, while booking history survives and remains cancellable before the
original start time. Event codes stay reserved.
