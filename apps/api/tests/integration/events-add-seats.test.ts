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

describe('POST /api/events/:id/add-seats', () => {
  beforeEach(resetDatabase);

  it('increases capacity and availability together for an admin', async () => {
    const { token } = await createAdmin();
    const event = await createEventRow({ startsAt: at(24), capacity: 10, seatsAvailable: 4 });

    const response = await request(app())
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 6 });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ capacity: 16, seatsAvailable: 10 });
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.capacity).toBe(16);
    expect(stored!.seatsAvailable).toBe(10);
  });

  it.each([
    ['zero', 0],
    ['a negative count', -1],
    ['a fraction', 1.5],
    ['a string', '5'],
    ['a boolean', true],
    ['null', null],
    ['a value over the maximum', 1_000_001],
    ['missing', undefined],
  ])('rejects %s without changing seats', async (_label, seats) => {
    const { token } = await createAdmin();
    const event = await createEventRow({ startsAt: at(24), capacity: 10, seatsAvailable: 4 });

    const response = await request(app())
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.capacity).toBe(10);
    expect(stored!.seatsAvailable).toBe(4);
  });

  it('rejects capacity overflow without changing seats', async () => {
    const { token } = await createAdmin();
    const event = await createEventRow({
      startsAt: at(24),
      capacity: 999_990,
      seatsAvailable: 999_990,
    });

    const response = await request(app())
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 11 });

    expect(response.status).toBe(400);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.capacity).toBe(999_990);
    expect(stored!.seatsAvailable).toBe(999_990);
  });

  it('rejects started or deleted events and enforces the admin role', async () => {
    const { token } = await createAdmin();
    const { token: userToken } = await createOrdinaryUser();
    const started = await createEventRow({ startsAt: NOW });
    const deleted = await createEventRow({ startsAt: at(24), deletedAt: NOW });
    const authorization = { Authorization: `Bearer ${token}` };

    const startedResponse = await request(app())
      .post(`/api/events/${started.id}/add-seats`)
      .set(authorization)
      .send({ seats: 1 });
    const deletedResponse = await request(app())
      .post(`/api/events/${deleted.id}/add-seats`)
      .set(authorization)
      .send({ seats: 1 });
    const ordinary = await request(app())
      .post(`/api/events/${deleted.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 1 });

    expect(startedResponse.status).toBe(409);
    expect(startedResponse.body.error.code).toBe('EVENT_STARTED');
    expect(deletedResponse.status).toBe(404);
    expect(ordinary.status).toBe(403);
  });

  it('serializes concurrent seat additions without losing an increment', async () => {
    const { token } = await createAdmin();
    const event = await createEventRow({ startsAt: at(24), capacity: 10, seatsAvailable: 10 });
    const authorization = { Authorization: `Bearer ${token}` };

    const responses = await Promise.all([
      request(app())
        .post(`/api/events/${event.id}/add-seats`)
        .set(authorization)
        .send({ seats: 5 }),
      request(app())
        .post(`/api/events/${event.id}/add-seats`)
        .set(authorization)
        .send({ seats: 7 }),
    ]);

    expect(responses.every((response) => response.status === 200)).toBe(true);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.capacity).toBe(22);
    expect(stored!.seatsAvailable).toBe(22);
  });
});
