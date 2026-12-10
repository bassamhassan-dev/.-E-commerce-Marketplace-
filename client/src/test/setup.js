import '@testing-library/jest-dom/vitest';

/**
 * Every dictionary, for the tests.
 *
 * The app loads one surface's words with that surface's chunk; a test that
 * mounts a screen on its own has not loaded that chunk, so it registers the
 * whole set here. Production never runs this file.
 */
import { registerCopy } from '../lib/copy';
import { account } from '../lib/copy/account';
import { backoffice } from '../lib/copy/backoffice';
import { chat } from '../lib/copy/chat';
import { checkout } from '../lib/copy/checkout';
import { orders } from '../lib/copy/orders';
import { product } from '../lib/copy/product';
import { sellerImport } from '../lib/copy/sellerImport';
import { signin } from '../lib/copy/signin';

registerCopy(account, backoffice, chat, checkout, orders, product, sellerImport, signin);

/**
 * The browser pieces jsdom does not have.
 *
 * Only what a component actually touches: a media query answer (the theme
 * store asks on mount) and an observer that never fires. Everything else the
 * tests use is real.
 */
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}

if (!window.IntersectionObserver) {
  window.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
}
