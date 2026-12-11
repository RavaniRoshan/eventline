import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Button } from '../../components/Button.js';
import { Dialog } from '../../components/Dialog.js';
import { useNow } from '../../hooks/useNow.js';
import { ApiError } from '../../lib/api.js';
import type { BookingDto } from '../../lib/types.js';
import { useAuth } from '../auth/AuthContext.js';
import { cancelBooking, fetchMyBookings } from './api.js';
import { BookingCard } from './BookingCard.js';

export function MyBookingsPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const now = useNow();
  const [cancelTarget, setCancelTarget] = useState<BookingDto | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const bookingsQuery = useQuery({
    queryKey: ['bookings'],
    queryFn: ({ signal }) => fetchMyBookings(token, signal),
    enabled: Boolean(token),
  });

  const cancelMutation = useMutation({
    mutationFn: (booking: BookingDto) => cancelBooking(booking.id, token),
    onSuccess: () => {
      setCancelTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (caught) => {
      if (caught instanceof ApiError) {
        setCancelError(caught.message);
        if (caught.status === 409) {
          void queryClient.invalidateQueries({ queryKey: ['bookings'] });
        }
      } else {
        setCancelError('Something went wrong. Please try again.');
      }
    },
  });

  function openCancel(booking: BookingDto) {
    setCancelError(null);
    setCancelTarget(booking);
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-semibold tracking-tight">My bookings</h1>
        <p className="text-sm text-muted">
          Your full booking history, including cancelled bookings.
        </p>
      </header>

      {bookingsQuery.isPending ? (
        <p role="status" className="text-sm text-muted">
          Loading bookings…
        </p>
      ) : bookingsQuery.isError ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-card border border-danger/30 bg-danger-soft p-5 text-sm text-danger"
        >
          <p>Could not load bookings. Check your connection and try again.</p>
          <Button variant="secondary" onClick={() => void bookingsQuery.refetch()}>
            Try again
          </Button>
        </div>
      ) : bookingsQuery.data.length === 0 ? (
        <div className="space-y-3 rounded-card border border-dashed border-line p-8 text-center">
          <p className="text-sm text-muted">No bookings yet.</p>
          <Link
            to="/events"
            className="inline-block rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-strong"
          >
            Browse events
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {bookingsQuery.data.map((booking) => (
            <li key={booking.id}>
              <BookingCard booking={booking} now={now} onCancel={openCancel} />
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={cancelTarget !== null}
        title="Cancel this booking?"
        onClose={() => setCancelTarget(null)}
        dismissible={!cancelMutation.isPending}
      >
        {cancelTarget ? (
          <div className="space-y-4">
            {cancelError ? (
              <div
                role="alert"
                className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger"
              >
                {cancelError}
              </div>
            ) : null}
            <p className="text-sm">
              Cancel {cancelTarget.tickets} ticket(s) for {cancelTarget.event.name}? The seats are
              returned to the event and this cannot be undone.
            </p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setCancelTarget(null)}
                disabled={cancelMutation.isPending}
              >
                Keep booking
              </Button>
              <Button
                variant="danger"
                type="button"
                onClick={() => cancelMutation.mutate(cancelTarget)}
                disabled={cancelMutation.isPending}
              >
                {cancelMutation.isPending ? 'Cancelling…' : 'Yes, cancel booking'}
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
