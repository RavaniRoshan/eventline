import { Router } from 'express';

import { authenticate, currentUser } from '../auth/middleware.js';
import { eventIdParamSchema } from '../events/schemas.js';
import type { Clock } from '../shared/clock.js';
import { parseBody } from '../shared/validation.js';
import { bookTicketsSchema, bookingIdParamSchema } from './schemas.js';
import { bookTickets, cancelBooking, listMyBookings } from './service.js';

export function bookingsRouter({ clock }: { clock: Clock }): Router {
  const router = Router();

  router.post('/events/:id/book', authenticate, async (request, response) => {
    const { id } = parseBody(eventIdParamSchema, request.params);
    const { tickets } = parseBody(bookTicketsSchema, request.body);
    const booking = await bookTickets(id, currentUser(request).id, tickets, clock);
    response.status(201).json({ data: booking });
  });

  router.get('/bookings/me', authenticate, async (request, response) => {
    const bookings = await listMyBookings(currentUser(request).id);
    response.status(200).json({ data: bookings });
  });

  router.post('/bookings/:id/cancel', authenticate, async (request, response) => {
    const { id } = parseBody(bookingIdParamSchema, request.params);
    const booking = await cancelBooking(id, currentUser(request).id, clock);
    response.status(200).json({ data: booking });
  });

  return router;
}
