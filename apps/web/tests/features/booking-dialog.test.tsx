import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { BookingDto, EventDto } from '../../src/lib/types.js';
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
    pricePaise: 25_000,
    capacity: 10,
    seatsAvailable: 5,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    ...overrides,
  };
}

function bookingFixture(overrides: Partial<BookingDto> = {}): BookingDto {
  return {
    id: 'booking-1',
    eventId: 'event-1',
    tickets: 2,
    unitPricePaise: 25_000,
    totalPricePaise: 50_000,
    status: 'CONFIRMED',
    bookedAt: NOW.toISOString(),
    cancelledAt: null,
    event: {
      id: 'event-1',
      code: 'REACT-1',
      name: 'React Summit',
      venue: 'HICC Hyderabad',
      category: 'conference',
      startsAt: new Date(NOW.getTime() + 86_400_000).toISOString(),
      isDeleted: false,
    },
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

async function openBookingDialog() {
  const user = await signIn();
  await user.click(await screen.findByRole('button', { name: 'Book' }));
  return { user, dialog: await screen.findByRole('dialog', { name: /book tickets/i }) };
}

describe('booking dialog', () => {
  it('computes the subtotal from the quantity and confirms the request', async () => {
    const fetchMock = stubFetch([
      loginRoute,
      {
        match: /\/api\/events\/event-1\/book$/,
        method: 'POST',
        respond: () => jsonResponse({ data: bookingFixture() }, 201),
      },
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const { user } = await openBookingDialog();

    expect(screen.getByText(/5 seats available for booking/)).toBeInTheDocument();
    expect(screen.getByText(/subtotal: ₹250\.00/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Increase tickets' }));
    expect(screen.getByLabelText('Number of tickets')).toHaveValue(2);
    expect(screen.getByText(/subtotal: ₹500\.00/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    const bookCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith('/api/events/event-1/book'),
    );
    expect(bookCall).toBeDefined();
    expect(JSON.parse(String((bookCall![1] as RequestInit).body))).toEqual({ tickets: 2 });
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.filter(([url]) => String(url) === '/api/events').length,
      ).toBeGreaterThanOrEqual(2);
    });
  });

  it('keeps the dialog open and refreshes events on a seat conflict', async () => {
    stubFetch([
      loginRoute,
      {
        match: /\/api\/events\/event-1\/book$/,
        method: 'POST',
        respond: () =>
          jsonResponse(
            {
              error: {
                code: 'INSUFFICIENT_SEATS',
                message: 'Not enough seats available',
                details: [{ field: 'tickets', message: 'Only 1 seat remains' }],
              },
            },
            409,
          ),
      },
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const { user } = await openBookingDialog();

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/not enough seats/i);
    expect(screen.getByRole('dialog', { name: /book tickets/i })).toBeInTheDocument();
  });

  it('never retries an ambiguous network failure automatically', async () => {
    let bookCalls = 0;
    stubFetch([
      loginRoute,
      {
        match: /\/api\/events\/event-1\/book$/,
        method: 'POST',
        respond: () => {
          bookCalls += 1;
          throw new TypeError('Failed to fetch');
        },
      },
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const { user } = await openBookingDialog();

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/my bookings/i);
    expect(bookCalls).toBe(1);
  });

  it('surfaces the confirmed amount when the price changed during booking', async () => {
    stubFetch([
      loginRoute,
      {
        match: /\/api\/events\/event-1\/book$/,
        method: 'POST',
        respond: () =>
          jsonResponse(
            {
              data: bookingFixture({
                unitPricePaise: 30_000,
                totalPricePaise: 60_000,
              }),
            },
            201,
          ),
      },
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const { user } = await openBookingDialog();
    await user.click(screen.getByRole('button', { name: 'Increase tickets' }));

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByText(/price changed while you were booking/i)).toBeInTheDocument();
    expect(screen.getByText('₹600.00')).toBeInTheDocument();
  });

  it('blocks a double submit while the request is pending', async () => {
    let resolveBooking!: (response: Response) => void;
    let bookCalls = 0;
    stubFetch([
      loginRoute,
      {
        match: /\/api\/events\/event-1\/book$/,
        method: 'POST',
        respond: () => {
          bookCalls += 1;
          return new Promise<Response>((resolve) => {
            resolveBooking = resolve;
          });
        },
      },
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const { user } = await openBookingDialog();

    const confirm = screen.getByRole('button', { name: 'Confirm booking' });
    await user.click(confirm);
    await user.click(confirm);
    resolveBooking(jsonResponse({ data: bookingFixture() }, 201));

    await waitFor(() => expect(bookCalls).toBe(1));
  });

  it('moves focus into the dialog and restores it on Escape', async () => {
    stubFetch([
      loginRoute,
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const user = await signIn();
    const bookButton = await screen.findByRole('button', { name: 'Book' });
    await user.click(bookButton);

    const dialog = await screen.findByRole('dialog', { name: /book tickets/i });
    expect(dialog.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(bookButton).toHaveFocus());
  });
});
