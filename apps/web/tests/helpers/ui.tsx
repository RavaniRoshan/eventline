import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

import { AppRoutes } from '../../src/app/AppRoutes.js';
import { Providers } from '../../src/app/providers.js';
import { AuthProvider } from '../../src/features/auth/AuthContext.js';

export function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status < 400,
    status,
    json: async () => body,
  } as Response;
}

export function sessionBody(role: 'USER' | 'ADMIN' = 'USER') {
  return {
    data: {
      token: 'token-1',
      user: { id: 'user-1', email: 'ada@example.com', role },
    },
  };
}

export interface FetchRoute {
  match: string | RegExp;
  method?: string;
  respond: (url: string, init: RequestInit) => Response | Promise<Response>;
}

export function stubFetch(routes: FetchRoute[]) {
  const fetchMock = vi.fn(async (input: unknown, init: RequestInit = {}) => {
    const url = String(input);
    for (const route of routes) {
      const matches =
        typeof route.match === 'string' ? url.startsWith(route.match) : route.match.test(url);
      if (matches && (!route.method || route.method === (init.method ?? 'GET'))) {
        return route.respond(url, init);
      }
    }
    return jsonResponse(
      { error: { code: 'NO_ROUTE', message: `No mock route for ${url}` } },
      500,
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export function renderApp(initialPath: string) {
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

export async function signIn({
  role = 'USER' as 'USER' | 'ADMIN',
  initialPath = '/login',
}: { role?: 'USER' | 'ADMIN'; initialPath?: string } = {}) {
  const user = userEvent.setup();
  renderApp(initialPath);
  await user.type(await screen.findByLabelText('Email'), 'ada@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct horse battery');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  return user;
}
