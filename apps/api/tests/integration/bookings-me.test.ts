import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { createAdmin, createOrdinaryUser } from '../helpers/auth.js';
import { mutableClock } from '../helpers/clock.js';
import { resetDatabase } from '../helpers/db.js';
import { createEventRow } from '../helpers/events.js';

const NOW = new Date('2027-05-01T12:00:00.000Z');
const at = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('GET /api/bookings/me', () => {
  beforeEach(resetDatabase);

  it('returns only the authenticated user’s bookings, newest first, with event summaries', async () => {
    const { clock, setNow } = mutableClock(NOW);
    const app = createApp({ clock });
    const firstEvent = await createEventRow({
      code: 'MINE-1',
      startsAt: at(24),
      pricePaise: 10_000,
      capacity: 5,
      seatsAvailable: 5,
    });
    const secondEvent = await createEventRow({
      code: 'MINE-2',
      startsAt: at(48),
      pricePaise: 20_000,
      capacity: 5,
      seatsAvailable: 5,
    });
    const owner = await createOrdinaryUser('owner@example.com');
    const other = await createOrdinaryUser('other@example.com');

    const first = await request(app)
      .post(`/api/events/${firstEvent.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 2 })
      .expect(201);
    setNow(at(1));
    const second = await request(app)
      .post(`/api/events/${secondEvent.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 1 })
      .expect(201);
    await request(app)
      .post(`/api/events/${firstEvent.id}/book`)
      .set(auth(other.token))
      .send({ tickets: 1 })
      .expect(201);

    const response = await request(app).get('/api/bookings/me').set(auth(owner.token));

    expect(response.status).toBe(200);
    expect(response.body.data.map((booking: { id: string }) => booking.id)).toEqual([
      second.body.data.id,
      first.body.data.id,
    ]);
    expect(response.body.data[0]).toMatchObject({
      tickets: 1,
      unitPricePaise: 20_000,
      totalPricePaise: 20_000,
      status: 'CONFIRMED',
      cancelledAt: null,
      event: { id: secondEvent.id, code: 'MINE-2', isDeleted: false },
    });
  });

  it('keeps deleted events visible in history with an isDeleted flag', async () => {
    const app = createApp({ clock: mutableClock(NOW).clock });
    const event = await createEventRow({ startsAt: at(24), capacity: 5, seatsAvailable: 5 });
    const owner = await createOrdinaryUser('owner@example.com');
    const admin = await createAdmin();

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth(owner.token))
      .send({ tickets: 1 })
      .expect(201);
    await request(app)
      .delete(`/api/events/${event.id}`)
      .set(auth(admin.token))
      .expect(204);

    const response = await request(app).get('/api/bookings/me').set(auth(owner.token));

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].event).toMatchObject({ id: event.id, isDeleted: true });
  });

  it('returns an empty list when the user has no bookings', async () => {
    const { token } = await createOrdinaryUser();

    const response = await request(createApp()).get('/api/bookings/me').set(auth(token));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  it('requires authentication', async () => {
    const response = await request(createApp()).get('/api/bookings/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});
