import express from 'express';

import { authRouter } from './auth/routes.js';
import { bookingsRouter } from './bookings/routes.js';
import { eventsRouter } from './events/routes.js';
import { systemClock, type Clock } from './shared/clock.js';
import { errorHandler, notFoundHandler } from './shared/http/error-handler.js';
import { requestId } from './shared/http/request-id.js';

export interface AppOptions {
  clock?: Clock;
}

export function createApp(options: AppOptions = {}) {
  const clock = options.clock ?? systemClock;
  const app = express();
  app.disable('x-powered-by');

  app.use(requestId);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_request, response) => {
    response.json({ data: { status: 'ok' } });
  });

  app.use('/api/auth', authRouter());
  app.use('/api/events', eventsRouter({ clock }));
  app.use('/api', bookingsRouter({ clock }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
