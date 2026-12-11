import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { createAdmin, createOrdinaryUser } from '../helpers/auth.js';
import { resetDatabase } from '../helpers/db.js';

describe('hostile input', () => {
  beforeEach(resetDatabase);

  it('treats SQL injection attempts as data and keeps tables intact', async () => {
    const { token } = await createOrdinaryUser();
    const { token: adminToken } = await createAdmin();

    const injectedCode = await request(createApp())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: "'; DROP TABLE users; --",
        name: 'Injection',
        venue: 'Somewhere',
        category: 'concert',
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        pricePaise: 100,
        seatsAvailable: 1,
      });
    expect(injectedCode.status).toBe(400);

    const injectedSearch = await request(createApp())
      .get(`/api/events/search?name=${encodeURIComponent("' OR 1=1 --")}`)
      .set('Authorization', `Bearer ${token}`);
    expect(injectedSearch.status).toBe(200);
    expect(injectedSearch.body.data).toEqual([]);

    await expect(prisma.user.count()).resolves.toBe(2);
  });

  it('stores HTML as plain text without altering it', async () => {
    const { token } = await createAdmin();
    const name = '<script>alert("xss")</script>';

    const created = await request(createApp())
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: 'XSS-1',
        name,
        venue: 'Somewhere',
        category: 'concert',
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        pricePaise: 100,
        seatsAvailable: 1,
      });

    expect(created.status).toBe(201);
    expect(created.body.data.name).toBe(name);
  });
});
