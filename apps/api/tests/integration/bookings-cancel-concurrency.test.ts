import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { createOrdinaryUser } from '../helpers/auth.js';
import { mutableClock } from '../helpers/clock.js';
import { resetDatabase } from '../helpers/db.js';
import { createEventRow } from '../helpers/events.js';
import { waitForLockWaiter } from '../helpers/locks.js';

const NOW = new Date('2027-05-01T12:00:00.000Z');
const at = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('cancellation concurrency and atomicity', () => {
  beforeEach(resetDatabase);

  it('returns seats exactly once when the same booking is cancelled concurrently', async () => {
    const app = createApp({ clock: mutableClock(NOW).clock });
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const owner = await createOrdinaryUser();
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 2 })
      .expect(201);

    const responses = await Promise.all([
      request(app).post(`/api/bookings/${booked.body.data.id}/cancel`).set(auth(owner.token)),
      request(app).post(`/api/bookings/${booked.body.data.id}/cancel`).set(auth(owner.token)),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.seatsAvailable).toBe(5);
    const storedBooking = await prisma.booking.findUnique({
      where: { id: booked.body.data.id },
    });
    expect(storedBooking!.status).toBe('CANCELLED');
  });

  it('keeps the seat invariant when a cancellation races a new booking', async () => {
    const app = createApp({ clock: mutableClock(NOW).clock });
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const owner = await createOrdinaryUser('owner@example.com');
    const other = await createOrdinaryUser('other@example.com');
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 3 })
      .expect(201);

    const [cancelled, newBooking] = await Promise.all([
      request(app).post(`/api/bookings/${booked.body.data.id}/cancel`).set(auth(owner.token)),
      request(app).post(`/api/events/${event.id}/book`).set(auth(other.token)).send({ tickets: 3 }),
    ]);

    expect(cancelled.status).toBe(200);
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    const confirmed = await prisma.booking.aggregate({
      where: { eventId: event.id, status: 'CONFIRMED' },
      _sum: { tickets: true },
    });
    expect(storedEvent!.seatsAvailable).toBe(
      storedEvent!.capacity - (confirmed._sum.tickets ?? 0),
    );
    if (newBooking.status === 201) {
      expect(storedEvent!.seatsAvailable).toBe(2);
    } else {
      expect(newBooking.status).toBe(409);
      expect(storedEvent!.seatsAvailable).toBe(5);
    }
  });

  it('re-checks the start time after waiting for the event lock during cancellation', async () => {
    const { clock, setNow } = mutableClock(NOW);
    const app = createApp({ clock });
    const event = await createEventRow({ startsAt: at(1), capacity: 5, seatsAvailable: 5 });
    const owner = await createOrdinaryUser();
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 2 })
      .expect(201);

    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    let markHeld!: () => void;
    const lockHeld = new Promise<void>((resolve) => {
      markHeld = resolve;
    });
    const holder = prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT id FROM "events" WHERE id = ${event.id}::uuid FOR UPDATE`;
      markHeld();
      await released;
    });
    await lockHeld;

    const pending = request(app)
      .post(`/api/bookings/${booked.body.data.id}/cancel`)
      .set(auth(owner.token))
      .then((response) => response);
    await waitForLockWaiter();
    setNow(at(2));
    release();
    await holder;

    const response = await pending;
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_STARTED');
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.seatsAvailable).toBe(3);
    const storedBooking = await prisma.booking.findUnique({
      where: { id: booked.body.data.id },
    });
    expect(storedBooking!.status).toBe('CONFIRMED');
  });

  it('rolls back the cancellation when the seat return fails', async () => {
    const app = createApp({ clock: mutableClock(NOW).clock });
    const event = await createEventRow({
      code: 'CANCEL-ROLLBACK',
      startsAt: at(24),
      capacity: 5,
      seatsAvailable: 5,
    });
    const owner = await createOrdinaryUser();
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 2 })
      .expect(201);

    await prisma.$executeRawUnsafe(`
      CREATE FUNCTION fail_seat_return() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'forced seat return failure'; END;
      $$ LANGUAGE plpgsql;
    `);
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER fail_seat_return_trigger BEFORE UPDATE ON events
      FOR EACH ROW WHEN (OLD.code = 'CANCEL-ROLLBACK')
      EXECUTE FUNCTION fail_seat_return();
    `);

    try {
      const response = await request(app)
        .post(`/api/bookings/${booked.body.data.id}/cancel`)
        .set(auth(owner.token));

      expect(response.status).toBe(500);
      const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(storedEvent!.seatsAvailable).toBe(3);
      const storedBooking = await prisma.booking.findUnique({
        where: { id: booked.body.data.id },
      });
      expect(storedBooking!.status).toBe('CONFIRMED');
      expect(storedBooking!.cancelledAt).toBeNull();
    } finally {
      await prisma.$executeRawUnsafe(
        'DROP TRIGGER IF EXISTS fail_seat_return_trigger ON events',
      );
      await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS fail_seat_return()');
    }
  });
});
