import { Prisma } from '@prisma/client';

import { prisma } from '../db/prisma.js';
import { lockEventRow } from '../events/locking.js';
import type { Clock } from '../shared/clock.js';
import { DomainError } from '../shared/errors.js';
import { toBookingDto, type BookingDto } from './dto.js';

export async function bookTickets(
  eventId: string,
  userId: string,
  tickets: number,
  clock: Clock,
): Promise<BookingDto> {
  return prisma.$transaction(
    async (transaction) => {
      const event = await lockEventRow(transaction, eventId);
      if (!event || event.deletedAt) {
        throw new DomainError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      // Eligibility and availability are decided while the event row is locked.
      const now = clock.now();
      if (event.startsAt.getTime() <= now.getTime()) {
        throw new DomainError(409, 'EVENT_STARTED', 'This event has already started');
      }
      if (tickets > event.seatsAvailable) {
        throw new DomainError(409, 'INSUFFICIENT_SEATS', 'Not enough seats available', [
          { field: 'tickets', message: `Only ${event.seatsAvailable} seats remain` },
        ]);
      }

      const totalPaise = event.pricePaise * tickets;
      if (!Number.isSafeInteger(totalPaise)) {
        throw new DomainError(400, 'VALIDATION_ERROR', 'Booking total is out of range');
      }

      await transaction.event.update({
        where: { id: eventId },
        data: { seatsAvailable: { decrement: tickets } },
      });

      const booking = await transaction.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          unitPricePaise: event.pricePaise,
          totalPricePaise: BigInt(totalPaise),
          bookedAt: now,
          status: 'CONFIRMED',
        },
        include: { event: true },
      });

      return toBookingDto(booking);
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: 15_000,
      maxWait: 15_000,
    },
  );
}

export async function listMyBookings(userId: string): Promise<BookingDto[]> {
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
  });
  return bookings.map(toBookingDto);
}
