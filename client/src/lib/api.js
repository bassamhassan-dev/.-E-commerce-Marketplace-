/**
 * The one place the client talks HTTP.
 *
 * Two things live here that the rest of the app should not repeat:
 *  - the API base URL, so there is never a second copy of it;
 *  - the access token, held in memory and attached as a bearer header.
 *
 * The refresh token is never in JavaScript: the API sets it as an httpOnly
 * cookie scoped to /api/v1/auth, so a refresh is a plain POST with
 * `credentials: 'include'` and the browser does the rest.
 */
import { apiAnswered, apiIsStarting, looksLikeStarting } from './api-boot';

export const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(
  /\/+$/,
  '',
);

const TIMEOUT_MS = 8000;

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK', details = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let accessToken = null;

export function setAccessToken(token) {
  accessToken = token || null;
}

export function getAccessToken() {
  return accessToken;
}

/**
 * `{ data, meta }` on success; an ApiError carrying the server's own code and
 * message on failure. Errors are never swallowed here: the caller decides what
 * a 401 or a 422 means for the screen it owns.
 *
 * `meta` is kept because a list that is one page of more says how many there
 * are in all only there. A screen that shows a count without it is showing the
 * page size and calling it a total.
 */
export async function requestPage(
  path,
  { method = 'GET', body, auth = true, signal, timeout = TIMEOUT_MS, headers: extra = null } = {},
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const abort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', abort, { once: true });
  }

  const headers = { Accept: 'application/json', ...(extra ?? {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && accessToken) headers.Authorization = 'Bearer ' + accessToken;

  let response;
  try {
    response = await fetch(API_BASE + path, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    const aborted = error.name === 'AbortError';
    // Nothing answered at all: the API is not there, which is the shop being
    // closed rather than this call being wrong.
    if (!aborted) apiIsStarting();
    throw new ApiError(aborted ? 'انتهت مهلة الاتصال بالسيرفر' : 'تعذّر الاتصال بالسيرفر', {
      code: aborted ? 'TIMEOUT' : 'NETWORK',
    });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', abort);
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    if (looksLikeStarting(response.status, response.headers)) apiIsStarting();
    else apiAnswered();

    const error = (payload && payload.error) || {};
    throw new ApiError(error.message || 'HTTP ' + response.status, {
      status: response.status,
      code: error.code || 'HTTP_' + response.status,
      details: error.details || [],
    });
  }

  apiAnswered();

  return { data: payload ? payload.data : null, meta: (payload && payload.meta) || {} };
}

/**
 * `data` alone, for every caller whose number is not a count of a longer list.
 * A screen that prints how many rows it has wants `requestPage` instead.
 */
export async function request(path, options = {}) {
  const { data } = await requestPage(path, options);

  return data;
}
