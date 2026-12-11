import type { Booking, BookingStatus, Event } from '@prisma/client';

export interface BookingEventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  isDeleted: boolean;
}

export interface BookingDto {
  id: string;
  eventId: string;
  tickets: number;
  unitPricePaise: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: BookingEventSummary;
}

export type BookingWithEvent = Booking & { event: Event };

export function toBookingDto(booking: BookingWithEvent): BookingDto {
  if (booking.totalPricePaise > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error('Booking total exceeds the safe integer range');
  }
  return {
    id: booking.id,
    eventId: booking.eventId,
    tickets: booking.tickets,
    unitPricePaise: booking.unitPricePaise,
    totalPricePaise: Number(booking.totalPricePaise),
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
    event: {
      id: booking.event.id,
      code: booking.event.code,
      name: booking.event.name,
      venue: booking.event.venue,
      category: booking.event.category,
      startsAt: booking.event.startsAt.toISOString(),
      isDeleted: booking.event.deletedAt !== null,
    },
  };
}
