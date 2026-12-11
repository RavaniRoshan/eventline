import { apiRequest } from '../../lib/api.js';
import type { EventDto } from '../../lib/types.js';

export interface EventPayload {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  pricePaise: number;
}

export function createEvent(
  input: EventPayload & { seatsAvailable: number },
  token: string | null,
): Promise<EventDto> {
  return apiRequest<EventDto>('/events', { method: 'POST', body: input, token });
}

export function updateEvent(
  id: string,
  input: EventPayload,
  token: string | null,
): Promise<EventDto> {
  return apiRequest<EventDto>(`/events/${id}`, { method: 'PUT', body: input, token });
}

export function deleteEvent(id: string, token: string | null): Promise<void> {
  return apiRequest<void>(`/events/${id}`, { method: 'DELETE', token });
}

export function addSeats(
  id: string,
  seats: number,
  token: string | null,
): Promise<EventDto> {
  return apiRequest<EventDto>(`/events/${id}/add-seats`, {
    method: 'POST',
    body: { seats },
    token,
  });
}
