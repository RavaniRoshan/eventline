import { useQuery } from '@tanstack/react-query';
import { useState, useMemo, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';

import { Button } from '../../components/Button.js';
import { TextField } from '../../components/TextField.js';
import { useNow } from '../../hooks/useNow.js';
import { parseRupeesToPaise } from '../../lib/money.js';
import type { EventDto } from '../../lib/types.js';
import { useAuth } from '../auth/AuthContext.js';
import {
  emptyFilters,
  fetchEvents,
  filtersFromSearchParams,
  hasActiveFilters,
  type EventFilters,
} from './api.js';
import { BookingDialog } from './BookingDialog.js';
import { EventCard } from './EventCard.js';

const CATEGORY_SUGGESTIONS = ['concert', 'conference', 'sports', 'theatre', 'workshop'];

function toSearchParams(filters: EventFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const [field, value] of Object.entries(filters)) {
    if (value.trim()) params.set(field, value.trim());
  }
  return params;
}

function EventFiltersForm({
  filters,
  onApply,
  onClear,
}: {
  filters: EventFilters;
  onApply: (filters: EventFilters) => void;
  onClear: () => void;
}) {
  const [draft, setDraft] = useState<EventFilters>(filters);
  const [formError, setFormError] = useState<string | null>(null);

  function update(field: keyof EventFilters, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleApply(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const minPrice = draft.minPrice.trim() ? parseRupeesToPaise(draft.minPrice) : null;
    const maxPrice = draft.maxPrice.trim() ? parseRupeesToPaise(draft.maxPrice) : null;

    if (draft.minPrice.trim() && minPrice === null) {
      setFormError('Enter a valid rupee amount for the minimum price.');
      return;
    }
    if (draft.maxPrice.trim() && maxPrice === null) {
      setFormError('Enter a valid rupee amount for the maximum price.');
      return;
    }
    if (draft.fromDate && draft.toDate && draft.fromDate > draft.toDate) {
      setFormError('The start date must not be after the end date.');
      return;
    }
    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
      setFormError('The minimum price must not exceed the maximum price.');
      return;
    }

    setFormError(null);
    onApply(draft);
  }

  return (
    <form
      aria-label="Filter events"
      onSubmit={handleApply}
      className="space-y-4 rounded-card border border-line bg-card p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TextField
          label="Search by name"
          value={draft.name}
          onChange={(event) => update('name', event.target.value)}
        />
        <TextField
          label="Search by venue"
          value={draft.venue}
          onChange={(event) => update('venue', event.target.value)}
        />
        <TextField
          label="Category"
          list="category-suggestions"
          value={draft.category}
          onChange={(event) => update('category', event.target.value)}
        />
        <div aria-hidden="true" className="hidden lg:block" />
        <TextField
          label="From date"
          type="date"
          value={draft.fromDate}
          onChange={(event) => update('fromDate', event.target.value)}
        />
        <TextField
          label="To date"
          type="date"
          value={draft.toDate}
          onChange={(event) => update('toDate', event.target.value)}
        />
        <TextField
          label="Min price (₹)"
          inputMode="decimal"
          value={draft.minPrice}
          onChange={(event) => update('minPrice', event.target.value)}
        />
        <TextField
          label="Max price (₹)"
          inputMode="decimal"
          value={draft.maxPrice}
          onChange={(event) => update('maxPrice', event.target.value)}
        />
      </div>
      <datalist id="category-suggestions">
        {CATEGORY_SUGGESTIONS.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
      {formError ? (
        <p role="alert" className="text-sm text-danger">
          {formError}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit">Apply filters</Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setDraft(emptyFilters);
            setFormError(null);
            onClear();
          }}
        >
          Clear filters
        </Button>
      </div>
    </form>
  );
}

export function EventsPage() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const key = searchParams.toString();
  const filters = useMemo(() => filtersFromSearchParams(new URLSearchParams(key)), [key]);
  const [bookingEvent, setBookingEvent] = useState<EventDto | null>(null);
  const now = useNow();

  const eventsQuery = useQuery({
    queryKey: ['events', key],
    queryFn: ({ signal }) => fetchEvents(filters, token, signal),
    enabled: Boolean(token),
  });

  const hasFilters = hasActiveFilters(filters);
  const events = eventsQuery.data ?? [];

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Upcoming events</h1>
        <p className="text-sm text-muted">
          Find something worth leaving the house for. All events are fictional demo data.
        </p>
      </header>

      <EventFiltersForm
        key={key}
        filters={filters}
        onApply={(next) => setSearchParams(toSearchParams(next))}
        onClear={() => setSearchParams(new URLSearchParams())}
      />

      {eventsQuery.isPending ? (
        <p role="status" className="text-sm text-muted">
          Loading events…
        </p>
      ) : eventsQuery.isError ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-card border border-danger/30 bg-danger-soft p-5 text-sm text-danger"
        >
          <p>Could not load events. Check your connection and try again.</p>
          <Button variant="secondary" onClick={() => void eventsQuery.refetch()}>
            Try again
          </Button>
        </div>
      ) : events.length === 0 ? (
        <p className="rounded-card border border-dashed border-line p-8 text-center text-sm text-muted">
          {hasFilters ? 'No events match your filters.' : 'No events are scheduled yet.'}
        </p>
      ) : (
        <section aria-label="Event results" className="space-y-4">
          <p className="text-sm text-muted" aria-live="polite">
            {events.length} {events.length === 1 ? 'event' : 'events'}
          </p>
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <li key={event.id}>
                <EventCard event={event} now={now} onBook={setBookingEvent} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {bookingEvent ? (
        <BookingDialog event={bookingEvent} onClose={() => setBookingEvent(null)} />
      ) : null}
    </div>
  );
}
