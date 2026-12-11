import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { createAdmin, createOrdinaryUser } from '../helpers/auth.js';
import { fixedClock } from '../helpers/clock.js';
import { resetDatabase } from '../helpers/db.js';
import { createEventRow } from '../helpers/events.js';

const NOW = new Date('2027-05-01T12:00:00.000Z');
const at = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);
const app = () => createApp({ clock: fixedClock(NOW) });
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('POST /api/events/:id/book', () => {
  beforeEach(resetDatabase);

  it('books tickets atomically with a price snapshot and owner', async () => {
    const event = await createEventRow({
      code: 'BOOK-1',
      startsAt: at(24),
      pricePaise: 25_000,
      capacity: 5,
      seatsAvailable: 5,
    });
    const { token, user } = await createOrdinaryUser();

    const response = await request(app())
      .post(`/api/events/${event.id}/book`)
      .set(auth(token))
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      eventId: event.id,
      tickets: 2,
      unitPricePaise: 25_000,
      totalPricePaise: 50_000,
      status: 'CONFIRMED',
      cancelledAt: null,
      bookedAt: NOW.toISOString(),
      event: { id: event.id, code: 'BOOK-1', isDeleted: false },
    });

    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.seatsAvailable).toBe(3);
    const storedBooking = await prisma.booking.findUnique({
      where: { id: response.body.data.id },
    });
    expect(storedBooking).not.toBeNull();
    expect(storedBooking!.userId).toBe(user.id);
    expect(storedBooking!.totalPricePaise).toBe(50_000n);
    expect(storedBooking!.status).toBe('CONFIRMED');
    expect(storedBooking!.cancelledAt).toBeNull();
  });

  it('allows booking every remaining seat and never goes negative', async () => {
    const event = await createEventRow({ startsAt: at(24), capacity: 3, seatsAvailable: 3 });
    const { token } = await createOrdinaryUser();

    const response = await request(app())
      .post(`/api/events/${event.id}/book`)
      .set(auth(token))
      .send({ tickets: 3 });

    expect(response.status).toBe(201);
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.seatsAvailable).toBe(0);
  });

  it.each([
    ['missing', undefined],
    ['null', null],
    ['a boolean', true],
    ['zero', 0],
    ['a negative count', -1],
    ['a fraction', 1.5],
    ['a string', '2'],
    ['over the maximum', 1_000_001],
  ])('rejects %s tickets without booking or changing seats', async (_label, tickets) => {
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const { token } = await createOrdinaryUser();

    const response = await request(app())
      .post(`/api/events/${event.id}/book`)
      .set(auth(token))
      .send({ tickets });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.seatsAvailable).toBe(5);
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('rejects more tickets than available and sold-out events with 409', async () => {
    const scarce = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 2 });
    const soldOut = await createEventRow({
      startsAt: at(24),
      capacity: 5,
      seatsAvailable: 0,
    });
    const { token } = await createOrdinaryUser();

    const tooMany = await request(app())
      .post(`/api/events/${scarce.id}/book`)
      .set(auth(token))
      .send({ tickets: 3 });
    const noneLeft = await request(app())
      .post(`/api/events/${soldOut.id}/book`)
      .set(auth(token))
      .send({ tickets: 1 });

    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.code).toBe('INSUFFICIENT_SEATS');
    expect(noneLeft.status).toBe(409);
    const stored = await prisma.event.findUnique({ where: { id: scarce.id } });
    expect(stored!.seatsAvailable).toBe(2);
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('rejects bookings at or after the start time', async () => {
    const started = await createEventRow({ startsAt: NOW, capacity: 5, seatsAvailable: 5 });
    const past = await createEventRow({ startsAt: at(-1), capacity: 5, seatsAvailable: 5 });
    const { token } = await createOrdinaryUser();

    const atStart = await request(app())
      .post(`/api/events/${started.id}/book`)
      .set(auth(token))
      .send({ tickets: 1 });
    const afterStart = await request(app())
      .post(`/api/events/${past.id}/book`)
      .set(auth(token))
      .send({ tickets: 1 });

    expect(atStart.status).toBe(409);
    expect(atStart.body.error.code).toBe('EVENT_STARTED');
    expect(afterStart.status).toBe(409);
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('returns 404 for missing or deleted events and 400 for a malformed id', async () => {
    const deleted = await createEventRow({ startsAt: at(24), deletedAt: NOW });
    const { token } = await createOrdinaryUser();
    const unknownId = '11111111-1111-4111-8111-111111111111';

    const unknown = await request(app())
      .post(`/api/events/${unknownId}/book`)
      .set(auth(token))
      .send({ tickets: 1 });
    const deletedResponse = await request(app())
      .post(`/api/events/${deleted.id}/book`)
      .set(auth(token))
      .send({ tickets: 1 });
    const malformed = await request(app())
      .post('/api/events/nope/book')
      .set(auth(token))
      .send({ tickets: 1 });

    expect(unknown.status).toBe(404);
    expect(deletedResponse.status).toBe(404);
    expect(malformed.status).toBe(400);
  });

  it('requires authentication', async () => {
    const event = await createEventRow({ startsAt: at(24) });

    const response = await request(app())
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 1 });

    expect(response.status).toBe(401);
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('keeps existing snapshots when the event price changes', async () => {
    const event = await createEventRow({
      startsAt: at(24),
      pricePaise: 25_000,
      capacity: 10,
      seatsAvailable: 10,
    });
    const { token: userToken } = await createOrdinaryUser();
    const { token: adminToken } = await createAdmin();

    const first = await request(app())
      .post(`/api/events/${event.id}/book`)
      .set(auth(userToken))
      .send({ tickets: 2 });
    await request(app())
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send({
        code: event.code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: event.startsAt.toISOString(),
        pricePaise: 40_000,
      })
      .expect(200);
    const second = await request(app())
      .post(`/api/events/${event.id}/book`)
      .set(auth(userToken))
      .send({ tickets: 1 });

    expect(first.body.data.unitPricePaise).toBe(25_000);
    expect(second.body.data.unitPricePaise).toBe(40_000);
    expect(second.body.data.totalPricePaise).toBe(40_000);
    const storedFirst = await prisma.booking.findUnique({ where: { id: first.body.data.id } });
    expect(storedFirst!.unitPricePaise).toBe(25_000);
  });
});
