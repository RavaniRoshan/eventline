import type { Role } from '@prisma/client';

import { hashPassword } from '../../src/auth/password.js';
import { signToken } from '../../src/auth/tokens.js';
import { prisma } from '../../src/db/prisma.js';

const DEFAULT_PASSWORD = 'correct horse battery';

export async function createUser(
  options: { email?: string; role?: Role; password?: string } = {},
): Promise<{ user: { id: string; email: string; role: Role }; token: string; password: string }> {
  const password = options.password ?? DEFAULT_PASSWORD;
  const role = options.role ?? 'USER';
  const user = await prisma.user.create({
    data: {
      email: options.email ?? `${role.toLowerCase()}-${crypto.randomUUID()}@example.com`,
      role,
      passwordHash: await hashPassword(password),
    },
    select: { id: true, email: true, role: true },
  });
  return { user, token: signToken(user.id), password };
}

export function createAdmin(email = 'admin@example.com') {
  return createUser({ email, role: 'ADMIN' });
}

export function createOrdinaryUser(email = 'user@example.com') {
  return createUser({ email, role: 'USER' });
}
