# Engineering decisions

Source of truth: the Incubyte assessment PDF (`TDD Kata: Event Ticket Booking System`).
The PDF was read in full before implementation. The plan used to organize the work
is an engineering proposal, not an additional requirement.

## Environment

- Runtime: Node.js 24 (LTS) with npm workspaces.
- Database: PostgreSQL 16 (real server, persistent volume). The PDF also permits
  SQLite/MongoDB; PostgreSQL was chosen for transactions, row locks, and real
  concurrency testing. A single database backend only.
- Local DB: `compose.yaml` works with Docker Compose. This machine has no Docker
  daemon and no sudo, so rootless Podman (`podman-compose up -d`) is used and
  documented as an equivalent path.

## Domain decisions the PDF leaves open

- **Money**: INR demo currency; integer paise. API fields are `pricePaise`,
  `unitPricePaise`, `totalPricePaise`. No floating point.
- **Time**: ISO 8601 with explicit offset at the API boundary; stored as UTC
  (`timestamptz`). An event is started when `startsAt <= now`.
- **Event code**: trimmed, uppercased, `[A-Z0-9-]{3,32}`, unique across all rows
  including logically deleted events.
- **Email**: trimmed and lowercased before uniqueness checks.
- **Category**: normalized lowercase slug; custom values allowed.
- **Deletion**: logical (`deletedAt`). Hidden from listing/search and closed to
  new bookings/mutations. Existing bookings remain and can be cancelled before
  the event starts. Event codes are not reusable.
- **Seat model**: general admission. `capacity` and `seatsAvailable` are tracked
  separately; adding seats increments both. No capacity reduction.
- **Booking price**: unit price and total are snapshotted at booking time.
- **Cancellation**: allowed only by the owner, only before the event starts,
  exactly once. A second cancellation is `409` and returns no seats.
- **Authorization**: admin-only mutations require the ADMIN role; ordinary routes
  require authentication. Admins can book as users and may cancel only their own
  bookings. Foreign bookings return `404` (documented choice, consistent
  everywhere) to avoid disclosing IDs.
- **Duplicate requests**: each valid request creates a booking; no idempotency
  key. The UI prevents double-submit and never retries mutations automatically.
- **Limits**: tickets per booking and seats per event <= 1,000,000; price
  <= 100,000,000 paise; totals stay within JavaScript's safe integer range.

## Auth

- JWT (HS256, fixed issuer/audience/expiry), password hashing with bcrypt.
- Role is resolved from the database on each protected request.
- Bearer token kept in memory in the SPA; a reload signs the user out. No refresh
  or revocation in this kata.

## AI attribution

Commits assisted by this agent carry:
`Co-authored-by: Kimi Code <kimi@users.noreply.github.com>`.
The owner must archive every AI session in `prompts/`; this agent cannot export
its own running session and will report that as an owner-only step.
