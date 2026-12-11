import express from 'express';

import { authRouter } from './auth/routes.js';
import { errorHandler, notFoundHandler } from './shared/http/error-handler.js';
import { requestId } from './shared/http/request-id.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.use(requestId);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_request, response) => {
    response.json({ data: { status: 'ok' } });
  });

  app.use('/api/auth', authRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
