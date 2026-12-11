import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { EventDto } from '../../src/lib/types.js';
import { localDayEndIso, localDayStartIso } from '../../src/lib/datetime.js';
import { jsonResponse, sessionBody, signIn, stubFetch } from '../helpers/ui.js';

const NOW = new Date('2027-05-01T12:00:00.000Z');

function eventFixture(overrides: Partial<EventDto> = {}): EventDto {
  return {
    id: 'event-1',
    code: 'REACT-1',
    name: 'React Summit',
    venue: 'HICC Hyderabad',
    category: 'conference',
    startsAt: new Date(NOW.getTime() + 86_400_000).toISOString(),
    pricePaise: 100_000,
    capacity: 50,
    seatsAvailable: 40,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    ...overrides,
  };
}

const loginRoute = {
  match: '/api/auth/login',
  method: 'POST',
  respond: () => jsonResponse(sessionBody()),
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('events catalogue', () => {
  it('renders upcoming events with details and disables unavailable bookings', async () => {
    stubFetch([
      loginRoute,
      {
        match: '/api/events',
        respond: () =>
          jsonResponse({
            data: [
              eventFixture(),
              eventFixture({
                id: 'event-2',
                code: 'SOLO-1',
                name: 'Sold Out Show',
                venue: 'Ravindra Bharathi',
                category: 'theatre',
                pricePaise: 50_000,
                seatsAvailable: 0,
              }),
              eventFixture({
                id: 'event-3',
                code: 'STARTED-1',
                name: 'Started Show',
                venue: 'Gachibowli Stadium',
                category: 'sports',
                pricePaise: 75_000,
                seatsAvailable: 30,
                startsAt: new Date(Date.now() - 1000).toISOString(),
              }),
            ],
          }),
      },
    ]);
    await signIn();

    expect(await screen.findByRole('heading', { name: 'React Summit' })).toBeInTheDocument();
    expect(screen.getByText('REACT-1')).toBeInTheDocument();
    expect(screen.getByText('HICC Hyderabad')).toBeInTheDocument();
    expect(screen.getByText('conference')).toBeInTheDocument();
    expect(screen.getByText('₹1,000.00')).toBeInTheDocument();
    expect(screen.getByText('40 seats available')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Started' })).toBeDisabled();
  });

  it('applies all filters to the search request', async () => {
    const fetchMock = stubFetch([
      loginRoute,
      { match: '/api/events/search', respond: () => jsonResponse({ data: [eventFixture()] }) },
      { match: '/api/events', respond: () => jsonResponse({ data: [] }) },
    ]);
    const user = await signIn();
    await screen.findByLabelText('Search by name');

    await user.type(screen.getByLabelText('Search by name'), 'react');
    await user.type(screen.getByLabelText('Search by venue'), 'hicc');
    await user.type(screen.getByLabelText('Category'), 'conference');
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2027-05-01' } });
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2027-05-31' } });
    await user.type(screen.getByLabelText('Min price (₹)'), '100.50');
    await user.type(screen.getByLabelText('Max price (₹)'), '2,000');
    await user.click(screen.getByRole('button', { name: 'Apply filters' }));

    const expected = new URLSearchParams({
      name: 'react',
      venue: 'hicc',
      category: 'conference',
      from: localDayStartIso('2027-05-01'),
      to: localDayEndIso('2027-05-31'),
      minPricePaise: '10050',
      maxPricePaise: '200000',
    });
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) => String(url) === `/api/events/search?${expected}`),
      ).toBe(true);
    });

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([url]) => String(url) === '/api/events')).toBe(true);
    });
  });

  it('applies a quick preset and removes an individual active filter', async () => {
    const fetchMock = stubFetch([
      loginRoute,
      { match: '/api/events/search', respond: () => jsonResponse({ data: [eventFixture()] }) },
      { match: '/api/events', respond: () => jsonResponse({ data: [] }) },
    ]);
    const user = await signIn();
    await screen.findByLabelText('Search by name');

    await user.click(screen.getByRole('button', { name: 'Under ₹500' }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([url]) => String(url) === '/api/events/search?maxPricePaise=50000',
        ),
      ).toBe(true);
    });

    await user.click(screen.getByRole('button', { name: /max ₹500/i }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.at(-1)?.[0]).toBe('/api/events');
    });
  });

  it('rejects an invalid price without changing the request', async () => {
    const fetchMock = stubFetch([
      loginRoute,
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const user = await signIn();
    await screen.findByRole('heading', { name: 'React Summit' });

    await user.type(screen.getByLabelText('Min price (₹)'), 'ten');
    await user.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(await screen.findByText(/enter a valid rupee amount/i)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('minPricePaise'))).toBe(false);
  });

  it('rejects inverted price bounds locally', async () => {
    const fetchMock = stubFetch([
      loginRoute,
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const user = await signIn();
    await screen.findByRole('heading', { name: 'React Summit' });

    await user.type(screen.getByLabelText('Min price (₹)'), '200');
    await user.type(screen.getByLabelText('Max price (₹)'), '100');
    await user.click(screen.getByRole('button', { name: 'Apply filters' }));

    console.log('ALERT:', screen.queryByRole('alert')?.textContent);
    expect(
      await screen.findByText(/minimum price must not exceed the maximum price/i),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('minPricePaise'))).toBe(false);
  });

  it('shows an empty match state and recovers from a failed request', async () => {
    let eventCalls = 0;
    stubFetch([
      loginRoute,
      {
        match: '/api/events',
        respond: () => {
          eventCalls += 1;
          return eventCalls === 1
            ? jsonResponse(
                { error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error' } },
                500,
              )
            : jsonResponse({ data: [eventFixture()] });
        },
      },
    ]);
    const user = await signIn();

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load events/i);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'React Summit' })).toBeInTheDocument();
  });
});
