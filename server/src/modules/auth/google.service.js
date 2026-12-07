import { createRemoteJWKSet, jwtVerify } from 'jose';

import { AppError } from '../../shared/errors/app-error.js';

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

let googleKeys = null;

/** Google's published signing keys, fetched once and refreshed by jose as they rotate. */
function keys() {
  googleKeys ??= createRemoteJWKSet(new URL(GOOGLE_JWKS_URL));

  return googleKeys;
}

/**
 * Verifies a Google ID token and returns the identity it proves.
 *
 * The signature, the issuer, the audience and the expiry are all checked by
 * `jwtVerify` against Google's own keys: a token minted for another app, an
 * expired one, or one signed with the wrong key never gets past this. What comes
 * back is only what Google signed - the caller still decides what to do with it.
 */
export function createGoogleVerifier({ clientId }) {
  return async function verifyGoogleIdToken(idToken) {
    let payload;

    try {
      ({ payload } = await jwtVerify(idToken, keys(), {
        issuer: GOOGLE_ISSUERS,
        audience: clientId,
      }));
    } catch {
      throw new AppError('GOOGLE_TOKEN_INVALID', 'This Google token is not valid');
    }

    if (!payload.sub || !payload.email) {
      throw new AppError('GOOGLE_TOKEN_INVALID', 'This Google token carries no account');
    }

    return {
      subject: payload.sub,
      email: String(payload.email).trim().toLowerCase(),
      emailVerified: payload.email_verified === true || payload.email_verified === 'true',
      name: typeof payload.name === 'string' ? payload.name.trim() : null,
    };
  };
}
