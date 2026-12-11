import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { createOrdinaryUser } from '../helpers/auth.js';
import { fixedClock } from '../helpers/clock.js';
import { resetDatabase } from '../helpers/db.js';
import { createEventRow } from '../helpers/events.js';

const NOW = new Date('2027-05-01T12:00:00.000Z');
const at = (days: number) => new Date(NOW.getTime() + days * 86_400_000);

async function seedCatalog(): Promise<void> {
  await createEventRow({
    code: 'REACT-1',
    name: 'React Summit',
    venue: 'HICC Hyderabad',
    category: 'conference',
    pricePaise: 100_000,
    startsAt: at(1),
  });
  await createEventRow({
    code: 'JAZZ-1',
    name: 'Jazz Night',
    venue: 'Blue Frog',
    category: 'concert',
    pricePaise: 50_000,
    startsAt: at(2),
  });
  await createEventRow({
    code: 'REACT-2',
    name: 'React Workshop',
    venue: 'T-Hub',
    category: 'workshop',
    pricePaise: 200_000,
    startsAt: at(3),
  });
  await createEventRow({
    code: 'PAST-1',
    name: 'React Past',
    venue: 'HICC Hyderabad',
    category: 'conference',
    pricePaise: 100_000,
    startsAt: at(-1),
  });
  await createEventRow({
    code: 'GONE-1',
    name: 'React Gone',
    venue: 'HICC Hyderabad',
    category: 'conference',
    pricePaise: 100_000,
    startsAt: at(1),
    deletedAt: NOW,
  });
}

function search(query: string, token?: string) {
  const requestBuilder = request(createApp({ clock: fixedClock(NOW) })).get(
    `/api/events/search?${query}`,
  );
  return token ? requestBuilder.set('Authorization', `Bearer ${token}`) : requestBuilder;
}

describe('GET /api/events/search', () => {
  beforeEach(resetDatabase);

  it.each([
    ['name is a case-insensitive substring', 'name=react', ['REACT-1', 'REACT-2']],
    ['venue is a case-insensitive substring', 'venue=hicc', ['REACT-1']],
    ['category is exact after normalization', 'category=Concert', ['JAZZ-1']],
    [
      'date bounds are inclusive',
      `from=${encodeURIComponent(at(1).toISOString())}&to=${encodeURIComponent(at(2).toISOString())}`,
      ['REACT-1', 'JAZZ-1'],
    ],
    [
      'price bounds are inclusive',
      'minPricePaise=50000&maxPricePaise=100000',
      ['REACT-1', 'JAZZ-1'],
    ],
    ['filters combine with AND', 'name=react&category=workshop', ['REACT-2']],
    ['no match returns an empty array', 'name=zzz', [] as string[]],
  ])('%s', async (_label, query, expectedCodes) => {
    await seedCatalog();
    const { token } = await createOrdinaryUser();

    const response = await search(query, token);

    expect(response.status).toBe(200);
    expect(response.body.data.map((event: { code: string }) => event.code)).toEqual(expectedCodes);
  });

  it.each([
    [
      'an inverted date range',
      `from=${encodeURIComponent(at(2).toISOString())}&to=${encodeURIComponent(at(1).toISOString())}`,
    ],
    ['an inverted price range', 'minPricePaise=200&maxPricePaise=100'],
    ['a malformed price', 'minPricePaise=abc'],
    ['a fractional price', 'minPricePaise=1.5'],
    ['a negative price', 'minPricePaise=-1'],
    ['a malformed date', 'from=not-a-date'],
    ['an unknown query field', 'foo=bar'],
    ['a repeated query field', 'name=a&name=b'],
  ])('rejects %s with 400', async (_label, query) => {
    const { token } = await createOrdinaryUser();

    const response = await search(query, token);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires authentication', async () => {
    const response = await search('name=react');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});
