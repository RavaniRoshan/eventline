import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { parseBody } from '../shared/validation.js';
import { loginSchema, registerSchema } from './schemas.js';
import { loginUser, registerUser } from './service.js';

export interface AuthRateLimitOptions {
  windowMs: number;
  limit: number;
}

export function authRouter(options: { rateLimit?: AuthRateLimitOptions } = {}): Router {
  const router = Router();

  router.use(
    rateLimit({
      windowMs: options.rateLimit?.windowMs ?? 15 * 60 * 1000,
      limit: options.rateLimit?.limit ?? 50,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_request, response) => {
        response.status(429).json({
          error: {
            code: 'TOO_MANY_REQUESTS',
            message: 'Too many authentication attempts. Try again later.',
          },
          requestId: response.locals.requestId,
        });
      },
    }),
  );

  router.post('/register', async (request, response) => {
    const input = parseBody(registerSchema, request.body);
    const result = await registerUser(input);
    response.status(201).json({ data: result });
  });

  router.post('/login', async (request, response) => {
    const input = parseBody(loginSchema, request.body);
    const result = await loginUser(input);
    response.status(200).json({ data: result });
  });

  return router;
}
