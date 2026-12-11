import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState, useMemo, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';

import { Button } from '../../components/Button.js';
import { EmptyState } from '../../components/EmptyState.js';
import { Skeleton } from '../../components/Skeleton.js';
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

const FILTER_CHIPS: Array<{ key: keyof EventFilters; label: (value: string) => string }> = [
  { key: 'name', label: (value) => `Name: ${value}` },
  { key: 'venue', label: (value) => `Venue: ${value}` },
  { key: 'category', label: (value) => `Category: ${value}` },
  { key: 'fromDate', label: (value) => `From ${value}` },
  { key: 'toDate', label: (value) => `To ${value}` },
  { key: 'minPrice', label: (value) => `Min ₹${value}` },
  { key: 'maxPrice', label: (value) => `Max ₹${value}` },
];

function toSearchParams(filters: EventFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const [field, value] of Object.entries(filters)) {
    if (value.trim()) params.set(field, value.trim());
  }
  return params;
}

function localDate(daysFromToday = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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

function EventGridSkeleton() {
  return (
    <section aria-label="Event results" aria-busy="true">
      <p role="status" className="sr-only">
        Loading events…
      </p>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-card border border-line bg-card"
          >
            <Skeleton className="aspect-[16/10] rounded-none" />
            <div className="space-y-3 p-5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-14 w-full" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function EventsPage() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const key = searchParams.toString();
  const filters = useMemo(
    () => filtersFromSearchParams(new URLSearchParams(key)),
    [key],
  );
  const [bookingEvent, setBookingEvent] = useState<EventDto | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const now = useNow();

  const eventsQuery = useQuery({
    queryKey: ['events', key],
    queryFn: ({ signal }) => fetchEvents(filters, token, signal),
    enabled: Boolean(token),
    placeholderData: keepPreviousData,
  });

  const hasFilters = hasActiveFilters(filters);
  const events = eventsQuery.data ?? [];
  const activeBookingEvent = bookingEvent
    ? (events.find((event) => event.id === bookingEvent.id) ?? bookingEvent)
    : null;
  const activeChips = FILTER_CHIPS.flatMap(({ key: field, label }) => {
    const value = filters[field];
    return value ? [{ field, label: label(value) }] : [];
  });

  function removeFilter(field: keyof EventFilters) {
    const next = new URLSearchParams(searchParams);
    next.delete(field);
    setSearchParams(next);
  }

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Upcoming events
          </h1>
          <p className="max-w-xl text-sm text-muted">
            Find something worth leaving the house for. Every event here is fictional demo
            data.
          </p>
        </div>
      </header>

      <section aria-labelledby="filters-heading" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="filters-heading" className="meta">
            Filter the listings
          </h2>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSearchParams(
                  toSearchParams({ ...filters, fromDate: localDate(), toDate: localDate(7) }),
                )
              }
              className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:border-accent hover:text-accent"
            >
              Next 7 days
            </button>
            <button
              type="button"
              onClick={() => setSearchParams(toSearchParams({ ...filters, maxPrice: '0' }))}
              className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:border-accent hover:text-accent"
            >
              Free
            </button>
            <button
              type="button"
              onClick={() => setSearchParams(toSearchParams({ ...filters, maxPrice: '500' }))}
              className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:border-accent hover:text-accent"
            >
              Under ₹500
            </button>
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls="filters-panel"
              onClick={() => setFiltersOpen((open) => !open)}
              className="rounded-full border border-accent/30 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent lg:hidden"
            >
              {filtersOpen ? 'Hide filters' : 'Filters'}
            </button>
          </div>
        </div>

        {activeChips.length > 0 ? (
          <ul aria-label="Active filters" className="flex flex-wrap gap-2">
            {activeChips.map((chip) => (
              <li key={chip.field}>
                <button
                  type="button"
                  onClick={() => removeFilter(chip.field)}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-medium text-accent transition-colors hover:border-accent"
                >
                  {chip.label}
                  <span aria-hidden="true" className="text-accent/70 group-hover:text-accent">
                    ×
                  </span>
                  <span className="sr-only">Remove filter</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div id="filters-panel" className={filtersOpen ? 'block' : 'hidden lg:block'}>
          <EventFiltersForm
            key={key}
            filters={filters}
            onApply={(next) => setSearchParams(toSearchParams(next))}
            onClear={() => setSearchParams(new URLSearchParams())}
          />
        </div>
      </section>

      {eventsQuery.isPending ? (
        <EventGridSkeleton />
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
        <EmptyState
          title={hasFilters ? 'No events match those filters' : 'Nothing on the calendar yet'}
          description={
            hasFilters
              ? 'Try widening the date or price range, or clear one of the filters.'
              : 'New listings will appear here as soon as they are published.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={() => setSearchParams(new URLSearchParams())}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section
          aria-label="Event results"
          className="space-y-4"
          aria-busy={eventsQuery.isFetching}
        >
          <p className="text-sm text-muted" aria-live="polite">
            {events.length} {events.length === 1 ? 'event' : 'events'}
            {eventsQuery.isFetching ? ' · updating…' : ''}
          </p>
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((event, index) => (
              <li key={event.id}>
                <EventCard
                  event={event}
                  now={now}
                  index={index}
                  onBook={setBookingEvent}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {activeBookingEvent ? (
        <BookingDialog event={activeBookingEvent} onClose={() => setBookingEvent(null)} />
      ) : null}
    </div>
  );
}
