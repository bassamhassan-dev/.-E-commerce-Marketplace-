import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, request, setAccessToken, getAccessToken } from './api';
import { apiAnswered, isApiStarting, looksLikeStarting } from './api-boot';

function answer(status, payload, { starting = false } = {}) {
  return vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => (starting && name === 'x-dokkan-starting' ? '1' : null) },
    json: async () => {
      if (payload === undefined) throw new Error('not json');
      return payload;
    },
  }));
}

beforeEach(() => {
  setAccessToken(null);
  apiAnswered();
});
afterEach(() => vi.unstubAllGlobals());

describe('the api client', () => {
  it('returns the data of a successful answer, and null for an empty one', async () => {
    vi.stubGlobal('fetch', answer(200, { data: { ok: 1 }, meta: {} }));
    expect(await request('/x')).toEqual({ ok: 1 });

    vi.stubGlobal('fetch', answer(204, undefined));
    expect(await request('/x')).toBeNull();
  });

  it('sends the bearer token, JSON bodies and cookies, and leaves the token off when asked', async () => {
    const fetchMock = answer(200, { data: null });
    vi.stubGlobal('fetch', fetchMock);
    setAccessToken('tok');

    await request('/orders', { method: 'POST', body: { a: 1 } });
    const [url, init] = fetchMock.mock.calls[0];

    expect(url.endsWith('/orders')).toBe(true);
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe('{"a":1}');

    await request('/auth/login', { auth: false });
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBeUndefined();
    expect(fetchMock.mock.calls[1][1].body).toBeUndefined();
  });

  it('throws the server\'s own code, message and field details', async () => {
    vi.stubGlobal(
      'fetch',
      answer(422, { error: { code: 'VALIDATION_ERROR', message: 'bad', details: [{ field: 'a' }] } }),
    );

    const error = await request('/x').catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 422, code: 'VALIDATION_ERROR', message: 'bad' });
    expect(error.details).toEqual([{ field: 'a' }]);
  });

  it('names an error that has no body by its status', async () => {
    vi.stubGlobal('fetch', answer(502, undefined));

    const error = await request('/x').catch((e) => e);

    expect(error).toMatchObject({ status: 502, code: 'HTTP_502', message: 'HTTP 502' });
  });

  it('turns a dead network into NETWORK and an abort into TIMEOUT', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('failed'); }));
    expect(await request('/x').catch((e) => e)).toMatchObject({ code: 'NETWORK' });

    vi.stubGlobal('fetch', vi.fn(async () => {
      const e = new Error('aborted');
      e.name = 'AbortError';
      throw e;
    }));
    expect(await request('/x').catch((e) => e)).toMatchObject({ code: 'TIMEOUT' });
  });

  it('keeps the token in memory only', () => {
    setAccessToken('abc');
    expect(getAccessToken()).toBe('abc');
    setAccessToken('');
    expect(getAccessToken()).toBeNull();
  });
});

describe('the API saying it is not up', () => {
  it('marks the shop as starting on 502, 503 and 504, and clears it on an answer', async () => {
    for (const status of [502, 503, 504]) {
      apiAnswered();
      vi.stubGlobal('fetch', answer(status, undefined));

      await request('/x').catch(() => {});
      expect(isApiStarting()).toBe(true);
    }

    vi.stubGlobal('fetch', answer(200, { data: null }));
    await request('/x');
    expect(isApiStarting()).toBe(false);
  });

  it('reads the startup marker whatever the status, and a real error as the API being up', async () => {
    vi.stubGlobal('fetch', answer(500, { error: { code: 'X' } }, { starting: true }));
    await request('/x').catch(() => {});
    expect(isApiStarting()).toBe(true);

    vi.stubGlobal('fetch', answer(404, { error: { code: 'NOT_FOUND' } }));
    await request('/x').catch(() => {});
    expect(isApiStarting()).toBe(false);
  });

  it('takes a dead network as the API not being there, and a timeout as its own answer', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('failed');
    }));
    await request('/x').catch(() => {});
    expect(isApiStarting()).toBe(true);

    apiAnswered();
    vi.stubGlobal('fetch', vi.fn(async () => {
      const error = new Error('aborted');
      error.name = 'AbortError';
      throw error;
    }));
    await request('/x').catch(() => {});
    expect(isApiStarting()).toBe(false);
  });

  it('knows the marker by its header, without a status to go on', () => {
    expect(looksLikeStarting(200, { get: () => '1' })).toBe(true);
    expect(looksLikeStarting(200, { get: () => null })).toBe(false);
    expect(looksLikeStarting(503, undefined)).toBe(true);
    expect(looksLikeStarting(422, undefined)).toBe(false);
  });
});
