# Eventline - product context

**What it is.** A full-stack event ticket booking application: a React SPA over a
REST API backed by PostgreSQL. Built for the Incubyte Software Craftsperson
assessment; every event is fictional demo data.

**Who it serves.**

- _Event-goer_: registers, browses upcoming events, filters by name, venue,
  category, date and price, books a whole number of seats, reviews booking
  history, cancels before the event starts.
- _Organizer/admin_: creates and edits events, adds seat inventory, deletes
  events logically, all behind a role guard.

**Core jobs.**

1. Find something worth attending without wading through noise.
2. Understand price, availability and timing before committing.
3. Book confidently, even when availability or price changed a moment ago.
4. Keep or cancel a booking with clear consequences.
5. Administer inventory without accidentally overwriting booked seats.

**Product truth.**

- No payments, refunds, emails, QR tickets or assigned seating.
- Bookings snapshot the unit price and total at booking time.
- Deleting an event is logical: history survives and stays cancellable until
  the event starts.
- The server is authoritative; the UI may disable invalid actions but never
  decides business rules alone.
- Money is integer paise (INR), times are stored in UTC and shown locally.

**Surface mode.** Operate: the visitor is completing a task, so scanability,
consistency, native expectations and the real usage scene outrank expression.
The brand lives in precise editorial details: typography, rules, spacing,
metadata, deterministic event posters.

**Success criteria for this redesign.** A reviewer can complete every required
user and admin journey without instruction, the interface reads as a designed
product rather than a scaffold, and the accessible/responsive behavior holds at
360-1440 px with the existing API untouched.
