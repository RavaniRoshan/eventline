import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';

import { getEnv } from '../config/env.js';
import { DomainError } from '../shared/errors.js';

export function signToken(userId: string): string {
  const env = getEnv();
  return jwt.sign({}, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): JwtPayload & { sub: string } {
  const env = getEnv();
  const payload = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });

  if (typeof payload === 'string' || typeof payload.sub !== 'string') {
    throw new DomainError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return payload as JwtPayload & { sub: string };
}
