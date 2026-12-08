/**
 * Redis over Upstash's REST API, used as a read cache and never as a
 * dependency.
 *
 * The rule this file exists to keep: a slow or missing cache may cost a
 * millisecond, but it may never cost an answer. Every command carries a
 * deadline; a command that fails, times out, or was never configured answers
 * null, and the caller falls back to the database exactly as it did before the
 * cache existed. Nothing here throws.
 *
 * One command is one POST with the command as a JSON array, which is the REST
 * API's own shape and needs no URL encoding for the payload.
 */

/** How long the process stays quiet about the same failure, in milliseconds. */
const WARN_INTERVAL_MS = 60_000;

/** A runaway scan is a bug, not a cache; stop after this many pages. */
const MAX_SCAN_PAGES = 20;

export function createRedisCache({
  url = null,
  token = null,
  logger = null,
  timeoutMs = 200,
  defaultTtlSeconds = 30,
  fetchImpl = globalThis.fetch,
} = {}) {
  const endpoint = url ? `${String(url).replace(/\/+$/, '')}/` : null;
  const enabled = Boolean(endpoint && token && typeof fetchImpl === 'function');
  let warnedAt = 0;

  /**
   * A cache that is down is worth one line a minute, not one per request: the
   * point is to see it in the log, not to fill the log with it.
   */
  function warn(operation, error) {
    if (!logger) return;

    const now = Date.now();
    if (now - warnedAt < WARN_INTERVAL_MS) return;
    warnedAt = now;

    logger.warn(
      { err: error instanceof Error ? error.message : error, operation },
      'redis cache unavailable, reading from the database',
    );
  }

  /** One command, one deadline, no throw. */
  async function command(...args) {
    if (!enabled) return null;

    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        warn(args[0], new Error(`redis answered ${response.status}`));
        return null;
      }

      const payload = await response.json();
      if (payload && payload.error) {
        warn(args[0], new Error(String(payload.error)));
        return null;
      }

      return payload?.result ?? null;
    } catch (error) {
      // A timeout arrives here as an AbortError, which is a cache miss like any
      // other: the caller produces the value instead.
      warn(args[0], error);
      return null;
    }
  }

  async function get(key) {
    const raw = await command('GET', key);
    if (typeof raw !== 'string') return null;

    try {
      return JSON.parse(raw);
    } catch {
      // Something else wrote that key. Treat it as a miss rather than as a
      // reason to fail a request.
      return null;
    }
  }

  async function set(key, value, ttlSeconds = defaultTtlSeconds) {
    if (value === undefined || value === null) return false;

    const ttl = Math.max(1, Math.round(Number(ttlSeconds) || defaultTtlSeconds));

    return (await command('SET', key, JSON.stringify(value), 'EX', String(ttl))) !== null;
  }

  /** Every key under a prefix, deleted. Invalidation is not a guess. */
  async function drop(prefix) {
    if (!enabled) return 0;

    let cursor = '0';
    let removed = 0;

    for (let page = 0; page < MAX_SCAN_PAGES; page += 1) {
      const row = await command('SCAN', cursor, 'MATCH', `${prefix}*`, 'COUNT', '200');
      if (!Array.isArray(row)) return removed;

      cursor = String(row[0] ?? '0');
      const keys = Array.isArray(row[1]) ? row[1] : [];

      if (keys.length > 0) {
        const count = await command('DEL', ...keys);
        if (Number.isFinite(Number(count))) removed += Number(count);
      }

      if (cursor === '0') break;
    }

    return removed;
  }

  /**
   * Read through: a hit answers, a miss produces the value and stores it.
   *
   * The store is awaited rather than left running loose, so a test can see it
   * and so a burst of misses cannot pile up writes behind the response.
   */
  async function remember(key, produce, ttlSeconds = defaultTtlSeconds) {
    if (!enabled) return produce();

    const hit = await get(key);
    if (hit !== null) return hit;

    const value = await produce();
    await set(key, value, ttlSeconds);

    return value;
  }

  return { enabled, get, set, drop, remember };
}
