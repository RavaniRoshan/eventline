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

async function lockBookingRow(
  transaction: Prisma.TransactionClient,
  id: string,
): Promise<boolean> {
  const rows = await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM "bookings" WHERE id = ${id}::uuid FOR UPDATE
  `;
  return rows.length > 0;
}

export async function cancelBooking(
  bookingId: string,
  userId: string,
  clock: Clock,
): Promise<BookingDto> {
  return prisma.$transaction(
    async (transaction) => {
      // Minimal pointer read only to establish the lock order; ownership and
      // status are re-checked after both rows are locked.
      const pointer = await transaction.booking.findUnique({
        where: { id: bookingId },
        select: { eventId: true, userId: true },
      });
      if (!pointer || pointer.userId !== userId) {
        throw new DomainError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      }

      const event = await lockEventRow(transaction, pointer.eventId);
      if (!event) throw new DomainError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      if (!(await lockBookingRow(transaction, bookingId))) {
        throw new DomainError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      }

      const booking = await transaction.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });
      if (!booking || booking.userId !== userId) {
        throw new DomainError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      }
      if (booking.status === 'CANCELLED') {
        throw new DomainError(
          409,
          'BOOKING_ALREADY_CANCELLED',
          'This booking has already been cancelled',
        );
      }

      const now = clock.now();
      if (event.startsAt.getTime() <= now.getTime()) {
        throw new DomainError(409, 'EVENT_STARTED', 'This event has already started');
      }

      const updated = await transaction.booking.update({
        where: { id: bookingId },
        data: { status: 'CANCELLED', cancelledAt: now },
        include: { event: true },
      });
      await transaction.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });

      return toBookingDto(updated);
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: 15_000,
      maxWait: 15_000,
    },
  );
}
