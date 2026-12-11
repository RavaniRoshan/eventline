import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Button } from '../../components/Button.js';
import { Dialog } from '../../components/Dialog.js';
import { EmptyState } from '../../components/EmptyState.js';
import { Skeleton } from '../../components/Skeleton.js';
import { useNow } from '../../hooks/useNow.js';
import { ApiError } from '../../lib/api.js';
import { formatPaise } from '../../lib/money.js';
import type { BookingDto } from '../../lib/types.js';
import { useAuth } from '../auth/AuthContext.js';
import { cancelBooking, fetchMyBookings } from './api.js';
import { BookingCard } from './BookingCard.js';

function BookingListSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <p role="status" className="sr-only">
        Loading bookings…
      </p>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="flex gap-4 rounded-card border border-line bg-card p-4">
          <Skeleton className="hidden h-24 w-36 rounded-md sm:block" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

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
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            My bookings
          </h1>
          <p className="text-sm text-muted">
            Your full booking history, including cancelled bookings.
          </p>
        </div>
        {bookingsQuery.data && bookingsQuery.data.length > 0 ? (
          <p className="meta">
            {bookingsQuery.data.length}{' '}
            {bookingsQuery.data.length === 1 ? 'booking' : 'bookings'}
          </p>
        ) : null}
      </header>

      {bookingsQuery.isPending ? (
        <BookingListSkeleton />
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
        <EmptyState
          title="No bookings yet"
          description="When you book seats they will appear here with their price snapshot and status."
          action={
            <Link
              to="/events"
              className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
            >
              Browse events
            </Link>
          }
        />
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
              Cancel {cancelTarget.tickets} ticket(s) for {cancelTarget.event.name}? The seats
              are returned to the event and this cannot be undone.
            </p>
            <dl className="space-y-1 rounded-md bg-paper px-3 py-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Recorded total</dt>
                <dd className="tnum">{formatPaise(cancelTarget.totalPricePaise)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Seats returned</dt>
                <dd className="tnum">{cancelTarget.tickets}</dd>
              </div>
            </dl>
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
