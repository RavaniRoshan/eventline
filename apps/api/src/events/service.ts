import type { Clock } from '../shared/clock.js';
import { isUniqueConstraintError } from '../shared/db-errors.js';
import { DomainError } from '../shared/errors.js';
import { prisma } from '../db/prisma.js';
import { toEventDto, type EventDto } from './dto.js';
import type { CreateEventInput, SearchEventsInput } from './schemas.js';

export function assertFutureStart(startsAt: Date, clock: Clock): void {
  if (startsAt.getTime() <= clock.now().getTime()) {
    throw new DomainError(400, 'VALIDATION_ERROR', 'Request validation failed', [
      { field: 'startsAt', message: 'startsAt must be in the future' },
    ]);
  }
}

export async function createEvent(input: CreateEventInput, clock: Clock): Promise<EventDto> {
  assertFutureStart(input.startsAt, clock);

  try {
    const event = await prisma.event.create({
      data: {
        code: input.code,
        name: input.name,
        venue: input.venue,
        category: input.category,
        startsAt: input.startsAt,
        pricePaise: input.pricePaise,
        capacity: input.seatsAvailable,
        seatsAvailable: input.seatsAvailable,
      },
    });
    return toEventDto(event);
  } catch (error) {
    if (isUniqueConstraintError(error, 'code')) {
      throw new DomainError(409, 'EVENT_CODE_TAKEN', 'An event with this code already exists');
    }
    throw error;
  }
}

export async function listUpcomingEvents(clock: Clock): Promise<EventDto[]> {
  const events = await prisma.event.findMany({
    where: { deletedAt: null, startsAt: { gt: clock.now() } },
    orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
  });
  return events.map(toEventDto);
}

export async function searchEvents(
  filters: SearchEventsInput,
  clock: Clock,
): Promise<EventDto[]> {
  const events = await prisma.event.findMany({
    where: {
      deletedAt: null,
      startsAt: {
        gt: clock.now(),
        ...(filters.from ? { gte: filters.from } : {}),
        ...(filters.to ? { lte: filters.to } : {}),
      },
      ...(filters.name ? { name: { contains: filters.name, mode: 'insensitive' } } : {}),
      ...(filters.venue ? { venue: { contains: filters.venue, mode: 'insensitive' } } : {}),
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.minPricePaise !== undefined || filters.maxPricePaise !== undefined
        ? {
            pricePaise: {
              ...(filters.minPricePaise !== undefined ? { gte: filters.minPricePaise } : {}),
              ...(filters.maxPricePaise !== undefined ? { lte: filters.maxPricePaise } : {}),
            },
          }
        : {}),
    },
    orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
  });
  return events.map(toEventDto);
}
