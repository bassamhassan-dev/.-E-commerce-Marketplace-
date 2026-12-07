import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import {
  PASSWORD,
  authHeader,
  createUser,
  login,
  refreshCookieFrom,
  register,
  uniqueEmail,
} from '../helpers/auth.js';

const { app, mailer } = buildTestApp();

const NEW_PASSWORD = 'NewPassw0rd456';

function lastResetToken() {
  const mail = mailer.outbox.at(-1);
  const match = mail?.text.match(/token=([A-Za-z0-9_-]+)/);
  return match?.[1];
}

/** Returns the supertest request itself, so a test can chain `.expect()`. */
function requestReset(email) {
  mailer.clearOutbox();
  return request(app).post('/api/v1/auth/forgot-password').send({ email });
}

describe('POST /api/v1/auth/forgot-password', () => {
  it('emails a reset link to an existing account', async () => {
    const user = await createUser();

    const response = await requestReset(user.email).expect(200);

    expect(response.body.data).toEqual({ sent: true });
    expect(mailer.outbox).toHaveLength(1);
    expect(mailer.outbox[0].to).toBe(user.email);
    expect(mailer.outbox[0].text).toContain('http://localhost:5173/reset-password?token=');
    expect(lastResetToken()).toBeTruthy();
  });

  it('answers exactly the same for an email that has no account, and sends nothing', async () => {
    const response = await requestReset(uniqueEmail('ghost')).expect(200);

    expect(response.body.data).toEqual({ sent: true });
    expect(mailer.outbox).toHaveLength(0);
  });

  it('stores only the hash of the reset token', async () => {
    const user = await createUser();
    await requestReset(user.email).expect(200);
    const token = lastResetToken();

    const stored = await User.findById(user._id).select('+passwordResetTokenHash');
    expect(stored.passwordResetTokenHash).toBeTruthy();
    expect(stored.passwordResetTokenHash).not.toBe(token);
  });
});

describe('POST /api/v1/auth/reset-password', () => {
  it('sets the new password and signs every device out', async () => {
    const { response: registered, payload } = await register(app);
    const oldCookie = refreshCookieFrom(registered);

    await requestReset(payload.email).expect(200);
    const token = lastResetToken();

    await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: NEW_PASSWORD })
      .expect(200);

    await login(app, { email: payload.email, password: PASSWORD }).expect(401);
    await login(app, { email: payload.email, password: NEW_PASSWORD }).expect(200);

    const staleSession = await request(app).post('/api/v1/auth/refresh').set('Cookie', oldCookie);
    expect(staleSession.status).toBe(401);
  });

  it('accepts a reset token once', async () => {
    const user = await createUser();
    await requestReset(user.email).expect(200);
    const token = lastResetToken();

    await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: NEW_PASSWORD })
      .expect(200);

    const second = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'AnotherPass789' })
      .expect(401);

    expect(second.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects an expired reset token', async () => {
    const user = await createUser();
    await requestReset(user.email).expect(200);
    const token = lastResetToken();

    await User.updateOne(
      { _id: user._id },
      { $set: { passwordResetExpiresAt: new Date(Date.now() - 1000) } },
    );

    const response = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: NEW_PASSWORD })
      .expect(401);

    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects a weak new password', async () => {
    const user = await createUser();
    await requestReset(user.email).expect(200);

    const response = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: lastResetToken(), password: '123' })
      .expect(422);

    expect(response.body.error.details.map((detail) => detail.field)).toContain('body.password');
  });
});

describe('PATCH /api/v1/auth/password', () => {
  it('changes the password and logs out the other devices only', async () => {
    const email = uniqueEmail('change');
    const { response: registered } = await register(app, { email });
    const currentDevice = refreshCookieFrom(registered);
    const otherDevice = refreshCookieFrom(await login(app, { email }).expect(200));
    const accessToken = registered.body.data.accessToken;

    await request(app)
      .patch('/api/v1/auth/password')
      .set(authHeader(accessToken))
      .set('Cookie', currentDevice)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
      .expect(200);

    await request(app).post('/api/v1/auth/refresh').set('Cookie', otherDevice).expect(401);
    await request(app).post('/api/v1/auth/refresh').set('Cookie', currentDevice).expect(200);
    await login(app, { email, password: PASSWORD }).expect(401);
    await login(app, { email, password: NEW_PASSWORD }).expect(200);
  });

  it('rejects a wrong current password', async () => {
    const user = await createUser();
    const response = await login(app, { email: user.email }).expect(200);

    const change = await request(app)
      .patch('/api/v1/auth/password')
      .set(authHeader(response.body.data.accessToken))
      .send({ currentPassword: 'WrongPass123', newPassword: NEW_PASSWORD })
      .expect(401);

    expect(change.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects reusing the same password', async () => {
    const user = await createUser();
    const response = await login(app, { email: user.email }).expect(200);

    const change = await request(app)
      .patch('/api/v1/auth/password')
      .set(authHeader(response.body.data.accessToken))
      .send({ currentPassword: PASSWORD, newPassword: PASSWORD })
      .expect(422);

    expect(change.body.error.details).toEqual([
      expect.objectContaining({ field: 'body.newPassword' }),
    ]);
  });

  it('requires authentication', async () => {
    const response = await request(app)
      .patch('/api/v1/auth/password')
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
      .expect(401);

    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });
});
