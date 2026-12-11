import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

import { parseEncryptionKey } from '../../shared/crypto/field-encryption.js';

/**
 * Configuration is read once, validated at boot, and frozen.
 * If anything is missing or malformed the process refuses to start,
 * instead of failing later at the first request that needs the value.
 */

const ENV_FILE_PATH = fileURLToPath(new URL('../../../.env', import.meta.url));

let dotenvLoaded = false;

/**
 * The model names this code ships with.
 *
 * Exported because the AI service retries with them when a deployment has
 * pinned a model the provider has since retired: one constant, so the fallback
 * and the default can never drift apart.
 */
export const DEFAULT_AI_MODEL = 'gemini-3.8-flash';
export const DEFAULT_AI_EMBED_MODEL = 'gemini-embedding-001';

/**
 * The text models asked, in order, when the preferred one is busy.
 *
 * One model under load is the whole feature down, so a refusal is answered by
 * the next name on the same key and the same free tier: nothing to buy, no
 * second provider, no second key. Smallest and oldest last, because a model
 * that is not the newest is the one least likely to be the one everybody is
 * queueing for. A name the provider has dropped costs one 404 and the chain
 * moves on, so a wrong guess here degrades to the shipped default, not to an
 * outage.
 */
export const AI_FALLBACK_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash-lite'];

export class ConfigError extends Error {
  constructor(issues) {
    super(`Invalid environment configuration:\n${issues.map((line) => `  - ${line}`).join('\n')}`);
    this.name = 'ConfigError';
    this.issues = issues;
  }
}

const bool = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0', 'yes', 'no', 'on', 'off'])])
  .transform((value) => value === true || ['true', '1', 'yes', 'on'].includes(value));

