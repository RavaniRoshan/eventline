---
layout: ../../layouts/DocsLayout.astro
title: API reference
description: Endpoints, envelopes and error codes for the Eventline API.
---

# API reference

Base path `/api`. JSON bodies, except `204 No Content`.

## Envelopes

```json
{ "data": { "id": "..." } }
```

```json
{
  "error": { "code": "VALIDATION_ERROR", "message": "Request validation failed", "details": [] },
  "requestId": "8f9c..."
}
```

Money fields are integer paise. Datetimes are ISO 8601 with an explicit offset on input and
UTC on output.

## Endpoints

| Method | Path                        | Access        | Purpose                                                  |
| ------ | --------------------------- | ------------- | -------------------------------------------------------- |
| POST   | `/api/auth/register`        | public        | Create an account, return token + user                   |
| POST   | `/api/auth/login`           | public        | Authenticate, return token + user                        |
| GET    | `/api/events`               | authenticated | Upcoming, non-deleted events                             |
| GET    | `/api/events/search`        | authenticated | Filter by name, venue, category, from, to, min/max price |
| POST   | `/api/events`               | admin         | Create an event                                          |
| PUT    | `/api/events/:id`           | admin         | Update metadata (not inventory)                          |
| DELETE | `/api/events/:id`           | admin         | Logical delete                                           |
| POST   | `/api/events/:id/book`      | authenticated | Book `{ tickets }`                                       |
| POST   | `/api/events/:id/add-seats` | admin         | Add `{ seats }` to capacity and availability             |
| GET    | `/api/bookings/me`          | authenticated | Own bookings, newest first                               |
| POST   | `/api/bookings/:id/cancel`  | booking owner | Cancel once, before the start                            |
| GET    | `/api/health`               | public        | Readiness (503 when the database is unreachable)         |

## Status codes

| Status | Meaning                                                                    |
| ------ | -------------------------------------------------------------------------- |
| 400    | Malformed payload, query, id or JSON; business validation                  |
| 401    | Missing/invalid/expired token, or bad credentials                          |
| 403    | Authenticated but not an admin                                             |
| 404    | Unknown/deleted resource, or another user's booking                        |
| 409    | Duplicate code/email, insufficient seats, started event, already cancelled |
| 413    | Body larger than 100 kb                                                    |
| 429    | Auth rate limit (per process)                                              |
| 500    | Unexpected fault, with a request id for the logs                           |
| 503    | Database unreachable during readiness                                      |

## Example

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"your-password"}' | jq -r .data.token)

curl -s "http://localhost:3000/api/events/search?category=concert&maxPricePaise=100000" \
  -H "Authorization: Bearer $TOKEN"

curl -s -X POST http://localhost:3000/api/events/<event-id>/book \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"tickets":2}'
```

The repository's `docs/api.md` carries the complete request/response contract.
