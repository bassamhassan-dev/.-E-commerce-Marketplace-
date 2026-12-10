import { API_BASE, request } from '../lib/api';
import { earlyBody } from '../lib/early-data';
import { SAMPLE_GRID } from '../data/sample';
import { nameOf, piastresToPounds } from '../lib/format';

/**
 * The one place the client talks to the API.
 *
 * GET /api/v1/products       -> the seeded catalogue (published products only)
 * GET /api/v1/products/:slug -> one published product, by slug
 * GET /api/v1/categories -> the category tree, used for the card's chip and the
 *                           filter row so a live product still filters correctly
 *
 * Both return `{ data, meta }`. If either call fails (server down, wrong URL,
 * CORS, timeout) `loadGrid()` falls back to the prototype's sample catalogue so
 * the homepage still renders, and says so through `source` + `error`.
 */
const BASE = API_BASE;
const TIMEOUT_MS = 5000;
/* The merchandising reads resolve many queries on the server: the shelves walk
   every block, and the window resolves a photo for each. Five seconds is a grid
   request's budget, not theirs, and a slow answer is not a missing shelf. */
const MERCH_TIMEOUT_MS = 20000;

/**
 * One retry for the first paint.
 *
 * A single slow or failed request used to take a whole block off the homepage
 * for the visit: the strip vanished and the shelves rendered as nothing. A cold
 * API, or a client that is up before its server, is normal on a fresh start and
 * is not a reason to hide the page, so every loader that feeds a section gets
 * one more attempt before it gives up.
 */
async function withRetry(load, attempts = 2) {
  let lastError;
  let aborts = 0;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await load();
    } catch (error) {
      lastError = error;

      // An aborted request is not an answer: it never finished. It must not eat
      // the retry the way a real failure does, or a slow server turns into an
      // empty shelf.
      if (error && error.name === 'AbortError') {
        aborts += 1;
        if (aborts >= 3) break;
        attempt -= 1;
        await new Promise((done) => setTimeout(done, 300));
        continue;
      }

      if (attempt < attempts - 1) await new Promise((done) => setTimeout(done, 600));
    }
  }
  throw lastError;
}


export { API_BASE };

/**
 * The two reads the boot script in index.html starts before the bundle exists.
 *
 * They are written out here because this is where the app builds them, and
 * `loadGrid` takes the early body only when its own request is the first page
 * with no filter: the same path, character for character. A test reads
 * index.html and fails if the two ever drift apart.
 */
export const BOOT_PRODUCTS_PATH = '/api/v1/products?limit=24&page=1&sort=newest';
export const BOOT_CATEGORIES_PATH = '/api/v1/categories';
export const BOOT_MERCH_PATH = '/api/v1/merch';

async function getJSON(path, signal) {
  const response = await fetch(BASE + path, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' — ' + path);
  const payload = await response.json();
  return payload.data;
}

/** The same request, keeping `meta`: the paging numbers live there, not in data. */
async function getJSONWithMeta(path, signal) {
  const response = await fetch(BASE + path, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' — ' + path);
  const payload = await response.json();
  return { data: payload.data, meta: payload.meta || {} };
}

/**
 * The catalogue's first page, from the boot when it asked for this one.
 *
 * `meta` carries the count and the paging numbers, so the early body is passed
 * on whole instead of unwrapped: the grid's count line reads the server's own
 * total. Anything else (a chip, a store, a search, a later page) is a request of
 * its own, as it was before.
 */
async function readProducts(path, signal) {
  if (path === BOOT_PRODUCTS_PATH) {
    const early = await earlyBody('products');
    if (early && early.data !== undefined) return { data: early.data, meta: early.meta || {} };
  }

  return getJSONWithMeta(path, signal);
}

/**
 * The category tree, read once per visit.
 *
 * The grid, the shelves' cards, a product page and the wishlist all turn a
 * category id into a chip, and on a cold load they all ask at the same moment:
 * one visit asked `/api/v1/categories` three times for the same tree. The
 * promise is shared while it is in flight and kept once it answers; a read that
 * failed is dropped, so the next caller tries again instead of inheriting the
 * failure.
 */
