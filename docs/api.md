# API contract

Base path: `/api`. All request and response bodies are JSON (`Content-Type:
application/json`), except `204 No Content` responses.

## Conventions

- **Money** is an integer number of paise (INR). Fields are named `pricePaise`,
  `unitPricePaise` and `totalPricePaise`. Parse rupees to paise on the client;
  never send floating-point rupees.
- **Time** is ISO 8601 with an explicit offset on input, returned as UTC
  (`...Z`). An event is _started_ when `startsAt <= now`, and started events
  cannot be booked or cancelled.
- **Event code** is trimmed and uppercased, matching `[A-Z0-9-]{3,32}`, unique
  across all events including deleted ones.
- **IDs** are UUIDs. Malformed UUIDs are `400`; unknown or deleted resources are
  `404`.

## Response envelopes

Successful object or list responses wrap the payload in `data`:

```json
{ "data": { "id": "..." } }
```

Errors always use one shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "field": "tickets", "message": "Book at least one ticket" }]
  },
  "requestId": "8f9c..."
}
```

`details` is optional. `requestId` is also returned in the `x-request-id`
response header and is logged internally for unexpected failures.

## Status and error codes

| Status | When                                                                       | Common codes                                                                                          |
| ------ | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 400    | Malformed payload/query/id, invalid JSON, business validation              | `VALIDATION_ERROR`, `MALFORMED_JSON`                                                                  |
| 401    | Missing, malformed, expired or invalid token; bad credentials              | `UNAUTHORIZED`, `INVALID_CREDENTIALS`                                                                 |
| 403    | Valid user without the required role                                       | `FORBIDDEN`                                                                                           |
| 404    | Unknown or deleted resource; foreign booking                               | `EVENT_NOT_FOUND`, `BOOKING_NOT_FOUND`, `NOT_FOUND`                                                   |
| 409    | Duplicate code/email, insufficient seats, started event, already cancelled | `EVENT_CODE_TAKEN`, `EMAIL_TAKEN`, `INSUFFICIENT_SEATS`, `EVENT_STARTED`, `BOOKING_ALREADY_CANCELLED` |
| 413    | Body over 100 kb                                                           | `PAYLOAD_TOO_LARGE`                                                                                   |
| 429    | Auth rate limit exceeded (per process)                                     | `TOO_MANY_REQUESTS`                                                                                   |
| 500    | Unexpected fault                                                           | `INTERNAL_ERROR`                                                                                      |
| 503    | Readiness probe cannot reach the database                                  | `SERVICE_UNAVAILABLE`                                                                                 |

## Auth

### `POST /api/auth/register` (public)

```json
{ "email": "ada@example.com", "password": "correct horse battery" }
```

`201`:

```json
{
  "data": {
    "token": "<jwt>",
    "user": { "id": "<uuid>", "email": "ada@example.com", "role": "USER" }
  }
}
```

The email is trimmed/lowercased. Passwords are 8+ characters and at most 72
UTF-8 bytes. Unknown body fields (for example `role`) are rejected. A duplicate
email returns `409 EMAIL_TAKEN`. Roles are always assigned by the server.

### `POST /api/auth/login` (public)

Same body. `200` with the same `{ token, user }` payload. Wrong password and
unknown account both return `401 INVALID_CREDENTIALS`.

## Events

All event routes require `Authorization: Bearer <token>`.

### `POST /api/events` (ADMIN)

```json
{
  "code": "react-2027",
  "name": "React Summit",
  "venue": "HICC, Hyderabad",
  "category": "Conference",
  "startsAt": "2027-05-01T18:30:00+05:30",
  "pricePaise": 249900,
  "seatsAvailable": 300
}
```

`201` returns the event; `capacity` is initialized to `seatsAvailable`.
`code` becomes `REACT-2027`, `category` becomes `conference`. A past `startsAt`
is `400`; a duplicate code is `409 EVENT_CODE_TAKEN`.

### `GET /api/events` (authenticated)

Returns upcoming, non-deleted events ordered by `startsAt` then `id`, including
sold-out events.

```json
{ "data": [{ "id": "...", "code": "REACT-2027", "seatsAvailable": 300, "...": "..." }] }
```

### `GET /api/events/search` (authenticated)

Query parameters, all optional and combined with AND:

| Parameter                        | Semantics                            |
| -------------------------------- | ------------------------------------ |
| `name`                           | Case-insensitive substring           |
| `venue`                          | Case-insensitive substring           |
| `category`                       | Exact normalized slug                |
| `from`, `to`                     | ISO datetimes with offset; inclusive |
| `minPricePaise`, `maxPricePaise` | Non-negative integers; inclusive     |

Unknown parameters, repeated parameters, malformed values and inverted bounds
return `400 VALIDATION_ERROR`. Only upcoming, non-deleted events are returned.

### `PUT /api/events/:id` (ADMIN)

Full editable metadata: `code`, `name`, `venue`, `category`, `startsAt`,
`pricePaise`. Inventory fields (`seatsAvailable`, `capacity`) are rejected with
`400`. Deleted events are `404`; started events and new past start times are
rejected (`409 EVENT_STARTED` / `400`).

### `DELETE /api/events/:id` (ADMIN)

`204`. Logical delete: the event disappears from lists/search and rejects later
mutations, while bookings remain in history and can still be cancelled before
the event starts.

### `POST /api/events/:id/add-seats` (ADMIN)

```json
{ "seats": 50 }
```

`200` with the updated event. `seats` must be a positive whole number; the
capacity cap is 1,000,000. Started or deleted events are rejected.

## Bookings

### `POST /api/events/:id/book` (authenticated)

```json
{ "tickets": 2 }
```

`201`:

```json
{
  "data": {
    "id": "<uuid>",
    "eventId": "<uuid>",
    "tickets": 2,
    "unitPricePaise": 249900,
    "totalPricePaise": 499800,
    "status": "CONFIRMED",
    "bookedAt": "2027-04-01T10:00:00.000Z",
    "cancelledAt": null,
    "event": {
      "id": "<uuid>",
      "code": "REACT-2027",
      "name": "React Summit",
      "venue": "HICC, Hyderabad",
      "category": "conference",
      "startsAt": "2027-05-01T13:00:00.000Z",
      "isDeleted": false
    }
  }
}
```

`tickets` must be a whole number from 1 to 1,000,000, not more than the seats
available. Insufficient seats and started events are `409`. The unit price and
total are snapshotted; later event price changes never alter them. Each valid
request creates a new booking; there is no idempotency key, and the UI never
retries a booking automatically.

### `GET /api/bookings/me` (authenticated)

Returns only the caller's bookings, newest first (`bookedAt`, then `id`), with
the current event summary and `isDeleted` flag. Snapshot prices stay as booked.

### `POST /api/bookings/:id/cancel` (booking owner)

`200` with the cancelled booking. Only the owner may cancel (admins included;
any other user gets `404 BOOKING_NOT_FOUND`). Cancellation is allowed only
before the event starts and only once; a second attempt is `409
BOOKING_ALREADY_CANCELLED` and returns no seats. Cancelling a booking whose event
was logically deleted is allowed before the original start time.

## Health

### `GET /api/health` (public)

`200 { "data": { "status": "ok" } }` when the database answers a minimal probe;
`503 SERVICE_UNAVAILABLE` when it does not.

## Example requests

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"your-password"}' | jq -r .data.token)

curl -s http://localhost:3000/api/events -H "Authorization: Bearer $TOKEN"
curl -s "http://localhost:3000/api/events/search?category=concert&maxPricePaise=100000" \
  -H "Authorization: Bearer $TOKEN"
curl -s -X POST http://localhost:3000/api/events/<event-id>/book \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"tickets":2}'
```
