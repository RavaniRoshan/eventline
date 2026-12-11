import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { config as loadEnv } from 'dotenv';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

export default async function globalSetup() {
  loadEnv({ path: join(repoRoot, '.env'), quiet: true });
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  if (!testDatabaseUrl || !new URL(testDatabaseUrl).pathname.endsWith('_test')) {
    throw new Error('E2E requires TEST_DATABASE_URL pointing at a database ending in _test');
  }
  process.env.DATABASE_URL = testDatabaseUrl;

  execFileSync(join(repoRoot, 'node_modules', '.bin', 'prisma'), ['migrate', 'deploy'], {
    cwd: join(repoRoot, 'apps', 'api'),
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
    stdio: 'inherit',
  });

  const { PrismaClient } = await import('@prisma/client');
  const { hash } = await import('bcryptjs');
  const { E2E_ADMIN, E2E_EVENTS } = await import('./fixtures.js');
  const prisma = new PrismaClient();

  try {
    await prisma.$executeRawUnsafe(`
      DO $$
      DECLARE table_record record;
      BEGIN
        FOR table_record IN
          SELECT tablename FROM pg_tables
          WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
        LOOP
          EXECUTE 'TRUNCATE TABLE ' || quote_ident(table_record.tablename) || ' RESTART IDENTITY CASCADE';
        END LOOP;
      END $$;
    `);

    await prisma.user.create({
      data: {
        email: E2E_ADMIN.email,
        passwordHash: await hash(E2E_ADMIN.password, 10),
        role: 'ADMIN',
      },
    });

    const now = Date.now();
    await prisma.event.createMany({
      data: E2E_EVENTS.map((event) => ({
        code: event.code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: new Date(now + event.daysFromNow * 86_400_000),
        pricePaise: event.pricePaise,
        capacity: event.capacity,
        seatsAvailable: event.seatsAvailable,
      })),
    });
  } finally {
    await prisma.$disconnect();
  }
}
