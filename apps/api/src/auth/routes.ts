import { Router } from 'express';

import { parseBody } from '../shared/validation.js';
import { loginSchema, registerSchema } from './schemas.js';
import { loginUser, registerUser } from './service.js';

export function authRouter(): Router {
  const router = Router();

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
