/**
 * What a lost answer to the checkout means.
 *
 * The order can exist while the answer never arrives: the browser gives up at
 * its own timeout and the server finishes afterwards. So a dropped checkout is
 * never reported as a failure on its own. The key the checkout was sent with is
 * asked about first, and the order that comes back is the order the buyer made.
 *
 * Nothing here posts again. The key is what makes asking safe, and the second
 * press of the same key can only ever answer with the first order.
 */
export const RECONCILE_DELAYS_MS = [1500, 3000, 3000, 4000, 4000, 5000];

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * Asks the server, a few times, whether the key made an order.
 *
 * `order`    the order it made, which is the buyer's own success.
 * `checked`  whether the server actually answered "no such order". False means
 *            the question could not be answered at all, and the screen has to
 *            say that instead of claiming the order failed.
 */
export async function reconcileCheckout({
  key,
  lookup,
  delays = RECONCILE_DELAYS_MS,
  sleep = wait,
}) {
  let lastAnswered = false;

  for (const delay of delays) {
    await sleep(delay);

    try {
      const order = await lookup(key);
      if (order) return { order, checked: true };

      lastAnswered = true;
    } catch {
      // A lookup that cannot answer is not an answer: the order may exist.
      lastAnswered = false;
    }
  }

  return { order: null, checked: lastAnswered };
}
