import { AppError } from '../../shared/errors/app-error.js';
import { recordAuditEntry } from '../audit/audit-log.service.js';
import { Category } from '../category/category.model.js';
import { Product } from '../product/product.model.js';
import { PRODUCT_STATUS } from '../product/product.states.js';
import { STORE_STATUS } from '../seller/seller.states.js';
import { Store } from '../seller/store.model.js';
import {
  DealBlock,
  DEAL_KIND,
  DEAL_SOURCE,
  MAX_PRODUCTS_PER_BLOCK,
  MIN_PRODUCTS_PER_BLOCK,
} from './deal-block.model.js';
import { BrandWindow, BRAND_WINDOW_DEFAULT_LINE, BRAND_WINDOW_KEY } from './brand-window.model.js';
import { Promo } from './promo.model.js';

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;

  return Math.min(Math.max(value, min), max);
}

/**
 * What the storefront reads. Everything here is admin data: a promo card is a
 * row, a shelf is a rule or a list of rows, and a card or a shelf that has
 * expired is simply not returned. The client never hides a live row and never
 * shows a dead one, because it never sees a dead one.
 */
export function createMerchService({ logger, imageStorage, cache = null }) {
  /**
   * The read cache, when one is configured.
   *
   * Without a cache every read below is what it always was: a query. With one,
   * the five public reads answer from Redis for a short TTL and a save in the
   * admin clears them before the admin's own response goes out.
   */
  const cached = (key, produce) => (cache ? cache.read(key, produce) : produce());
  const forgetCached = async () => {
    if (cache) await cache.invalidate();
  };

  /**
   * A write that changes what the storefront reads.
   *
   * The write answers with its own row, and the cache is cleared before that
   * answer leaves: the next read, whoever makes it, cannot be served the state
   * from before the save. A write that throws changes nothing and clears
   * nothing.
   */
  function withInvalidation(write) {
    return async (...args) => {
      const result = await write(...args);
      await forgetCached();

      return result;
    };
  }

  /** Switched on, and inside its window when it has one. */
  function live(now) {
    return {
      isActive: true,
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
      ],
    };
  }

  /**
   * One cache per request.
   *
   * Every shelf, the strip, the window and the street all ask the same two
   * questions: which stores are active, and which products are public. Asked
   * once per request they cost one round trip; asked per block they were eight
   * round trips to a database that may be an ocean away.
   */
  function requestScope() {
    return { stores: null };
  }

  /** The active stores, with the name and slug a card needs, read once. */
  async function activeStores(scope = requestScope()) {
    if (!scope.stores) {
      scope.stores = await Store.find({ status: STORE_STATUS.ACTIVE })
        .select('_id name slug')
        .lean();
    }

    return scope.stores;
  }

  /**
   * The shop a card names, attached from that one read.
   *
   * It used to be populate('store') on every find, which is a second query per
   * shelf; the shops are a handful of rows and the request already holds them.
   */
  function attachStores(products, scope) {
    const byId = new Map((scope.stores ?? []).map((store) => [String(store._id), store]));

    for (const product of products) {
      const reference = product.store;
      const id =
        reference && reference._id ? String(reference._id) : reference ? String(reference) : null;
      const store = id ? byId.get(id) : null;

      if (store) product.store = { name: store.name, slug: store.slug };
      else product.store = null;
    }

    return products;
  }

  /** The same rule the public catalogue uses: published, in an active store. */
  async function publicProductFilter(scope = requestScope()) {
    const stores = await activeStores(scope);

    return { status: PRODUCT_STATUS.PUBLISHED, store: { $in: stores.map((store) => store._id) } };
  }

  /** Products by id, in the order asked for, with their shop attached. */
  async function findPublicByIds(ids = [], scope = requestScope()) {
    if (ids.length === 0) return [];

    await activeStores(scope);
    const found = attachStores(await Product.find({ _id: { $in: ids } }).lean(), scope);
    const byId = new Map(found.map((product) => [String(product._id), product]));

    return ids.map((id) => byId.get(String(id))).filter(Boolean);
  }

  /**
   * Every product that carries a real discount, once, deepest cut first.
   *
   * The discount shelves in one request ask the same question of the same
   * catalogue and differ only in the floor they accept and how many rows they
   * show, so the catalogue is unwound once and each shelf slices its own answer
   * out of the result.
   */
  async function discountRanking(scope = requestScope()) {
    const filter = await publicProductFilter(scope);

    return Product.aggregate([
      { $match: filter },
      { $unwind: '$variants' },
      {
        $match: {
          'variants.isActive': true,
          'variants.price': { $gt: 0 },
          $expr: { $gt: ['$variants.compareAtPrice', '$variants.price'] },
        },
      },
      {
        $addFields: {
          discount: {
            $multiply: [
              {
                $divide: [
                  { $subtract: ['$variants.compareAtPrice', '$variants.price'] },
                  '$variants.compareAtPrice',
                ],
              },
              100,
            ],
          },
        },
      },
      { $group: { _id: '$_id', discount: { $max: '$discount' } } },
      { $sort: { discount: -1, _id: 1 } },
    ]);
  }

  /** The ids one discount shelf shows, taken from the shared ranking. */
  function discountSelection(block, ranking) {
    const threshold = clamp(block.query?.minDiscountPercent ?? 0, 0, 90);
    const limit = clamp(block.query?.limit ?? 6, 1, MAX_PRODUCTS_PER_BLOCK);

    return ranking
      .filter((row) => row.discount >= threshold)
      .slice(0, limit)
      .map((row) => row._id);
  }

  /** A discount shelf that also pins a category or a shop keeps its own scan. */
  function sharesDiscountRanking(block) {
    return (
      block.kind !== DEAL_KIND.STORES &&
      block.kind !== DEAL_KIND.CATEGORIES &&
      block.source !== DEAL_SOURCE.CURATED &&
      clamp(block.query?.minDiscountPercent ?? 0, 0, 90) > 0 &&
      !block.query?.categorySlug &&
      !block.query?.storeSlug
    );
  }

  async function resolvePromos({ placement, now = new Date() } = {}) {
    const filter = live(now);
    if (placement) filter.placement = placement;

    return Promo.find(filter).sort({ order: 1, createdAt: 1 });
  }

  async function productsForQuery(query = {}, scope = requestScope()) {
    const filter = await publicProductFilter(scope);

    if (query.categorySlug) {
      const category = await Category.findOne({ slug: query.categorySlug, isActive: true });
      if (!category) return [];

      // A shelf on a parent category includes everything under it, the same way
      // the catalogue's own category filter does.
      const descendants = await Category.find({ ancestors: category._id }).distinct('_id');
      filter.category = { $in: [category._id, ...descendants] };
    }

    if (query.storeSlug) {
      const store = await Store.findOne({ slug: query.storeSlug, status: STORE_STATUS.ACTIVE });
      if (!store) return [];

      filter.store = store._id;
    }

    const limit = clamp(query.limit ?? 6, 1, MAX_PRODUCTS_PER_BLOCK);
    const minDiscount = clamp(query.minDiscountPercent ?? 0, 0, 90);
    const sort = query.sort ?? 'newest';

    if (minDiscount > 0) {
      // A discount lives on a variant, so this is an unwind: keep products with
      // at least one active variant whose compareAtPrice is above its price and
      // whose cut is at least the threshold, then rank by the deepest cut.
      const ranked = await Product.aggregate([
        { $match: filter },
        { $unwind: '$variants' },
        {
          $match: {
            'variants.isActive': true,
            'variants.price': { $gt: 0 },
            $expr: { $gt: ['$variants.compareAtPrice', '$variants.price'] },
          },
        },
        {
          $addFields: {
            discount: {
              $multiply: [
                {
                  $divide: [
                    { $subtract: ['$variants.compareAtPrice', '$variants.price'] },
                    '$variants.compareAtPrice',
                  ],
                },
                100,
              ],
            },
          },
        },
        { $match: { discount: { $gte: minDiscount } } },
        { $group: { _id: '$_id', discount: { $max: '$discount' } } },
        { $sort: { discount: -1, _id: 1 } },
        { $limit: limit },
      ]);

      const ids = ranked.map((row) => row._id);

      return findPublicByIds(ids, scope);
    }

    const spec =
      sort === 'price_asc'
        ? { priceFrom: 1, _id: 1 }
        : sort === 'price_desc'
          ? { priceFrom: -1, _id: 1 }
          : { publishedAt: -1, createdAt: -1 };

    return attachStores(await Product.find(filter).sort(spec).limit(limit).lean(), scope);
  }

  async function productsForCurated(ids = [], scope = requestScope()) {
    if (ids.length === 0) return [];

    const filter = await publicProductFilter(scope);
    filter._id = { $in: ids };

    const found = attachStores(await Product.find(filter).lean(), scope);
    const byId = new Map(found.map((product) => [String(product._id), product]));

    // The admin's order is the order, and an unpublished product just leaves a gap.
    return ids
      .map((id) => byId.get(String(id)))
      .filter(Boolean)
      .slice(0, MAX_PRODUCTS_PER_BLOCK);
  }

  /**
   * The tiles of a category shelf.
   *
   * A tile is a category the admin named, in the admin's order. Its picture is
   * the one the admin set for it; failing that, the newest photo published
   * inside it, so a tile is never a grey box and never a photo of something
   * else. A category with nothing published in it is not a tile: it would open
   * an empty grid.
   */
  async function categoriesForShelf(block, scope = requestScope()) {
    const slugs = block.categorySlugs ?? [];
    if (slugs.length === 0) return [];

    const images = new Map(
      (block.categoryImages ?? []).map((row) => [row.slug, row.url]).filter(([, url]) => url),
    );
    const filter = await publicProductFilter(scope);
    const found = await Category.find({ slug: { $in: slugs }, isActive: true }).select(
      '_id slug name ancestors',
    );
    const bySlug = new Map(found.map((category) => [category.slug, category]));
    if (found.length === 0) return [];

    // One aggregate for every tile: each product counted once under its own
    // category and once under each ancestor, newest first, so a tile's count and
    // the photo it borrows come from one read instead of two per category.
    const rows = await Product.aggregate([
      { $match: filter },
      { $sort: { publishedAt: -1, createdAt: -1 } },
      {
        $lookup: {
          from: Category.collection.name,
          localField: 'category',
          foreignField: '_id',
          as: 'leaf',
        },
      },
      { $unwind: '$leaf' },
      {
        $project: {
          chain: { $concatArrays: [['$category'], { $ifNull: ['$leaf.ancestors', []] }] },
          image: { $arrayElemAt: ['$images.url', 0] },
        },
      },
      { $unwind: '$chain' },
      { $group: { _id: '$chain', productCount: { $sum: 1 }, image: { $first: '$image' } } },
    ]);
    const byCategory = new Map(rows.map((row) => [String(row._id), row]));

    const tiles = [];

    for (const slug of slugs) {
      const category = bySlug.get(slug);
      if (!category) continue;

      const row = byCategory.get(String(category._id));
      if (!row || row.productCount === 0) continue;

      const own = images.get(slug);
      const borrowed = row.image ?? null;

      tiles.push({
        slug: category.slug,
        name: category.name,
        image: own ? { url: own, alt: null } : borrowed ? { url: borrowed, alt: null } : null,
        productCount: row.productCount,
        imageSource: own ? 'admin' : borrowed ? 'product' : null,
      });
    }

    return tiles;
  }

  /**
   * The cards of a store shelf: the shop, the spread of its published prices and
   * how much of the catalogue it holds. The photo is the newest one it
   * published, so a card never claims a shop sells something it does not.
   */
  async function storesForShelf(block, scope = requestScope()) {
    const slugs = block.storeSlugs ?? [];
    if (slugs.length === 0) return [];

    const filter = await publicProductFilter(scope);
    const found = await Store.find({ slug: { $in: slugs }, status: STORE_STATUS.ACTIVE }).select(
      '_id slug name',
    );
    const bySlug = new Map(found.map((store) => [store.slug, store]));
    if (found.length === 0) return [];

    // One aggregate for the whole shelf. Counted, cheapest and dearest used to
    // be three reads per shop, which is fifteen round trips for a five-shop
    // shelf; the group answers all of it in one.
    const rows = await Product.aggregate([
      { $match: { ...filter, store: { $in: found.map((store) => store._id) } } },
      {
        $group: {
          _id: '$store',
          productCount: { $sum: 1 },
          priceFrom: { $min: '$priceFrom' },
          priceTo: { $max: '$priceFrom' },
        },
      },
    ]);
    const byStore = new Map(rows.map((row) => [String(row._id), row]));

    const cards = [];

    for (const slug of slugs) {
      const store = bySlug.get(slug);
      if (!store) continue;

      const row = byStore.get(String(store._id));
      if (!row || row.productCount === 0) continue;

      cards.push({
        slug: store.slug,
        name: store.name,
        productCount: row.productCount,
        priceFrom: row.priceFrom ?? null,
        priceTo: row.priceTo ?? null,
        // No photo: a shop is not a product, and borrowing whichever product it
        // published last says nothing about the shop. The name carries the card.
        image: null,
      });
    }

    return cards;
  }

  /** A card is only shown beside a shelf while the card itself is live. */
  function livePromo(promo, now) {
    if (!promo || !promo.isActive) return null;
    if (promo.startsAt && promo.startsAt > now) return null;
    if (promo.endsAt && promo.endsAt <= now) return null;

    return promo;
  }

  async function resolveSections({ now = new Date(), scope = requestScope() } = {}) {
    const blocks = await DealBlock.find(live(now))
      .sort({ order: 1, createdAt: 1 })
      .populate('promo');

    /* The discount shelves share one scan and one read: the ranking is built
       once for all of them, each shelf slices its own answer out of it, and the
       products they name are fetched together. */
    const shared = blocks.filter(sharesDiscountRanking);
    const ranking = shared.length > 0 ? await discountRanking(scope) : [];
    const selection = new Map(
      shared.map((block) => [String(block._id), discountSelection(block, ranking)]),
    );
    const wanted = [...new Set([...selection.values()].flat().map(String))];
    const sharedProducts = new Map(
      (await findPublicByIds(wanted, scope)).map((product) => [String(product._id), product]),
    );

    const resolved = [];

    for (const block of blocks) {
      if (block.kind === DEAL_KIND.STORES) {
        const stores = await storesForShelf(block, scope);

        if (stores.length < MIN_PRODUCTS_PER_BLOCK) {
          logger.debug({ block: block.key, stores: stores.length }, 'shelf skipped');
          continue;
        }

        resolved.push({
          block,
          stores,
          products: [],
          categories: [],
          promo: livePromo(block.promo, now),
        });
        continue;
      }

      if (block.kind === DEAL_KIND.CATEGORIES) {
        const categories = await categoriesForShelf(block, scope);

        // Two tiles are the least that makes a row.
        if (categories.length < MIN_PRODUCTS_PER_BLOCK) {
          logger.debug({ block: block.key, categories: categories.length }, 'shelf skipped');
          continue;
        }

        resolved.push({ block, categories, products: [], promo: livePromo(block.promo, now) });
        continue;
      }

      const ids = selection.get(String(block._id));

      const products = ids
        ? ids.map((id) => sharedProducts.get(String(id))).filter(Boolean)
        : block.source === DEAL_SOURCE.CURATED
          ? await productsForCurated(block.productIds, scope)
          : await productsForQuery(block.query ?? {}, scope);

      // A shelf with one product is not a shelf.
      if (products.length < MIN_PRODUCTS_PER_BLOCK) {
        logger.debug({ block: block.key, products: products.length }, 'deal block skipped');
        continue;
      }

      resolved.push({ block, products, categories: [], promo: livePromo(block.promo, now) });
    }

    return resolved;
  }

  // ------------------------------------------------------------------ admin

  /**
   * Reordering is one write, not a loop of writes: the list the admin sent is
   * the order, and an id that is not in the collection is a mistake to refuse
   * rather than a row to skip silently.
   */
  async function reorderModel({ model, ids }) {
    if (new Set(ids).size !== ids.length) {
      throw new AppError('VALIDATION_ERROR', 'The same id appears twice in the order', {
        details: [{ field: 'ids', message: 'Each id may appear once' }],
      });
    }

    const found = await model.find({ _id: { $in: ids } }).select('_id');
    const known = new Set(found.map((row) => String(row._id)));
    const unknown = ids.filter((id) => !known.has(id));

    if (unknown.length > 0) {
      throw new AppError('VALIDATION_ERROR', 'Some of these ids are not in this collection', {
        details: unknown.map((id) => ({ field: 'ids', message: `${id} is not here` })),
      });
    }

    await model.bulkWrite(
      ids.map((id, index) => ({
        updateOne: { filter: { _id: id }, update: { $set: { order: index } } },
      })),
    );
  }

  /** Every promo, switched off ones included: the switch has to be visible. */
  function listPromos() {
    return Promo.find({}).sort({ placement: 1, order: 1, createdAt: 1 });
  }

  async function createPromo({ admin, data }) {
    const promo = await Promo.create(data);

    await recordAuditEntry({
      actor: admin,
      action: 'promo.create',
      resourceType: 'Promo',
      resourceId: promo._id,
      metadata: { key: promo.key, placement: promo.placement },
    });

    return promo;
  }

  async function updatePromo({ admin, promoId, data }) {
    const promo = await Promo.findById(promoId);
    if (!promo) throw new AppError('NOT_FOUND', 'Promo not found');

    Object.assign(promo, data);
    await promo.save();

    await recordAuditEntry({
      actor: admin,
      action: 'promo.update',
      resourceType: 'Promo',
      resourceId: promo._id,
      metadata: { key: promo.key },
    });

    return promo;
  }

  async function setPromoActive({ admin, promoId, isActive }) {
    const promo = await Promo.findById(promoId);
    if (!promo) throw new AppError('NOT_FOUND', 'Promo not found');

    promo.isActive = isActive;
    await promo.save();

    await recordAuditEntry({
      actor: admin,
      action: 'promo.set_active',
      resourceType: 'Promo',
      resourceId: promo._id,
      metadata: { key: promo.key, isActive },
    });

    return promo;
  }

  async function reorderPromos({ admin, ids }) {
    await reorderModel({ model: Promo, ids });

    await recordAuditEntry({
      actor: admin,
      action: 'promo.reorder',
      resourceType: 'Promo',
      metadata: { ids },
    });

    return listPromos();
  }

  /** Whether the card a shelf points at would actually paint. */
  async function promoState(promoId, now) {
    if (!promoId) return null;

    const promo = await Promo.findById(promoId);
    if (!promo) return 'missing';
    if (!promo.isActive) return 'not_live';
    if (promo.startsAt && promo.startsAt > now) return 'not_live';
    if (promo.endsAt && promo.endsAt <= now) return 'not_live';

    return 'live';
  }

  /**
   * Whether the category or store a rule names is itself the problem.
   *
   * "Nothing matches your filters" and "that category has nothing in it yet" look
   * identical to a rule and have completely different fixes, so they are told
   * apart here: ok means the scope has products and the filters are what
   * excluded them, empty means the scope has nothing published, unknown means the
   * slug names nothing.
   */
  async function scopeState(query) {
    if (!query || (!query.categorySlug && !query.storeSlug)) return 'ok';

    if (query.categorySlug) {
      const category = await Category.findOne({ slug: query.categorySlug, isActive: true });
      if (!category) return 'unknown';
    }

    if (query.storeSlug) {
      const store = await Store.findOne({ slug: query.storeSlug, status: STORE_STATUS.ACTIVE });
      if (!store) return 'unknown';
    }

    const inScope = await productsForQuery({
      categorySlug: query.categorySlug,
      storeSlug: query.storeSlug,
      limit: 1,
    });

    return inScope.length === 0 ? 'empty' : 'ok';
  }

  /**
   * Why a shelf does or does not reach the storefront.
   *
   * A shelf that resolves to nothing is dropped by `sections()` without a word,
   * which from the admin's side is indistinguishable from a broken site. This
   * is the same computation, asked out loud: how many products the rule finds
   * right now, and the first reason it would not render.
   */
  async function resolutionFor(block, now = new Date()) {
    // A shelf of categories is measured in tiles, not in products: the admin's
    // preview has to answer the same question the storefront asks.
    if (block.kind === DEAL_KIND.STORES) {
      const stores = await storesForShelf(block);

      let reason = null;
      if (!block.isActive) reason = 'inactive';
      else if (block.startsAt && block.startsAt > now) reason = 'out_of_window';
      else if (block.endsAt && block.endsAt <= now) reason = 'out_of_window';
      else if (stores.length === 0) reason = 'no_products';
      else if (stores.length < MIN_PRODUCTS_PER_BLOCK) reason = 'too_few_products';

      return {
        products: 0,
        stores: stores.length,
        minimum: MIN_PRODUCTS_PER_BLOCK,
        renders: reason === null,
        reason,
        promo: await promoState(block.promo, now),
      };
    }

    if (block.kind === DEAL_KIND.CATEGORIES) {
      const categories = await categoriesForShelf(block);

      let reason = null;
      if (!block.isActive) reason = 'inactive';
      else if (block.startsAt && block.startsAt > now) reason = 'out_of_window';
      else if (block.endsAt && block.endsAt <= now) reason = 'out_of_window';
      else if (categories.length === 0) reason = 'no_products';
      else if (categories.length < MIN_PRODUCTS_PER_BLOCK) reason = 'too_few_products';

      return {
        products: 0,
        categories: categories.length,
        minimum: MIN_PRODUCTS_PER_BLOCK,
        renders: reason === null,
        reason,
        promo: await promoState(block.promo, now),
      };
    }

    const products =
      block.source === DEAL_SOURCE.CURATED
        ? await productsForCurated(block.productIds ?? [])
        : await productsForQuery(block.query ?? {});

    let reason = null;
    if (!block.isActive) reason = 'inactive';
    else if (block.startsAt && block.startsAt > now) reason = 'out_of_window';
    else if (block.endsAt && block.endsAt <= now) reason = 'out_of_window';
    else if (products.length === 0) {
      const scope = await scopeState(block.query);
      reason =
        scope === 'unknown' ? 'unknown_scope' : scope === 'empty' ? 'empty_scope' : 'no_products';
    } else if (products.length < MIN_PRODUCTS_PER_BLOCK) reason = 'too_few_products';

    return {
      products: products.length,
      minimum: MIN_PRODUCTS_PER_BLOCK,
      renders: reason === null,
      reason,
      // A missing card does not stop a shelf rendering, so it is not a reason.
      promo: await promoState(block.promo, now),
    };
  }

  async function withResolution(block) {
    return { block, resolution: await resolutionFor(block) };
  }

  /** Every shelf, switched off ones included, for the same reason. */
  async function listDealBlocks() {
    const blocks = await DealBlock.find({}).sort({ order: 1, createdAt: 1 });

    return Promise.all(blocks.map(withResolution));
  }

  /** The same answer for a shelf nobody has saved yet. */
  async function previewDealBlock({ data }) {
    return resolutionFor(new DealBlock(await dealBlockData(data)));
  }

  /** The one way this project puts an image anywhere: a signed direct upload. */
  function signPromoImage() {
    return imageStorage.signUpload({ folder: 'promos' });
  }

  /**
   * The body says `promoId`, the document keeps a reference called `promo`, and
   * a reference to a card that does not exist is refused here rather than
   * discovered by a customer looking at an empty shelf.
   */
  async function dealBlockData(data) {
    const { promoId, ...rest } = data;

    if (promoId === undefined) return rest;
    if (promoId === null) return { ...rest, promo: null };

    const promo = await Promo.exists({ _id: promoId });
    if (!promo) {
      throw new AppError('VALIDATION_ERROR', 'That promo does not exist', {
        details: [{ field: 'promoId', message: 'No promo has this id' }],
      });
    }

    return { ...rest, promo: promoId };
  }

  async function createDealBlock({ admin, data }) {
    const block = await DealBlock.create(await dealBlockData(data));

    await recordAuditEntry({
      actor: admin,
      action: 'dealBlock.create',
      resourceType: 'DealBlock',
      resourceId: block._id,
      metadata: { key: block.key, source: block.source },
    });

    return withResolution(block);
  }

  async function updateDealBlock({ admin, blockId, data }) {
    const block = await DealBlock.findById(blockId);
    if (!block) throw new AppError('NOT_FOUND', 'Deal block not found');

    Object.assign(block, await dealBlockData(data));
    await block.save();

    await recordAuditEntry({
      actor: admin,
      action: 'dealBlock.update',
      resourceType: 'DealBlock',
      resourceId: block._id,
      metadata: { key: block.key },
    });

    return withResolution(block);
  }

  async function setDealBlockActive({ admin, blockId, isActive }) {
    const block = await DealBlock.findById(blockId);
    if (!block) throw new AppError('NOT_FOUND', 'Deal block not found');

    block.isActive = isActive;
    await block.save();

    await recordAuditEntry({
      actor: admin,
      action: 'dealBlock.set_active',
      resourceType: 'DealBlock',
      resourceId: block._id,
      metadata: { key: block.key, isActive },
    });

    return withResolution(block);
  }

  async function reorderDealBlocks({ admin, ids }) {
    await reorderModel({ model: DealBlock, ids });

    await recordAuditEntry({
      actor: admin,
      action: 'dealBlock.reorder',
      resourceType: 'DealBlock',
      metadata: { ids },
    });

    return listDealBlocks();
  }

  /**
   * الشباك for the storefront: the one line it says, and the real products that
   * pass behind the arch.
   *
   * The photos are the newest published products in active stores, read at
   * request time, so the window follows the catalogue and can never show a
   * product that was taken down. A window the admin switched off returns
   * nothing at all rather than an empty frame.
   */
  async function resolveBrandWindow({ limit = 14, scope = requestScope() } = {}) {
    const settings = await BrandWindow.findOne({ key: BRAND_WINDOW_KEY });

    if (settings && settings.isActive === false) {
      return { isActive: false, line: null, products: [] };
    }

    const filter = await publicProductFilter(scope);
    // A product with no photo cannot pass behind an arch.
    filter['images.0'] = { $exists: true };

    const products = await Product.find(filter)
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(clamp(limit, 4, 24))
      .select('slug name images');

    return {
      isActive: true,
      line: settings?.line?.ar ? settings.line : BRAND_WINDOW_DEFAULT_LINE,
      products,
    };
  }

  /**
   * The strip: what is newest in the catalogue, and how much of it there is.
   *
   * Every number here is counted at request time, and nothing in it is an
   * event: no "someone just bought", no visitors, no stock warnings. It is a
   * sign on the wall, not a live feed, so it can only say things that stay true
   * while the catalogue says them.
   */
  async function resolveStrip({ limit = 8, scope = requestScope() } = {}) {
    const filter = await publicProductFilter(scope);

    const [products, productCount, storeCount] = await Promise.all([
      Product.find(filter)
        .sort({ publishedAt: -1, createdAt: -1 })
        .limit(clamp(limit, 4, 12))
        .select('slug name images'),
      Product.countDocuments(filter),
      Store.countDocuments({ status: STORE_STATUS.ACTIVE }),
    ]);

    return { products, counts: { products: productCount, stores: storeCount } };
  }

  /**
   * الشارع: the shops of the street, each with one product standing in its door.
   *
   * One entry per shop, and only shops that have a published product with a
   * photo: a doorway that cannot show a real thing does not open, and a shop is
   * never repeated to fill the street. If there are fewer shops than the street
   * can hold, the street is shorter.
   */
  async function resolveStreet({ limit = 10, scope = requestScope() } = {}) {
    const filter = await publicProductFilter(scope);

    const stores = await Store.find({ status: STORE_STATUS.ACTIVE })
      .sort({ createdAt: 1, _id: 1 })
      .limit(clamp(limit, 2, 16))
      .select('_id slug name');

    if (stores.length === 0) return { doors: [] };

    // Two reads for the whole street instead of three per shop: the newest
    // product in each doorway in one grouped aggregate, and every category once
    // so the door's own kind is resolved in memory.
    const [rows, categories] = await Promise.all([
      Product.aggregate([
        { $match: { ...filter, store: { $in: stores.map((store) => store._id) } } },
        { $sort: { publishedAt: -1, createdAt: -1 } },
        { $group: { _id: '$store', product: { $first: '$$ROOT' } } },
      ]),
      Category.find({}).select('slug ancestors').lean(),
    ]);

    const byStore = new Map(rows.map((row) => [String(row._id), row.product]));
    const byId = new Map(categories.map((category) => [String(category._id), category]));

    const doors = [];

    for (const store of stores) {
      const product = byStore.get(String(store._id));
      if (!product) continue;

      const image = (product.images || [])[0];
      if (!image || !image.url) continue;

      /* The category's root, so the door knows what kind of thing it stands on
         without the client having to hold the tree. */
      const leaf = product.category ? (byId.get(String(product.category)) ?? null) : null;
      const rootId = leaf && leaf.ancestors && leaf.ancestors.length ? leaf.ancestors[0] : null;
      const root = rootId ? byId.get(String(rootId)) : leaf;

      doors.push({
        store: { slug: store.slug, name: store.name },
        product: {
          slug: product.slug,
          name: product.name,
          /* What the thing is, so the door can stand on something the shop
             actually sells rather than whichever row the sort happened to
             return first. */
          category: (root && root.slug) || (leaf && leaf.slug) || null,
          image: { url: image.url, alt: image.alt || (product.name && product.name.ar) || '' },
        },
      });
    }

    return { doors };
  }

  /** The admin's side of it: the switch and the line, and nothing else. */
  async function saveBrandWindow({ admin, data }) {
    const update = {};
    if (data.isActive !== undefined) update.isActive = data.isActive;
    if (data.line !== undefined) update.line = data.line;

    const settings = await BrandWindow.findOneAndUpdate(
      { key: BRAND_WINDOW_KEY },
      { $set: update },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );

    await recordAuditEntry({
      actor: admin,
      action: 'brandWindow.save',
      resourceType: 'BrandWindow',
      resourceId: settings._id,
      metadata: { isActive: settings.isActive, line: settings.line?.ar ?? null },
    });

    return settings;
  }

  // ------------------------------------------------------------- the cache

  /**
   * The five reads the storefront makes, in front of the queries above.
   *
   * A caller that pins `now` bypasses the cache on purpose: asking about a
   * specific moment is a different question from "what is live for the next
   * thirty seconds", and that is how the admin's preview and the tests ask.
   * Every other caller gets the same public answer as every other visitor, so
   * one key serves them all.
   */
  async function promos(options = {}) {
    if (options.now) return resolvePromos(options);

    return cached(`promos:${options.placement ?? 'all'}`, () => resolvePromos(options));
  }

  async function sections(options = {}) {
    if (options.now) return resolveSections(options);

    return cached('sections', () => resolveSections(options));
  }

  async function brandWindow(options = {}) {
    return cached(`window:${options.limit ?? 14}`, () => resolveBrandWindow(options));
  }

  async function strip(options = {}) {
    return cached(`strip:${options.limit ?? 8}`, () => resolveStrip(options));
  }

  async function street(options = {}) {
    return cached(`street:${options.limit ?? 10}`, () => resolveStreet(options));
  }

  return {
    promos,
    sections,
    brandWindow,
    strip,
    street,
    listPromos,
    listDealBlocks,
    previewDealBlock,
    signPromoImage,
    saveBrandWindow: withInvalidation(saveBrandWindow),
    createPromo: withInvalidation(createPromo),
    updatePromo: withInvalidation(updatePromo),
    setPromoActive: withInvalidation(setPromoActive),
    reorderPromos: withInvalidation(reorderPromos),
    createDealBlock: withInvalidation(createDealBlock),
    updateDealBlock: withInvalidation(updateDealBlock),
    setDealBlockActive: withInvalidation(setDealBlockActive),
    reorderDealBlocks: withInvalidation(reorderDealBlocks),
  };
}
