import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../src/app/AppRoutes.js';
import { Providers } from '../../src/app/providers.js';
import { AuthProvider } from '../../src/features/auth/AuthContext.js';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status < 400,
    status,
    json: async () => body,
  } as Response;
}

function sessionBody(role: 'USER' | 'ADMIN' = 'USER') {
  return {
    data: {
      token: 'token-1',
      user: { id: 'user-1', email: 'ada@example.com', role },
    },
  };
}

function routedFetch(routes: Array<[string, () => Response]>) {
  return vi.fn(async (input: unknown) => {
    const url = String(input);
    for (const [prefix, respond] of routes) {
      if (url.startsWith(prefix)) return respond();
    }
    return jsonResponse({ error: { code: 'NO_ROUTE', message: `No mock for ${url}` } }, 500);
  });
}

const emptyEvents = () => jsonResponse({ data: [] });

function renderApp(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Providers>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </Providers>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('authentication UI', () => {
  it('signs in with labelled fields and lands on the events page', async () => {
    const fetchMock = routedFetch([
      ['/api/auth/login', () => jsonResponse(sessionBody())],
      ['/api/events', emptyEvents],
    ]);
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/login');
    expect(JSON.parse(String(init.body))).toEqual({
      email: 'ada@example.com',
      password: 'correct horse battery',
    });
  });

  it('shows the server error and keeps the user on the login page', async () => {
    vi.stubGlobal(
      'fetch',
      routedFetch([
        [
          '/api/auth/login',
          () =>
            jsonResponse(
              { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } },
              401,
            ),
        ],
      ]),
    );
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
    expect(screen.queryByRole('heading', { name: /upcoming events/i })).not.toBeInTheDocument();
  });

  it('toggles password visibility', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: /show password/i }));

    expect(password).toHaveAttribute('type', 'text');
  });

  it('redirects anonymous visitors to login and returns to the intended path', async () => {
    vi.stubGlobal(
      'fetch',
      routedFetch([
        ['/api/auth/login', () => jsonResponse(sessionBody())],
        ['/api/bookings/me', () => jsonResponse({ data: [] })],
        ['/api/events', emptyEvents],
      ]),
    );
    const user = userEvent.setup();
    renderApp('/bookings');

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
  });

  it('shows the admin link only to admins', async () => {
    vi.stubGlobal(
      'fetch',
      routedFetch([
        ['/api/auth/login', () => jsonResponse(sessionBody('ADMIN'))],
        ['/api/events', emptyEvents],
      ]),
    );
    const user = userEvent.setup();
    renderApp('/login');
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('link', { name: /admin/i })).toBeInTheDocument();
  });

  it('hides the admin link from ordinary users', async () => {
    vi.stubGlobal(
      'fetch',
      routedFetch([
        ['/api/auth/login', () => jsonResponse(sessionBody('USER'))],
        ['/api/events', emptyEvents],
      ]),
    );
    const user = userEvent.setup();
    renderApp('/login');
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
  });

  it('shows a registration conflict without signing in', async () => {
    vi.stubGlobal(
      'fetch',
      routedFetch([
        [
          '/api/auth/register',
          () =>
            jsonResponse(
              {
                error: {
                  code: 'EMAIL_TAKEN',
                  message: 'An account with this email already exists',
                  details: [{ field: 'email', message: 'Email is already registered' }],
                },
              },
              409,
            ),
        ],
      ]),
    );
    const user = userEvent.setup();
    renderApp('/register');

    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/i);
    expect(screen.getByText('Email is already registered')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /upcoming events/i })).not.toBeInTheDocument();
  });

  it('renders a useful 404 page', () => {
    renderApp('/no-such-page');

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to events' })).toHaveAttribute(
      'href',
      '/events',
    );
  });

  it('registers a new account and signs in', async () => {
    const fetchMock = routedFetch([
      ['/api/auth/register', () => jsonResponse(sessionBody(), 201)],
      ['/api/events', emptyEvents],
    ]);
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderApp('/register');

    await user.type(screen.getByLabelText('Email'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe('/api/auth/register');
  });
});
