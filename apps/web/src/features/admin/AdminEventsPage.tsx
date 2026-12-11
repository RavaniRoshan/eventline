import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '../../components/Button.js';
import { Dialog } from '../../components/Dialog.js';
import { EmptyState } from '../../components/EmptyState.js';
import { Skeleton } from '../../components/Skeleton.js';
import { TextField } from '../../components/TextField.js';
import { formatEventDateTime } from '../../lib/datetime.js';
import { ApiError } from '../../lib/api.js';
import { formatPaise } from '../../lib/money.js';
import type { EventDto } from '../../lib/types.js';
import { useAuth } from '../auth/AuthContext.js';
import { emptyFilters, fetchEvents } from '../events/api.js';
import { EventPoster } from '../events/EventPoster.js';
import { SeatMeter } from '../events/SeatMeter.js';
import { addSeats, deleteEvent } from './api.js';
import { EventFormDialog } from './EventFormDialog.js';

export function AdminEventsPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<
    { mode: 'create' } | { mode: 'edit'; event: EventDto } | null
  >(null);
  const [seatsTarget, setSeatsTarget] = useState<EventDto | null>(null);
  const [seatsInput, setSeatsInput] = useState('5');
  const [seatsError, setSeatsError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ['events', ''],
    queryFn: ({ signal }) => fetchEvents(emptyFilters, token, signal),
    enabled: Boolean(token),
  });

  const seatsMutation = useMutation({
    mutationFn: () => addSeats(seatsTarget!.id, Number(seatsInput), token),
    onSuccess: () => {
      setSeatsTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (caught) => {
      setSeatsError(
        caught instanceof ApiError
          ? caught.message
          : 'Something went wrong. Please try again.',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteEvent(deleteTarget!.id, token),
    onSuccess: () => {
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (caught) => {
      setDeleteError(
        caught instanceof ApiError
          ? caught.message
          : 'Something went wrong. Please try again.',
      );
    },
  });

  const seatsValid = /^\d+$/.test(seatsInput) && Number(seatsInput) >= 1;
  const seatsToAdd = seatsValid ? Number(seatsInput) : 0;
  const previewCapacity = seatsTarget ? seatsTarget.capacity + seatsToAdd : 0;
  const previewAvailable = seatsTarget ? seatsTarget.seatsAvailable + seatsToAdd : 0;

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Manage events
          </h1>
          <p className="max-w-xl text-sm text-muted">
            Upcoming events only. Availability changes through bookings, cancellations and
            seat additions.
          </p>
        </div>
        <Button onClick={() => setForm({ mode: 'create' })}>New event</Button>
      </header>

      {eventsQuery.isPending ? (
        <div className="space-y-4" aria-busy="true">
          <p role="status" className="sr-only">
            Loading events…
          </p>
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex gap-4 rounded-card border border-line bg-card p-4">
              <Skeleton className="hidden h-20 w-28 rounded-md sm:block" />
              <div className="flex-1 space-y-3">
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-2 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : eventsQuery.isError ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-card border border-danger/30 bg-danger-soft p-5 text-sm text-danger"
        >
          <p>Could not load events.</p>
          <Button variant="secondary" onClick={() => void eventsQuery.refetch()}>
            Try again
          </Button>
        </div>
      ) : eventsQuery.data.length === 0 ? (
        <EmptyState
          title="No upcoming events"
          description="Create one to open the listings."
          action={<Button onClick={() => setForm({ mode: 'create' })}>New event</Button>}
        />
      ) : (
        <ul className="space-y-4">
          {eventsQuery.data.map((event) => (
            <li key={event.id}>
              <article className="rounded-card border border-line bg-card p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <div className="w-full shrink-0 overflow-hidden rounded-md sm:w-28">
                    <EventPoster code={event.code} category={event.category} />
                  </div>
                  <div className="flex flex-1 flex-col gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-xl font-semibold">{event.name}</h2>
                          <span className="font-mono text-[11px] text-muted">{event.code}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted">
                          {event.venue} · {event.category} ·{' '}
                          {formatEventDateTime(event.startsAt)}
                        </p>
                      </div>
                      <p className="tnum font-display text-lg font-semibold">
                        {formatPaise(event.pricePaise)}
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                      <SeatMeter
                        available={event.seatsAvailable}
                        capacity={event.capacity}
                        detailed
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          onClick={() => setForm({ mode: 'edit', event })}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => {
                            setSeatsInput('5');
                            setSeatsError(null);
                            setSeatsTarget(event);
                          }}
                        >
                          Add seats
                        </Button>
                        <Button
                          variant="danger"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(event);
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}

      {form ? (
        <EventFormDialog
          mode={form.mode}
          {...(form.mode === 'edit' ? { event: form.event } : {})}
          onClose={() => setForm(null)}
        />
      ) : null}

      <Dialog
        open={seatsTarget !== null}
        title="Add seats"
        onClose={() => setSeatsTarget(null)}
        dismissible={!seatsMutation.isPending}
      >
        {seatsTarget ? (
          <div className="space-y-4">
            {seatsError ? (
              <div
                role="alert"
                className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger"
              >
                {seatsError}
              </div>
            ) : null}
            <p className="text-sm text-muted">{seatsTarget.name}</p>
            <SeatMeter
              available={seatsTarget.seatsAvailable}
              capacity={seatsTarget.capacity}
              detailed
            />
            <TextField
              label="Seats to add"
              type="number"
              min={1}
              value={seatsInput}
              onChange={(changeEvent) => setSeatsInput(changeEvent.target.value)}
              data-autofocus
            />
            <p className="text-xs text-muted" aria-live="polite">
              {seatsValid
                ? `After adding: ${previewAvailable} of ${previewCapacity} seats available.`
                : 'Enter a whole number of seats to preview the new availability.'}
            </p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setSeatsTarget(null)}
                disabled={seatsMutation.isPending}
              >
                Close
              </Button>
              <Button
                type="button"
                disabled={!seatsValid || seatsMutation.isPending}
                onClick={() => seatsMutation.mutate()}
              >
                {seatsMutation.isPending ? 'Adding…' : 'Add seats'}
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        title="Delete event"
        onClose={() => setDeleteTarget(null)}
        dismissible={!deleteMutation.isPending}
      >
        {deleteTarget ? (
          <div className="space-y-4">
            {deleteError ? (
              <div
                role="alert"
                className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger"
              >
                {deleteError}
              </div>
            ) : null}
            <p className="text-sm">
              Delete {deleteTarget.name}? It is removed from listings and can no longer be
              booked. Existing bookings remain in history and can still be cancelled before
              the event starts.
            </p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteMutation.isPending}
              >
                Keep event
              </Button>
              <Button
                variant="danger"
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate()}
              >
                {deleteMutation.isPending ? 'Deleting…' : 'Delete event'}
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
