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
 * How long to wait is measured, not picked. The app asks for these a couple of
 * seconds before it draws anything with them, so the waiting happens inside
 * slack the page already had, and a fresh request costs a round trip plus the
 * server's own time. Giving up early therefore does not save time: it costs a
 * second request. What it must never do is make the page slower than it was
 * before this existed, so the wait is what is left of a fixed budget for the
 * whole read, counted from the moment the boot fired it. A read that has already
 * spent its budget is not waited for at all.
 */
export const EARLY_BUDGET_MS = 1500;

/** The most one ask waits, even when the budget has more room than that. */
export const EARLY_MAX_WAIT_MS = 1000;

function store() {
  return typeof window === 'undefined' ? null : window.__dokkanEarly || null;
}

/**
 * The body of one early read, or null for "fetch it yourself".
 *
 * Null covers all four ways this can be unhelpful: the bootstrap never ran, the
 * key was already taken, the request failed, or it did not land inside the
 * budget. One consumer per key, so a refetch after the first read is a real
 * request.
 */
export async function earlyBody(
  key,
  { budget = EARLY_BUDGET_MS, maxWait = EARLY_MAX_WAIT_MS } = {},
) {
  const early = store();
  const entry = early && early[key];
  if (!entry || !entry.promise) return null;

  delete early[key];

  // How much of the budget this read has already used, from the boot's own
  // clock: a read fired two seconds ago is given nothing more, and the caller
  // fetches at once instead of waiting behind something that is already late.
  const elapsed = typeof entry.at === 'number' ? Math.max(0, Date.now() - entry.at) : 0;
  const wait = Math.max(0, Math.min(budget - elapsed, maxWait));

  return settleWithin(entry.promise, wait);
}

function settleWithin(promise, ms) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      resolve(value);
    };

    const timer = ms > 0 ? setTimeout(() => finish(null), ms) : null;

    promise.then(
      (body) => {
        if (timer) clearTimeout(timer);
        finish(body);
      },
      () => {
        if (timer) clearTimeout(timer);
        finish(null);
      },
    );

    // No wait at all: give an already-settled promise one microtask to answer,
    // then fetch. A pending one never gets that far.
    if (ms <= 0) Promise.resolve().then(() => finish(null));
  });
}
