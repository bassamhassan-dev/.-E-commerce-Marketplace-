import { SAMPLE_GRID } from '../data/sample';
import { piastresToPounds } from '../lib/format';

/**
 * The one place the client talks to the API.
 *
 * GET /api/v1/products  -> the seeded catalogue (published products only)
 * GET /api/v1/categories -> the category tree, used for the card's chip and the
 *                           filter row so a live product still filters correctly
 *
 * Both return `{ data, meta }`. If either call fails (server down, wrong URL,
 * CORS, timeout) `loadGrid()` falls back to the prototype's sample catalogue so
 * the homepage still renders, and says so through `source` + `error`.
 */
const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
const TIMEOUT_MS = 5000;

export const API_BASE = BASE;

async function getJSON(path, signal) {
  const response = await fetch(BASE + path, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' — ' + path);
  const payload = await response.json();
  return payload.data;
}

/**
 * The seed names one category `home-kitchen`, while the design's chip is `home`.
 * Normalising here keeps the chip row working whichever slug the server uses.
 */
const SLUG_ALIASES = { 'home-kitchen': 'home', 'home-and-kitchen': 'home' };

function canonicalSlug(slug) {
  return SLUG_ALIASES[slug] || slug;
}

function flattenCategories(tree, out = new Map()) {
  for (const node of tree) {
    out.set(node.id, node);
    if (node.children && node.children.length) flattenCategories(node.children, out);
  }
  return out;
}

/** One API product -> the shape the product card renders. */
function toCard(product, categories) {
  const category = categories.get(product.categoryId);
  const variants = product.variants || [];
  const prices = variants.map((variant) => variant.price).filter(Number.isFinite);
  const from = Number.isFinite(product.price && product.price.from)
    ? product.price.from
    : prices.length
      ? Math.min(...prices)
      : 0;
  const compareAt = variants.map((variant) => variant.compareAtPrice).filter(Number.isFinite);

  return {
    id: product.id,
    title: (product.name && (product.name.ar || product.name.en)) || 'منتج',
    cat: category ? canonicalSlug(category.slug) : 'all',
    catLabel: category ? category.name.ar : (product.store && product.store.name) || 'متجر',
    store: product.store ? product.store.name : null,
    img: product.images && product.images[0] && product.images[0].url ? product.images[0].url : '/img/p-headphones.jpg',
    price: piastresToPounds(from),
    old: compareAt.length ? piastresToPounds(Math.max(...compareAt)) : null,
    rating: null,
    reviews: null,
    badge: product.inStock === false ? 'نفدت الكمية' : null,
    badgeKind: 'ink',
    live: true,
  };
}

export async function loadGrid() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const [products, tree] = await Promise.all([
      getJSON('/api/v1/products?limit=24&sort=newest', controller.signal),
      getJSON('/api/v1/categories', controller.signal).catch(() => []),
    ]);

    if (!Array.isArray(products)) throw new Error('unexpected payload من /api/v1/products');

    const categories = flattenCategories(Array.isArray(tree) ? tree : []);

    return { source: 'api', items: products.map((product) => toCard(product, categories)), error: null };
  } catch (error) {
    return {
      source: 'sample',
      items: SAMPLE_GRID,
      error: error.name === 'AbortError' ? 'انتهت مهلة الاتصال بالـ API' : error.message,
    };
  } finally {
    clearTimeout(timer);
  }
}
