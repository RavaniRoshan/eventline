import { describe, expect, it } from 'vitest';

import {
  formatEventDateTime,
  fromDateTimeLocalValue,
  isStarted,
  localDayEndIso,
  localDayStartIso,
  toDateTimeLocalValue,
} from '../../src/lib/datetime.js';

describe('formatEventDateTime', () => {
  it('renders an explicit timezone clearly', () => {
    const formatted = formatEventDateTime('2027-05-01T12:00:00.000Z', 'Asia/Kolkata');
    expect(formatted).toContain('1 May 2027');
    expect(formatted).toContain('5:30');
    expect(formatted).toContain('pm');
  });
});

describe('datetime-local conversion', () => {
  it('round-trips a local wall-clock value through ISO', () => {
    const local = '2027-05-01T18:30';
    const iso = fromDateTimeLocalValue(local);
    expect(iso).toBe(new Date(local).toISOString());
    expect(toDateTimeLocalValue(iso)).toBe(local);
  });
});

describe('local day bounds', () => {
  it('converts a calendar day to inclusive local start and end instants', () => {
    const start = localDayStartIso('2027-05-01');
    const end = localDayEndIso('2027-05-01');
    expect(new Date(start).getHours()).toBe(0);
    expect(new Date(end).getHours()).toBe(23);
    expect(new Date(end).getTime() - new Date(start).getTime()).toBe(86_399_999);
  });
});

describe('isStarted', () => {
  it('treats the exact start instant as started', () => {
    const start = new Date('2027-05-01T12:00:00.000Z');
    expect(isStarted(start.toISOString(), new Date(start.getTime() - 1))).toBe(false);
    expect(isStarted(start.toISOString(), start)).toBe(true);
    expect(isStarted(start.toISOString(), new Date(start.getTime() + 1))).toBe(true);
  });
});
