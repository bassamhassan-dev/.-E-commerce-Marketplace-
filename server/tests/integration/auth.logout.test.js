import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Session } from '../../src/modules/auth/session.model.js';
import { parseRefreshToken } from '../../src/modules/auth/auth.tokens.js';
import { buildTestApp } from '../helpers/app.js';
import { refreshCookieFrom, refreshTokenValue, register } from '../helpers/auth.js';

const { app } = buildTestApp();

describe('POST /api/v1/auth/logout', () => {
  it('revokes the session and clears the cookie', async () => {
    const { response } = await register(app);
    const cookie = refreshCookieFrom(response);

    const logout = await request(app).post('/api/v1/auth/logout').set('Cookie', cookie).expect(200);

    expect(logout.body.data).toEqual({ loggedOut: true });
    expect((logout.headers['set-cookie'] ?? []).join(';')).toMatch(/refresh_token=;/);

    const afterLogout = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(afterLogout.status).toBe(401);
    expect(afterLogout.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('marks the session as revoked, keeping the audit trail', async () => {
    const { response } = await register(app);
    const cookie = refreshCookieFrom(response);
    const { id } = parseRefreshToken(refreshTokenValue(cookie));

    await request(app).post('/api/v1/auth/logout').set('Cookie', cookie).expect(200);

    const session = await Session.findById(id);
    expect(session.status).toBe('revoked');
    expect(session.revokedReason).toBe('logout');
  });

  it('is idempotent: no cookie, or a cookie already used', async () => {
    await request(app).post('/api/v1/auth/logout').expect(200);

    const { response } = await register(app);
    const cookie = refreshCookieFrom(response);

    await request(app).post('/api/v1/auth/logout').set('Cookie', cookie).expect(200);
    await request(app).post('/api/v1/auth/logout').set('Cookie', cookie).expect(200);
  });

  it('leaves other devices signed in', async () => {
    const email = 'multi.device@example.com';
    await register(app, { email });
    const second = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'Passw0rd123' })
      .expect(200);
    const third = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'Passw0rd123' })
      .expect(200);

    await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', refreshCookieFrom(second))
      .expect(200);

    await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookieFrom(second))
      .expect(401);
    await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookieFrom(third))
      .expect(200);
  });
});
