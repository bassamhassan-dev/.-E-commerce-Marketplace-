import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { PASSWORD, createUser, login } from '../helpers/auth.js';

const { app } = buildTestApp({
  env: {
    RATE_LIMIT_ENABLED: 'true',
    RATE_LIMIT_AUTH_MAX: '3',
    RATE_LIMIT_REFRESH_MAX: '100',
    RATE_LIMIT_WINDOW_MINUTES: '15',
  },
});

describe('rate limiting on the auth endpoints', () => {
  it('blocks the fourth login attempt in the window', async () => {
    const user = await createUser({ email: `limited.${Date.now()}@example.com` });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await login(app, { email: user.email, password: 'WrongPass123' }).expect(401);
    }

    const blocked = await login(app, { email: user.email, password: PASSWORD }).expect(429);

    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });

  it('keeps its own budget for refresh, so a blocked login does not lock a session', async () => {
    const user = await createUser({ email: `refresh.${Date.now()}@example.com` });

    for (let attempt = 0; attempt < 4; attempt += 1) {
      await login(app, { email: user.email, password: 'WrongPass123' });
    }

    // refresh has its own limiter (RATE_LIMIT_REFRESH_MAX=100)
    const refresh = await request(app).post('/api/v1/auth/refresh').expect(401);
    expect(refresh.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });
});
