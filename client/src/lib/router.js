/**
 * A very small router.
 *
 * The app has two screens (catalogue, product page) and no router in its
 * dependencies, so this file keeps the browser in charge of history and does
 * the three things a router has to do here:
 *
 *  1. turn the URL into a route (`matchRoute`) instead of hard-coding a regex
 *     per screen in App;
 *  2. move between routes (`navigate`, `back`) and scroll to the top, or to a
 *     `#section` when the target names one;
 *  3. put the reader back where they were when they move back or forward.
 *
 * Scroll restoration is done here on purpose. Browsers restore scroll for
 * same-document history moves on a best-effort basis: they clamp to whatever
 * the page is tall enough to show at the moment of the pop, which on a React
 * app is before the route has re-rendered. So restoration is taken off the
 * browser (`scrollRestoration = 'manual'`) and done from the position stored
 * on the history entry, retrying for a few frames until the page is tall
 * enough to honour it.
 */
import { useEffect, useState } from 'react';

export const HOME = '/';

const ADMIN_PROMOS = /^\/admin\/promos(?:\/([^/]+))?\/?$/;
const ORDER_DETAIL = /^\/orders\/([^/]+)\/?$/;
const RETURN_DETAIL = /^\/returns\/([^/]+)\/?$/;
const CONVERSATION = /^\/messages\/([^/]+)\/?$/;
const ADMIN_BLOCKS = /^\/admin\/merch\/blocks(?:\/([^/]+))?\/?$/;
const ADMIN_COUPONS = /^\/admin\/coupons\/?$/;
const ADMIN_USERS = /^\/admin\/users\/?$/;
const ADMIN_SETTINGS = /^\/admin\/settings\/?$/;
const ADMIN_WINDOW = /^\/admin\/merch\/window\/?$/;

/** /admin/promos, /admin/promos/new, /admin/promos/<id>: the same three shapes twice. */
function adminParams(found) {
  if (!found) return null;

  const part = found[1] ? decodeURIComponent(found[1]) : null;
  if (!part) return {};
  if (part === 'new') return { create: true };

  return { id: part };
}

