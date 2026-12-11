import { describe, expect, it } from 'vitest';

import { formatRelativeStart } from '../../src/lib/datetime.js';

const NOW = new Date('2027-05-01T12:00:00.000Z');

describe('formatRelativeStart', () => {
  it.each([
    ['2027-05-01T11:59:00.000Z', 'Started'],
    ['2027-05-01T12:00:00.000Z', 'Started'],
    ['2027-05-01T12:05:00.000Z', 'Starts in 5 min'],
    ['2027-05-01T15:00:00.000Z', 'Starts in 3 h'],
    ['2027-05-03T12:00:00.000Z', 'Starts in 2 d'],
    ['2027-05-08T12:00:00.000Z', 'Starts in 1 w'],
    ['2027-07-01T12:00:00.000Z', 'Starts in 2 mo'],
  ])('describes %s as %s', (startsAt, expected) => {
    expect(formatRelativeStart(startsAt, NOW)).toBe(expected);
  });
});
