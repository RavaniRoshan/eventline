import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { createAdmin } from '../helpers/auth.js';
import { resetDatabase } from '../helpers/db.js';

describe('POST /api/events', () => {
  beforeEach(resetDatabase);

  it('lets an admin create an upcoming event with normalized fields and initialized capacity', async () => {
    const { token } = await createAdmin();
    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const response = await request(createApp())
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: '  aw-2026 ',
        name: '  AWS Summit  ',
        venue: ' HICC, Hyderabad ',
        category: ' Conference ',
        startsAt,
        pricePaise: 250000,
        seatsAvailable: 100,
      });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      code: 'AWS-2026',
      name: 'AWS Summit',
      venue: 'HICC, Hyderabad',
      category: 'conference',
      startsAt,
      pricePaise: 250000,
      capacity: 100,
      seatsAvailable: 100,
    });
    expect(response.body.data.id).toEqual(expect.any(String));

    const stored = await prisma.event.findUnique({ where: { code: 'AWS-2026' } });
    expect(stored).not.toBeNull();
    expect(stored!.capacity).toBe(100);
    expect(stored!.seatsAvailable).toBe(100);
  });
});