const ROUTES = [
  { name: 'admin-promos', match: (path) => adminParams(ADMIN_PROMOS.exec(path)) },
  { name: 'admin-blocks', match: (path) => adminParams(ADMIN_BLOCKS.exec(path)) },
  { name: 'admin-coupons', match: (path) => (ADMIN_COUPONS.test(path) ? {} : null) },
  { name: 'admin-users', match: (path) => (ADMIN_USERS.test(path) ? {} : null) },
  { name: 'admin-settings', match: (path) => (ADMIN_SETTINGS.test(path) ? {} : null) },
  { name: 'admin-window', match: (path) => (ADMIN_WINDOW.test(path) ? {} : null) },
  {
    name: 'admin-dashboard',
    match: (path) =>
      path === '/admin' || path === '/admin/' || path === '/admin/dashboard' ? {} : null,
  },
  {
    name: 'seller-order',
    match: (path) => {
      const found = /^\/seller\/orders\/([^/]+)\/?$/.exec(path);
      return found ? { id: decodeURIComponent(found[1]) } : null;
    },
  },
  {
    name: 'seller-product-new',
    match: (path) =>
      path === '/seller/products/new' || path === '/seller/products/new/' ? {} : null,
  },
  {
    name: 'seller-product',
    match: (path) => {
      const found = /^\/seller\/products\/([^/]+)\/?$/.exec(path);
      return found ? { id: decodeURIComponent(found[1]) } : null;
    },
  },
  {
    name: 'seller-products',
    match: (path) => (path === '/seller/products' || path === '/seller/products/' ? {} : null),
  },
  {
    name: 'seller-import',
    match: (path) => (path === '/seller/import' || path === '/seller/import/' ? {} : null),
  },
  {
    name: 'admin-application',
    match: (path) => {
      const found = /^\/admin\/applications\/([^/]+)\/?$/.exec(path);
      return found ? { id: decodeURIComponent(found[1]) } : null;
    },
  },
  {
    name: 'admin-applications',
    match: (path) =>
      path === '/admin/applications' || path === '/admin/applications/' ? {} : null,
  },
  {
    name: 'admin-return',
    match: (path) => {
      const found = /^\/admin\/returns\/([^/]+)\/?$/.exec(path);
      return found ? { id: decodeURIComponent(found[1]) } : null;
    },
  },
  {
    name: 'admin-returns',
    match: (path) => (path === '/admin/returns' || path === '/admin/returns/' ? {} : null),
  },
  {
    name: 'admin-product',
    match: (path) => {
      const found = /^\/admin\/products\/([^/]+)\/?$/.exec(path);
      return found ? { id: decodeURIComponent(found[1]) } : null;
    },
  },
  {
    name: 'admin-products',
    match: (path) => (path === '/admin/products' || path === '/admin/products/' ? {} : null),
  },
  {
    name: 'admin-order',
    match: (path) => {
      const found = /^\/admin\/orders\/([^/]+)\/?$/.exec(path);
      return found ? { id: decodeURIComponent(found[1]) } : null;
    },
  },
  {
    name: 'admin-messages',
    match: (path) => (path === '/admin/messages' || path === '/admin/messages/' ? {} : null),
  },
  {
    name: 'admin-orders',
    match: (path) => (path === '/admin/orders' || path === '/admin/orders/' ? {} : null),
  },
  {
    name: 'seller-returns',
    match: (path) => (path === '/seller/returns' || path === '/seller/returns/' ? {} : null),
  },
  {
    name: 'seller-settings',
    match: (path) => (path === '/seller/settings' || path === '/seller/settings/' ? {} : null),
  },
  {
    name: 'seller-messages',
    match: (path) => {
      const found = /^\/seller\/messages(?:\/([^/]+))?\/?$/.exec(path);
      return found ? (found[1] ? { id: decodeURIComponent(found[1]) } : {}) : null;
    },
  },
  {
    name: 'seller-orders',
    match: (path) => (path === '/seller/orders' || path === '/seller/orders/' ? {} : null),
  },
  {
    name: 'seller-dashboard',
    match: (path) =>
      path === '/seller' || path === '/seller/' || path === '/seller/dashboard' ? {} : null,
  },
  {
    name: 'conversation',
    match: (path) => {
      const found = CONVERSATION.exec(path);
      return found ? { id: decodeURIComponent(found[1]) } : null;
    },
  },
  {
    name: 'messages',
    match: (path) => (path === '/messages' || path === '/messages/' ? {} : null),
  },
  {
    name: 'wishlist',
    match: (path) => (path === '/wishlist' || path === '/wishlist/' ? {} : null),
  },
  {
    name: 'order',
    match: (path) => {
      const found = ORDER_DETAIL.exec(path);
      return found ? { id: decodeURIComponent(found[1]) } : null;
    },
  },
  {
    name: 'return',
    match: (path) => {
      const found = RETURN_DETAIL.exec(path);
      return found ? { id: decodeURIComponent(found[1]) } : null;
    },
  },
  { name: 'returns', match: (path) => (path === '/returns' || path === '/returns/' ? {} : null) },
  { name: 'account', match: (path) => (path === '/account' || path === '/account/' ? {} : null) },
  { name: 'orders', match: (path) => (path === '/orders' || path === '/orders/' ? {} : null) },
  { name: 'checkout', match: (path) => (/^\/checkout\/?$/.test(path) ? {} : null) },
  {
    name: 'product',
    match: (path) => {
      const found = /^\/product\/([^/]+)\/?$/.exec(path);
      return found ? { slug: decodeURIComponent(found[1]) } : null;
    },
  },
  { name: 'home', match: (path) => (path === HOME || path === '' ? {} : null) },
  { name: 'signin', match: (path) => (path === '/signin' ? {} : null) },
  /* The brand guide is not a shop page: it stays reachable by its own address,
     for the times it is shown to someone, and out of every customer path. */
  { name: 'brand-book', match: (path) => (path === '/brand-book' ? {} : null) },
];

if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual';
}

export function accountPath() {
  return '/account';
}

export function ordersPath() {
  return '/orders';
}

export function orderPath(id) {
  return '/orders/' + encodeURIComponent(String(id));
}

export function messagesPath(id) {
  return id ? '/messages/' + encodeURIComponent(String(id)) : '/messages';
}

export function productPath(slug) {
  return '/product/' + encodeURIComponent(String(slug));
}

export function currentPath() {
  return window.location.pathname || HOME;
}

/** One query parameter from the address bar, decoded, or null. */
export function searchParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

/**
 * The query string, as the page state the grid reads.
 *
 * Paging lives in the address bar on purpose: a reload, a back button and a
 * link pasted into a chat all have to land on the same set of products, not
 * snap back to page one.
 */
export function readQuery() {
  return new URLSearchParams(window.location.search);
}

function queryUrl(params) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '' || value === 'all') continue;
    if (key === 'page' && Number(value) <= 1) continue;
    next.set(key, String(value));
  }
  const search = next.toString();
  return currentPath() + (search ? '?' + search : '') + window.location.hash;
}

