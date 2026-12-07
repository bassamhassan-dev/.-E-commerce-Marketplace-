import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import { PASSWORD, refreshCookieFrom, uniqueEmail } from '../helpers/auth.js';

const { app } = buildTestApp();

function registerRequest(overrides = {}) {
  return request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Mona Ali', email: uniqueEmail('register'), password: PASSWORD, ...overrides });
}

describe('POST /api/v1/auth/register', () => {
  it('creates a customer account and signs them in', async () => {
    const email = uniqueEmail('register');
    const response = await registerRequest({ email }).expect(201);

    expect(response.body.data.user).toMatchObject({ name: 'Mona Ali', email, role: 'customer' });
    expect(response.body.data.user.id).toBeTruthy();
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.body.data.accessToken).toBeTruthy();
    expect(response.body.data.expiresIn).toBe('15m');
    expect(refreshCookieFrom(response)).toMatch(/^refresh_token=.+/);
  });

  it('sets the refresh cookie httpOnly and scoped to the auth routes', async () => {
    const response = await registerRequest().expect(201);
    const setCookie = (response.headers['set-cookie'] ?? []).join(';');

    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Path=/api/v1/auth');
    expect(setCookie).toContain('SameSite=Lax');
  });

  it('stores the password as a bcrypt hash, never in clear text', async () => {
    const email = uniqueEmail('register');
    await registerRequest({ email }).expect(201);

    const stored = await User.findOne({ email }).select('+passwordHash');

    expect(stored.passwordHash).not.toBe(PASSWORD);
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('lets a seller register', async () => {
    const response = await registerRequest({ role: 'seller' }).expect(201);

    expect(response.body.data.user.role).toBe('seller');
  });

  it('refuses to register an admin', async () => {
    const response = await registerRequest({ role: 'admin' }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      { field: 'body.role', message: expect.stringContaining('Invalid enum value') },
    ]);
  });

  it('refuses a second account with the same email', async () => {
    const email = uniqueEmail('register');
    await registerRequest({ email }).expect(201);

    const response = await registerRequest({ email }).expect(409);

    expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
  });

  it('normalises the email to lower case', async () => {
    const response = await registerRequest({ email: 'Mona.Ali@Example.COM' }).expect(201);

    expect(response.body.data.user.email).toBe('mona.ali@example.com');
  });

  it('ignores fields that are not in the schema', async () => {
    const email = uniqueEmail('register');
    await registerRequest({ email, isAdmin: true, passwordResetTokenHash: 'x' }).expect(201);

    const stored = await User.findOne({ email });

    expect(stored.isAdmin).toBeUndefined();
    expect(stored.role).toBe('customer');
    expect(stored.passwordResetTokenHash).toBeUndefined();
  });

  it('rejects a weak password with the field named', async () => {
    const response = await registerRequest({ password: 'short' }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.map((detail) => detail.field)).toContain('body.password');
  });

  it('rejects an invalid email', async () => {
    const response = await registerRequest({ email: 'not-an-email' }).expect(422);

    expect(response.body.error.details).toEqual([expect.objectContaining({ field: 'body.email' })]);
  });

  it('rejects a missing name', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: uniqueEmail('register'), password: PASSWORD })
      .expect(422);

    expect(response.body.error.details).toEqual([expect.objectContaining({ field: 'body.name' })]);
  });
});
