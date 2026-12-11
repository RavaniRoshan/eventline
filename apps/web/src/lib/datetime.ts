const displayDateTime = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatEventDateTime(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (!timeZone) return displayDateTime.format(date);
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(date);
}

export function fromDateTimeLocalValue(value: string): string {
  return new Date(value).toISOString();
}

export function toDateTimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  ].join('T');
}

function parseDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`Expected a YYYY-MM-DD date, received "${value}"`);
  const [year = 1970, month = 1, day = 1] = match.slice(1).map(Number);
  return new Date(year, month - 1, day);
}

export function localDayStartIso(date: string): string {
  return parseDateOnly(date).toISOString();
}

export function localDayEndIso(date: string): string {
  const start = parseDateOnly(date);
  return new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
    23,
    59,
    59,
    999,
  ).toISOString();
}

export function isStarted(startsAt: string, now: Date = new Date()): boolean {
  return new Date(startsAt).getTime() <= now.getTime();
}