const optionalBool = z.preprocess((value) => (value === '' ? undefined : value), bool.optional());
const optionalString = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_PREFIX: z
    .string()
    .regex(/^\/[a-z0-9/_-]*$/i, 'API_PREFIX must start with "/"')
    .default('/api/v1'),

  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  MONGODB_ALLOW_STANDALONE: bool.default(false),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
  JWT_ACCESS_TTL: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_ACCESS_TTL must look like 900s, 15m, 2h or 1d')
    .default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),

  // Google sign-in stays off until a client id exists: without it the API behaves
  // exactly as before. The secret is kept for the flows that need it later and
  // never reaches a browser.
  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,

  // Required on purpose: without a key the payout account number would have to
  // be stored as plain text, so the server refuses to start instead.
  PAYOUT_ENCRYPTION_KEY: z
    .string()
    .min(1, 'PAYOUT_ENCRYPTION_KEY is required')
    .refine((value) => {
      try {
        parseEncryptionKey(value);
        return true;
      } catch {
        return false;
      }
    }, 'PAYOUT_ENCRYPTION_KEY must decode to 32 bytes (64 hex characters, or base64)'),

  // The rate a seller gets until an admin sets one for them, in basis points.
  // 500 = 5%. Integer, never a percentage float.
  COMMISSION_DEFAULT_RATE_BPS: z.coerce.number().int().min(0).max(10000).default(500),

  COOKIE_DOMAIN: optionalString,
  COOKIE_SECURE: optionalBool,
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(1),

  RATE_LIMIT_ENABLED: optionalBool,
  RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  RATE_LIMIT_API_MAX: z.coerce.number().int().min(1).max(1000000).default(3000),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).max(100000).default(30),
  RATE_LIMIT_AUTH_IP_MAX: z.coerce.number().int().min(1).max(1000000).default(300),
  RATE_LIMIT_REFRESH_MAX: z.coerce.number().int().min(1).max(100000).default(60),
  RATE_LIMIT_AI_MAX: z.coerce.number().int().min(1).max(100000).default(20),
  RATE_LIMIT_FEEDBACK_MAX: z.coerce.number().int().min(1).max(100000).default(10),
  RATE_LIMIT_CHAT_MAX: z.coerce.number().int().min(1).max(100000).default(60),

  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  // The API document and its Swagger UI. On everywhere except production, where
  // it is opt-in: a deployment that has not asked for it answers 404.
  DOCS_ENABLED: optionalBool,

  GEMINI_API_KEY: z.string().trim().optional(),
  // Pinned to a model that is on the provider's current price list. The old
  // default, gemini-2.5-flash, is no longer listed there, so a fresh key would
  // have failed on the first call with nothing to explain it.
  AI_MODEL: z.string().trim().default(DEFAULT_AI_MODEL),
  // Comma-separated, in the order they are tried. The default in code is the
  // free tier on the same key; a deployment can reorder it without a release.
  AI_FALLBACK_MODELS: z.string().trim().default(AI_FALLBACK_MODELS.join(',')),
  AI_EMBED_MODEL: z.string().trim().default(DEFAULT_AI_EMBED_MODEL),
  // The free tier counts every embedded text against a per-minute quota, so the
  // catalogue is filled a slice at a time. Below the provider's own limit on
  // purpose: a search that trips the quota returns nothing to compare against.
  AI_EMBED_PER_MINUTE: z.coerce.number().int().min(1).max(10000).default(90),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(15000),
  // A sheet call carries several rows and is slower than a single description:
  // measured on the live model, four rows take 8.9s to 11.6s. The same fifteen
  // seconds would abort a normal sheet, so the sheet gets its own, longer
  // budget while every other call keeps the short one.
  AI_SHEET_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(25000),
  CLOUDINARY_CLOUD_NAME: optionalString,
  CLOUDINARY_API_KEY: optionalString,
  CLOUDINARY_API_SECRET: optionalString,

  // The storefront's read cache, over Upstash's REST API. Both or neither:
  // without them every read goes to the database, which is what the API did
  // before the cache existed, so a missing cache is never a broken deploy.
  UPSTASH_REDIS_REST_URL: optionalString,
  UPSTASH_REDIS_REST_TOKEN: optionalString,
  // Short on purpose: the TTL covers catalogue changes (a product taken down,
  // a shop closed), which the cache cannot be told about; an admin save on the
  // shelves clears the cache instead of waiting this out.
  MERCH_CACHE_TTL_SECONDS: z.coerce.number().int().min(1).max(600).default(30),
  // A cache that answers slower than this has cost more than the query it was
  // meant to save, so the read falls through to the database.
  MERCH_CACHE_TIMEOUT_MS: z.coerce.number().int().min(20).max(2000).default(200),

  // Mail goes out over the provider's HTTPS API when a key is set, and over
  // SMTP when it is not: an HTTPS transport is the only one a host that blocks
  // outbound SMTP can actually use, and SMTP stays for local development.
  BREVO_API_KEY: optionalString,
  BREVO_API_URL: optionalString,
  SMTP_HOST: optionalString,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: bool.default(false),
  SMTP_USER: optionalString,
  SMTP_PASS: optionalString,
  MAIL_FROM: optionalString,
});

function deepFreeze(object) {
  for (const value of Object.values(object)) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) deepFreeze(value);
  }
  return Object.freeze(object);
}

