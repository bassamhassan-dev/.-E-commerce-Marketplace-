import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { CHECKOUT_MESSAGE_KEYS, answerWasLost, checkoutMessage, copyOr } = await import(
  './checkoutError'
);
const { copyFor } = await import('./copy');
const { minorOf, quoteDiscountMinor, quoteIsPayable, quoteTotalMinor } = await import('./quote');
const { queryClient } = await import('./query');
const google = await import('./google-identity');

afterEach(() => {
  vi.unstubAllGlobals();
  document.head.innerHTML = '';
  delete window.google;
});

describe("the checkout's refusals", () => {
  it('says the line each code stands for, in the language asked for', () => {
    expect(checkoutMessage({ code: 'CART_EMPTY' }, 'ar')).toBe(copyFor('ar', 'checkout.err.cartEmpty'));
    expect(checkoutMessage({ code: 'TIMEOUT' }, 'en')).toBe(copyFor('en', 'checkout.err.timeout'));
  });

  it('answers a code it does not know with the one line that is always there', () => {
    const fallback = copyFor('ar', 'checkout.err.generic');

    expect(checkoutMessage({ code: 'SOMETHING_NEW' }, 'ar')).toBe(fallback);
    expect(checkoutMessage(new Error('boom'), 'ar')).toBe(fallback);
    expect(checkoutMessage(undefined, 'ar')).toBe(fallback);
  });

  it('never hands back a key-shaped string, even when the dictionary has no row', () => {
    const text = copyOr('ar', 'checkout.err.thisRowDoesNotExist');

    expect(text).toBe(copyFor('ar', 'checkout.err.generic'));
    expect(text.includes('checkout.err')).toBe(false);
  });

  it('has a real line behind every code it knows', () => {
    for (const key of CHECKOUT_MESSAGE_KEYS) {
      const text = copyFor('ar', key);
      expect(text).not.toBe(key);
      expect(text.length).toBeGreaterThan(0);
    }
  });

  it('knows which failures mean the answer was lost rather than refused', () => {
    expect(answerWasLost({ code: 'TIMEOUT' })).toBe(true);
    expect(answerWasLost({ code: 'NETWORK' })).toBe(true);
    expect(answerWasLost({ status: 502 })).toBe(true);
    expect(answerWasLost({ status: 500 })).toBe(true);

    expect(answerWasLost({ code: 'CART_EMPTY', status: 409 })).toBe(false);
    expect(answerWasLost({ status: 422 })).toBe(false);
    expect(answerWasLost(null)).toBe(false);
    expect(answerWasLost({})).toBe(false);
  });
});

describe('the money on a quote', () => {
  it('unwraps a money object and a plain number the same way', () => {
    expect(minorOf({ amount: 1500, currency: 'EGP' })).toBe(1500);
    expect(minorOf(1500)).toBe(1500);
    expect(minorOf(null)).toBe(0);
    expect(minorOf(undefined)).toBe(0);
    expect(minorOf({ amount: 'nonsense' })).toBe(0);
  });

  it('reads the total and the discount the server priced', () => {
    const quote = { grandTotal: { amount: 9000 }, discount: { amount: 1000 } };

    expect(quoteTotalMinor(quote)).toBe(9000);
    expect(quoteDiscountMinor(quote)).toBe(1000);
    expect(quoteTotalMinor(undefined)).toBe(0);
    expect(quoteDiscountMinor(undefined)).toBe(0);
  });

  it('refuses to call a zero total payable, or one with something unavailable', () => {
    // The server always sends the list of lines it could not price; a quote
    // that never said is not confirmable, so it is treated as not payable.
    expect(quoteIsPayable({ grandTotal: { amount: 9000 } })).toBe(false);
    expect(quoteIsPayable({ grandTotal: { amount: 0 } })).toBe(false);
    expect(quoteIsPayable({ grandTotal: { amount: 9000 }, unavailable: ['p1'] })).toBe(false);
    expect(quoteIsPayable({ grandTotal: { amount: 9000 }, unavailable: [] })).toBe(true);
    expect(quoteIsPayable(undefined)).toBe(false);
  });
});

describe('the shared cache', () => {
  it('keeps a read fresh for a minute, retries once, and ignores window focus', () => {
    const queries = queryClient.getDefaultOptions().queries;

    expect(queries.staleTime).toBe(60000);
    expect(queries.retry).toBe(1);
    expect(queries.refetchOnWindowFocus).toBe(false);
    expect(queryClient.getDefaultOptions().mutations.retry).toBe(0);
  });
});

describe('google sign-in', () => {
  it('has no client id unless the build was given one', () => {
    expect(typeof google.GOOGLE_CLIENT_ID).toBe('string');
  });

  it('loads the google script once and resolves with the credential', async () => {
    const appended = [];
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const element = createElement(tag);
      if (tag === 'script') {
        appended.push(element);
        setTimeout(() => element.dispatchEvent(new Event('load')), 0);
      }
      return element;
    });

    const promise = google.promptGoogle('client-1');

    await vi.waitFor(() => expect(appended).toHaveLength(1));
    expect(appended[0].src).toBe('https://accounts.google.com/gsi/client');
    expect(appended[0].async).toBe(true);
    expect(appended[0].defer).toBe(true);
    expect(appended[0].dataset.googleIdentity).toBe('true');

    const initialize = vi.fn(({ callback }) => callback({ credential: 'id-token' }));
    window.google = { accounts: { id: { initialize, prompt: vi.fn() } } };
    appended[0].dispatchEvent(new Event('load'));

    await expect(promise).resolves.toBe('id-token');
    expect(initialize).toHaveBeenCalledWith({ client_id: 'client-1', callback: expect.any(Function) });

    document.createElement.mockRestore();
  });

  it('reuses a script that is already on the page', async () => {
    const script = document.createElement('script');
    script.dataset.googleIdentity = 'true';
    document.head.appendChild(script);

    const promise = google.promptGoogle('client-1');
    window.google = {
      accounts: { id: { initialize: vi.fn(), prompt: vi.fn((done) => done({ isNotDisplayed: () => true })) } },
    };
    script.dispatchEvent(new Event('load'));

    await expect(promise).resolves.toBeNull();
  });

  it('answers null when google cannot show the prompt, or the visitor skips it', async () => {
    window.google = {
      accounts: {
        id: {
          initialize: vi.fn(),
          prompt: vi.fn((done) => done({ isSkippedMoment: () => true })),
        },
      },
    };

    await expect(google.promptGoogle('client-1')).resolves.toBeNull();
  });

  it('rejects when the script cannot be loaded', async () => {
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const element = createElement(tag);
      if (tag === 'script') setTimeout(() => element.dispatchEvent(new Event('error')), 0);
      return element;
    });

    await expect(google.promptGoogle('client-1')).rejects.toThrow('google script failed');

    document.createElement.mockRestore();
  });

  it('passes a broken google client on rather than hanging', async () => {
    window.google = {
      accounts: {
        get id() {
          throw new Error('blocked by an extension');
        },
      },
    };

    await expect(google.promptGoogle('client-1')).rejects.toThrow('blocked by an extension');
  });
});
