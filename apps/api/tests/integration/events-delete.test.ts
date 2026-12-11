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

describe('DELETE /api/events/:id', () => {
  beforeEach(resetDatabase);

  it('logically deletes an event and closes it to listing, search and updates', async () => {
    const { token } = await createAdmin();
    const { token: userToken } = await createOrdinaryUser();
    const event = await createEventRow({ code: 'DELETE-1', startsAt: at(24) });
    const authorization = { Authorization: `Bearer ${token}` };

    const deleted = await request(app()).delete(`/api/events/${event.id}`).set(authorization);
    expect(deleted.status).toBe(204);

    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored).not.toBeNull();
    expect(stored!.deletedAt).not.toBeNull();

    const listed = await request(app())
      .get('/api/events')
      .set({ Authorization: `Bearer ${userToken}` });
    const searched = await request(app())
      .get('/api/events/search?category=concert')
      .set({ Authorization: `Bearer ${userToken}` });
    expect(listed.body.data).toEqual([]);
    expect(searched.body.data).toEqual([]);

    const update = await request(app())
      .put(`/api/events/${event.id}`)
      .set(authorization)
      .send({
        code: 'DELETE-2',
        name: 'Nope',
        venue: 'Nope',
        category: 'concert',
        startsAt: at(48).toISOString(),
        pricePaise: 100,
      });
    expect(update.status).toBe(404);

    const secondDelete = await request(app())
      .delete(`/api/events/${event.id}`)
      .set(authorization);
    expect(secondDelete.status).toBe(404);
  });

  it('enforces authentication and the admin role', async () => {
    const event = await createEventRow({ startsAt: at(24) });
    const { token } = await createOrdinaryUser();

    const anonymous = await request(app()).delete(`/api/events/${event.id}`);
    const ordinary = await request(app())
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(anonymous.status).toBe(401);
    expect(ordinary.status).toBe(403);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.deletedAt).toBeNull();
  });

  it('returns 404 for an unknown event and 400 for a malformed id', async () => {
    const { token } = await createAdmin();
    const authorization = { Authorization: `Bearer ${token}` };

    const unknown = await request(app())
      .delete('/api/events/11111111-1111-4111-8111-111111111111')
      .set(authorization);
    const malformed = await request(app()).delete('/api/events/nope').set(authorization);

    expect(unknown.status).toBe(404);
    expect(malformed.status).toBe(400);
  });
});
