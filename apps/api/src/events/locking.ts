import type { Event, Prisma } from '@prisma/client';

export type TransactionClient = Prisma.TransactionClient;

/**
 * Serializes every mutation of one event on the event row. Callers must
 * always acquire this lock first and re-read state after it is held.
 */
export async function lockEventRow(
  transaction: TransactionClient,
  id: string,
): Promise<Event | null> {
  const rows = await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM "events" WHERE id = ${id}::uuid FOR UPDATE
  `;
  if (rows.length === 0) return null;
  return transaction.event.findUnique({ where: { id } });
}
