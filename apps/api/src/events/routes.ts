import { Router } from 'express';

import { authenticate, requireRole } from '../auth/middleware.js';
import type { Clock } from '../shared/clock.js';
import { parseBody } from '../shared/validation.js';
import {
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from './schemas.js';
import {
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from './service.js';

export function eventsRouter({ clock }: { clock: Clock }): Router {
  const router = Router();

  router.get('/', authenticate, async (_request, response) => {
    const events = await listUpcomingEvents(clock);
    response.status(200).json({ data: events });
  });

  router.get('/search', authenticate, async (request, response) => {
    const filters = parseBody(searchEventsQuerySchema, request.query);
    const events = await searchEvents(filters, clock);
    response.status(200).json({ data: events });
  });

  router.post('/', authenticate, requireRole('ADMIN'), async (request, response) => {
    const input = parseBody(createEventSchema, request.body);
    const event = await createEvent(input, clock);
    response.status(201).json({ data: event });
  });

  router.put('/:id', authenticate, requireRole('ADMIN'), async (request, response) => {
    const { id } = parseBody(eventIdParamSchema, request.params);
    const input = parseBody(updateEventSchema, request.body);
    const event = await updateEvent(id, input, clock);
    response.status(200).json({ data: event });
  });

  router.delete('/:id', authenticate, requireRole('ADMIN'), async (request, response) => {
    const { id } = parseBody(eventIdParamSchema, request.params);
    await deleteEvent(id, clock);
    response.status(204).end();
  });

  return router;
}
