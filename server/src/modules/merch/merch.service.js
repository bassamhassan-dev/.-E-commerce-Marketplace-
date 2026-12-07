import { Category } from '../category/category.model.js';
import { Product } from '../product/product.model.js';
import { PRODUCT_STATUS } from '../product/product.states.js';
import { STORE_STATUS } from '../seller/seller.states.js';
import { Store } from '../seller/store.model.js';
import {
  DealBlock,
  DEAL_SOURCE,
  MAX_PRODUCTS_PER_BLOCK,
  MIN_PRODUCTS_PER_BLOCK,
} from './deal-block.model.js';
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
export function createMerchService({ logger }) {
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

  /** The same rule the public catalogue uses: published, in an active store. */
  async function publicProductFilter() {
    const activeStores = await Store.distinct('_id', { status: STORE_STATUS.ACTIVE });

    return { status: PRODUCT_STATUS.PUBLISHED, store: { $in: activeStores } };
  }

  async function promos({ placement, now = new Date() } = {}) {
    const filter = live(now);
    if (placement) filter.placement = placement;

    return Promo.find(filter).sort({ order: 1, createdAt: 1 });
  }

  async function productsForQuery(query = {}) {
    const filter = await publicProductFilter();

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
      if (ids.length === 0) return [];

      const found = await Product.find({ _id: { $in: ids } }).populate('store', 'name slug');
      const byId = new Map(found.map((product) => [String(product._id), product]));

      return ids.map((id) => byId.get(String(id))).filter(Boolean);
    }

    const spec =
      sort === 'price_asc'
        ? { priceFrom: 1, _id: 1 }
        : sort === 'price_desc'
          ? { priceFrom: -1, _id: 1 }
          : { publishedAt: -1, createdAt: -1 };

    return Product.find(filter).sort(spec).limit(limit).populate('store', 'name slug');
  }

  async function productsForCurated(ids = []) {
    if (ids.length === 0) return [];

    const filter = await publicProductFilter();
    filter._id = { $in: ids };

    const found = await Product.find(filter).populate('store', 'name slug');
    const byId = new Map(found.map((product) => [String(product._id), product]));

    // The admin's order is the order, and an unpublished product just leaves a gap.
    return ids
      .map((id) => byId.get(String(id)))
      .filter(Boolean)
      .slice(0, MAX_PRODUCTS_PER_BLOCK);
  }

  /** A card is only shown beside a shelf while the card itself is live. */
  function livePromo(promo, now) {
    if (!promo || !promo.isActive) return null;
    if (promo.startsAt && promo.startsAt > now) return null;
    if (promo.endsAt && promo.endsAt <= now) return null;

    return promo;
  }

  async function sections({ now = new Date() } = {}) {
    const blocks = await DealBlock.find(live(now))
      .sort({ order: 1, createdAt: 1 })
      .populate('promo');

    const resolved = [];

    for (const block of blocks) {
      const products =
        block.source === DEAL_SOURCE.CURATED
          ? await productsForCurated(block.productIds)
          : await productsForQuery(block.query ?? {});

      // A shelf with one product is not a shelf.
      if (products.length < MIN_PRODUCTS_PER_BLOCK) {
        logger.debug({ block: block.key, products: products.length }, 'deal block skipped');
        continue;
      }

      resolved.push({ block, products, promo: livePromo(block.promo, now) });
    }

    return resolved;
  }

  return { promos, sections };
}
