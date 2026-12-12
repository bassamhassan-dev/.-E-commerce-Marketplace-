import { describe, expect, it } from 'vitest';

import { createRateLimiters, rateLimitStoreSize } from '../../src/shared/middleware/rate-limit.js';

/**
 * The memory sampler reports how many keys the rate limiters are holding. That
 * number is only worth having if it moves, so this drives requests through a
 * real limiter and reads it back.
 */
function limiters() {
  return createRateLimiters({
    rateLimit: {
      windowMs: 60000,
      apiMax: 100,
      authMax: 10,
      authIpMax: 50,
      refreshMax: 20,
      feedbackMax: 5,
      aiMax: 5,
      chatMax: 30,
      enabled: true,
    },
  });
}

function request(ip) {
  return {
    ip,
    method: 'GET',
    url: '/api/products',
    headers: {},
    socket: {},
    app: { get: () => false },
  };
}

const response = {
  statusCode: 200,
  setHeader() {},
  getHeader() {},
  removeHeader() {},
  writeHead() {},
  end() {},
};

const pass = (middleware, req) =>
  new Promise((resolve, reject) => {
    middleware(req, response, (error) => (error ? reject(error) : resolve()));
  });

describe('rate limit store size', () => {
  it('counts one key per address that has been counted', async () => {
    const { api } = limiters();

    expect(rateLimitStoreSize()).toBe(0);

    await pass(api, request('1.2.3.4'));
    expect(rateLimitStoreSize()).toBe(1);

    // The same address inside the same window is the same key.
    await pass(api, request('1.2.3.4'));
    expect(rateLimitStoreSize()).toBe(1);

    await pass(api, request('5.6.7.8'));
    expect(rateLimitStoreSize()).toBe(2);
  });
});