let categoryTreePromise = null;

function readCategoryTree() {
  if (!categoryTreePromise) {
    categoryTreePromise = readCategories().catch(() => {
      categoryTreePromise = null;
      return [];
    });
  }

  return categoryTreePromise;
}

/** The tree the boot already asked for, or the request this always made. */
async function readCategories() {
  const early = await earlyBody('categories');
  if (early && Array.isArray(early.data)) return early.data;

  return getJSON(BOOT_CATEGORIES_PATH);
}

/**
 * The seed names one category `home-kitchen`, while the design's chip is `home`.
 * Normalising here keeps the chip row working whichever slug the server uses.
 */
const SLUG_ALIASES = { 'home-kitchen': 'home', 'home-and-kitchen': 'home' };

function canonicalSlug(slug) {
  return SLUG_ALIASES[slug] || slug;
}

/* The other direction: a chip carries the design slug, the server wants its own. */
const SERVER_SLUGS = Object.fromEntries(
  Object.entries(SLUG_ALIASES).map(([server, design]) => [design, server]),
);

function serverSlug(slug) {
  return SERVER_SLUGS[slug] || slug;
}

function flattenCategories(tree, out = new Map()) {
  for (const node of tree) {
    out.set(node.id, node);
    if (node.children && node.children.length) flattenCategories(node.children, out);
  }
  return out;
}

/**
 * The top-level category a node hangs under. The chip row and a product's label
 * both point at the root, because that is the level a buyer shops at.
 */
function rootOf(node, categories) {
  const rootId = node.ancestors && node.ancestors.length ? node.ancestors[0] : node.id;

  return categories.get(rootId) || node;
}

/** One API product -> the shape the product card renders. */
function toCard(product, categories) {
  const category = categories.get(product.categoryId);
  const root = category ? rootOf(category, categories) : null;
  const variants = product.variants || [];
  /* The card buys the variant its price comes from: the cheapest one that is
     actually on sale. The add call needs that id, and a card that cannot name
     it must not pretend the tap worked. */
  const buyable =
    variants
      .filter(
        (variant) =>
          variant.isActive !== false && Number.isFinite(variant.price) && variant.price > 0,
      )
      .sort((a, b) => a.price - b.price)[0] ?? null;
  /* The same rule the buy button follows: an option that is switched off is
     not a price a buyer can pay, so it cannot be the number on the card. */
  const prices = variants
    .filter((variant) => variant.isActive !== false)
    .map((variant) => variant.price)
    .filter(Number.isFinite);
  const from = Number.isFinite(product.price && product.price.from)
    ? product.price.from
    : prices.length
      ? Math.min(...prices)
      : 0;
  const compareAt = variants.map((variant) => variant.compareAtPrice).filter(Number.isFinite);

  return {
    id: product.id,
    slug: product.slug || product.id,
    /* The pair travels with the flat title: a screen that shows a name reads it
       through nameOf, and the flat string stays for what needs one string (a
       search match, a document title). */
    name: product.name || null,
    title: nameOf(product.name) || nameOf({ ar: 'منتج', en: 'Product' }),
    cat: root ? canonicalSlug(root.slug) : 'all',
    catName: category ? category.name : null,
    catLabel: category ? nameOf(category.name) : (product.store && product.store.name) || nameOf({ ar: 'متجر', en: 'Shop' }),
    store: product.store ? product.store.name : null,
    img:
      product.images && product.images[0] && product.images[0].url
        ? product.images[0].url
        : 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-headphones.jpg',
    price: piastresToPounds(from),
    variantId: buyable ? buyable.id : null,
    old: compareAt.length ? piastresToPounds(Math.max(...compareAt)) : null,
    rating: null,
    reviews: null,
    badge: product.inStock === false ? nameOf({ ar: 'نفدت الكمية', en: 'Sold out' }) : null,
    badgeKind: 'ink',
    live: true,
  };
}

