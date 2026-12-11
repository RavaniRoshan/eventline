import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { EventDto } from '../../src/lib/types.js';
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
  respond: () => jsonResponse(sessionBody('ADMIN')),
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('admin event management', () => {
  it('redirects ordinary users away from the admin screen', async () => {
    stubFetch([
      {
        match: '/api/auth/login',
        method: 'POST',
        respond: () => jsonResponse(sessionBody('USER')),
      },
      { match: '/api/events', respond: () => jsonResponse({ data: [] }) },
    ]);
    await signIn({ initialPath: '/admin/events' });

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument();
  });

  it('creates an event with exact price conversion and a local start time', async () => {
    const fetchMock = stubFetch([
      loginRoute,
      {
        match: '/api/events',
        method: 'POST',
        respond: () => jsonResponse({ data: eventFixture({ code: 'NEW-1' }) }, 201),
      },
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const user = await signIn({ initialPath: '/admin/events' });

    await user.click(await screen.findByRole('button', { name: 'New event' }));
    const dialog = await screen.findByRole('dialog', { name: /new event/i });
    await user.type(within(dialog).getByLabelText('Event code'), 'NEW-1');
    await user.type(within(dialog).getByLabelText('Name'), 'Design Systems Live');
    await user.type(within(dialog).getByLabelText('Venue'), 'T-Hub');
    await user.type(within(dialog).getByLabelText('Category'), 'conference');
    fireEvent.change(within(dialog).getByLabelText('Date and time'), {
      target: { value: '2027-06-01T18:00' },
    });
    await user.type(within(dialog).getByLabelText('Price (₹)'), '1500.50');
    await user.type(within(dialog).getByLabelText('Seats available'), '25');
    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(
        ([url, init]) => String(url) === '/api/events' && (init as RequestInit)?.method === 'POST',
      );
      expect(call).toBeDefined();
      expect(JSON.parse(String((call![1] as RequestInit).body))).toMatchObject({
        code: 'NEW-1',
        pricePaise: 150_050,
        seatsAvailable: 25,
        startsAt: new Date('2027-06-01T18:00').toISOString(),
      });
    });
  });

  it('rejects an invalid price locally without sending a request', async () => {
    const fetchMock = stubFetch([
      loginRoute,
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const user = await signIn({ initialPath: '/admin/events' });

    await user.click(await screen.findByRole('button', { name: 'New event' }));
    const dialog = await screen.findByRole('dialog', { name: /new event/i });
    await user.type(within(dialog).getByLabelText('Event code'), 'NEW-1');
    await user.type(within(dialog).getByLabelText('Name'), 'Design Systems Live');
    await user.type(within(dialog).getByLabelText('Venue'), 'T-Hub');
    await user.type(within(dialog).getByLabelText('Category'), 'conference');
    fireEvent.change(within(dialog).getByLabelText('Date and time'), {
      target: { value: '2027-06-01T18:00' },
    });
    await user.type(within(dialog).getByLabelText('Price (₹)'), 'abc');
    await user.type(within(dialog).getByLabelText('Seats available'), '25');
    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    expect(within(dialog).getByText(/valid rupee amount/i)).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) => String(url) === '/api/events' && (init as RequestInit)?.method === 'POST',
      ),
    ).toBe(false);
  });

  it('adds seats from the management list', async () => {
    const fetchMock = stubFetch([
      loginRoute,
      {
        match: /\/api\/events\/event-1\/add-seats$/,
        method: 'POST',
        respond: () => jsonResponse({ data: eventFixture({ capacity: 55, seatsAvailable: 45 }) }),
      },
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const user = await signIn({ initialPath: '/admin/events' });

    await user.click(await screen.findByRole('button', { name: 'Add seats' }));
    const dialog = await screen.findByRole('dialog', { name: /add seats/i });
    const seatsInput = within(dialog).getByLabelText('Seats to add');
    await user.clear(seatsInput);
    await user.type(seatsInput, '5');
    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }));

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/api/events/event-1/add-seats'),
      );
      expect(call).toBeDefined();
      expect(JSON.parse(String((call![1] as RequestInit).body))).toEqual({ seats: 5 });
    });
  });

  it('deletes an event only after confirmation', async () => {
    const fetchMock = stubFetch([
      loginRoute,
      {
        match: '/api/events/event-1',
        method: 'DELETE',
        respond: () => ({ ok: true, status: 204, json: async () => null }) as Response,
      },
      { match: '/api/events', respond: () => jsonResponse({ data: [eventFixture()] }) },
    ]);
    const user = await signIn({ initialPath: '/admin/events' });

    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: /delete event/i });
    await user.click(within(dialog).getByRole('button', { name: 'Delete event' }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url) === '/api/events/event-1' && (init as RequestInit)?.method === 'DELETE',
        ),
      ).toBe(true);
    });
  });
});
