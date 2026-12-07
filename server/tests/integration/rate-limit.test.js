import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { login, register, uniqueEmail } from '../helpers/auth.js';

describe('rate limits', () => {
  it('caps the whole API and leaves the health check outside it', async () => {
    const { app } = buildTestApp({ env: { RATE_LIMIT_ENABLED: 'true', RATE_LIMIT_API_MAX: '5' } });

    for (let i = 0; i < 5; i += 1) await request(app).get('/api/v1/products').expect(200);

    const blocked = await request(app).get('/api/v1/products').expect(429);

    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect(blocked.body.error.message).toContain('api');

    // A probe must never be the thing that makes the app look down.
    for (let i = 0; i < 8; i += 1) await request(app).get('/health').expect(200);
  });

  it('stops a password guesser with the auth rule, not the API ceiling', async () => {
    const { app } = buildTestApp({ env: { RATE_LIMIT_ENABLED: 'true' } });
    const email = uniqueEmail('guess');

    await register(app, { email });

    const statuses = [];
    let blocked = null;

    for (let i = 0; i < 12; i += 1) {
      const attempt = await login(app, { email, password: `wrong-${i}` });
      statuses.push(attempt.status);
      if (attempt.status === 429) blocked = attempt;
    }

    const firstBlocked = statuses.indexOf(429);

    expect(firstBlocked).toBeGreaterThan(0);
    expect(statuses.slice(firstBlocked).every((status) => status === 429)).toBe(true);
    expect(blocked.body.error.message).toContain('auth');
  });

  it('does not spend the budget on a CORS preflight', async () => {
    const { app } = buildTestApp({ env: { RATE_LIMIT_ENABLED: 'true', RATE_LIMIT_API_MAX: '3' } });

    for (let i = 0; i < 6; i += 1) await request(app).options('/api/v1/products');

    for (let i = 0; i < 3; i += 1) await request(app).get('/api/v1/products').expect(200);
  });
});
