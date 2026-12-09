import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, request, setAccessToken, getAccessToken } from './api';

function answer(status, payload) {
  return vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (payload === undefined) throw new Error('not json');
      return payload;
    },
  }));
}

beforeEach(() => setAccessToken(null));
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
