import type { Event } from '@prisma/client';

export interface EventDto {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  pricePaise: number;
  capacity: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export function toEventDto(event: Event): EventDto {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    pricePaise: event.pricePaise,
    capacity: event.capacity,
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}
