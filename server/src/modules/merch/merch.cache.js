import { createRedisCache } from '../../infrastructure/cache/redis-cache.js';

/**
 * The storefront's read cache, in front of the merch reads and nothing else.
 *
 * Every read behind this prefix is public and identical for every visitor: a
 * shelf, the window, the strip, the street, the promo rail. Nothing here is
 * per-user, so a key can name the read and its arguments and still be shared by
 * everyone.
 *
 * Invalidation is by prefix rather than by key. An admin save cannot know which
 * of the five reads it changed (a shelf's promo is also a row in the rail; a
 * saved window changes one read and a shelf's card), so the whole prefix goes.
 * That is one scan and one delete on a save, and correctness on every read.
 */
const PREFIX = 'dokkan:merch:v1:';

export function createMerchCache({ config = null, logger = null, fetchImpl } = {}) {
  const settings = config?.cache ?? {};

  const cache = createRedisCache({
    url: settings.redisUrl ?? null,
    token: settings.redisToken ?? null,
    logger,
    timeoutMs: settings.timeoutMs,
    defaultTtlSeconds: settings.ttlSeconds,
    fetchImpl,
  });

  return {
    enabled: cache.enabled,

    /** A hit answers; a miss produces the value, stores it, and answers that. */
    read: (key, produce) => cache.remember(`${PREFIX}${key}`, produce),

    /** After an admin save: nothing under this prefix may be served again. */
    invalidate: () => cache.drop(PREFIX),
  };
}
