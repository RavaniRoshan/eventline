import { prisma } from '../../src/db/prisma.js';

let sequence = 0;

export interface EventOverrides {
  code?: string;
  name?: string;
  venue?: string;
  category?: string;
  startsAt?: Date;
  pricePaise?: number;
  capacity?: number;
  seatsAvailable?: number;
  deletedAt?: Date | null;
}

export async function createEventRow(overrides: EventOverrides = {}) {
  sequence += 1;
  const capacity = overrides.capacity ?? 10;
  return prisma.event.create({
    data: {
      code: overrides.code ?? `EVT-${String(sequence).padStart(4, '0')}`,
      name: overrides.name ?? `Event ${sequence}`,
      venue: overrides.venue ?? 'Hyderabad Convention Centre',
      category: overrides.category ?? 'concert',
      startsAt: overrides.startsAt ?? new Date(Date.now() + 60 * 60 * 1000),
      pricePaise: overrides.pricePaise ?? 25_000,
      capacity,
      seatsAvailable: overrides.seatsAvailable ?? capacity,
      deletedAt: overrides.deletedAt ?? null,
    },
  });
}
