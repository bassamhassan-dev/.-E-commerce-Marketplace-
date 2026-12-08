import '@testing-library/jest-dom/vitest';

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
