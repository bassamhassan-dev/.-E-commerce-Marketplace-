import { copyFor } from './copy';

/**
 * The checkout's refusals, said the way the buyer at the screen reads them.
 *
 * The API answers in codes and the words are the client's, the same split the
 * admin and seller screens use. Two things are deliberately not here: a copy
 * key, and the server's own sentence. `checkout.err.timeout` was once printed
 * on the card above the confirm button, to a shopper who had in fact just
 * placed the order, because the screen answered with the key it had chosen
 * instead of the line the key stands for.
 */
const MESSAGES = {
  CART_EMPTY: 'checkout.err.cartEmpty',
  OUT_OF_STOCK: 'checkout.err.outOfStock',
  PRODUCT_UNAVAILABLE: 'checkout.err.unavailable',
  SHIPPING_NOT_AVAILABLE: 'checkout.err.shipping',
  // The field that needs fixing is marked on the form itself, so this line only
  // has to send the buyer back to it. The server's own field message is written
  // for whoever calls the API, not for the person typing.
  VALIDATION_ERROR: 'checkout.err.validation',
  ADDRESS_LIMIT_REACHED: 'checkout.err.addressLimit',
  NOT_FOUND: 'checkout.err.addressGone',
  UNAUTHENTICATED: 'checkout.err.session',
  TOKEN_EXPIRED: 'checkout.err.session',
  INVALID_TOKEN: 'checkout.err.session',
  RATE_LIMITED: 'checkout.err.tooMany',
  IDEMPOTENCY_KEY_REUSED: 'checkout.err.keyReused',
  NETWORK: 'checkout.err.network',
  TIMEOUT: 'checkout.err.timeout',
};

const FALLBACK = 'checkout.err.generic';

/** Every line this screen can say, for the tests that read them all. */
export const CHECKOUT_MESSAGE_KEYS = [...Object.values(MESSAGES), FALLBACK];

/**
 * One line of copy, and never the key it was asked for.
 *
 * `copyFor` answers with the key itself when the dictionary has no row for it,
 * which is the right default for a developer and the wrong thing to put in
 * front of a shopper. A missing row falls back to the one line that is always
 * there, so no key-shaped string can reach the card.
 */
export function copyOr(lang, key) {
  const text = copyFor(lang, key);

  return !text || text === key ? copyFor(lang, FALLBACK) : text;
}

/**
 * What a failed checkout says.
 *
 * A code this file does not know is still the buyer's screen: it is answered
 * with the generic line rather than with the API's English, which is addressed
 * to a developer ("Request validation failed", "Required").
 */
export function checkoutMessage(error, lang) {
  return copyOr(lang, MESSAGES[error?.code]);
}

/**
 * Whether the checkout's answer was lost rather than refused.
 *
 * A timeout, a dropped connection and a 5xx from the gateway are the same thing
 * to this screen: the request may have reached the server and made the order,
 * and only the answer did not come back. Those are the failures that have to be
 * asked about before anything is said to the buyer.
 */
export function answerWasLost(error) {
  if (!error) return false;

  return error.code === 'TIMEOUT' || error.code === 'NETWORK' || (error.status ?? 0) >= 500;
}