/**
 * The catalogue, filtered by the server rather than in the browser.
 *
 * `GET /api/v1/products` takes `category` and `store` as slugs, so a chip or a
 * store suggestion becomes a request instead of a client-side sieve: the grid
 * shows what the server says belongs there, including products an unfiltered
 * first page would never have contained.
 */
/** One product from an admin shelf -> the shape a product card renders. */
function shelfProductToCard(product) {
  return {
    id: product.id,
    slug: product.slug || product.id,
    /* The pair travels with the flat title: a screen that shows a name reads it
       through nameOf, and the flat string stays for what needs one string (a
       search match, a document title). */
    name: product.name || null,
    title: nameOf(product.name) || nameOf({ ar: 'منتج', en: 'Product' }),
    cat: 'all',
    catLabel: (product.store && product.store.name) || nameOf({ ar: 'متجر', en: 'Shop' }),
    store: product.store ? product.store.name : null,
    img:
      product.image && product.image.url ? product.image.url : 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-headphones.jpg',
    price: piastresToPounds(product.price && product.price.amount),
    variantId: product.variantId || null,
    old: product.compareAtPrice ? piastresToPounds(product.compareAtPrice.amount) : null,
    rating: null,
    reviews: null,
    badge: product.inStock === false ? nameOf({ ar: 'نفدت الكمية', en: 'Sold out' }) : null,
    badgeKind: 'ink',
    live: true,
  };
}

/**
 * The homepage shelves, as the admin wrote them.
 *
 * `GET /api/v1/merch` resolves each shelf's rule against the live catalogue and
 * drops the ones that came back too thin, so the client paints exactly what the
 * server says is there. A shelf carries its own title, its own products and the
 * key that names its shape; nothing about it is fixed in a component.
 */
/**
 * الشباك: one line and the products that pass behind the arch.
 *
 * Returns null when the block is switched off, when there is nothing true to
 * say, or when the API cannot be reached. A brand block that fails is absent,
 * not broken: the homepage is complete without it.
 */
/**
 * The promo rail, from the admin's own cards.
 *
 * The API returns the cards the admin wrote, in his order, with his window
 * already applied: a card that has not started or has expired never arrives.
 * An empty or unreachable answer returns null, so the caller keeps its fallback
 * and the section is never a hole in the page.
 */
/**
 * الشريط: the newest products and the real counts behind the store.
 *
 * Nothing here is an event. The numbers are counted by the server when the page
 * asks, so the strip can only say what the catalogue currently says.
 */
export async function loadStrip() {
  try {
    const row = await withRetry(async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), MERCH_TIMEOUT_MS);
      try {
        return await getJSON('/api/v1/merch/strip', controller.signal);
      } finally {
        clearTimeout(timer);
      }
    });
    if (!row) return null;

    return {
      products: (row.products || []).filter((product) => product.name),
      counts: row.counts || null,
    };
  } catch {
    // Null means "no content right now", not "no band": the strip keeps its
    // height and its place, so the page never jumps when it lights up.
    return null;
  }
}


/**
 * الشارع: the shops of the street and the product that stands in each doorway.
 *
 * One entry per shop, from the server. Nothing is repeated to fill the street,
 * and nothing is invented for a shop that has no product to show.
 */
export async function loadStreet() {
  try {
    const rows = await withRetry(async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), MERCH_TIMEOUT_MS);
      try {
        return await getJSON('/api/v1/merch/street', controller.signal);
      } finally {
        clearTimeout(timer);
      }
    });
    if (!Array.isArray(rows)) return [];
    return rows.filter(
      (row) => row && row.store && row.store.name && row.product && row.product.image,
    );
  } catch {
    return [];
  }
}

