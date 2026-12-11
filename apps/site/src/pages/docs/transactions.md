---
layout: ../../layouts/DocsLayout.astro
title: Booking transactions
description: How Eventline prevents overselling with PostgreSQL row locks.
---

# Booking transactions

This is the highest-risk part of the product, so it is the most explicit.

## Why a naive implementation oversells

```ts
const event = await db.event.findUnique({ where: { id } });
if (event.seatsAvailable >= tickets) {
  await db.event.update({ where: { id }, data: { seatsAvailable: { decrement: tickets } } });
  await db.booking.create({ data: { ... } });
}
```

Two requests can read `5` at the same time and both write a booking for 4. The read and the
write are not one decision. Adding a transaction alone does not fix it: the second
transaction still sees a snapshot taken before the first committed.

## The protocol

Every mutation of an event takes the same PostgreSQL row lock first:

```sql
SELECT id FROM "events" WHERE id = $1::uuid FOR UPDATE;
```

Booking then:

1. Validates authentication, the UUID and the ticket count outside the transaction.
2. Locks the event row and re-reads it. Missing or deleted is `404`.
3. Reads the clock **after** the lock, then checks the start time and availability.
4. Computes the total from the locked price, decrements seats, inserts the booking.
5. Commits both or rolls both back.

The linearization point is the eligibility check while holding the lock. A request that
waited behind an admin price edit sees the new price; one that waited until the event
started is rejected.

Cancellation locks the event first, then the booking, re-checks owner, status and start
time, marks the booking cancelled and returns the exact seats in the same transaction. A
second request waits, sees `CANCELLED`, and returns `409` without returning seats twice.

## Invariants proven by tests

- `seatsAvailable = capacity - sum(tickets of CONFIRMED bookings)` after every mutation.
- No invalid request changes seats or booking state.
- 30 parallel one-ticket requests for 10 seats produce exactly 10 successes and 20 conflicts.
- A forced insert failure rolls the seat decrement back (and vice versa for cancellation).
- A clock change while a request waits on the lock does not let it slip through.

The concurrency suites run against real PostgreSQL connections and were repeated ten
times each with zero failures.
