import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';

import { createApp } from '../../src/app.js';
import { getEnv } from '../../src/config/env.js';
import { resetDatabase } from '../helpers/db.js';

describe('POST /api/auth/login', () => {
  beforeEach(resetDatabase);

  it('returns a token and the public user for valid credentials', async () => {
    const app = createApp();
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'ada@example.com', password: 'correct horse battery' })
      .expect(201);

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: ' ADA@example.com', password: 'correct horse battery' });

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({ email: 'ada@example.com', role: 'USER' });
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
    const payload = jwt.verify(response.body.data.token, getEnv().JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: getEnv().JWT_ISSUER,
      audience: getEnv().JWT_AUDIENCE,
    });
    expect(typeof payload === 'string' ? null : payload.sub).toBe(response.body.data.user.id);
  });

  it('returns the same generic 401 for a wrong password and an unknown account', async () => {
    const app = createApp();
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'ada@example.com', password: 'correct horse battery' })
      .expect(201);

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'wrong password' });
    const unknownAccount = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong password' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownAccount.status).toBe(401);
    expect(wrongPassword.body.error).toEqual(unknownAccount.body.error);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});
