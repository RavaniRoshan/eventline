import type { Clock } from '../../src/shared/clock.js';

export function fixedClock(instant: Date | string): Clock {
  const fixed = typeof instant === 'string' ? new Date(instant) : instant;
  return { now: () => new Date(fixed.getTime()) };
}
