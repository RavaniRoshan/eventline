import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { createAdmin, createOrdinaryUser } from '../helpers/auth.js';
import { resetDatabase } from '../helpers/db.js';

function futureIso(hours = 24): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function validPayload() {
  return {
    code: 'EVT-100',
    name: 'Design Systems Live',
    venue: 'T-Hub, Hyderabad',
    category: 'conference',
    startsAt: futureIso(),
    pricePaise: 150000,
    seatsAvailable: 10,
  };
}

describe('POST /api/events authorization and validation', () => {
  beforeEach(resetDatabase);

  it('rejects an unauthenticated request with 401', async () => {
    const response = await request(createApp()).post('/api/events').send(validPayload());

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    await expect(prisma.event.count()).resolves.toBe(0);
  });

  it('rejects an ordinary user with 403 and creates nothing', async () => {
    const { token } = await createOrdinaryUser();

    const response = await request(createApp())
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(validPayload());

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    await expect(prisma.event.count()).resolves.toBe(0);
  });

  it('rejects a duplicate event code regardless of case and whitespace', async () => {
    const { token } = await createAdmin();
    const app = createApp();
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(validPayload())
      .expect(201);

    const response = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validPayload(), code: ' evt-100 ' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_CODE_TAKEN');
    await expect(prisma.event.count()).resolves.toBe(1);
  });

  it('accepts a zero-seat sold-out event but rejects a start time in the past', async () => {
    const { token } = await createAdmin();
    const app = createApp();

    const soldOut = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validPayload(), seatsAvailable: 0 });
    expect(soldOut.status).toBe(201);
    expect(soldOut.body.data.seatsAvailable).toBe(0);

    const started = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validPayload(), code: 'PAST-1', startsAt: futureIso(-1) });
    expect(started.status).toBe(400);
    expect(started.body.error.code).toBe('VALIDATION_ERROR');
    expect(started.body.error.details).toContainEqual(
      expect.objectContaining({ field: 'startsAt' }),
    );
    await expect(prisma.event.count()).resolves.toBe(1);
  });

  it.each([
    ['a negative price', { pricePaise: -1 }],
    ['a fractional seat count', { seatsAvailable: 1.5 }],
    ['a string seat count', { seatsAvailable: '10' }],
    ['a boolean seat count', { seatsAvailable: true }],
    ['a seat count over the maximum', { seatsAvailable: 1_000_001 }],
    ['a price over the maximum', { pricePaise: 100_000_001 }],
    ['a two-character code', { code: 'AB' }],
    ['a code with a space', { code: 'AB CD' }],
    ['a datetime without an offset', { startsAt: '2027-01-01T10:00:00' }],
    ['a date without a time', { startsAt: '2027-01-01' }],
    ['an unknown capacity field', { capacity: 5 }],
    ['a missing venue', { venue: undefined }],
  ])('rejects %s without creating an event', async (_label, override) => {
    const { token } = await createAdmin();
    const payload = { ...validPayload(), ...override };

    const response = await request(createApp())
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    await expect(prisma.event.count()).resolves.toBe(0);
  });

  it('creates exactly one event when two creates use the same code concurrently', async () => {
    const { token } = await createAdmin();
    const app = createApp();
    const payload = validPayload();

    const responses = await Promise.all([
      request(app).post('/api/events').set('Authorization', `Bearer ${token}`).send(payload),
      request(app).post('/api/events').set('Authorization', `Bearer ${token}`).send(payload),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    await expect(prisma.event.count({ where: { code: payload.code } })).resolves.toBe(1);
  });
});
