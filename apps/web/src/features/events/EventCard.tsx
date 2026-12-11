import { Button } from '../../components/Button.js';
import { CalendarIcon, PinIcon } from '../../components/Icons.js';
import { formatEventDateTime, formatRelativeStart, isStarted } from '../../lib/datetime.js';
import { formatPaise } from '../../lib/money.js';
import type { EventDto } from '../../lib/types.js';
import { EventPoster } from './EventPoster.js';
import { SeatMeter } from './SeatMeter.js';

export function EventCard({
  event,
  now,
  onBook,
  index = 0,
}: {
  event: EventDto;
  now: Date;
  onBook: (event: EventDto) => void;
  index?: number;
}) {
  const soldOut = event.seatsAvailable === 0;
  const started = isStarted(event.startsAt, now);
  const actionLabel = soldOut ? 'Sold out' : started ? 'Started' : 'Book';

  return (
    <article
      className="rise group flex h-full flex-col overflow-hidden rounded-card border border-line bg-card transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong motion-reduce:hover:translate-y-0"
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
    >
      <EventPoster code={event.code} category={event.category} />
      <div className="flex flex-1 flex-col gap-3.5 p-5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="meta">{event.category}</span>
          <span className="font-mono text-[11px] tracking-[0.04em] text-muted">
            {event.code}
          </span>
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-semibold leading-snug">{event.name}</h2>
          <p className="flex items-start gap-1.5 text-sm text-muted">
            <PinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {event.venue}
          </p>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-1.5">
            <CalendarIcon className="h-3.5 w-3.5 text-muted" />
            {formatEventDateTime(event.startsAt)}
          </span>
          <span className="text-xs text-muted">
            · {formatRelativeStart(event.startsAt, now)}
          </span>
        </div>

        <div className="mt-auto space-y-3 border-t border-line pt-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="tnum font-display text-lg font-semibold">
              {formatPaise(event.pricePaise)}
            </span>
            <span className="text-xs text-muted">per ticket</span>
          </div>
          <SeatMeter available={event.seatsAvailable} capacity={event.capacity} />
          <Button
            className="w-full"
            disabled={soldOut || started}
            onClick={() => onBook(event)}
          >
            {actionLabel}
          </Button>
        </div>
      </div>
    </article>
  );
}
