import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { compare } from 'bcryptjs';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { resetDatabase } from '../helpers/db.js';

describe('POST /api/auth/register', () => {
  beforeEach(resetDatabase);

  it('registers a normalized user with a hashed password and returns a token', async () => {
    const response = await request(createApp())
      .post('/api/auth/register')
      .send({ email: '  Ada@Example.COM ', password: 'correct horse battery' });

    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({
      email: 'ada@example.com',
      role: 'USER',
    });
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
    expect(response.body.data.token).toEqual(expect.any(String));

    const stored = await prisma.user.findUnique({ where: { email: 'ada@example.com' } });
    expect(stored).not.toBeNull();
    expect(stored!.passwordHash).not.toBe('correct horse battery');
    expect(await compare('correct horse battery', stored!.passwordHash)).toBe(true);
  });
});