export async function loadPromos(placement = 'rail') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const rows = await getJSON(`/api/v1/promos?placement=${placement}`, controller.signal);
    if (!Array.isArray(rows) || rows.length === 0) return null;

    return rows
      .filter((row) => row.title && (row.title.ar || row.title.en))
      .map((row) => ({
        id: row.id,
        tone: row.tone || 'ink',
        image: row.image && row.image.url,
        alt: (row.image && row.image.alt) || '',
        kicker: nameOf(row.kicker),
        title: nameOf(row.title),
        sub: nameOf(row.sub),
        offer: row.offer
          ? {
              label: nameOf(row.offer.label),
              value: nameOf(row.offer.value),
            }
          : null,
        category: row.target && row.target.kind === 'category' ? row.target.slug : null,
      }));
  } finally {
    clearTimeout(timer);
  }
  /* No catch: a rail that failed is not a rail with no offers. The page says so
     and offers a retry instead of falling back to sample cards. */
}

export async function loadBrandWindow() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MERCH_TIMEOUT_MS);

  try {
    const row = await getJSON('/api/v1/merch/window', controller.signal);
    if (!row || row.isActive === false) return null;

    const line = nameOf(row.line) || null;
    const photos = (row.products || []).filter((product) => product.image && product.image.url);
    if (!line) return null;

    return { line, photos };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function loadSections() {
  const sections = await withRetry(async () => {
      const early = await earlyBody('merch');
      if (early && Array.isArray(early.data)) return early.data;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), MERCH_TIMEOUT_MS);
      try {
        return await getJSON('/api/v1/merch', controller.signal);
      } finally {
        clearTimeout(timer);
      }
    });
    if (!Array.isArray(sections)) return [];
    return sections
      .map((section) => ({
        id: section.id,
        key: section.key,
        kind: section.kind || 'products',
        title: nameOf(section.title) || nameOf({ ar: 'مختارات', en: 'Picks' }),
        products: (section.products || []).map(shelfProductToCard),
        stores: (section.stores || []).map((card) => ({
          slug: card.slug,
          name: card.name,
          productCount: card.productCount,
          priceFrom: card.priceFrom,
          priceTo: card.priceTo,
          image: card.image,
        })),
        categories: (section.categories || []).map((tile) => ({
          slug: tile.slug,
          name: tile.name,
          image: tile.image,
          productCount: tile.productCount,
        })),
      }))
      .filter((section) => {
        if (section.kind === 'categories') return section.categories.length > 1;
        if (section.kind === 'stores') return section.stores.length > 1;

        return section.products.length > 1;
      });
  /* No catch here on purpose: the caller decides what a shelf that will not
     load looks like. Swallowing the failure into `[]` is what leaves a
     placeholder that never resolves. */
}

export const PAGE_SIZE = 24;

