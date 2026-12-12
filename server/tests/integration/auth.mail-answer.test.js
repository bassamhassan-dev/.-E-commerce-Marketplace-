import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { loadConfig } from '../../src/infrastructure/config/index.js';
import { createMailer } from '../../src/infrastructure/mail/index.js';
import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader, register, uniqueEmail } from '../helpers/auth.js';
import { stubProvider, testMailer } from '../helpers/mail.js';

/**
 * Signing up and resetting a password are answers about the account, not about
 * the mail server. The token is written before the message is handed over, so
 * the request is finished the moment that write is done: a mail host that never
 * answers used to add its whole connect timeout to the person's wait, which was
 * ten seconds on the live site.
 */
describe('the auth flows while the mail server does not answer', () => {
  it('answers a sign-up, and keeps the token the message carries', async () => {
    const mailer = testMailer();
    const { app } = buildTestApp({ mailer });
    mailer.silent = true;

    const email = uniqueEmail('signup');
    const started = Date.now();
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Slow Mail', email, password: 'Passw0rd123' })
      .expect(201);
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(3000);

    // The account can still be verified when the message finally goes out.
    const user = await User.findOne({ email }).select(
      '+emailVerificationTokenHash +emailVerificationExpiresAt',
    );
    expect(user.emailVerificationTokenHash).toBeTruthy();
    expect(response.body.data.accessToken).toBeTruthy();
  });

  it('answers a resend of the verification email', async () => {
    const mailer = testMailer();
    const { app } = buildTestApp({ mailer });
    const { response } = await register(app);
    const token = response.body.data.accessToken;
    mailer.silent = true;

    const started = Date.now();
    await request(app).post('/api/v1/auth/verify-email/resend').set(authHeader(token)).expect(200);
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(3000);
  });

  it('answers a password reset request, and writes the reset token', async () => {
    const mailer = testMailer();
    const { app } = buildTestApp({ mailer });
    const { payload } = await register(app);
    mailer.silent = true;

    const started = Date.now();
    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: payload.email })
      .expect(200);
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(3000);

    const user = await User.findOne({ email: payload.email }).select(
      '+passwordResetTokenHash +passwordResetExpiresAt',
    );
    expect(user.passwordResetTokenHash).toBeTruthy();
    expect(user.passwordResetExpiresAt.getTime()).toBeGreaterThan(Date.now());
  });
});

/**
 * The provider refusing the message is the same class of event as the mail
 * server not answering: the token is already written, the person has their
 * answer, and the only thing that failed is delivery.
 */
describe('the auth flows when the provider refuses the message', () => {
  it('answers a password reset request while the provider returns 500', async () => {
    const provider = await stubProvider(() => ({
      status: 500,
      body: '{"code":"internal_error","message":"Internal server error"}',
    }));

    const env = { ...process.env };
    delete env.SMTP_HOST;

    const mailer = createMailer(
      loadConfig({
        ...env,
        NODE_ENV: 'development',
        BREVO_API_KEY: 'test-key',
        BREVO_API_URL: provider.url,
        MAIL_FROM: 'Dokkan <no-reply@dokkan.example>',
      }),
      { info() {}, debug() {}, error() {}, fatal() {}, trace() {}, warn() {} },
    );

    const { app } = buildTestApp({ mailer });
    const { payload } = await register(app);

    const started = Date.now();
    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: payload.email })
      .expect(200);
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(3000);

    // The reset token is there whatever the provider said, so the link in the
    // message works the moment delivery succeeds.
    const user = await User.findOne({ email: payload.email }).select('+passwordResetTokenHash');
    expect(user.passwordResetTokenHash).toBeTruthy();

    await provider.close();
  });
});
