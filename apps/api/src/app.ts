import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import { authRouter, type AuthRateLimitOptions } from './auth/routes.js';
import { bookingsRouter } from './bookings/routes.js';
import { getEnv } from './config/env.js';
import { prisma } from './db/prisma.js';
import { eventsRouter } from './events/routes.js';
import { systemClock, type Clock } from './shared/clock.js';
import { errorHandler, notFoundHandler } from './shared/http/error-handler.js';
import { requestId } from './shared/http/request-id.js';

export interface AppOptions {
  clock?: Clock;
  healthCheck?: () => Promise<void>;
  authRateLimit?: AuthRateLimitOptions;
}

export function createApp(options: AppOptions = {}) {
  const clock = options.clock ?? systemClock;
  const healthCheck =
    options.healthCheck ??
    (async () => {
      await prisma.$queryRaw`SELECT 1`;
    });
  const allowedOrigin = getEnv().CORS_ORIGIN;

  const app = express();
  app.disable('x-powered-by');

  app.use(requestId);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        callback(null, !origin || origin === allowedOrigin);
      },
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', async (_request, response) => {
    try {
      await healthCheck();
      response.json({ data: { status: 'ok' } });
    } catch {
      response.status(503).json({
        error: { code: 'SERVICE_UNAVAILABLE', message: 'Database is not reachable' },
        requestId: response.locals.requestId,
      });
    }
  });

  app.use('/api/auth', authRouter({ rateLimit: options.authRateLimit }));
  app.use('/api/events', eventsRouter({ clock }));
  app.use('/api', bookingsRouter({ clock }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