export async function loadGrid({ category, store, q, page = 1, sort } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      page: String(page),
      sort: sort || 'newest',
    });
    if (category && category !== 'all') params.set('category', serverSlug(category));
    if (store) params.set('store', store);
    // The search is the server's: it folds the Arabic letter forms, so a typed
    // "كيبل" finds "كيبل USB-C" even when the word is spelled differently, and
    // it looks past the first page. Sieving in the browser only ever searched
    // the rows already loaded.
    if (q && q.trim()) params.set('q', q.trim());

    const [payload, tree] = await Promise.all([
      readProducts('/api/v1/products?' + params.toString(), controller.signal),
      readCategoryTree(),
    ]);

    // `data` is the page, `meta` says how many there are in all: the count line
    // and the "more" control are built from the server's own numbers.
    const products = Array.isArray(payload.data) ? payload.data : payload.data && payload.data.items;
    const meta = payload.meta || {};

    if (!Array.isArray(products)) throw new Error('unexpected payload من /api/v1/products');

    const categories = flattenCategories(Array.isArray(tree) ? tree : []);
    // The chip row is the top level of the tree, and only the roots that have
    // something behind them: a chip that opens an empty grid is a dead end.
    const chips = [];
    for (const node of Array.isArray(tree) ? tree : []) {
      if (typeof node.productCount === 'number' && node.productCount === 0) continue;
      const slug = canonicalSlug(node.slug);
      if (!chips.some((chip) => chip.slug === slug))
        chips.push({ slug, label: node.name || { ar: slug, en: slug } });
    }

    return {
      source: 'api',
      items: products.map((product) => toCard(product, categories)),
      chips,
      total: Number.isFinite(meta.total) ? meta.total : products.length,
      page: Number.isFinite(meta.page) ? meta.page : page,
      pages: Number.isFinite(meta.pages) ? meta.pages : 1,
      storeName: products.length && products[0].store ? products[0].store.name : null,
      error: null,
    };
  } catch (error) {
    /* No sample catalogue standing in for a failed read: the page says the
       grid did not load and offers a retry, rather than showing products that
       cannot be bought. */
    return {
      source: 'error',
      items: [],
      chips: [],
      total: 0,
      page: 1,
      pages: 1,
      storeName: null,
      error: error.name === 'AbortError' ? 'انتهت مهلة الاتصال بالـ API' : error.message,
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ detail */

/**
 * A public product has no stock counts (the serializer hides them), so the page
 * only ever states what the API states: in stock or not, per variant and for
 * the product as a whole. No invented "only 3 left".
 */
function toDetail(product, categories) {
  const category = categories.get(product.categoryId);
  // The chip on a product page points at the root the product hangs under, the
  // same level the grid filters on, so the two agree.
  const root = category ? rootOf(category, categories) : null;
  const variants = (product.variants || []).map((variant) => ({
    id: variant.id,
    sku: variant.sku,
    attributes: variant.attributes || {},
    label: Object.values(variant.attributes || {}).join(' • '),
    price: piastresToPounds(variant.price),
    old: Number.isFinite(variant.compareAtPrice) ? piastresToPounds(variant.compareAtPrice) : null,
    inStock: Boolean(variant.inStock),
    isActive: variant.isActive !== false,
  }));
  const prices = variants.filter((v) => v.isActive).map((v) => v.price);
  const from = Number.isFinite(product.price && product.price.from)
    ? piastresToPounds(product.price.from)
    : prices.length
      ? Math.min(...prices)
      : 0;

  return {
    id: product.id,
    slug: product.slug || product.id,
    /* The pair travels with the flat title: a screen that shows a name reads it
       through nameOf, and the flat string stays for what needs one string (a
       search match, a document title). */
    name: product.name || null,
    title: nameOf(product.name) || nameOf({ ar: 'منتج', en: 'Product' }),
    cat: root ? canonicalSlug(root.slug) : 'all',
    catName: category ? category.name : null,
    catLabel: category ? nameOf(category.name) : (product.store && product.store.name) || nameOf({ ar: 'متجر', en: 'Shop' }),
    store: product.store ? product.store.name : null,
    storeSlug: product.store ? product.store.slug : null,
    description: nameOf(product.description),
    images: (product.images || []).map((image) => image.url).filter(Boolean),
    price: from,
    old: variants.length ? Math.max(...variants.map((v) => v.old || 0)) || null : null,
    inStock: product.inStock !== false,
    variants,
    rating: null,
    reviews: null,
    live: true,
  };
}

/**
 * Sample copy for the fallback page. It is prototype data, like the rest of the
 * sample catalogue, and the page labels it as such.
 */
const SAMPLE_COPY = {
  electronics:
    'قطعة إلكترونية مختارة بعناية، بضمان سنة كاملة على كل عيب في التصنيع وتوصيل سريع داخل القاهرة والجيزة.',
  fashion:
    'قطعة من تشكيلة الموسم بخامات مريحة ومقاسات متاحة، ويمكن استبدالها أو إرجاعها خلال ١٤ يوم من الاستلام.',
  home: 'قطعة عملية للمنزل والمطبخ، سهلة التنظيف وتتحمل الاستخدام اليومي.',
  gaming: 'قطعة مخصصة للاعبين، متوافقة مع الأجهزة الشائعة وبضمان سنة كاملة.',
};

function sampleDetail(item) {
  return {
    id: item.id,
    slug: item.id,
    title: item.title,
    cat: item.cat,
    catLabel: item.catLabel || item.cat,
    store: item.store || 'متجر دكان',
    storeSlug: null,
    description: SAMPLE_COPY[item.cat] || '',
    images: [item.img],
    price: item.price,
    old: item.old || null,
    inStock: true,
    variants: [],
    rating: item.rating || null,
    reviews: item.reviews || null,
    live: false,
  };
}

/**
 * One product for the detail page. Tries the API by slug first; if the API is
 * unreachable (or does not know the slug) it falls back to the sample
 * catalogue, and `source` says which one the page is showing.
 */
export async function loadProduct(slug) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const sample = SAMPLE_GRID.find((item) => item.id === slug) || null;

  try {
    const payload = await getJSON(
      '/api/v1/products/' + encodeURIComponent(slug),
      controller.signal,
    );
    const product = payload && payload.product ? payload.product : payload;
    if (!product || !product.id) throw new Error('unexpected payload من /api/v1/products/' + slug);

    let categories = new Map();
    try {
      const tree = await readCategoryTree();
      categories = flattenCategories(Array.isArray(tree) ? tree : []);
    } catch {
      /* the chip falls back to the store name */
    }

    return { product: toDetail(product, categories), source: 'api', error: null };
  } catch (error) {
    if (sample) {
      return {
        product: sampleDetail(sample),
        source: 'sample',
        error: error.name === 'AbortError' ? 'انتهت مهلة الاتصال بالـ API' : error.message,
      };
    }
    return {
      product: null,
      source: null,
      error: error.name === 'AbortError' ? 'انتهت مهلة الاتصال بالـ API' : error.message,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Pages 1..upTo, in order, as one list.
 *
 * The grid holds the pages the customer asked for, and a reload or a shared
 * link that names page 3 has to arrive with pages one to three already there:
 * otherwise the count line says "72 of 186" over twenty-four cards. Eight pages
 * is the most this catalogue has, so the loop is short and bounded.
 */
export async function loadGridUpTo({ upTo = 1, ...filters } = {}) {
  const wanted = Math.max(1, Math.min(8, upTo));
  let first = null;
  const items = [];

  for (let page = 1; page <= wanted; page += 1) {
    const result = await loadGrid({ ...filters, page });
    if (page === 1) first = result;
    items.push(...result.items);
    if (result.source !== 'api' || page >= (result.pages || 1)) {
      return { ...(first || result), items, page };
    }
  }

  return { ...first, items, page: wanted };
}


/**
 * المفضلة: the account's own list, shown as the same cards the grid builds.
 *
 * The server keeps ids only and reads them back through the catalogue, so a
 * product that is unpublished or hidden simply stops appearing here.
 */
export async function loadWishlist() {
  // The list belongs to the signed-in account, so it goes through the
  // authenticated request rather than the public reader. A cold load can mount
  // this page a moment before the restored session lands, so one 401 is retried
  // once rather than shown to the reader as "sign in".
  const readList = () =>
    request('/api/v1/wishlist').catch((problem) => {
      if (problem?.status !== 401) throw problem;
      return new Promise((resolve, reject) => {
        setTimeout(() => request('/api/v1/wishlist').then(resolve, reject), 400);
      });
    });

  const [payload, tree] = await Promise.all([
    readList(),
    readCategoryTree(),
  ]);

  const products = Array.isArray(payload) ? payload : (payload && payload.products) || [];
  const categories = flattenCategories(Array.isArray(tree) ? tree : []);

  return products.map((product) => toCard(product, categories));
}

/**
 * Products from any endpoint -> the cards the grid renders.
 *
 * The photo search answers with whole products but not with the category tree,
 * so the tree is read here rather than guessed: a card's chip and its category
 * label both come out of it.
 */
export async function cardsFromProducts(products) {
  const tree = await readCategoryTree();
  const categories = flattenCategories(Array.isArray(tree) ? tree : []);

  return products.map((product) => toCard(product, categories));
}

export const addToWishlist = (productId) =>
  request(`/api/v1/wishlist/${productId}`, { method: 'POST' }).then((data) => data.count ?? 0);

export const removeFromWishlist = (productId) =>
  request(`/api/v1/wishlist/${productId}`, { method: 'DELETE' }).then((data) => data.count ?? 0);
