import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Session } from '../../src/modules/auth/session.model.js';
import { parseRefreshToken } from '../../src/modules/auth/auth.tokens.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader, refreshCookieFrom, refreshTokenValue, register } from '../helpers/auth.js';

const { app } = buildTestApp();

async function freshSession() {
  const { response } = await register(app);
  return { cookie: refreshCookieFrom(response), accessToken: response.body.data.accessToken };
}

function refreshWith(cookie) {
  return request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
}

describe('POST /api/v1/auth/refresh', () => {
  it('rotates the token and returns a usable access token', async () => {
    const { cookie } = await freshSession();

    const response = await refreshWith(cookie).expect(200);
    const nextCookie = refreshCookieFrom(response);

    expect(nextCookie).toBeTruthy();
    expect(nextCookie).not.toBe(cookie);

    await request(app)
      .get('/api/v1/auth/me')
      .set(authHeader(response.body.data.accessToken))
      .expect(200);
  });

  it('keeps one session chain across rotations', async () => {
    const { cookie } = await freshSession();
    const firstId = parseRefreshToken(refreshTokenValue(cookie)).id;

    const second = refreshCookieFrom(await refreshWith(cookie).expect(200));
    const secondId = parseRefreshToken(refreshTokenValue(second)).id;

    const first = await Session.findById(firstId);
    const next = await Session.findById(secondId);

    expect(next.family).toBe(first.family);
    expect(first.status).toBe('rotated');
    expect(next.status).toBe('active');
  });

  it('revokes the whole chain when a rotated token is used again', async () => {
    const { cookie: first } = await freshSession();
    const second = refreshCookieFrom(await refreshWith(first).expect(200));

    const reuse = await refreshWith(first).expect(401);
    expect(reuse.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    // the token the legitimate client is holding is dead too
    const afterReuse = await refreshWith(second).expect(401);
    expect(afterReuse.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('rejects a request with no refresh cookie', async () => {
    const response = await request(app).post('/api/v1/auth/refresh').expect(401);

    expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('rejects a token that is not in the expected format', async () => {
    const response = await refreshWith('refresh_token=garbage').expect(401);

    expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('rejects a guessed session id without touching the real session', async () => {
    const { cookie } = await freshSession();
    const { id } = parseRefreshToken(refreshTokenValue(cookie));

    const tampered = `refresh_token=${id}.${'a'.repeat(64)}`;
    await refreshWith(tampered).expect(401);

    // the legitimate token still works: guessing an id cannot log anyone out
    await refreshWith(cookie).expect(200);
  });

  it('rejects an expired session', async () => {
    const { cookie } = await freshSession();
    const { id } = parseRefreshToken(refreshTokenValue(cookie));

    await Session.updateOne({ _id: id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });

    const response = await refreshWith(cookie).expect(401);
    expect(response.body.error.code).toBe('REFRESH_TOKEN_EXPIRED');
  });
});
