import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { User } from '../../src/modules/user/user.model.js';
import { AppError } from '../../src/shared/errors/app-error.js';
import { buildTestApp } from '../helpers/app.js';
import { PASSWORD, createUser, login } from '../helpers/auth.js';

const CLIENT_ID = 'test-client-id.apps.googleusercontent.com';

const identity = {
  subject: 'google-sub-1',
  email: 'google.user@example.com',
  emailVerified: true,
  name: 'Google User',
};

/**
 * Stands in for Google: it answers only the token minted for its own subject, the
 * way the real verifier answers only a token Google signed for this client id.
 */
function verifierFor(who) {
  return async (idToken) => {
    if (idToken !== `token-for-${who.subject}`) {
      throw new AppError('GOOGLE_TOKEN_INVALID');
    }

    return who;
  };
}

function signIn(app, idToken = `token-for-${identity.subject}`) {
  return request(app).post('/api/v1/auth/google').send({ idToken });
}

function appWith(who = identity, env = { GOOGLE_CLIENT_ID: CLIENT_ID }) {
  return buildTestApp({ env, googleVerifier: verifierFor(who) });
}

describe('signing in with Google', () => {
  it('creates the account on the first sign-in and finds it again the second time', async () => {
    const { app } = appWith();

    const first = await signIn(app).expect(200);

    expect(first.body.data.user.email).toBe(identity.email);
    expect(first.body.data.accessToken).toBeTruthy();
    expect(first.headers['set-cookie'].join(';')).toContain('refresh_token=');

    const stored = await User.findOne({ email: identity.email }).select('+passwordHash');
    expect(stored.googleId).toBe(identity.subject);
    expect(stored.emailVerifiedAt).toBeInstanceOf(Date);
    // No password until the person sets one.
    expect(stored.passwordHash).toBeUndefined();

    await signIn(app).expect(200);
    expect(await User.countDocuments({ email: identity.email })).toBe(1);
  });

  it('links an existing password account with the same email instead of duplicating it', async () => {
    const { app } = appWith();
    const existing = await createUser({ email: identity.email });

    const response = await signIn(app).expect(200);

    expect(response.body.data.user.id).toBe(String(existing._id));
    expect(await User.countDocuments({ email: identity.email })).toBe(1);
    expect((await User.findById(existing._id)).googleId).toBe(identity.subject);

    // The password they already had still works after the link.
    await login(app, { email: identity.email, password: PASSWORD }).expect(200);
  });

  it('refuses an email Google has not confirmed', async () => {
    const { app } = appWith({ ...identity, emailVerified: false });

    const response = await signIn(app).expect(401);

    expect(response.body.error.code).toBe('GOOGLE_EMAIL_NOT_VERIFIED');
    expect(await User.countDocuments()).toBe(0);
  });

  it('refuses to link an email that already belongs to another Google account', async () => {
    const { app } = appWith();
    await createUser({ email: identity.email });
    await User.updateOne({ email: identity.email }, { $set: { googleId: 'a-different-subject' } });

    const response = await signIn(app).expect(409);

    expect(response.body.error.code).toBe('GOOGLE_ACCOUNT_TAKEN');
    expect((await User.findOne({ email: identity.email })).googleId).toBe('a-different-subject');
  });

  it('says Google sign-in is off when the server has no client id', async () => {
    const { app } = appWith(identity, {});

    const response = await signIn(app).expect(503);

    expect(response.body.error.code).toBe('GOOGLE_SIGN_IN_DISABLED');
    expect(await User.countDocuments()).toBe(0);
  });

  it('refuses a token the verifier does not accept', async () => {
    const { app } = appWith();

    const response = await signIn(app, 'not-a-real-token-but-long-enough').expect(401);

    expect(response.body.error.code).toBe('GOOGLE_TOKEN_INVALID');
    expect(await User.countDocuments()).toBe(0);
  });

  it('does not let a Google-only account sign in with a password', async () => {
    const { app } = appWith();
    await signIn(app).expect(200);

    const response = await login(app, { email: identity.email, password: PASSWORD }).expect(401);

    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});
