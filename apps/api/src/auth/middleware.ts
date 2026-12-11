import type { Request, RequestHandler } from 'express';
import type { Role } from '@prisma/client';

import { prisma } from '../db/prisma.js';
import { DomainError } from '../shared/errors.js';
import { verifyToken } from './tokens.js';

export const authenticate: RequestHandler = async (request, _response, next) => {
  try {
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new DomainError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    const payload = verifyToken(header.slice('Bearer '.length).trim());
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true },
    });
    if (!user) {
      throw new DomainError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    request.user = user;
    next();
  } catch (error) {
    if (error instanceof DomainError) {
      next(error);
      return;
    }
    next(new DomainError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
};

export function currentUser(request: Request) {
  if (!request.user) {
    throw new DomainError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return request.user;
}

export function requireRole(role: Role): RequestHandler {  return (request, _response, next) => {
    if (!request.user) {
      next(new DomainError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (request.user.role !== role) {
      next(
        new DomainError(403, 'FORBIDDEN', 'You do not have permission to perform this action'),
      );
      return;
    }
    next();
  };
}
