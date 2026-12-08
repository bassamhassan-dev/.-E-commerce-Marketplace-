import { describe, expect, it, vi } from 'vitest';

import { createRedisCache } from '../../src/infrastructure/cache/redis-cache.js';
import { createMerchCache } from '../../src/modules/merch/merch.cache.js';

const URL = 'https://example.upstash.io';
const TOKEN = 'test-token';

function answer(result) {
  return { ok: true, status: 200, json: async () => ({ result }) };
}

/** A fetch that answers like the Upstash REST API, in memory. */
function fakeUpstash({ fail = null } = {}) {
  const store = new Map();
  const calls = [];

  const fetchImpl = async (url, options) => {
    const [name, ...args] = JSON.parse(options.body);
    calls.push({ url, name, args, headers: options.headers, signal: options.signal });

    if (fail) {
      const replaced = await fail(name, args);
      if (replaced) return replaced;
    }

    if (name === 'GET') return answer(store.get(args[0]) ?? null);
    if (name === 'SET') {
      store.set(args[0], args[1]);
      return answer('OK');
    }
    if (name === 'SCAN') {
      const prefix = String(args[2]).replace(/\*$/, '');
      const keys = [...store.keys()].filter((key) => key.startsWith(prefix));
      return answer(['0', keys]);
    }
    if (name === 'DEL') {
      for (const key of args) store.delete(key);
      return answer(args.length);
    }

    throw new Error(`unexpected command ${name}`);
  };

  return { store, calls, fetchImpl };
}

describe('the redis cache', () => {
  it('is a pass-through with no url or token', async () => {
    const produce = vi.fn(async () => ({ shelves: 1 }));
    const cache = createRedisCache({ url: null, token: null });

    expect(cache.enabled).toBe(false);
    await expect(cache.remember('k', produce)).resolves.toEqual({ shelves: 1 });
    await expect(cache.remember('k', produce)).resolves.toEqual({ shelves: 1 });
    expect(produce).toHaveBeenCalledTimes(2);
  });

  it('stores the value with the ttl and answers the next read from it', async () => {
    const { calls, fetchImpl } = fakeUpstash();
    const cache = createRedisCache({ url: URL, token: TOKEN, fetchImpl, defaultTtlSeconds: 30 });
    const produce = vi.fn(async () => ({ shelves: 2 }));

    await expect(cache.remember('dokkan:merch:v1:sections', produce)).resolves.toEqual({
      shelves: 2,
    });
    await expect(cache.remember('dokkan:merch:v1:sections', produce)).resolves.toEqual({
      shelves: 2,
    });

    expect(produce).toHaveBeenCalledTimes(1);
    expect(calls.find((call) => call.name === 'SET').args).toEqual([
      'dokkan:merch:v1:sections',
      '{"shelves":2}',
      'EX',
      '30',
    ]);
  });

  it('sends the token as a bearer header and gives every call a deadline', async () => {
    const { calls, fetchImpl } = fakeUpstash();
    const cache = createRedisCache({ url: URL, token: TOKEN, fetchImpl, timeoutMs: 200 });

    await cache.get('k');

    expect(calls[0].headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(calls[0].signal).toBeInstanceOf(AbortSignal);
  });

  it('falls back to the database when redis answers an error', async () => {
    const { fetchImpl } = fakeUpstash({
      fail: async () => ({ ok: false, status: 503, json: async () => ({}) }),
    });
    const cache = createRedisCache({ url: URL, token: TOKEN, fetchImpl });
    const produce = vi.fn(async () => ({ fresh: true }));

    await expect(cache.remember('k', produce)).resolves.toEqual({ fresh: true });
    expect(produce).toHaveBeenCalledTimes(1);
  });

  it('falls back when the call times out or the socket dies', async () => {
    const fetchImpl = async () => {
      const error = new Error('This operation was aborted');
      error.name = 'AbortError';
      throw error;
    };
    const cache = createRedisCache({ url: URL, token: TOKEN, fetchImpl });
    const produce = vi.fn(async () => ({ fresh: true }));

    await expect(cache.remember('k', produce)).resolves.toEqual({ fresh: true });
    await expect(cache.get('k')).resolves.toBeNull();
  });

  it('treats a value it cannot parse as a miss', async () => {
    const { store, fetchImpl } = fakeUpstash();
    store.set('k', 'not json');
    const cache = createRedisCache({ url: URL, token: TOKEN, fetchImpl });

    await expect(cache.get('k')).resolves.toBeNull();
  });

  it('deletes every key under a prefix', async () => {
    const { store, fetchImpl } = fakeUpstash();
    const cache = createRedisCache({ url: URL, token: TOKEN, fetchImpl });

    await cache.set('dokkan:merch:v1:sections', [1]);
    await cache.set('dokkan:merch:v1:street:10', [2]);
    await cache.set('other:key', [3]);

    await expect(cache.drop('dokkan:merch:v1:')).resolves.toBe(2);
    expect([...store.keys()]).toEqual(['other:key']);
  });
});

describe('the merch cache', () => {
  it('namespaces its keys and clears only its own', async () => {
    const { store, fetchImpl } = fakeUpstash();
    const cache = createMerchCache({
      config: { cache: { redisUrl: URL, redisToken: TOKEN } },
      fetchImpl,
    });

    await cache.read('sections', async () => [1, 2, 3]);
    await cache.read('street:10', async () => ['a']);

    expect([...store.keys()].sort()).toEqual([
      'dokkan:merch:v1:sections',
      'dokkan:merch:v1:street:10',
    ]);

    await cache.invalidate();
    expect(store.size).toBe(0);
  });

  it('is off when the environment has no cache', () => {
    expect(
      createMerchCache({ config: { cache: { redisUrl: null, redisToken: null } } }).enabled,
    ).toBe(false);
    expect(createMerchCache().enabled).toBe(false);
  });
});
