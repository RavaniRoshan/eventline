import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { BookingDto } from '../../src/lib/types.js';
import { jsonResponse, sessionBody, signIn, stubFetch } from '../helpers/ui.js';

const NOW = new Date('2027-05-01T12:00:00.000Z');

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

describe('my bookings', () => {
  it('lists the user bookings and cancels one after confirmation', async () => {
    let bookingsCalls = 0;
    const cancelled = bookingFixture({
      status: 'CANCELLED',
      cancelledAt: NOW.toISOString(),
    });
    const fetchMock = stubFetch([
      loginRoute,
      {
        match: /\/api\/bookings\/booking-1\/cancel$/,
        method: 'POST',
        respond: () => jsonResponse({ data: cancelled }),
      },
      {
        match: '/api/bookings/me',
        respond: () => {
          bookingsCalls += 1;
          return jsonResponse({ data: [bookingsCalls === 1 ? bookingFixture() : cancelled] });
        },
      },
    ]);
    const user = await signIn({ initialPath: '/bookings' });

    expect(await screen.findByText('React Summit')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('₹500.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel booking' }));
    const dialog = await screen.findByRole('dialog', { name: /cancel this booking/i });
    await user.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
    const cancelCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith('/api/bookings/booking-1/cancel'),
    );
    expect(cancelCall).toBeDefined();
    await waitFor(() => expect(bookingsCalls).toBeGreaterThanOrEqual(2));
  });

  it('keeps the dialog open and reports a conflict when cancellation fails', async () => {
    stubFetch([
      loginRoute,
      {
        match: /\/api\/bookings\/booking-1\/cancel$/,
        method: 'POST',
        respond: () =>
          jsonResponse(
            {
              error: {
                code: 'BOOKING_ALREADY_CANCELLED',
                message: 'This booking has already been cancelled',
              },
            },
            409,
          ),
      },
      { match: '/api/bookings/me', respond: () => jsonResponse({ data: [bookingFixture()] }) },
    ]);
    const user = await signIn({ initialPath: '/bookings' });

    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    const dialog = await screen.findByRole('dialog', { name: /cancel this booking/i });
    await user.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already been cancelled/i);
  });

  it('hides cancellation for started events and labels removed events', async () => {
    stubFetch([
      loginRoute,
      {
        match: '/api/bookings/me',
        respond: () =>
          jsonResponse({
            data: [
              bookingFixture({
                event: {
                  ...bookingFixture().event,
                  startsAt: new Date(NOW.getTime() - 60_000).toISOString(),
                  isDeleted: true,
                },
              }),
            ],
          }),
      },
    ]);
    await signIn({ initialPath: '/bookings' });

    expect(await screen.findByText('Event has started')).toBeInTheDocument();
    expect(screen.getByText('Event removed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('shows an empty state with a link back to events', async () => {
    stubFetch([
      loginRoute,
      { match: '/api/bookings/me', respond: () => jsonResponse({ data: [] }) },
    ]);
    await signIn({ initialPath: '/bookings' });

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute(
      'href',
      '/events',
    );
  });
});
