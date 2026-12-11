import '../src/config/load-env.js';

import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

const DAY = 86_400_000;
const now = Date.now();

const events = [
  {
    code: 'SEED-INDIE-1',
    name: 'Monsoon Sessions: Indie Night',
    venue: 'The Humming Tree, Bengaluru',
    category: 'concert',
    startsAt: new Date(now + 3 * DAY),
    pricePaise: 79_900,
    capacity: 120,
    seatsAvailable: 120,
  },
  {
    code: 'SEED-REACT-1',
    name: 'React Summit Hyderabad',
    venue: 'HICC, Hyderabad',
    category: 'conference',
    startsAt: new Date(now + 6 * DAY),
    pricePaise: 249_900,
    capacity: 300,
    seatsAvailable: 286,
  },
  {
    code: 'SEED-RANJI-1',
    name: 'Ranji Trophy: Hyderabad vs Karnataka',
    venue: 'Rajiv Gandhi Stadium, Hyderabad',
    category: 'sports',
    startsAt: new Date(now + 9 * DAY),
    pricePaise: 49_900,
    capacity: 5_000,
    seatsAvailable: 4_210,
  },
  {
    code: 'SEED-HAMLET-1',
    name: 'Hamlet, Retold',
    venue: 'Ravindra Bharathi, Hyderabad',
    category: 'theatre',
    startsAt: new Date(now + 12 * DAY),
    pricePaise: 59_900,
    capacity: 200,
    seatsAvailable: 200,
  },
  {
    code: 'SEED-CRAFT-1',
    name: 'Craft & Systems Workshop',
    venue: 'T-Hub, Hyderabad',
    category: 'workshop',
    startsAt: new Date(now + 15 * DAY),
    pricePaise: 149_900,
    capacity: 40,
    seatsAvailable: 40,
  },
  {
    code: 'SEED-JAZZ-1',
    name: 'Late Night Jazz',
    venue: 'Blue Frog, Mumbai',
    category: 'concert',
    startsAt: new Date(now + 18 * DAY),
    pricePaise: 99_900,
    capacity: 150,
    seatsAvailable: 150,
  },
  {
    code: 'SEED-ARCH-1',
    name: 'Architecture Walk: Old City',
    venue: 'Charminar, Hyderabad',
    category: 'workshop',
    startsAt: new Date(now + 21 * DAY),
    pricePaise: 39_900,
    capacity: 25,
    seatsAvailable: 25,
  },
  {
    code: 'SEED-DEVFEST-1',
    name: 'DevFest Mega Meetup',
    venue: 'Prestige Tech Park, Bengaluru',
    category: 'conference',
    startsAt: new Date(now + 24 * DAY),
    pricePaise: 0,
    capacity: 500,
    seatsAvailable: 500,
  },
  {
    code: 'SEED-SCIENCE-1',
    name: 'Science of Sound',
    venue: 'Birla Science Centre, Hyderabad',
    category: 'workshop',
    startsAt: new Date(now + 27 * DAY),
    pricePaise: 29_900,
    capacity: 80,
    seatsAvailable: 80,
  },
  {
    code: 'SEED-SOLDOUT-1',
    name: 'Rooftop Poetry Circle',
    venue: 'Lamakaan, Hyderabad',
    category: 'theatre',
    startsAt: new Date(now + 30 * DAY),
    pricePaise: 19_900,
    capacity: 60,
    seatsAvailable: 0,
  },
  {
    code: 'SEED-PAST-1',
    name: 'Last Month’s Meetup',
    venue: 'WeWork, Hyderabad',
    category: 'conference',
    startsAt: new Date(now - 2 * DAY),
    pricePaise: 9_900,
    capacity: 50,
    seatsAvailable: 50,
  },
];

async function main() {
  const inserted = await prisma.event.createMany({ data: events, skipDuplicates: true });
  console.log(`Seed events: ${inserted.count} inserted, existing events left untouched.`);

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const passwordHash = await hash(adminPassword, 12);
    await prisma.user.upsert({
      where: { email: adminEmail.toLowerCase() },
      create: { email: adminEmail.toLowerCase(), passwordHash, role: 'ADMIN' },
      update: { role: 'ADMIN' },
    });
    console.log(`Seed admin ready: ${adminEmail.toLowerCase()}`);
  } else {
    console.log('ADMIN_EMAIL/ADMIN_PASSWORD not set; skipped admin provisioning.');
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
