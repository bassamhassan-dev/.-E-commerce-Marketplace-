import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';

const ISSUER = 'marketplace-api';

/** Short-lived access token: signed, stateless, 15 minutes by default. */
export function signAccessToken({ userId, role }, config) {
  return jwt.sign({ sub: String(userId), role, type: 'access' }, config.auth.accessSecret, {
    expiresIn: config.auth.accessTtl,
    issuer: ISSUER,
  });
}

export function verifyAccessToken(token, config) {
  const payload = jwt.verify(token, config.auth.accessSecret, { issuer: ISSUER });

  if (payload.type !== 'access') {
    throw new jwt.JsonWebTokenError('Wrong token type');
  }

  return payload;
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

/** Refresh tokens are opaque random secrets, not JWTs, so they can be revoked. */
export function generateRefreshSecret() {
  const secret = randomBytes(48).toString('base64url');
  return { secret, hash: hashToken(secret) };
}

export function refreshTokenFor(sessionId, secret) {
  return `${sessionId}.${secret}`;
}

const OBJECT_ID = /^[a-f0-9]{24}$/i;

export function parseRefreshToken(token) {
  if (typeof token !== 'string') return null;

  const separator = token.indexOf('.');
  if (separator <= 0 || separator === token.length - 1) return null;

  const id = token.slice(0, separator);
  const secret = token.slice(separator + 1);

  if (!OBJECT_ID.test(id) || secret.length < 20) return null;

  return { id, secret };
}

export function safeEqual(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);

  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
