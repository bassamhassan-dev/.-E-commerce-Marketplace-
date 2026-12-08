import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { User } from '../../src/modules/user/user.model.js';
import { AppError } from '../../src/shared/errors/app-error.js';
import { buildTestApp } from '../helpers/app.js';
import { PASSWORD, authHeader, createUser, login } from '../helpers/auth.js';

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

describe('linking Google to the account that is already signed in', () => {
  const mine = {
    subject: 'google-sub-mine',
    email: 'mine@example.com',
    emailVerified: true,
    name: 'Mine',
  };

  function verifier() {
    return async (idToken) => {
      if (idToken === `token-for-${mine.subject}`) return mine;
      if (idToken === `token-for-${identity.subject}`) return identity;
      if (idToken === 'token-for-google-sub-g') {
        return { subject: 'google-sub-g', email: 'gonly@example.com', emailVerified: true, name: 'G' };
      }
      throw new AppError('GOOGLE_TOKEN_INVALID');
    };
  }

  const appForLink = () =>
    buildTestApp({ env: { GOOGLE_CLIENT_ID: CLIENT_ID }, googleVerifier: verifier() });

  async function sessionFor(app, user) {
    const response = await login(app, { email: user.email }).expect(200);
    return response.body.data.accessToken;
  }

  function linkRequest(app, token, idToken = `token-for-${mine.subject}`) {
    return request(app).post('/api/v1/auth/google/link').set(authHeader(token)).send({ idToken });
  }

  it('binds the identity to the signed-in account and signs into that same account afterwards', async () => {
    const { app } = appForLink();
    const seller = await createUser({ email: 'seller.link@example.com', role: 'seller' });
    const token = await sessionFor(app, seller);

    const response = await linkRequest(app, token).expect(200);

    expect(response.body.data.user.googleLinked).toBe(true);
    expect(response.body.data.user.googleEmail).toBe(mine.email);

    const stored = await User.findById(seller._id);
    expect(stored.googleId).toBe(mine.subject);

    // The next Google sign-in finds the link, so it lands in this account.
    const signIn = await request(app)
      .post('/api/v1/auth/google')
      .send({ idToken: `token-for-${mine.subject}` })
      .expect(200);

    expect(signIn.body.data.user.id).toBe(String(seller._id));
    expect(signIn.body.data.user.role).toBe('seller');
  });

  it('refuses an identity that is already bound to a different account, and moves nothing', async () => {
    const { app } = appForLink();
    const owner = await createUser({ email: 'owner@example.com' });
    const other = await createUser({ email: 'other@example.com' });

    await User.findByIdAndUpdate(owner._id, { googleId: mine.subject, googleEmail: mine.email });

    const token = await sessionFor(app, other);
    const response = await linkRequest(app, token).expect(409);

    expect(response.body.error.code).toBe('GOOGLE_ACCOUNT_TAKEN');
    expect((await User.findById(owner._id)).googleId).toBe(mine.subject);
    expect((await User.findById(other._id)).googleId).toBeUndefined();
  });

  it('leaves the account untouched when the Google token is not valid', async () => {
    const { app } = appForLink();
    const user = await createUser({ email: 'untouched@example.com' });
    const token = await sessionFor(app, user);

    // The token fails before Google is even asked: the request is rejected and the
    // account is left exactly as it was.
    await linkRequest(app, token, 'not-a-google-token').expect(422);

    const stored = await User.findById(user._id);
    expect(stored.googleId).toBeUndefined();
    expect(stored.googleEmail).toBeUndefined();
  });

  it('will not link without a session of its own', async () => {
    const { app } = appForLink();
    await createUser({ email: 'anon@example.com' });

    await request(app)
      .post('/api/v1/auth/google/link')
      .send({ idToken: `token-for-${mine.subject}` })
      .expect(401);
  });

  it('unlinks, and refuses to unlink when Google is the only way in', async () => {
    const { app } = appForLink();
    const user = await createUser({ email: 'unlink@example.com' });
    const token = await sessionFor(app, user);

    await linkRequest(app, token).expect(200);
    await request(app).delete('/api/v1/auth/google/link').set(authHeader(token)).expect(200);

    const after = await User.findById(user._id);
    expect(after.googleId).toBeUndefined();

    // An account created by Google has no password: removing the link would lock
    // it out of itself, so it is refused.
    const googleOnly = await User.create({
      name: 'G',
      email: 'gonly@example.com',
      googleId: 'google-sub-g',
      emailVerifiedAt: new Date(),
    });

    const signedIn = await request(app)
      .post('/api/v1/auth/google')
      .send({ idToken: 'token-for-google-sub-g' })
      .expect(200);

    const googleToken = signedIn.body.data.accessToken;

    const refused = await request(app)
      .delete('/api/v1/auth/google/link')
      .set(authHeader(googleToken))
      .expect(409);

    expect(refused.body.error.code).toBe('GOOGLE_LINK_ONLY_SIGN_IN');
    expect((await User.findById(googleOnly._id)).googleId).toBe('google-sub-g');
  });
});
