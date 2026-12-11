import { Button } from '../../components/Button.js';
import { formatEventDateTime, isStarted } from '../../lib/datetime.js';
import { formatPaise } from '../../lib/money.js';
import type { BookingDto } from '../../lib/types.js';

function StatusBadge({ status }: { status: BookingDto['status'] }) {
  const confirmed = status === 'CONFIRMED';
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        confirmed ? 'bg-success-soft text-success' : 'bg-paper text-muted'
      }`}
    >
      {confirmed ? 'Confirmed' : 'Cancelled'}
    </span>
  );
}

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
  const canCancel = booking.status === 'CONFIRMED' && !started;

  return (
    <article className="rounded-card border border-line bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-semibold">{booking.event.name}</h2>
            <StatusBadge status={booking.status} />
            {booking.event.isDeleted ? (
              <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-semibold text-danger">
                Event removed
              </span>
            ) : null}
          </div>
          <p className="text-sm text-muted">
            {booking.event.code} · {booking.event.venue} ·{' '}
            {formatEventDateTime(booking.event.startsAt)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-semibold">{formatPaise(booking.totalPricePaise)}</p>
          <p className="text-xs text-muted">
            {booking.tickets} × {formatPaise(booking.unitPricePaise)}
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted">Booked</dt>
          <dd>{formatEventDateTime(booking.bookedAt)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted">Tickets</dt>
          <dd>{booking.tickets}</dd>
        </div>
        {booking.cancelledAt ? (
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted">Cancelled on</dt>
            <dd>{formatEventDateTime(booking.cancelledAt)}</dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {started
            ? 'Event has started'
            : booking.status === 'CONFIRMED'
              ? 'Can be cancelled until the event starts'
              : null}
        </p>
        {canCancel ? (
          <Button variant="secondary" onClick={() => onCancel(booking)}>
            Cancel booking
          </Button>
        ) : null}
      </div>
    </article>
  );
}
