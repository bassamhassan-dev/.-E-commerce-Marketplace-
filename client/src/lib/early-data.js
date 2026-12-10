/**
 * The three reads the boot starts before the bundle exists.
 *
 * `index.html` fires them with the HTML: the catalogue's first page, the site's
 * settings and the category tree. All three are public, none of them is the
 * visitor's, and none of them needs React, a store or a byte of the bundle. On a
 * slow phone the entry chunk takes seconds to download and about half a second
 * to evaluate, and until now every one of those requests waited for that to
 * finish.
 *
 * This module is the only place the app looks for them. Every caller keeps the
 * fetch it already had, so a page where the bootstrap never ran, was blocked by
 * the content policy, or failed behaves exactly as it did before it existed.
 *
 * The timeout is the whole safety of it. A read that is still pending when the
 * app asks must never hold the page longer than fetching would have: 250ms is a
 * bounded grace for one that is about to land, not a wait. The boot started
 * these about three seconds earlier, so at ask time they are either done or the
 * network is in trouble.
 */
export const EARLY_TIMEOUT_MS = 250;

function store() {
  return typeof window === 'undefined' ? null : window.__dokkanEarly || null;
}

/**
 * The body of one early read, or null for "fetch it yourself".
 *
 * Null covers all four ways this can be unhelpful: the bootstrap never ran, the
 * key was already taken, the request failed, or it did not land inside the
 * timeout. One consumer per key, so a refetch after the first read is a real
 * request.
 */
export async function earlyBody(key, { timeout = EARLY_TIMEOUT_MS } = {}) {
  const early = store();
  const entry = early && early[key];
  if (!entry || !entry.promise) return null;

  delete early[key];

  return settleWithin(entry.promise, timeout);
}

function settleWithin(promise, ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);

    promise.then(
      (body) => {
        clearTimeout(timer);
        resolve(body);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}
