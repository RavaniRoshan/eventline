import type { Clock } from '../shared/clock.js';
import { isUniqueConstraintError } from '../shared/db-errors.js';
import { DomainError } from '../shared/errors.js';
import { prisma } from '../db/prisma.js';
import { toEventDto, type EventDto } from './dto.js';
import type { CreateEventInput, SearchEventsInput, UpdateEventInput } from './schemas.js';
import { lockEventRow } from './locking.js';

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

export async function updateEvent(
  id: string,
  input: UpdateEventInput,
  clock: Clock,
): Promise<EventDto> {
  return prisma.$transaction(async (transaction) => {
    const locked = await lockEventRow(transaction, id);
    if (!locked || locked.deletedAt) {
      throw new DomainError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }
    if (locked.startsAt.getTime() <= clock.now().getTime()) {
      throw new DomainError(409, 'EVENT_STARTED', 'Started events cannot be modified');
    }
    assertFutureStart(input.startsAt, clock);

    try {
      const updated = await transaction.event.update({
        where: { id },
        data: {
          code: input.code,
          name: input.name,
          venue: input.venue,
          category: input.category,
          startsAt: input.startsAt,
          pricePaise: input.pricePaise,
        },
      });
      return toEventDto(updated);
    } catch (error) {
      if (isUniqueConstraintError(error, 'code')) {
        throw new DomainError(409, 'EVENT_CODE_TAKEN', 'An event with this code already exists');
      }
      throw error;
    }
  });
}

export async function deleteEvent(id: string, clock: Clock): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    const locked = await lockEventRow(transaction, id);
    if (!locked || locked.deletedAt) {
      throw new DomainError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }
    await transaction.event.update({
      where: { id },
      data: { deletedAt: clock.now() },
    });
  });
}

export async function addSeats(id: string, seats: number, clock: Clock): Promise<EventDto> {
  return prisma.$transaction(async (transaction) => {
    const locked = await lockEventRow(transaction, id);
    if (!locked || locked.deletedAt) {
      throw new DomainError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }
    if (locked.startsAt.getTime() <= clock.now().getTime()) {
      throw new DomainError(409, 'EVENT_STARTED', 'Started events cannot be modified');
    }
    if (locked.capacity + seats > 1_000_000) {
      throw new DomainError(400, 'VALIDATION_ERROR', 'Request validation failed', [
        { field: 'seats', message: 'Adding these seats would exceed the capacity limit' },
      ]);
    }

    const updated = await transaction.event.update({
      where: { id },
      data: {
        capacity: { increment: seats },
        seatsAvailable: { increment: seats },
      },
    });
    return toEventDto(updated);
  });
}
