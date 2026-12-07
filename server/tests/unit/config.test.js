import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../../src/infrastructure/config/index.js';

const minimalEnv = {
  MONGODB_URI: 'mongodb://127.0.0.1:27017/marketplace',
  JWT_ACCESS_SECRET: 'a'.repeat(40),
  PAYOUT_ENCRYPTION_KEY: '0123456789abcdef'.repeat(4),
};

describe('config', () => {
  it('refuses to start when required variables are missing', () => {
    let error;
    try {
      loadConfig({});
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(ConfigError);
    expect(error.issues.join('\n')).toContain('MONGODB_URI');
    expect(error.issues.join('\n')).toContain('JWT_ACCESS_SECRET');
    expect(error.issues.join('\n')).toContain('PAYOUT_ENCRYPTION_KEY');
  });

  it('refuses to start without a payout encryption key', () => {
    const withoutKey = { ...minimalEnv };
    delete withoutKey.PAYOUT_ENCRYPTION_KEY;

    expect(() => loadConfig(withoutKey)).toThrow(ConfigError);
    expect(() => loadConfig({ ...minimalEnv, PAYOUT_ENCRYPTION_KEY: '' })).toThrow(ConfigError);
  });

  it('refuses a payout encryption key that is not 32 bytes', () => {
    expect(() => loadConfig({ ...minimalEnv, PAYOUT_ENCRYPTION_KEY: '0123456789abcdef' })).toThrow(
      ConfigError,
    );
  });

  it('rejects an access-token secret that is too short', () => {
    expect(() => loadConfig({ ...minimalEnv, JWT_ACCESS_SECRET: 'short' })).toThrow(ConfigError);
  });

  it('rejects an access-token lifetime that is not a duration', () => {
    expect(() => loadConfig({ ...minimalEnv, JWT_ACCESS_TTL: 'fifteen minutes' })).toThrow(
      ConfigError,
    );
  });

  it('applies documented defaults', () => {
    const config = loadConfig(minimalEnv);

    expect(config.port).toBe(4000);
    expect(config.apiPrefix).toBe('/api/v1');
    expect(config.auth.accessTtl).toBe('15m');
    expect(config.auth.refreshTtlDays).toBe(30);
    expect(config.auth.refreshCookie.name).toBe('refresh_token');
    expect(config.auth.refreshCookie.path).toBe('/api/v1/auth');
    expect(config.db.allowStandalone).toBe(false);
    expect(config.mail.smtp).toBeNull();
  });

  it('turns the cookie secure by default only in production', () => {
    expect(loadConfig(minimalEnv).auth.refreshCookie.secure).toBe(false);
    expect(
      loadConfig({
        ...minimalEnv,
        NODE_ENV: 'production',
        SMTP_HOST: 'smtp.test',
        MAIL_FROM: 'a@b.c',
      }).auth.refreshCookie.secure,
    ).toBe(true);
  });

  it('splits CORS origins and trims them', () => {
    const config = loadConfig({
      ...minimalEnv,
      CORS_ORIGINS: 'http://localhost:5173, https://shop.example.com',
    });

    expect(config.cors.origins).toEqual(['http://localhost:5173', 'https://shop.example.com']);
  });

  it('keeps rate limiting off in tests unless asked for', () => {
    expect(loadConfig({ ...minimalEnv, NODE_ENV: 'test' }).rateLimit.enabled).toBe(false);
    expect(
      loadConfig({ ...minimalEnv, NODE_ENV: 'test', RATE_LIMIT_ENABLED: 'true' }).rateLimit.enabled,
    ).toBe(true);
    expect(loadConfig({ ...minimalEnv, NODE_ENV: 'development' }).rateLimit.enabled).toBe(true);
  });

  it('requires SMTP and a sender in production', () => {
    let error;
    try {
      loadConfig({ ...minimalEnv, NODE_ENV: 'production' });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(ConfigError);
    expect(error.issues.join('\n')).toContain('SMTP_HOST');
    expect(error.issues.join('\n')).toContain('MAIL_FROM');
  });

  it('rejects a boolean flag it does not understand', () => {
    expect(() => loadConfig({ ...minimalEnv, MONGODB_ALLOW_STANDALONE: 'maybe' })).toThrow(
      ConfigError,
    );
  });

  it('returns a frozen object', () => {
    const config = loadConfig(minimalEnv);

    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.auth)).toBe(true);
  });
});
