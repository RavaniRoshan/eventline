import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, apiRequest, setUnauthorizedHandler } from '../../src/lib/api.js';

function mockFetch(response: Partial<Response> & { json?: () => Promise<unknown> }) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ data: { id: 'one' } }),
    ...response,
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  setUnauthorizedHandler(null);
});

describe('apiRequest', () => {
  it('sends JSON and a bearer token, then unwraps the data envelope', async () => {
    const fetchMock = mockFetch({});

    const result = await apiRequest<{ id: string }>('/events', {
      method: 'POST',
      body: { code: 'A' },
      token: 'token-1',
    });

    expect(result).toEqual({ id: 'one' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/events');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ code: 'A' }));
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token-1');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('maps an error envelope to ApiError with request id and details', async () => {
    mockFetch({
      ok: false,
      status: 409,
      json: async () => ({
        error: {
          code: 'INSUFFICIENT_SEATS',
          message: 'Not enough seats available',
          details: [{ field: 'tickets', message: 'Only 2 seats remain' }],
        },
        requestId: 'req-1',
      }),
    });

    const error = await apiRequest('/events/1/book').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(409);
    expect(apiError.code).toBe('INSUFFICIENT_SEATS');
    expect(apiError.details).toEqual([{ field: 'tickets', message: 'Only 2 seats remain' }]);
    expect(apiError.requestId).toBe('req-1');
  });

  it('maps a network failure to a NETWORK_ERROR ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const error = (await apiRequest('/events').catch((caught: unknown) => caught)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.code).toBe('NETWORK_ERROR');
  });

  it('notifies the unauthorized handler on 401', async () => {
    mockFetch({
      ok: false,
      status: 401,
      json: async () => ({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }),
    });
    const handler = vi.fn();
    setUnauthorizedHandler(handler);

    await expect(apiRequest('/bookings/me', { token: 'expired' })).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(handler).toHaveBeenCalledOnce();
  });

  it('returns undefined for 204 responses', async () => {
    mockFetch({ status: 204, json: async () => Promise.reject(new Error('no body')) });

    await expect(apiRequest('/events/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});
