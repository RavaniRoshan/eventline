---
layout: ../../layouts/DocsLayout.astro
title: Testing
description: The API, web and browser test suites and how to run them.
---

# Testing

The suite is behavior-focused and runs against a real PostgreSQL database. No business
test mocks the database.

| Scope                  | Count                 | Tools                              |
| ---------------------- | --------------------- | ---------------------------------- |
| API unit + integration | 122 tests in 20 files | Vitest, Supertest, real PostgreSQL |
| Web components         | 61 tests in 11 files  | Vitest, Testing Library, jsdom     |
| Browser journeys       | 3                     | Playwright (Chromium)              |

## Running

```bash
npm test                    # API + web
npm run test:unit           # API unit tests
npm run test:integration    # API integration tests (needs the test database)
npm run test:coverage       # coverage for API and web
npm run test:e2e            # Playwright; starts API and web against the test database
```

Integration tests require `TEST_DATABASE_URL` pointing at a database whose name ends in
`_test`; the harness truncates tables between tests and refuses anything else.

## What is covered

- Auth: normalization, hashing, duplicate and concurrent registration, login, token
  tampering/expiry, RBAC.
- Events: strict payloads, unique codes (including races), upcoming boundary, every search
  filter, update/delete/add-seats rules, logical deletion.
- Bookings: price snapshots, exact capacity, invalid ticket shapes, started events,
  rollback, owner isolation, cancellation rules.
- Concurrency on independent connections: competing bookings, 30 parallel requests for 10
  seats, booking vs add-seats/delete/cancel, double cancellation, clock changes while
  waiting on the row lock.
- Hostile input: injection-shaped strings stay inert; HTML-shaped content renders as text.

## Honest notes

- Some tests were written after the behavior existed and are recorded as characterization,
  not as red-green evidence (`docs/tdd-log.md`).
- Coverage on the final run: API 91.79% statements / 83.70% branches; web 85.68%
  statements / 79.70% branches.
- GitHub Actions is configured but has not been executed remotely from this environment.
