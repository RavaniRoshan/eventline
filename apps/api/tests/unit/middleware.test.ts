import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { requireRole } from '../../src/auth/middleware.js';
import { verifyToken } from '../../src/auth/tokens.js';
import { getEnv } from '../../src/config/env.js';
import { isUniqueConstraintError } from '../../src/shared/db-errors.js';
import { DomainError } from '../../src/shared/errors.js';
import { requestId } from '../../src/shared/http/request-id.js';

describe('requireRole', () => {
  it('rejects a request with no authenticated user', () => {
    const next = vi.fn();
    requireRole('ADMIN')({} as Request, {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.any(DomainError));
    expect((next.mock.calls[0]![0] as DomainError).status).toBe(401);
  });

  it('rejects a user with the wrong role', () => {
    const next = vi.fn();
    const request = { user: { id: 'u1', email: 'a@b.co', role: 'USER' } } as Request;
    requireRole('ADMIN')(request, {} as Response, next);

    expect((next.mock.calls[0]![0] as DomainError).status).toBe(403);
  });

  it('passes a user with the required role', () => {
    const next = vi.fn();
    const request = { user: { id: 'u1', email: 'a@b.co', role: 'ADMIN' } } as Request;
    requireRole('ADMIN')(request, {} as Response, next);

    expect(next).toHaveBeenCalledWith();
  });
});

describe('verifyToken', () => {
  it('rejects a correctly signed token that has no subject', () => {
    const env = getEnv();
    const token = jwt.sign({}, env.JWT_SECRET, {
      algorithm: 'HS256',
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    expect(() => verifyToken(token)).toThrow(DomainError);
  });
});

describe('isUniqueConstraintError', () => {
  it('ignores non-Prisma errors', () => {
    expect(isUniqueConstraintError(new Error('boom'))).toBe(false);
  });

  it('matches a P2002 without a requested field', () => {
    const error = new Prisma.PrismaClientKnownRequestError('duplicate', {
      code: 'P2002',
      clientVersion: '6.19.3',
    });
    expect(isUniqueConstraintError(error)).toBe(true);
    expect(isUniqueConstraintError(error, 'email')).toBe(false);
  });
});

describe('requestId middleware', () => {
  function run(incoming: string | undefined) {
    const next = vi.fn();
    const request = { header: () => incoming } as unknown as Request;
    const response = { locals: {}, setHeader: vi.fn() } as unknown as Response;
    requestId(request, response, next as NextFunction);
    return response.locals.requestId as string;
  }

  it('reuses a well-formed incoming request id', () => {
    expect(run('client-request-1')).toBe('client-request-1');
  });

  it('replaces an unsafe incoming request id', () => {
    expect(run('<script>')).toMatch(/^[0-9a-f-]{36}$/);
    expect(run(undefined)).toMatch(/^[0-9a-f-]{36}$/);
  });
});
