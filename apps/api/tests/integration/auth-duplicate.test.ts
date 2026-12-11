import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { resetDatabase } from '../helpers/db.js';

describe('POST /api/auth/register duplicate handling', () => {
  beforeEach(resetDatabase);

  it('rejects a duplicate email regardless of case and surrounding whitespace', async () => {
    const app = createApp();
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'ada@example.com', password: 'correct horse battery' })
      .expect(201);

    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: '  ADA@Example.com ', password: 'another password' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
    await expect(prisma.user.count()).resolves.toBe(1);
  });

  it('creates exactly one account when two identical registrations race', async () => {
    const app = createApp();
    const payload = { email: 'race@example.com', password: 'correct horse battery' };

    const responses = await Promise.all([
      request(app).post('/api/auth/register').send(payload),
      request(app).post('/api/auth/register').send(payload),
    ]);

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409]);
    await expect(prisma.user.count({ where: { email: 'race@example.com' } })).resolves.toBe(1);
  });
});
