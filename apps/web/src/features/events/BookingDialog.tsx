import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '../../components/Button.js';
import { Dialog } from '../../components/Dialog.js';
import { TextField } from '../../components/TextField.js';
import { useAuth } from '../auth/AuthContext.js';
import { ApiError } from '../../lib/api.js';
import { formatPaise } from '../../lib/money.js';
import type { BookingDto, EventDto } from '../../lib/types.js';
import { bookTickets } from './api.js';

export function BookingDialog({
  event,
  onClose,
}: {
  event: EventDto;
  onClose: () => void;
}) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [ticketsInput, setTicketsInput] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<BookingDto | null>(null);

  const tickets = Number(ticketsInput);
  const validQuantity =
    /^\d+$/.test(ticketsInput) && tickets >= 1 && tickets <= event.seatsAvailable;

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
    const next = Math.min(event.seatsAvailable, Math.max(1, tickets + delta));
    setTicketsInput(String(Number.isFinite(next) ? next : 1));
  }

  const actualTotal = confirmed ? confirmed.totalPricePaise : 0;
  const displayedTotal = event.pricePaise * (Number.isFinite(tickets) ? tickets : 0);

  return (
    <Dialog
      open
      title="Book tickets"
      onClose={onClose}
      dismissible={!mutation.isPending}
    >
      {confirmed ? (
        <div className="space-y-4" role="status">
          <p className="font-semibold text-success">Booking confirmed</p>
          <p className="text-sm">
            {confirmed.tickets} ticket(s) for {confirmed.event.name}.
          </p>
          <p className="text-sm">
            Recorded total: <strong>{formatPaise(actualTotal)}</strong>. No payment is
            collected.
          </p>
          {actualTotal !== displayedTotal ? (
            <p className="text-sm text-muted">
              The event price changed while you were booking; the confirmed amount above is
              what was recorded.
            </p>
          ) : null}
          <Button type="button" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            setError(null);
            mutation.mutate();
          }}
        >
          <div className="rounded-md bg-paper px-3 py-2 text-sm">
            <p className="font-medium">{event.name}</p>
            <p className="text-muted">
              {event.seatsAvailable} seats available for booking · {formatPaise(event.pricePaise)}{' '}
              each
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
            >
              −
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
            >
              +
            </Button>
          </div>
          <p aria-live="polite" className="text-sm">
            Subtotal: {validQuantity ? formatPaise(displayedTotal) : 'enter a valid quantity'}
          </p>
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
