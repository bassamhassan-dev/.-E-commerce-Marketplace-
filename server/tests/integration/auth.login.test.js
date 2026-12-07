import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader, createUser, login, refreshCookieFrom, uniqueEmail } from '../helpers/auth.js';

const { app } = buildTestApp();

describe('POST /api/v1/auth/login', () => {
  it('returns an access token and a refresh cookie', async () => {
    const user = await createUser();

    const response = await login(app, { email: user.email }).expect(200);

    expect(response.body.data.user).toMatchObject({ id: String(user._id), email: user.email });
    expect(response.body.data.accessToken).toBeTruthy();
    expect(refreshCookieFrom(response)).toMatch(/^refresh_token=.+/);
  });

  it('accepts the returned token on a protected route', async () => {
    const user = await createUser({ role: 'seller' });

    const response = await login(app, { email: user.email }).expect(200);

    const me = await request(app)
      .get('/api/v1/auth/me')
      .set(authHeader(response.body.data.accessToken))
      .expect(200);

    expect(me.body.data.user).toMatchObject({ id: String(user._id), role: 'seller' });
  });

  it('records the login time', async () => {
    const user = await createUser();

    expect(user.lastLoginAt).toBeUndefined();
    await login(app, { email: user.email }).expect(200);

    const stored = await User.findById(user._id);
    expect(stored.lastLoginAt).toBeInstanceOf(Date);
  });

  it('rejects a wrong password', async () => {
    const user = await createUser();

    const response = await login(app, { email: user.email, password: 'WrongPass123' }).expect(401);

    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('answers the same way for an email that does not exist', async () => {
    const existing = await createUser();

    const wrongPassword = await login(app, { email: existing.email, password: 'WrongPass123' });
    const unknownEmail = await login(app, { email: uniqueEmail('ghost') });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error).toEqual(wrongPassword.body.error);
  });

  it('validates the body before touching the database', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email' })
      .expect(422);

    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'body.email' }),
        expect.objectContaining({ field: 'body.password' }),
      ]),
    );
  });
});
