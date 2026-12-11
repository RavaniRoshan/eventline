import type { Role } from '@prisma/client';

import { prisma } from '../db/prisma.js';
import { isUniqueConstraintError } from '../shared/db-errors.js';
import { DomainError } from '../shared/errors.js';
import { hashPassword, verifyPassword } from './password.js';
import { signToken } from './tokens.js';

// A valid bcrypt hash used only to equalize work for unknown accounts.
const DUMMY_HASH = '$2b$12$9my8UAWTj2ryhhd.bkJlB.bdKQeeMhBEUF6x9hNKwo1jTgBEiKDq.';

export interface PublicUser {
  id: string;
  email: string;
  role: Role;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export async function registerUser(input: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);
  try {
    const user = await prisma.user.create({
      data: { email: input.email, passwordHash },
      select: { id: true, email: true, role: true },
    });
    return { token: signToken(user.id), user };
  } catch (error) {
    if (isUniqueConstraintError(error, 'email')) {
      throw new DomainError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    throw error;
  }
}

export async function loginUser(input: { email: string; password: string }): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const valid = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) {
    throw new DomainError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  return {
    token: signToken(user.id),
    user: { id: user.id, email: user.email, role: user.role },
  };
}
