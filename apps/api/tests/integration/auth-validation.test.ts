import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { resetDatabase } from '../helpers/db.js';

describe('POST /api/auth/register validation', () => {
  beforeEach(resetDatabase);

  it.each([
    ['a malformed email', { email: 'not-an-email', password: 'longenough' }],
    ['a short password', { email: 'ada@example.com', password: 'short' }],
    ['a password over 72 UTF-8 bytes', { email: 'ada@example.com', password: 'é'.repeat(37) }],
    ['an unknown role field', { email: 'ada@example.com', password: 'longenough', role: 'ADMIN' }],
    ['a missing password', { email: 'ada@example.com' }],
    ['a non-string email', { email: 42, password: 'longenough' }],
  ])('rejects %s without creating an account', async (_label, payload) => {
    const response = await request(createApp()).post('/api/auth/register').send(payload);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.requestId).toEqual(expect.any(String));
    await expect(prisma.user.count()).resolves.toBe(0);
  });
});
