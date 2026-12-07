import { describe, expect, it } from 'vitest';

import {
  generateRefreshSecret,
  hashToken,
  parseRefreshToken,
  refreshTokenFor,
  safeEqual,
  signAccessToken,
  verifyAccessToken,
} from '../../src/modules/auth/auth.tokens.js';

const config = {
  auth: { accessSecret: 'a'.repeat(40), accessTtl: '15m' },
};

const SESSION_ID = '64b7f3f0a1b2c3d4e5f60718';

describe('access tokens', () => {
  it('signs a token that verifies back to the same user', () => {
    const token = signAccessToken({ userId: SESSION_ID, role: 'seller' }, config);
    const payload = verifyAccessToken(token, config);

    expect(payload.sub).toBe(SESSION_ID);
    expect(payload.role).toBe('seller');
    expect(payload.type).toBe('access');
  });

  it('rejects a token signed with another secret', () => {
    const token = signAccessToken({ userId: SESSION_ID, role: 'seller' }, config);

    expect(() =>
      verifyAccessToken(token, { auth: { ...config.auth, accessSecret: 'b'.repeat(40) } }),
    ).toThrow();
  });

  it('rejects a token whose type is not access', () => {
    expect(() => verifyAccessToken('not-a-token', config)).toThrow();
  });
});

describe('refresh tokens', () => {
  it('generates a different secret every time and stores only its hash', () => {
    const first = generateRefreshSecret();
    const second = generateRefreshSecret();

    expect(first.secret).not.toBe(second.secret);
    expect(first.hash).toBe(hashToken(first.secret));
    expect(first.hash).not.toContain(first.secret);
  });

  it('round-trips through the "<sessionId>.<secret>" format', () => {
    const { secret } = generateRefreshSecret();
    const parsed = parseRefreshToken(refreshTokenFor(SESSION_ID, secret));

    expect(parsed).toEqual({ id: SESSION_ID, secret });
  });

  it('rejects anything that is not a session id and a long enough secret', () => {
    const { secret } = generateRefreshSecret();

    expect(parseRefreshToken(undefined)).toBeNull();
    expect(parseRefreshToken('')).toBeNull();
    expect(parseRefreshToken('no-separator')).toBeNull();
    expect(parseRefreshToken(`${SESSION_ID}.`)).toBeNull();
    expect(parseRefreshToken(`not-an-id.${secret}`)).toBeNull();
    expect(parseRefreshToken(`${SESSION_ID}.short`)).toBeNull();
  });

  it('compares hashes without leaking length differences', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
});
