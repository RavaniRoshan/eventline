import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { createAdmin, createOrdinaryUser } from '../helpers/auth.js';
import { mutableClock } from '../helpers/clock.js';
import { resetDatabase } from '../helpers/db.js';
import { createEventRow } from '../helpers/events.js';

const NOW = new Date('2027-05-01T12:00:00.000Z');
const at = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('POST /api/bookings/:id/cancel', () => {
  beforeEach(resetDatabase);

  it('cancels the owner’s future booking once and returns exactly its seats', async () => {
    const { clock } = mutableClock(NOW);
    const app = createApp({ clock });
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const owner = await createOrdinaryUser();
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 2 })
      .expect(201);

    const response = await request(app)
      .post(`/api/bookings/${booked.body.data.id}/cancel`)
      .set(auth(owner.token));

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: booked.body.data.id,
      status: 'CANCELLED',
      cancelledAt: NOW.toISOString(),
      totalPricePaise: 50_000,
    });
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.seatsAvailable).toBe(5);
    const storedBooking = await prisma.booking.findUnique({
      where: { id: booked.body.data.id },
    });
    expect(storedBooking!.status).toBe('CANCELLED');
  });

  it('returns 404 for another user’s booking, including for an admin', async () => {
    const { clock } = mutableClock(NOW);
    const app = createApp({ clock });
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const owner = await createOrdinaryUser('owner@example.com');
    const stranger = await createOrdinaryUser('stranger@example.com');
    const admin = await createAdmin();
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 2 })
      .expect(201);

    const strangerResponse = await request(app)
      .post(`/api/bookings/${booked.body.data.id}/cancel`)
      .set(auth(stranger.token));
    const adminResponse = await request(app)
      .post(`/api/bookings/${booked.body.data.id}/cancel`)
      .set(auth(admin.token));

    expect(strangerResponse.status).toBe(404);
    expect(strangerResponse.body.error.code).toBe('BOOKING_NOT_FOUND');
    expect(adminResponse.status).toBe(404);
    expect(adminResponse.body.error.code).toBe('BOOKING_NOT_FOUND');
    const storedBooking = await prisma.booking.findUnique({
      where: { id: booked.body.data.id },
    });
    expect(storedBooking!.status).toBe('CONFIRMED');
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.seatsAvailable).toBe(3);
  });

  it('rejects a second cancellation with 409 and returns no extra seats', async () => {
    const { clock } = mutableClock(NOW);
    const app = createApp({ clock });
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const owner = await createOrdinaryUser();
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 2 })
      .expect(201);

    await request(app)
      .post(`/api/bookings/${booked.body.data.id}/cancel`)
      .set(auth(owner.token))
      .expect(200);
    const second = await request(app)
      .post(`/api/bookings/${booked.body.data.id}/cancel`)
      .set(auth(owner.token));

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.seatsAvailable).toBe(5);
  });

  it('rejects cancellation at or after the event start', async () => {
    const { clock, setNow } = mutableClock(NOW);
    const app = createApp({ clock });
    const event = await createEventRow({ startsAt: at(1), capacity: 5, seatsAvailable: 5 });
    const owner = await createOrdinaryUser();
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 2 })
      .expect(201);

    setNow(event.startsAt);
    const response = await request(app)
      .post(`/api/bookings/${booked.body.data.id}/cancel`)
      .set(auth(owner.token));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_STARTED');
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.seatsAvailable).toBe(3);
  });

  it('allows cancelling a booking for a deleted event before it starts', async () => {
    const { clock } = mutableClock(NOW);
    const app = createApp({ clock });
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const owner = await createOrdinaryUser();
    const admin = await createAdmin();
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 2 })
      .expect(201);
    await request(app).delete(`/api/events/${event.id}`).set(auth(admin.token)).expect(204);

    const response = await request(app)
      .post(`/api/bookings/${booked.body.data.id}/cancel`)
      .set(auth(owner.token));

    expect(response.status).toBe(200);
    expect(response.body.data.event.isDeleted).toBe(true);
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.seatsAvailable).toBe(5);
  });

  it('returns 404 for unknown bookings, 400 for a malformed id and 401 when unauthenticated', async () => {
    const { token } = await createOrdinaryUser();
    const unknownId = '11111111-1111-4111-8111-111111111111';

    const unknown = await request(createApp())
      .post(`/api/bookings/${unknownId}/cancel`)
      .set(auth(token));
    const malformed = await request(createApp())
      .post('/api/bookings/nope/cancel')
      .set(auth(token));
    const anonymous = await request(createApp()).post(`/api/bookings/${unknownId}/cancel`);

    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('BOOKING_NOT_FOUND');
    expect(malformed.status).toBe(400);
    expect(anonymous.status).toBe(401);
  });
});
