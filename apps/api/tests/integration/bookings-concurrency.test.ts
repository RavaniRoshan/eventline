import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { createAdmin, createOrdinaryUser } from '../helpers/auth.js';
import { fixedClock, mutableClock } from '../helpers/clock.js';
import { resetDatabase } from '../helpers/db.js';
import { createEventRow } from '../helpers/events.js';

const NOW = new Date('2027-05-01T12:00:00.000Z');
const at = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function waitForEventLockWaiter(timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const rows = await prisma.$queryRaw<Array<{ one: number }>>`
      SELECT 1 AS one
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND wait_event_type = 'Lock'
        AND query LIKE '%FOR UPDATE%'
      LIMIT 1
    `;
    if (rows.length > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('The request never reached the event row lock');
}

describe('booking concurrency and atomicity', () => {
  beforeEach(resetDatabase);

  it('lets exactly one of two competing bookings take seats from a capacity of five', async () => {
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const userA = await createOrdinaryUser('a@example.com');
    const userB = await createOrdinaryUser('b@example.com');
    const app = createApp({ clock: fixedClock(NOW) });

    const responses = await Promise.all([
      request(app).post(`/api/events/${event.id}/book`).set(auth(userA.token)).send({ tickets: 4 }),
      request(app).post(`/api/events/${event.id}/book`).set(auth(userB.token)).send({ tickets: 4 }),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.seatsAvailable).toBe(1);
    await expect(
      prisma.booking.count({ where: { eventId: event.id, status: 'CONFIRMED' } }),
    ).resolves.toBe(1);
  });

  it('never oversells 10 seats across 30 concurrent one-ticket requests', async () => {
    const event = await createEventRow({ startsAt: at(24), capacity: 10, seatsAvailable: 10 });
    const { token } = await createOrdinaryUser();
    const app = createApp({ clock: fixedClock(NOW) });

    const responses = await Promise.all(
      Array.from({ length: 30 }, () =>
        request(app).post(`/api/events/${event.id}/book`).set(auth(token)).send({ tickets: 1 }),
      ),
    );

    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(10);
    expect(statuses.filter((status) => status === 409)).toHaveLength(20);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.seatsAvailable).toBe(0);
    const confirmed = await prisma.booking.aggregate({
      where: { eventId: event.id, status: 'CONFIRMED' },
      _sum: { tickets: true },
    });
    expect(confirmed._sum.tickets).toBe(10);
  });

  it('keeps the seat invariant when a booking races an add-seats', async () => {
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const { token: userToken } = await createOrdinaryUser();
    const { token: adminToken } = await createAdmin();
    const app = createApp({ clock: fixedClock(NOW) });

    const [booking, added] = await Promise.all([
      request(app).post(`/api/events/${event.id}/book`).set(auth(userToken)).send({ tickets: 3 }),
      request(app).post(`/api/events/${event.id}/add-seats`).set(auth(adminToken)).send({ seats: 5 }),
    ]);

    expect(booking.status).toBe(201);
    expect(added.status).toBe(200);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    const confirmed = await prisma.booking.aggregate({
      where: { eventId: event.id, status: 'CONFIRMED' },
      _sum: { tickets: true },
    });
    expect(stored!.capacity).toBe(10);
    expect(stored!.seatsAvailable).toBe(7);
    expect(stored!.seatsAvailable).toBe(stored!.capacity - (confirmed._sum.tickets ?? 0));
  });

  it('serializes a booking against event deletion without an orphan outcome', async () => {
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const { token: userToken } = await createOrdinaryUser();
    const { token: adminToken } = await createAdmin();
    const app = createApp({ clock: fixedClock(NOW) });

    const [booking, deletion] = await Promise.all([
      request(app).post(`/api/events/${event.id}/book`).set(auth(userToken)).send({ tickets: 2 }),
      request(app).delete(`/api/events/${event.id}`).set(auth(adminToken)),
    ]);

    expect(deletion.status).toBe(204);
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent!.deletedAt).not.toBeNull();
    if (booking.status === 201) {
      const storedBooking = await prisma.booking.findUnique({
        where: { id: booking.body.data.id },
      });
      expect(storedBooking).not.toBeNull();
      expect(storedEvent!.seatsAvailable).toBe(3);
    } else {
      expect(booking.status).toBe(404);
      await expect(prisma.booking.count()).resolves.toBe(0);
      expect(storedEvent!.seatsAvailable).toBe(5);
    }
  });

  it('re-checks the start time after waiting for the event lock', { timeout: 20_000 }, async () => {
    const event = await createEventRow({ startsAt: at(1), capacity: 5, seatsAvailable: 5 });
    const { token } = await createOrdinaryUser();
    const { clock, setNow } = mutableClock(NOW);
    const app = createApp({ clock });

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
      .post(`/api/events/${event.id}/book`)
      .set(auth(token))
      .send({ tickets: 1 })
      .then((response) => response);
    await waitForEventLockWaiter();
    setNow(at(2));
    release();
    await holder;

    const response = await pending;
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_STARTED');
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.seatsAvailable).toBe(5);
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('rolls back the seat decrement when the booking insert fails', async () => {
    const event = await createEventRow({ startsAt: at(24), capacity: 20, seatsAvailable: 20 });
    const { token } = await createOrdinaryUser();
    const app = createApp({ clock: fixedClock(NOW) });
    await prisma.$executeRawUnsafe(`
      CREATE FUNCTION fail_booking_insert() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'forced booking failure'; END;
      $$ LANGUAGE plpgsql;
    `);
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER fail_booking_insert_trigger BEFORE INSERT ON bookings
      FOR EACH ROW WHEN (NEW.tickets = 13)
      EXECUTE FUNCTION fail_booking_insert();
    `);

    try {
      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set(auth(token))
        .send({ tickets: 13 });

      expect(response.status).toBe(500);
      const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(storedEvent!.seatsAvailable).toBe(20);
      await expect(prisma.booking.count()).resolves.toBe(0);
    } finally {
      await prisma.$executeRawUnsafe(
        'DROP TRIGGER IF EXISTS fail_booking_insert_trigger ON bookings',
      );
      await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS fail_booking_insert()');
    }
  });
});
