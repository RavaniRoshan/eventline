import { formatEventDateTime, isStarted } from '../../lib/datetime.js';
import { formatPaise } from '../../lib/money.js';
import type { EventDto } from '../../lib/types.js';
import { Button } from '../../components/Button.js';

function EventMark({ category }: { category: string }) {
  const seed = [...category].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  const bars = Array.from({ length: 5 }, (_, index) => ((seed >> index) % 4) + 1);
  return (
    <div
      aria-hidden="true"
      className="flex h-14 items-end gap-1.5 rounded-md bg-accent-soft px-3 py-2.5"
    >
      {bars.map((height, index) => (
        <span
          key={index}
          className="w-3 rounded-sm bg-accent/70"
          style={{ height: `${height * 20}%` }}
        />
      ))}
    </div>
  );
}

export function EventCard({
  event,
  now,
  onBook,
}: {
  event: EventDto;
  now: Date;
  onBook: (event: EventDto) => void;
}) {
  const soldOut = event.seatsAvailable === 0;
  const started = isStarted(event.startsAt, now);
  const actionLabel = soldOut ? 'Sold out' : started ? 'Started' : 'Book';

  return (
    <article className="flex h-full flex-col gap-4 rounded-card border border-line bg-card p-5">
      <EventMark category={event.category} />
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-widest text-accent">
          {event.category}
        </span>
        <span className="font-mono text-xs text-muted">{event.code}</span>
      </div>
      <div>
        <h2 className="font-display text-xl font-semibold leading-snug">{event.name}</h2>
        <p className="mt-1 text-sm text-muted">{event.venue}</p>
      </div>
      <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted">Date</dt>
          <dd>{formatEventDateTime(event.startsAt)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted">Price</dt>
          <dd>{formatPaise(event.pricePaise)}</dd>
        </div>
        <div className="col-span-2">
          <dd className="text-muted">{soldOut ? 'Sold out' : `${event.seatsAvailable} seats available`}</dd>
        </div>
      </dl>
      <Button
        className="w-full"
        disabled={soldOut || started}
        onClick={() => onBook(event)}
      >
        {actionLabel}
      </Button>
    </article>
  );
}
