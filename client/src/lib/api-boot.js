import { useSyncExternalStore } from 'react';

/**
 * Whether the API has told us it is not up yet.
 *
 * On a free host the API wakes up behind the page: the proxy answers a request
 * for it only once its port is open, and says "starting" when it is not. A call
 * that meets that, or a gateway that has nothing behind it, is not an answer
 * about the shop. It is the shop not being open yet, and the page says so
 * instead of drawing an empty catalogue.
 *
 * One flag for the whole app: the first such answer turns it on, the first real
 * answer turns it off. Everything else reads it.
 */
const STARTING_STATUSES = new Set([502, 503, 504]);
const STARTING_HEADER = 'x-dokkan-starting';

const listeners = new Set();
let starting = false;

function set(next) {
  if (next === starting) return;
  starting = next;
  for (const listener of listeners) listener();
}

/** The answer was about the API, not the shop: it is booting or not there. */
export function apiIsStarting() {
  set(true);
}

/** The API answered as itself, whatever it said: it is up. */
export function apiAnswered() {
  set(false);
}

/** Whether a status and its headers are the API saying it is not up. */
export function looksLikeStarting(status, headers) {
  if (STARTING_STATUSES.has(status)) return true;

  return typeof headers?.get === 'function' && headers.get(STARTING_HEADER) === '1';
}

export function isApiStarting() {
  return starting;
}

export function subscribeApiStarting(listener) {
  listeners.add(listener);

  return () => listeners.delete(listener);
}

export function useApiStarting() {
  return useSyncExternalStore(subscribeApiStarting, isApiStarting, isApiStarting);
}
