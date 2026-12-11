import { Router } from 'express';

import { authenticate, currentUser } from '../auth/middleware.js';
import { eventIdParamSchema } from '../events/schemas.js';
import type { Clock } from '../shared/clock.js';
import { parseBody } from '../shared/validation.js';
import { bookTicketsSchema } from './schemas.js';
import { bookTickets } from './service.js';

export function bookingsRouter({ clock }: { clock: Clock }): Router {
  const router = Router();

  router.post('/events/:id/book', authenticate, async (request, response) => {
    const { id } = parseBody(eventIdParamSchema, request.params);
    const { tickets } = parseBody(bookTicketsSchema, request.body);
    const booking = await bookTickets(id, currentUser(request).id, tickets, clock);
    response.status(201).json({ data: booking });
  });

  return router;
}
