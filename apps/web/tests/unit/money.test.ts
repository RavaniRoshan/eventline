import { describe, expect, it } from 'vitest';

import { formatPaise, paiseToRupeeInput, parseRupeesToPaise } from '../../src/lib/money.js';

describe('formatPaise', () => {
  it('formats paise as exact INR without floating-point math', () => {
    expect(formatPaise(0)).toBe('₹0.00');
    expect(formatPaise(1)).toBe('₹0.01');
    expect(formatPaise(25_000)).toBe('₹250.00');
    expect(formatPaise(123_456)).toBe('₹1,234.56');
    expect(formatPaise(2_500_000)).toBe('₹25,000.00');
  });
});

describe('parseRupeesToPaise', () => {
  it('parses rupee input exactly into integer paise', () => {
    expect(parseRupeesToPaise('250')).toBe(25_000);
    expect(parseRupeesToPaise('250.5')).toBe(25_050);
    expect(parseRupeesToPaise('0.01')).toBe(1);
    expect(parseRupeesToPaise(' 1,200.05 ')).toBe(120_005);
  });

  it.each(['', 'abc', '1.234', '-5', '1e3', '10.', '.5', '1.2.3'])(
    'rejects %s',
    (input) => {
      expect(parseRupeesToPaise(input)).toBeNull();
    },
  );

  it('renders paise back into an editable rupee string', () => {
    expect(paiseToRupeeInput(150_050)).toBe('1500.50');
    expect(paiseToRupeeInput(1)).toBe('0.01');
  });
});
