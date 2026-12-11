import { prisma } from '../../src/db/prisma.js';

/**
 * Proves a request has reached a PostgreSQL row lock and is waiting,
 * instead of relying on an arbitrary sleep.
 */
export async function waitForLockWaiter(timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const rows = await prisma.$queryRaw<Array<{ one: number }>>`
      SELECT 1 AS one
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND wait_event_type = 'Lock'
        AND query LIKE '%FOR UPDATE%'
      LIMIT 1
    `;
    if (rows.length > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('The request never reached the row lock');
}
