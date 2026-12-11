const groupedRupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function formatPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Paise must be a safe integer');
  }
  const sign = paise < 0 ? '-' : '';
  const absolute = Math.abs(paise);
  const rupees = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${sign}₹${groupedRupees.format(rupees)}.${fraction}`;
}

export function parseRupeesToPaise(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, '');
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;

  const paise =
    Number(match[1] ?? '0') * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(paise) ? paise : null;
}

export function paiseToRupeeInput(paise: number): string {
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Paise must be a safe integer');
  }
  return `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`;
}
