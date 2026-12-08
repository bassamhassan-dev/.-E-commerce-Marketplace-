import { describe, expect, it } from 'vitest';

import { checkout } from '../lib/copy/checkout';
import { copyFor } from '../lib/copy';
import {
  CHECKOUT_MESSAGE_KEYS,
  answerWasLost,
  checkoutMessage,
  copyOr,
} from '../lib/checkoutError';

/* A key read as a label looks like dotted lowerCamel: checkout.err.timeout,
   order.status. A sentence never does. */
const LOOKS_LIKE_A_KEY = /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)+$/;

/**
 * The bug these tests exist for: a shopper was shown `checkout.err.timeout`,
 * the key instead of the sentence, on the card above the confirm button, after
 * an order that had in fact been placed.
 */
describe('the checkout never shows a shopper a copy key', () => {
  it('has a line in both languages for every refusal it can answer', () => {
    for (const key of CHECKOUT_MESSAGE_KEYS) {
      for (const lang of ['ar', 'en']) {
        expect(copyFor(lang, key), `${key}.${lang}`).not.toBe(key);
        expect(copyFor(lang, key).trim(), `${key}.${lang}`).not.toBe('');
      }
    }
  });

  it('answers every code the API can send with a sentence, never with a key', () => {
    const codes = [
      'CART_EMPTY',
      'OUT_OF_STOCK',
      'PRODUCT_UNAVAILABLE',
      'SHIPPING_NOT_AVAILABLE',
      'VALIDATION_ERROR',
      'ADDRESS_LIMIT_REACHED',
      'NOT_FOUND',
      'UNAUTHENTICATED',
      'TOKEN_EXPIRED',
      'INVALID_TOKEN',
      'RATE_LIMITED',
      'IDEMPOTENCY_KEY_REQUIRED',
      'IDEMPOTENCY_KEY_REUSED',
      'DUPLICATE_KEY',
      'INTERNAL_ERROR',
      'NETWORK',
      'TIMEOUT',
      // A code this screen has never seen is still a shopper's screen.
      'SOMETHING_ADDED_LATER',
    ];

    for (const code of codes) {
      for (const lang of ['ar', 'en']) {
        const text = checkoutMessage({ code, message: 'Request validation failed' }, lang);

        expect(text, code).toBeTruthy();
        expect(LOOKS_LIKE_A_KEY.test(text), `${code} reads as a key: ${text}`).toBe(false);
        expect(text, code).not.toBe(code);
        // The API's own sentence is written for whoever calls it, not for the buyer.
        expect(text, code).not.toBe('Request validation failed');
      }
    }
  });

  it('says a timeout in words', () => {
    expect(checkoutMessage({ code: 'TIMEOUT' }, 'ar')).toBe(checkout['checkout.err.timeout'].ar);
    expect(checkoutMessage({ code: 'TIMEOUT' }, 'en')).toBe(checkout['checkout.err.timeout'].en);
  });

  it('answers an unmapped failure in the reader language', () => {
    expect(checkoutMessage({ code: 'NOT_A_CODE', message: 'Required' }, 'ar')).toBe(
      checkout['checkout.err.generic'].ar,
    );
    expect(checkoutMessage({}, 'en')).toBe(checkout['checkout.err.generic'].en);
    expect(checkoutMessage(null, 'ar')).toBe(checkout['checkout.err.generic'].ar);
  });

  it('falls back to a sentence rather than to a key it has no line for', () => {
    expect(copyOr('ar', 'checkout.err.doesNotExist')).toBe(checkout['checkout.err.generic'].ar);
    expect(copyOr('en', 'checkout.err.doesNotExist')).toBe(checkout['checkout.err.generic'].en);
    expect(copyOr('ar', undefined)).toBe(checkout['checkout.err.generic'].ar);
    expect(LOOKS_LIKE_A_KEY.test(copyOr('ar', 'checkout.err.doesNotExist'))).toBe(false);
  });
});

describe('a lost answer is not a refusal', () => {
  it('treats a timeout, a dropped connection and a gateway failure as lost', () => {
    expect(answerWasLost({ code: 'TIMEOUT' })).toBe(true);
    expect(answerWasLost({ code: 'NETWORK' })).toBe(true);
    expect(answerWasLost({ code: 'BAD_GATEWAY', status: 502 })).toBe(true);
    expect(answerWasLost({ code: 'INTERNAL_ERROR', status: 500 })).toBe(true);
  });

  it('treats a refusal as a refusal', () => {
    expect(answerWasLost({ code: 'OUT_OF_STOCK', status: 409 })).toBe(false);
    expect(answerWasLost({ code: 'VALIDATION_ERROR', status: 422 })).toBe(false);
    expect(answerWasLost({ code: 'CART_EMPTY', status: 409 })).toBe(false);
    expect(answerWasLost(null)).toBe(false);
  });
});