/** Rewrite the address without adding a history entry: a filter changing. */
export function writeQuery(params) {
  const url = queryUrl(params);
  window.history.replaceState(
    { ...(window.history.state || {}), scrollY: window.scrollY },
    '',
    url,
  );
}

/** A new history entry: the reader asked for more, and back undoes that. */
export function pushQuery(params) {
  window.history.replaceState(
    { ...(window.history.state || {}), scrollY: window.scrollY },
    '',
    currentUrl(),
  );
  window.history.pushState({ scrollY: window.scrollY, from: currentUrl() }, '', queryUrl(params));
  window.dispatchEvent(new Event('dokkan:search'));
}

/** The current address, query included: what a ?next= wants to come back to. */
export function currentUrl() {
  return currentPath() + window.location.search;
}

/** '/product/puma-sneaker' -> {name:'product', slug}; '/' -> {name:'home'}. */
export function matchRoute(path) {
  const clean = String(path || HOME).split('?')[0];
  for (const route of ROUTES) {
    const params = route.match(clean);
    if (params) return { name: route.name, ...params };
  }
  return { name: 'unknown' };
}

/**
 * Move focus to the new screen's heading. The retry is there because the route
 * has not rendered yet when navigate() returns; without it focus stays on
 * <body> and a keyboard or screen-reader user starts the new page from the top
 * of the document with no announcement.
 */
function focusMain(frames = 12) {
  const run = (left) => {
    const node = document.querySelector('main h1') || document.querySelector('main');
    if (node) {
      if (!node.hasAttribute('tabindex')) node.setAttribute('tabindex', '-1');
      node.focus({ preventScroll: true });
      return;
    }
    if (left > 0) requestAnimationFrame(() => run(left - 1));
  };
  requestAnimationFrame(() => run(frames));
}

function scrollToId(id, frames = 40) {
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const run = (left) => {
    const node = document.getElementById(id);
    if (node) {
      node.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
      return;
    }
    if (left > 0) requestAnimationFrame(() => run(left - 1));
  };
  requestAnimationFrame(() => run(frames));
}

/**
 * Restore a stored scroll position once the page is tall enough to hold it.
 * The retry matters: on a slow render the first frames are shorter than the
 * target, and the browser would clamp to that short height and stay there.
 */
function restoreScroll(y) {
  const target = Number.isFinite(y) ? Math.max(0, y) : 0;
  if (!target) {
    window.scrollTo(0, 0);
    return;
  }
  let frames = 0;
  const step = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max >= target - 2 || frames >= 40) {
      window.scrollTo(0, Math.min(target, Math.max(0, max)));
      return;
    }
    frames += 1;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function navigate(to, { replace = false } = {}) {
  const [target, hash] = String(to).split('#');
  const here = currentPath() + window.location.search + window.location.hash;

  if (target === here || (target === currentPath() && !hash)) {
    if (hash) scrollToId(hash);
    return;
  }

  // Where we are, recorded on the entry we are leaving.
  window.history.replaceState({ ...(window.history.state || {}), scrollY: window.scrollY }, '');

  // Where we are going, recorded on the new entry, including where it came
  // from: that is what tells `back()` whether there is somewhere in the app to
  // go back to, or whether this entry was opened from outside (a shared link).
  const state = { scrollY: 0, from: here };
  if (replace) window.history.replaceState(state, '', to);
  else window.history.pushState(state, '', to);

  window.dispatchEvent(new Event('dokkan:navigate'));

  if (hash) scrollToId(hash);
  else window.scrollTo(0, 0);

  focusMain();
}

/**
 * Go back inside the app. If this entry was opened from outside (a shared or
 * pasted link), history.back() would take the reader out of the shop, so the
 * fallback route is used instead.
 */
export function back(fallback = HOME) {
  const state = window.history.state;
  if (state && state.from) {
    window.history.back();
    return;
  }
  navigate(fallback, { replace: true });
}

/** The current path, kept in sync with the browser's own history. */
export function useRoute() {
  const [path, setPath] = useState(currentPath);

  useEffect(() => {
    const onPush = () => setPath(currentPath());

    const onPop = (event) => {
      setPath(currentPath());
      const state = event.state || {};
      restoreScroll(Number.isFinite(state.scrollY) ? state.scrollY : 0);
      focusMain();
    };

    window.addEventListener('dokkan:navigate', onPush);
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('dokkan:navigate', onPush);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  return path;
}
