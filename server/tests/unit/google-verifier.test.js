import { describe, expect, it } from 'vitest';

import { createGoogleVerifier } from '../../src/modules/auth/google.service.js';

/**
 * The real verifier, not the fake the integration tests hand in: these two cases
 * are refused before any key is fetched, so they prove the check is wired to
 * Google's keys and not to a branch that quietly accepts anything.
 */
describe('the Google ID token verifier', () => {
  const verify = createGoogleVerifier({ clientId: 'test-client-id.apps.googleusercontent.com' });

  it('refuses something that is not a token at all', async () => {
    await expect(verify('not-a-token')).rejects.toMatchObject({ code: 'GOOGLE_TOKEN_INVALID' });
  });

  it('refuses a token signed with no key, even when it claims the right issuer and audience', async () => {
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const token = [
      encode({ alg: 'none', typ: 'JWT' }),
      encode({
        sub: 'google-sub-1',
        email: 'google.user@example.com',
        email_verified: true,
        iss: 'https://accounts.google.com',
        aud: 'test-client-id.apps.googleusercontent.com',
        exp: Math.floor(Date.now() / 1000) + 600,
      }),
      '',
    ].join('.');

    await expect(verify(token)).rejects.toMatchObject({ code: 'GOOGLE_TOKEN_INVALID' });
  });
});
