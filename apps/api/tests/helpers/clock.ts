import type { Clock } from '../../src/shared/clock.js';

export function fixedClock(instant: Date | string): Clock {
  const fixed = typeof instant === 'string' ? new Date(instant) : instant;
  return { now: () => new Date(fixed.getTime()) };
}

export function mutableClock(initial: Date | string): {
  clock: Clock;
  setNow: (instant: Date | string) => void;
} {
  let current = typeof initial === 'string' ? new Date(initial) : initial;
  return {
    clock: { now: () => new Date(current.getTime()) },
    setNow: (instant) => {
      current = typeof instant === 'string' ? new Date(instant) : instant;
    },
  };
}
