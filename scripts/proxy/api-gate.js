/**
 * The API's door: a request waits for the API, but not for ever.
 *
 * The proxy owns the public port and starts the API as a child, so there is a
 * window in which the site answers and the API behind it does not. On a free
 * host the API's first job is a cold database connection, and that window has
 * been measured at 25 seconds and at 111. A request that arrived in it used to
 * be answered at once, with 502 "API starting", which the page's own calls drew
 * as a shop with nothing in it.
 *
 * A request now waits for the API's port to open, up to a bound of its own.
 * The bounds are short on purpose. On a cold free instance the API can take
 * the better part of two minutes, so a long hold cannot succeed; it only gives
 * the visitor a blank page to stare at. Eight seconds covers a restart or a
 * health-check race, and past it the branded page appears at once and refreshes
 * itself. An API call waits less, because the browser gives up at eight.
 */
import net from 'node:net';

export const DEFAULT_PAGE_WAIT_MS = 8_000;
export const DEFAULT_API_WAIT_MS = 5_000;
const PROBE_INTERVAL_MS = 250;
const PROBE_TIMEOUT_MS = 1_000;

export function createApiGate({
  port,
  pageWaitMs = DEFAULT_PAGE_WAIT_MS,
  apiWaitMs = DEFAULT_API_WAIT_MS,
  probeIntervalMs = PROBE_INTERVAL_MS,
  connect = (options) => net.connect(options),
  onReady = null,
} = {}) {
  let ready = false;
  let closed = false;
  let timer = null;
  const waiters = new Set();

  /** One cheap check: did the API's port accept a connection? */
  function probeOnce() {
    return new Promise((resolve) => {
      const socket = connect({ host: '127.0.0.1', port });
      let settled = false;
      const finish = (up) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve(up);
      };

      socket.setTimeout(PROBE_TIMEOUT_MS, () => finish(false));
      socket.once('connect', () => finish(true));
      socket.once('error', () => finish(false));
    });
  }

  function open() {
    ready = true;
    for (const waiter of waiters) {
      clearTimeout(waiter.timer);
      waiter.resolve(true);
    }
    waiters.clear();
    if (onReady) onReady();
  }

  async function probeUntilOpen() {
    if (closed || ready) return;

    if (await probeOnce()) {
      open();
      return;
    }

    if (!closed) timer = setTimeout(probeUntilOpen, probeIntervalMs);
  }

  probeUntilOpen();

  /**
   * `true` once the API is listening, `false` when the bound ran out first.
   * `kind` picks the bound: 'page' for a page load, 'api' for an API call.
   */
  function wait(kind = 'api') {
    if (ready) return Promise.resolve(true);

    const bound = kind === 'page' ? pageWaitMs : apiWaitMs;

    return new Promise((resolve) => {
      const waiter = { resolve, timer: null };
      waiter.timer = setTimeout(() => {
        waiters.delete(waiter);
        resolve(false);
      }, bound);
      waiters.add(waiter);
    });
  }

  /** The process is going away: stop probing and let every held request go. */
  function close() {
    closed = true;
    clearTimeout(timer);
    for (const waiter of waiters) {
      clearTimeout(waiter.timer);
      waiter.resolve(false);
    }
    waiters.clear();
  }

  return { wait, close, isReady: () => ready };
}