function toConfig(values) {
  const isProduction = values.NODE_ENV === 'production';
  const isTest = values.NODE_ENV === 'test';

  return {
    env: values.NODE_ENV,
    isProduction,
    isTest,
    isDevelopment: values.NODE_ENV === 'development',
    port: values.PORT,
    apiPrefix: values.API_PREFIX,
    clientUrl: values.CLIENT_URL,
    trustProxy: values.TRUST_PROXY,

    db: {
      uri: values.MONGODB_URI,
      allowStandalone: values.MONGODB_ALLOW_STANDALONE,
    },

    auth: {
      accessSecret: values.JWT_ACCESS_SECRET,
      accessTtl: values.JWT_ACCESS_TTL,
      refreshTtlDays: values.REFRESH_TOKEN_TTL_DAYS,
      passwordResetTtlMinutes: values.PASSWORD_RESET_TTL_MINUTES,
      bcryptRounds: values.BCRYPT_ROUNDS,
      refreshCookie: {
        name: 'refresh_token',
        path: `${values.API_PREFIX}/auth`,
        sameSite: 'lax',
        secure: values.COOKIE_SECURE ?? isProduction,
        domain: values.COOKIE_DOMAIN,
      },
    },

    google: {
      clientId: values.GOOGLE_CLIENT_ID ?? null,
      clientSecret: values.GOOGLE_CLIENT_SECRET ?? null,
      enabled: Boolean(values.GOOGLE_CLIENT_ID),
    },

    payout: {
      encryptionKey: values.PAYOUT_ENCRYPTION_KEY,
    },

    commission: {
      defaultRateBps: values.COMMISSION_DEFAULT_RATE_BPS,
    },

    cors: {
      origins: values.CORS_ORIGINS.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    },

    rateLimit: {
      enabled: values.RATE_LIMIT_ENABLED ?? !isTest,
      windowMs: values.RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
      apiMax: values.RATE_LIMIT_API_MAX,
      authMax: values.RATE_LIMIT_AUTH_MAX,
      authIpMax: values.RATE_LIMIT_AUTH_IP_MAX,
      refreshMax: values.RATE_LIMIT_REFRESH_MAX,
      aiMax: values.RATE_LIMIT_AI_MAX,
      feedbackMax: values.RATE_LIMIT_FEEDBACK_MAX,
      chatMax: values.RATE_LIMIT_CHAT_MAX,
    },

    // The writing service. Without a key the route answers AI_UNAVAILABLE and
    // the seller types their own description; nothing else depends on it.
    ai: {
      apiKey: values.GEMINI_API_KEY || null,
      model: values.AI_MODEL,
      fallbackModels: values.AI_FALLBACK_MODELS.split(',')
        .map((name) => name.trim())
        .filter(Boolean),
      embedModel: values.AI_EMBED_MODEL,
      embedPerMinute: values.AI_EMBED_PER_MINUTE,
      timeoutMs: values.AI_TIMEOUT_MS,
      sheetTimeoutMs: values.AI_SHEET_TIMEOUT_MS,
    },

    cloudinary:
      values.CLOUDINARY_CLOUD_NAME && values.CLOUDINARY_API_KEY && values.CLOUDINARY_API_SECRET
        ? {
            cloudName: values.CLOUDINARY_CLOUD_NAME,
            apiKey: values.CLOUDINARY_API_KEY,
            apiSecret: values.CLOUDINARY_API_SECRET,
          }
        : null,

    cache: {
      redisUrl: values.UPSTASH_REDIS_REST_URL ?? null,
      redisToken: values.UPSTASH_REDIS_REST_TOKEN ?? null,
      ttlSeconds: values.MERCH_CACHE_TTL_SECONDS,
      timeoutMs: values.MERCH_CACHE_TIMEOUT_MS,
    },

    mail: {
      from: values.MAIL_FROM ?? 'Marketplace <no-reply@localhost>',
      brevo: values.BREVO_API_KEY
        ? {
            apiKey: values.BREVO_API_KEY,
            baseUrl: values.BREVO_API_URL ?? 'https://api.brevo.com',
          }
        : null,
      smtp: values.SMTP_HOST
        ? {
            host: values.SMTP_HOST,
            port: values.SMTP_PORT,
            secure: values.SMTP_SECURE,
            auth:
              values.SMTP_USER && values.SMTP_PASS
                ? { user: values.SMTP_USER, pass: values.SMTP_PASS }
                : undefined,
          }
        : null,
    },

    log: {
      level: values.LOG_LEVEL,
      pretty: values.NODE_ENV === 'development',
    },

    docs: {
      enabled: values.DOCS_ENABLED ?? !isProduction,
    },
  };
}

export function loadConfig(rawEnv) {
  let env = rawEnv;

  if (!env) {
    if (!dotenvLoaded) {
      loadDotenv({ path: ENV_FILE_PATH });
      dotenvLoaded = true;
    }
    env = process.env;
  }

  const parsed = envSchema.safeParse(env);

  if (!parsed.success) {
    throw new ConfigError(
      parsed.error.issues.map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`),
    );
  }

  const values = parsed.data;

  if (values.NODE_ENV === 'production') {
    const missing = [];
    if (!values.SMTP_HOST && !values.BREVO_API_KEY) {
      missing.push(
        'SMTP_HOST or BREVO_API_KEY: one of them is required in production (account email)',
      );
    }
    if (!values.MAIL_FROM) missing.push('MAIL_FROM: required in production');
    if (missing.length > 0) throw new ConfigError(missing);
  }

  return deepFreeze(toConfig(values));
}
