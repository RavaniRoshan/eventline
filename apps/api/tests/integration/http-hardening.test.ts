import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';

describe('HTTP hardening', () => {
  it('reports 503 when the readiness probe fails', async () => {
    const app = createApp({
      healthCheck: async () => {
        throw new Error('database down');
      },
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(response.body.requestId).toEqual(expect.any(String));
  });

  it('sets security headers and an explicit CORS origin', async () => {
    const response = await request(createApp())
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');

    expect(response.status).toBe(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('does not grant CORS to an unconfigured origin', async () => {
    const response = await request(createApp())
      .get('/api/health')
      .set('Origin', 'https://evil.example');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rejects malformed JSON with a controlled 400', async () => {
    const response = await request(createApp())
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('MALFORMED_JSON');
  });

  it('rejects an oversized JSON body with 413', async () => {
    const response = await request(createApp())
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ email: 'a@b.co', password: 'x'.repeat(200_000) }));

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('rate-limits authentication attempts with the error envelope', async () => {
    const app = createApp({ authRateLimit: { windowMs: 60_000, limit: 2 } });

    const first = await request(app).post('/api/auth/login').send({});
    const second = await request(app).post('/api/auth/login').send({});
    const third = await request(app).post('/api/auth/login').send({});

    expect([first.status, second.status]).toEqual([400, 400]);
    expect(third.status).toBe(429);
    expect(third.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(third.body.requestId).toEqual(expect.any(String));
  });
});
