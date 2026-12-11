import { Badge } from '../../components/Badge.js';
import { Button } from '../../components/Button.js';
import { EventPoster } from '../events/EventPoster.js';
import { formatEventDateTime, formatRelativeStart, isStarted } from '../../lib/datetime.js';
import { formatPaise } from '../../lib/money.js';
import type { BookingDto } from '../../lib/types.js';

export function BookingCard({
  booking,
  now,
  onCancel,
}: {
  booking: BookingDto;
  now: Date;
  onCancel: (booking: BookingDto) => void;
}) {
  const started = isStarted(booking.event.startsAt, now);
  const confirmed = booking.status === 'CONFIRMED';
  const canCancel = confirmed && !started;

  return (
    <article className="flex flex-col gap-4 rounded-card border border-line bg-card p-4 sm:flex-row">
      <div className="w-full shrink-0 overflow-hidden rounded-md sm:w-36">
        <EventPoster code={booking.event.code} category={booking.event.category} />
      </div>

      <div className="flex flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-semibold">{booking.event.name}</h2>
              <Badge tone={confirmed ? 'success' : 'neutral'}>
                {confirmed ? 'Confirmed' : 'Cancelled'}
              </Badge>
              {booking.event.isDeleted ? <Badge tone="danger">Event removed</Badge> : null}
            </div>
            <p className="mt-1 text-sm text-muted">
              {booking.event.code} · {booking.event.venue} ·{' '}
              {formatEventDateTime(booking.event.startsAt)}
            </p>
          </div>
          <div className="text-right">
            <p className="tnum font-display text-lg font-semibold">
              {formatPaise(booking.totalPricePaise)}
            </p>
            <p className="tnum text-xs text-muted">
              {booking.tickets} × {formatPaise(booking.unitPricePaise)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span>Booked {formatEventDateTime(booking.bookedAt)}</span>
          {booking.cancelledAt ? (
            <span>Cancelled {formatEventDateTime(booking.cancelledAt)}</span>
          ) : null}
          <span className={started && confirmed ? 'font-medium text-warn' : ''}>
            {started ? 'Event has started' : formatRelativeStart(booking.event.startsAt, now)}
          </span>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <p className="text-xs text-muted">
            {confirmed
              ? started
                ? 'Cancellation closed when the event started.'
                : 'Cancelling returns the seats to the event.'
              : 'This booking was cancelled.'}
          </p>
          {canCancel ? (
            <Button variant="secondary" onClick={() => onCancel(booking)}>
              Cancel booking
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
