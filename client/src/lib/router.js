/**
 * A very small router.
 *
 * The app is two screens deep (catalogue, product page) and there is no router
 * in the dependencies, so this keeps the browser in charge of history and does
 * the one thing a router has to do here: remember where the reader was.
 *
 *  - navigate() records the current scroll position on the entry being left,
 *    pushes the new URL and scrolls to the top.
 *  - a back/forward move restores the scroll position stored on the entry the
 *    browser returns to, after the route has painted.
 */
export const HOME = '/';

export function productPath(slug) {
  return '/product/' + encodeURIComponent(String(slug));
}

/** '/product/puma-sneaker' -> 'puma-sneaker'; anything else -> null. */
export function matchProduct(path) {
  const match = /^\/product\/([^/]+)\/?$/.exec(path || '');
  return match ? decodeURIComponent(match[1]) : null;
}

function currentPath() {
  return window.location.pathname || HOME;
}

export function navigate(to, { replace = false } = {}) {
  if (to === window.location.pathname + window.location.search) return;
  // Store where we are on the entry we are about to leave, so back can return here.
  window.history.replaceState({ ...(window.history.state || {}), scrollY: window.scrollY }, '');
  if (replace) window.history.replaceState({ scrollY: 0 }, '', to);
  else window.history.pushState({ scrollY: 0 }, '', to);
  window.dispatchEvent(new PopStateEvent('dokkan:navigate'));
  window.scrollTo(0, 0);
}

export function back(fallback = HOME) {
  if (window.history.length > 1) window.history.back();
  else navigate(fallback);
}

export function onRouteChange(listener) {
  window.addEventListener('popstate', listener);
  window.addEventListener('dokkan:navigate', listener);
  return () => {
    window.removeEventListener('popstate', listener);
    window.removeEventListener('dokkan:navigate', listener);
  };
}

export { currentPath };
