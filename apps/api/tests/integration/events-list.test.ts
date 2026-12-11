import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { createOrdinaryUser } from '../helpers/auth.js';
import { fixedClock } from '../helpers/clock.js';
import { resetDatabase } from '../helpers/db.js';
import { createEventRow } from '../helpers/events.js';

describe('GET /api/events', () => {
  beforeEach(resetDatabase);

  it('lists upcoming non-deleted events in stable order, including sold-out events', async () => {
    const now = new Date('2027-05-01T12:00:00.000Z');
    const { token } = await createOrdinaryUser();

    await createEventRow({ code: 'PAST-1', startsAt: new Date(now.getTime() - 60_000) });
    await createEventRow({ code: 'NOW-1', startsAt: now });
    const tiedA = await createEventRow({
      code: 'LATER-A',
      startsAt: new Date(now.getTime() + 2 * 3_600_000),
    });
    const tiedB = await createEventRow({
      code: 'LATER-B',
      startsAt: new Date(now.getTime() + 2 * 3_600_000),
    });
    await createEventRow({
      code: 'SOON-1',
      startsAt: new Date(now.getTime() + 3_600_000),
      capacity: 5,
      seatsAvailable: 0,
    });
    await createEventRow({
      code: 'GONE-1',
      startsAt: new Date(now.getTime() + 3 * 3_600_000),
      deletedAt: now,
    });

    const response = await request(createApp({ clock: fixedClock(now) }))
      .get('/api/events')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    const tied = [tiedA, tiedB]
      .sort((left, right) => left.id.localeCompare(right.id))
      .map((event) => event.code);
    expect(response.body.data.map((event: { code: string }) => event.code)).toEqual([
      'SOON-1',
      ...tied,
    ]);
    const soldOut = response.body.data.find(
      (event: { code: string }) => event.code === 'SOON-1',
    );
    expect(soldOut.seatsAvailable).toBe(0);
  });

  it('requires authentication', async () => {
    const response = await request(createApp()).get('/api/events');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});
