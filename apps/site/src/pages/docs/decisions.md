---
layout: ../../layouts/DocsLayout.astro
title: Decisions
description: The engineering decisions the assessment PDF left open.
---

# Decisions

The assessment PDF is the source of truth. Where it is silent, these choices were made,
documented and tested.

| Subject            | Decision                                                                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database           | PostgreSQL 16 for transactions, row locks and real concurrency tests. The PDF also allows SQLite; one backend only.                                |
| Money              | INR demo currency, integer paise internally. Fields are explicitly named `pricePaise`, `unitPricePaise`, `totalPricePaise`. No floating point.     |
| Time               | ISO 8601 with offset at the boundary, UTC in the database, local display. `startsAt <= now` means started.                                         |
| Event code         | Trimmed, uppercased, `[A-Z0-9-]{3,32}`, unique across all rows including deleted events.                                                           |
| Email              | Trimmed and lowercased; unique normalized value; malformed values rejected.                                                                        |
| Category           | Normalized lowercase slug; custom values allowed.                                                                                                  |
| Seat model         | General admission. Capacity and availability are separate; adding seats increments both.                                                           |
| Booking price      | Unit price and total snapshotted at booking; later edits never change history.                                                                     |
| Cancellation       | Owner only, before the start, exactly once. A second attempt is `409` and returns no seats.                                                        |
| Deletion           | Logical (`deletedAt`). Hidden from listings, closed to new bookings, history retained and still cancellable before the start.                      |
| Foreign booking    | `404` rather than `403`, consistently, to avoid disclosing that an id exists.                                                                      |
| Duplicate requests | Every valid request is a new booking. No idempotency key; the UI prevents double submit and never retries mutations.                               |
| Limits             | Tickets per booking and seats per event <= 1,000,000; price <= 100,000,000 paise; totals stay in the safe integer range.                           |
| Auth               | JWT HS256 with fixed issuer/audience/expiry, bcrypt hashing, role re-read from the database. In-memory token in the SPA; no refresh or revocation. |
| Health             | Readiness probe: `SELECT 1`, `503` when the database is unreachable.                                                                               |
| Rate limit         | 50 auth requests per 15 minutes per IP, per process (single-instance limitation documented).                                                       |
| Deployment         | None. Local-first delivery; no paid account, card or external service is required.                                                                 |

## Known limitations

No payments or refunds, no email verification or password reset, no refresh/revocation,
no assigned seating, no ticket PDFs or QR codes, no pagination, basic substring search, and
a per-process rate limiter. These are scope decisions for the kata, not unfinished work
hidden behind the UI.
