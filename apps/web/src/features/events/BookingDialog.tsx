import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Badge } from '../../components/Badge.js';
import { Button } from '../../components/Button.js';
import { Dialog } from '../../components/Dialog.js';
import { MinusIcon, PlusIcon } from '../../components/Icons.js';
import { TextField } from '../../components/TextField.js';
import { useAuth } from '../auth/AuthContext.js';
import { ApiError } from '../../lib/api.js';
import { formatEventDateTime } from '../../lib/datetime.js';
import { formatPaise } from '../../lib/money.js';
import type { BookingDto, EventDto } from '../../lib/types.js';
import { bookTickets } from './api.js';

export function BookingDialog({ event, onClose }: { event: EventDto; onClose: () => void }) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [ticketsInput, setTicketsInput] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<BookingDto | null>(null);
  const [submittedTotal, setSubmittedTotal] = useState<number | null>(null);

  const tickets = Number(ticketsInput);
  const validQuantity =
    /^\d+$/.test(ticketsInput) && tickets >= 1 && tickets <= event.seatsAvailable;
  const displayedTotal = event.pricePaise * (Number.isFinite(tickets) ? tickets : 0);

  const mutation = useMutation({
    mutationFn: () => bookTickets(event.id, tickets, token),
    onSuccess: (booking) => {
      setConfirmed(booking);
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (caught) => {
      if (caught instanceof ApiError) {
        if (caught.status === 409) {
          void queryClient.invalidateQueries({ queryKey: ['events'] });
          setError(`${caught.message}. Availability has been refreshed.`);
        } else if (caught.status === 0) {
          setError(
            'The booking could not be confirmed. Check My bookings before trying again.',
          );
        } else {
          setError(caught.message);
        }
      } else {
        setError('Something went wrong. Please try again.');
      }
    },
  });

  function adjust(delta: number) {
    const next = Math.min(event.seatsAvailable, Math.max(1, (tickets || 1) + delta));
    setTicketsInput(String(next));
  }

  const priceChanged =
    confirmed !== null &&
    submittedTotal !== null &&
    confirmed.totalPricePaise !== submittedTotal;

  return (
    <Dialog
      open
      title="Book tickets"
      onClose={onClose}
      dismissible={!mutation.isPending}
    >
      {confirmed ? (
        <div className="space-y-5" role="status">
          <div className="rounded-md border border-dashed border-line-strong bg-paper p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="meta">Booking confirmed</p>
              <Badge tone="success">Confirmed</Badge>
            </div>
            <h3 className="mt-2 font-display text-xl font-semibold">{confirmed.event.name}</h3>
            <p className="text-sm text-muted">
              {formatEventDateTime(confirmed.event.startsAt)} · {confirmed.event.venue}
            </p>
            <dl className="mt-4 space-y-1.5 border-t border-dashed border-line pt-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Reference</dt>
                <dd className="font-mono text-xs">{confirmed.id.slice(0, 8).toUpperCase()}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Unit price</dt>
                <dd className="tnum">{formatPaise(confirmed.unitPricePaise)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Tickets</dt>
                <dd className="tnum">{confirmed.tickets}</dd>
              </div>
              <div className="flex justify-between gap-4 font-semibold">
                <dt>Total recorded</dt>
                <dd className="tnum">{formatPaise(confirmed.totalPricePaise)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted">No payment was collected.</p>
          </div>

          {priceChanged ? (
            <p className="rounded-md border border-warn/30 bg-warn-soft px-3 py-2 text-sm text-warn">
              The event price changed while you were booking; the confirmed amount above is
              what was recorded.
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose}>
              Done
            </Button>
            <Button
              type="button"
              onClick={() => {
                onClose();
                navigate('/bookings');
              }}
            >
              View my bookings
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            setError(null);
            setSubmittedTotal(displayedTotal);
            mutation.mutate();
          }}
        >
          <div className="rounded-md bg-paper px-4 py-3 text-sm">
            <p className="font-medium">{event.name}</p>
            <p className="text-muted">
              {event.seatsAvailable} seats available for booking ·{' '}
              {formatPaise(event.pricePaise)} each
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger"
            >
              {error}
            </div>
          ) : null}

          <div className="flex items-end gap-3">
            <Button
              type="button"
              variant="secondary"
              aria-label="Decrease tickets"
              onClick={() => adjust(-1)}
              disabled={tickets <= 1}
              className="px-3"
            >
              <MinusIcon />
            </Button>
            <div className="flex-1">
              <TextField
                label="Number of tickets"
                type="number"
                inputMode="numeric"
                min={1}
                max={event.seatsAvailable}
                value={ticketsInput}
                onChange={(changeEvent) => setTicketsInput(changeEvent.target.value)}
                data-autofocus
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              aria-label="Increase tickets"
              onClick={() => adjust(1)}
              disabled={tickets >= event.seatsAvailable}
              className="px-3"
            >
              <PlusIcon />
            </Button>
          </div>

          <div className="flex items-baseline justify-between border-t border-line pt-3 text-sm">
            <span className="tnum">
              Subtotal: {validQuantity ? formatPaise(displayedTotal) : 'enter a valid quantity'}
            </span>
            <span className="text-xs text-muted">
              {tickets >= event.seatsAvailable ? 'All remaining seats' : `Max ${event.seatsAvailable}`}
            </span>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={mutation.isPending}
            >
              Keep browsing
            </Button>
            <Button type="submit" disabled={!validQuantity || mutation.isPending}>
              {mutation.isPending ? 'Confirming…' : 'Confirm booking'}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
