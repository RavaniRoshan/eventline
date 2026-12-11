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

function updatePayload(overrides: Record<string, unknown> = {}) {
  return {
    code: 'NEW-1',
    name: 'Updated Name',
    venue: 'Updated Venue',
    category: 'Theatre',
    startsAt: at(48).toISOString(),
    pricePaise: 2000,
    ...overrides,
  };
}

describe('PUT /api/events/:id', () => {
  beforeEach(resetDatabase);

  it('lets an admin update editable metadata without touching inventory', async () => {
    const { token } = await createAdmin();
    const event = await createEventRow({ code: 'OLD-1', startsAt: at(24), pricePaise: 1000 });
    const startsAt = at(48).toISOString();

    const response = await request(app())
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send(updatePayload({ startsAt }));

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: event.id,
      code: 'NEW-1',
      name: 'Updated Name',
      venue: 'Updated Venue',
      category: 'theatre',
      startsAt,
      pricePaise: 2000,
      capacity: event.capacity,
      seatsAvailable: event.seatsAvailable,
    });
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.code).toBe('NEW-1');
    expect(stored!.seatsAvailable).toBe(event.seatsAvailable);
  });

  it('rejects a duplicate code with 409 and leaves the original event unchanged', async () => {
    const { token } = await createAdmin();
    await createEventRow({ code: 'TAKEN-1', startsAt: at(24) });
    const event = await createEventRow({ code: 'MINE-1', startsAt: at(24) });

    const response = await request(app())
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send(updatePayload({ code: ' taken-1 ' }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_CODE_TAKEN');
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.code).toBe('MINE-1');
    expect(stored!.name).toBe(event.name);
  });

  it.each(['seatsAvailable', 'capacity'])(
    'rejects the %s inventory field with 400',
    async (field) => {
      const { token } = await createAdmin();
      const event = await createEventRow({ startsAt: at(24) });

      const response = await request(app())
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send(updatePayload({ [field]: 5 }));

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      const stored = await prisma.event.findUnique({ where: { id: event.id } });
      expect(stored!.capacity).toBe(event.capacity);
      expect(stored!.seatsAvailable).toBe(event.seatsAvailable);
    },
  );

  it('enforces authentication and the admin role', async () => {
    const event = await createEventRow({ startsAt: at(24) });
    const { token } = await createOrdinaryUser();

    const anonymous = await request(app()).put(`/api/events/${event.id}`).send(updatePayload());
    const ordinary = await request(app())
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send(updatePayload());

    expect(anonymous.status).toBe(401);
    expect(ordinary.status).toBe(403);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.code).toBe(event.code);
  });

  it('rejects updates to started events and new start times in the past', async () => {
    const { token } = await createAdmin();
    const started = await createEventRow({ code: 'STARTED-1', startsAt: NOW });
    const upcoming = await createEventRow({ code: 'UP-1', startsAt: at(24) });

    const startedResponse = await request(app())
      .put(`/api/events/${started.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send(updatePayload());
    const pastResponse = await request(app())
      .put(`/api/events/${upcoming.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send(updatePayload({ startsAt: at(-1).toISOString() }));

    expect(startedResponse.status).toBe(409);
    expect(startedResponse.body.error.code).toBe('EVENT_STARTED');
    expect(pastResponse.status).toBe(400);
    expect(pastResponse.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 for unknown or deleted events and 400 for a malformed id', async () => {
    const { token } = await createAdmin();
    const deleted = await createEventRow({ startsAt: at(24), deletedAt: NOW });
    const unknownId = '11111111-1111-4111-8111-111111111111';

    const unknown = await request(app())
      .put(`/api/events/${unknownId}`)
      .set('Authorization', `Bearer ${token}`)
      .send(updatePayload());
    const deletedResponse = await request(app())
      .put(`/api/events/${deleted.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send(updatePayload());
    const malformed = await request(app())
      .put('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${token}`)
      .send(updatePayload());

    expect(unknown.status).toBe(404);
    expect(deletedResponse.status).toBe(404);
    expect(malformed.status).toBe(400);
  });

  it('serializes concurrent updates to the same code so exactly one wins', async () => {
    const { token } = await createAdmin();
    const first = await createEventRow({ code: 'FIRST-1', startsAt: at(24) });
    const second = await createEventRow({ code: 'SECOND-1', startsAt: at(24) });

    const responses = await Promise.all([
      request(app())
        .put(`/api/events/${first.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send(updatePayload({ code: 'SHARED-1' })),
      request(app())
        .put(`/api/events/${second.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send(updatePayload({ code: 'SHARED-1' })),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    await expect(prisma.event.count({ where: { code: 'SHARED-1' } })).resolves.toBe(1);
    await expect(prisma.event.count()).resolves.toBe(2);
  });
});
