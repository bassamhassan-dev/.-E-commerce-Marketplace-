import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import {
  authHeader,
  login,
  register,
  uniqueEmail,
  verificationTokenFrom,
} from '../helpers/auth.js';

const { app, mailer } = buildTestApp();

function verify(token) {
  return request(app).post('/api/v1/auth/verify-email').send({ token });
}

describe('email confirmation', () => {
  it('sends a confirmation link when an account is created', async () => {
    const { payload } = await register(app);
    const mail = mailer.outbox.at(-1);

    expect(mail.to).toBe(payload.email);
    expect(mail.text).toContain('http://localhost:5173/verify-email?token=');
    expect(verificationTokenFrom(mailer)).toBeTruthy();
  });

  it('confirms the email with the mailed token', async () => {
    const { payload } = await register(app);
    const token = verificationTokenFrom(mailer);

    const response = await verify(token).expect(200);

    expect(response.body.data).toEqual({ verified: true, email: payload.email });

    const stored = await User.findOne({ email: payload.email });
    expect(stored.emailVerifiedAt).toBeInstanceOf(Date);

    const loginResponse = await login(app, { email: payload.email }).expect(200);
    expect(loginResponse.body.data.user.emailVerified).toBe(true);
  });

  it('accepts a confirmation token once', async () => {
    await register(app);
    const token = verificationTokenFrom(mailer);

    await verify(token).expect(200);
    const second = await verify(token).expect(400);

    expect(second.body.error.code).toBe('EMAIL_VERIFICATION_INVALID');
  });

  it('rejects an expired token', async () => {
    const { payload } = await register(app);
    const token = verificationTokenFrom(mailer);

    await User.updateOne(
      { email: payload.email },
      { $set: { emailVerificationExpiresAt: new Date(Date.now() - 1000) } },
    );

    const response = await verify(token).expect(400);
    expect(response.body.error.code).toBe('EMAIL_VERIFICATION_INVALID');
  });

  it('rejects a token that was never issued', async () => {
    const response = await verify('a'.repeat(64)).expect(400);
    expect(response.body.error.code).toBe('EMAIL_VERIFICATION_INVALID');
  });

  it('resends a fresh link and retires the old one', async () => {
    const { payload } = await register(app);
    const firstToken = verificationTokenFrom(mailer);
    const { body } = await login(app, { email: payload.email }).expect(200);

    await request(app)
      .post('/api/v1/auth/verify-email/resend')
      .set(authHeader(body.data.accessToken))
      .expect(200);

    const secondToken = verificationTokenFrom(mailer);
    expect(secondToken).not.toBe(firstToken);

    await verify(firstToken).expect(400);
    await verify(secondToken).expect(200);
  });

  it('refuses to resend once the email is confirmed', async () => {
    const { payload } = await register(app);
    await verify(verificationTokenFrom(mailer)).expect(200);

    const { body } = await login(app, { email: payload.email }).expect(200);
    const response = await request(app)
      .post('/api/v1/auth/verify-email/resend')
      .set(authHeader(body.data.accessToken))
      .expect(409);

    expect(response.body.error.code).toBe('EMAIL_ALREADY_VERIFIED');
  });

  it('needs a signed-in account to resend', async () => {
    await request(app).post('/api/v1/auth/verify-email/resend').expect(401);
  });

  it('keeps a new account usable before the email is confirmed', async () => {
    const email = uniqueEmail('unconfirmed');
    await register(app, { email });

    await login(app, { email }).expect(200);
  });
});
