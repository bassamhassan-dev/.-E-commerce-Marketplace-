import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

import { AppError } from '../../shared/errors/app-error.js';
import { assertTransition } from '../../shared/utils/state-machine.js';
import { normalizeSearchText, trigramsOf } from '../../shared/text/search-text.js';
import { escapeRegex } from '../../shared/utils/regex.js';
import { slugify } from '../../shared/utils/slug.js';
import { recordAuditEntry } from '../audit/audit-log.service.js';
import { Category } from '../category/category.model.js';
import { STORE_STATUS } from '../seller/seller.states.js';
import { Store } from '../seller/store.model.js';
import { MAX_PRODUCT_IMAGES, Product } from './product.model.js';
import { assertPublishable } from './product.rules.js';
import {
  ADMIN_PRODUCT_TRANSITIONS,
  EDITABLE_PRODUCT_STATUSES,
  PRODUCT_STATUS,
  SELLER_PRODUCT_TRANSITIONS,
} from './product.states.js';

/** How many products a near-miss pass is allowed to look at, and return. */
const NEAR_MISS_CANDIDATES = 200;
const NEAR_MISS_RESULTS = 50;
/** The share of the query's trigrams a product must share to count as a near miss. */
const NEAR_MISS_SCORE = 0.4;

/** A variant at or below this many units is on the restock list by default. */
export const LOW_STOCK_THRESHOLD = 5;

const SORT_SPECS = {
  newest: { createdAt: -1 },
  price_asc: { priceFrom: 1, createdAt: -1 },
  price_desc: { priceFrom: -1, createdAt: -1 },
  // The shelf the storefront fills by itself: what actually sold, newest first
  // when two are tied.
  best_selling: { soldCount: -1, createdAt: -1 },
};

function meta(page, limit, total) {
  return { page, limit, total, pages: Math.ceil(total / limit) };
}

function normalizeVariant(data) {
  return {
    sku: data.sku,
    attributes: data.attributes ?? {},
    price: data.price,
    compareAtPrice: data.compareAtPrice,
    stock: data.stock ?? 0,
    isActive: data.isActive ?? true,
  };
}

export function createProductService({ logger, inventory, imageStorage, notifier = null }) {
  async function uniqueSlug(name) {
    const base = slugify(name?.en) || slugify(name?.ar) || 'product';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = attempt === 0 ? base : `${base}-${randomBytes(2).toString('hex')}`;
      const taken = await Product.exists({ slug: candidate });
      if (!taken) return candidate;
    }

    throw new AppError('INTERNAL_ERROR', 'Could not allocate a product slug');
  }

  /** A duplicate key is almost always a SKU or a slug, and both deserve their own code. */
  async function save(product) {
    try {
      await product.save();
    } catch (error) {
      if (error?.code === 11000) {
        const key = Object.keys(error.keyPattern ?? {}).join(',');

        if (key.includes('sku')) throw new AppError('SKU_TAKEN');
        throw new AppError('DUPLICATE_KEY');
      }

      throw error;
    }

    return product;
  }

  async function findMine({ store, productId }) {
    const product = await Product.findOne({ _id: productId, store: store._id });
    if (!product) throw new AppError('NOT_FOUND', 'Product not found');

    return product;
  }

  /** A hidden product belongs to the admin who hid it until they restore it. */
  function assertEditable(product) {
    if (!EDITABLE_PRODUCT_STATUSES.includes(product.status)) {
      throw new AppError(
        'PRODUCT_LOCKED',
        product.hiddenReason
          ? `An admin hid this product: ${product.hiddenReason}`
          : 'This product cannot be edited right now',
      );
    }
  }

  async function resolveCategory(categoryId) {
    const category = await Category.findById(categoryId);

    if (!category || !category.isActive) {
      throw new AppError('NOT_FOUND', 'Category not found or turned off');
    }

    return category;
  }

  // ---------------------------------------------------------------- seller

  async function create({ store, data }) {
    const category = await resolveCategory(data.categoryId);

    const product = new Product({
      store: store._id,
      category: category._id,
      name: data.name,
      slug: await uniqueSlug(data.name),
      description: data.description,
      variants: (data.variants ?? []).map(normalizeVariant),
    });

    product.refreshPriceRange();

    return save(product);
  }

  async function listMine({ store, status, q, page, limit }) {
    const filter = { store: store._id };

    if (status) filter.status = status;
    if (q) {
      const pattern = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ 'name.ar': pattern }, { 'name.en': pattern }, { 'variants.sku': pattern }];
    }

    const [items, total] = await Promise.all([
      Product.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Product.countDocuments(filter),
    ]);

    return { items, meta: meta(page, limit, total) };
  }

  async function getMine({ store, productId }) {
    return findMine({ store, productId });
  }

  async function update({ store, productId, data }) {
    const product = await findMine({ store, productId });
    assertEditable(product);

    if (data.name !== undefined) product.name = data.name;
    if (data.description !== undefined) product.description = data.description;
    if (data.categoryId !== undefined) {
      const category = await resolveCategory(data.categoryId);
      product.category = category._id;
    }

    return save(product);
  }

  async function publish({ store, productId }) {
    const product = await findMine({ store, productId });

    assertTransition(
      SELLER_PRODUCT_TRANSITIONS,
      product.status,
      PRODUCT_STATUS.PUBLISHED,
      'The product',
    );

    assertPublishable({ product, category: await Category.findById(product.category) });

    product.status = PRODUCT_STATUS.PUBLISHED;
    product.publishedAt = product.publishedAt ?? new Date();

    return save(product);
  }

  async function unpublish({ store, productId }) {
    const product = await findMine({ store, productId });

    assertTransition(
      SELLER_PRODUCT_TRANSITIONS,
      product.status,
      PRODUCT_STATUS.DRAFT,
      'The product',
    );

    product.status = PRODUCT_STATUS.DRAFT;

    return save(product);
  }

  // --------------------------------------------------------------- variants

  async function addVariant({ user, store, productId, data }) {
    const product = await findMine({ store, productId });
    assertEditable(product);

    product.variants.push(normalizeVariant(data));
    product.refreshPriceRange();
    await save(product);

    const variant = product.variants[product.variants.length - 1];

    // Opening balance for the new variant, so the movement history starts at
    // the same place the count does.
    if (variant.stock > 0) {
      await inventory.record({
        store: store._id,
        product: product._id,
        variantId: variant._id,
        sku: variant.sku,
        delta: variant.stock,
        stockAfter: variant.stock,
        reason: 'initial',
        actor: user,
      });
    }

    return { product, variant };
  }

  async function updateVariant({ store, productId, variantId, data }) {
    const product = await findMine({ store, productId });
    assertEditable(product);

    const variant = product.variants.id(variantId);
    if (!variant) throw new AppError('NOT_FOUND', 'Variant not found');

    if (data.sku !== undefined) variant.sku = data.sku;
    if (data.attributes !== undefined) variant.attributes = data.attributes;
    if (data.price !== undefined) variant.price = data.price;
    if (data.compareAtPrice !== undefined) variant.compareAtPrice = data.compareAtPrice;
    if (data.isActive !== undefined) variant.isActive = data.isActive;

    product.refreshPriceRange();
    await save(product);

    return { product, variant: product.variants.id(variantId) };
  }

  async function removeVariant({ store, productId, variantId }) {
    const product = await findMine({ store, productId });
    assertEditable(product);

    const variant = product.variants.id(variantId);
    if (!variant) throw new AppError('NOT_FOUND', 'Variant not found');

    const remainingActive = product.variants.filter(
      (item) => item.isActive && String(item._id) !== String(variantId),
    );

    if (product.status === PRODUCT_STATUS.PUBLISHED && remainingActive.length === 0) {
      throw new AppError(
        'PRODUCT_NOT_PUBLISHABLE',
        'Unpublish the product before removing its last active variant',
      );
    }

    product.variants.pull(variantId);
    product.refreshPriceRange();
    await save(product);

    return product;
  }

  /**
   * Sets the count to a number the seller typed. The update only lands if the
   * count is still what this request read, so two tabs cannot overwrite each
   * other silently; the movement is written in the same transaction.
   */
  async function setStock({ user, store, productId, variantId, quantity, note }) {
    const product = await findMine({ store, productId });
    const variant = product.variants.id(variantId);
    if (!variant) throw new AppError('NOT_FOUND', 'Variant not found');

    const delta = quantity - variant.stock;
    if (delta === 0) return { product, variant, movement: null };

    const session = await mongoose.startSession();
    let updated;
    let movement;

    try {
      await session.withTransaction(async () => {
        updated = await Product.findOneAndUpdate(
          { _id: productId, 'variants._id': variantId, 'variants.stock': variant.stock },
          { $set: { 'variants.$.stock': quantity } },
          { new: true, session },
        );

        if (!updated) {
          throw new AppError('STOCK_CONFLICT', 'The stock changed meanwhile, reload and try again');
        }

        movement = await inventory.record({
          store: store._id,
          product: productId,
          variantId,
          sku: variant.sku,
          delta,
          stockAfter: quantity,
          reason: variant.stock === 0 && delta > 0 ? 'initial' : 'manual_adjustment',
          note,
          actor: user,
          session,
        });
      });
    } finally {
      await session.endSession();
    }

    const updatedVariant = updated.variants.id(variantId);

    // A line that just sold out is work for the shop and a hole in the catalogue
    // for the desk, so both are told.
    if (notifier && updatedVariant.stock === 0 && variant.stock > 0) {
      const rows = await notifier.stockOut({ product: updated, variant: updatedVariant, store });
      notifier.dispatchAfterCommit(rows);
    }

    return { product: updated, variant: updatedVariant, movement };
  }

  async function listMovements({ store, productId, page, limit }) {
    await findMine({ store, productId });

    const [items, total] = await Promise.all([
      inventory.listForProduct({ productId, page, limit }),
      inventory.countForProduct(productId),
    ]);

    return { items, meta: meta(page, limit, total) };
  }

  // ----------------------------------------------------------------- images

  /**
   * The restock list: live variants at or below the threshold, lowest first. Only
   * published products, because a draft is not selling yet and its stock is not
   * something the seller can run out of.
   */
  async function lowStock({ store, threshold = LOW_STOCK_THRESHOLD, limit = 50 }) {
    const products = await Product.find({
      store: store._id,
      status: PRODUCT_STATUS.PUBLISHED,
    }).select('name slug variants');

    const rows = [];
    for (const product of products) {
      for (const variant of product.variants) {
        if (!variant.isActive || variant.stock > threshold) continue;

        rows.push({
          productId: String(product._id),
          name: product.name,
          slug: product.slug,
          variantId: String(variant._id),
          sku: variant.sku,
          stock: variant.stock,
          price: variant.price,
        });
      }
    }

    rows.sort((left, right) => left.stock - right.stock || left.sku.localeCompare(right.sku));

    return { rows: rows.slice(0, limit), threshold, total: rows.length };
  }

  async function createImageSignature({ store, productId }) {
    const product = await findMine({ store, productId });
    assertEditable(product);

    return {
      upload: imageStorage.signUpload({ folder: `marketplace/products/${product._id}` }),
    };
  }

  async function addImage({ store, productId, data }) {
    const product = await findMine({ store, productId });
    assertEditable(product);

    if (product.images.length >= MAX_PRODUCT_IMAGES) {
      throw new AppError(
        'IMAGE_LIMIT_REACHED',
        `A product can have at most ${MAX_PRODUCT_IMAGES} images`,
      );
    }

    if (product.images.some((image) => image.publicId === data.publicId)) {
      throw new AppError('DUPLICATE_KEY', 'That image is already on this product');
    }

    product.images.push(data);

    return save(product);
  }

  async function removeImage({ store, productId, publicId }) {
    const product = await findMine({ store, productId });
    assertEditable(product);

    if (!product.images.some((image) => image.publicId === publicId)) {
      throw new AppError('NOT_FOUND', 'Image not found');
    }

    product.images = product.images.filter((image) => image.publicId !== publicId);
    await save(product);

    // The listing is already correct without the file; dropping it from
    // Cloudinary is housekeeping and must not fail the request.
    await imageStorage.destroy(publicId);

    return product;
  }

  // ------------------------------------------------------------------ admin

  async function listForAdmin({ status, storeId, page, limit }) {
    const filter = {};
    if (status) filter.status = status;
    if (storeId) filter.store = storeId;

    const [items, total] = await Promise.all([
      Product.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('store', 'name slug'),
      Product.countDocuments(filter),
    ]);

    return { items, meta: meta(page, limit, total) };
  }

  async function hide({ admin, productId, reason }) {
    const product = await Product.findById(productId);
    if (!product) throw new AppError('NOT_FOUND', 'Product not found');

    assertTransition(
      ADMIN_PRODUCT_TRANSITIONS,
      product.status,
      PRODUCT_STATUS.HIDDEN,
      'The product',
    );

    const updated = await Product.findOneAndUpdate(
      { _id: productId, status: PRODUCT_STATUS.PUBLISHED },
      {
        $set: {
          status: PRODUCT_STATUS.HIDDEN,
          hiddenReason: reason,
          hiddenBy: admin._id,
          hiddenAt: new Date(),
        },
      },
      { new: true },
    );

    if (!updated) throw new AppError('INVALID_STATE_TRANSITION', 'The product changed meanwhile');

    await recordAuditEntry({
      actor: admin,
      action: 'product.hide',
      resourceType: 'Product',
      resourceId: productId,
      metadata: { reason, store: String(product.store) },
    });

    logger.info({ productId: String(productId) }, 'admin hid a product');

    return updated;
  }

  async function restore({ admin, productId }) {
    const product = await Product.findById(productId);
    if (!product) throw new AppError('NOT_FOUND', 'Product not found');

    assertTransition(
      ADMIN_PRODUCT_TRANSITIONS,
      product.status,
      PRODUCT_STATUS.PUBLISHED,
      'The product',
    );

    const updated = await Product.findOneAndUpdate(
      { _id: productId, status: PRODUCT_STATUS.HIDDEN },
      {
        $set: { status: PRODUCT_STATUS.PUBLISHED },
        $unset: { hiddenReason: '', hiddenBy: '', hiddenAt: '' },
      },
      { new: true },
    );

    if (!updated) throw new AppError('INVALID_STATE_TRANSITION', 'The product changed meanwhile');

    await recordAuditEntry({
      actor: admin,
      action: 'product.restore',
      resourceType: 'Product',
      resourceId: productId,
      metadata: { store: String(product.store) },
    });

    return updated;
  }

  // ----------------------------------------------------------------- public

  /** A published product is only visible while its store is active. */
  async function publicFilter() {
    const activeStores = await Store.distinct('_id', { status: STORE_STATUS.ACTIVE });

    return { status: PRODUCT_STATUS.PUBLISHED, store: { $in: activeStores } };
  }

  /**
   * The deals query: products whose compareAtPrice is genuinely above their
   * price, biggest cut first.
   *
   * A product with no compareAtPrice never appears, and neither does one whose
   * compareAtPrice equals its price: a "deals" list that quietly contains
   * full-price items is how a customer stops believing the prices. The threshold
   * is used as given, never clamped.
   */
  async function discountedPage({ filter, threshold, sort, page, limit }) {
    const pipeline = [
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
      { $match: { discount: { $gte: threshold } } },
      {
        $group: { _id: '$_id', discount: { $max: '$discount' }, newest: { $max: '$publishedAt' } },
      },
      { $sort: sort === 'discount' ? { discount: -1, _id: 1 } : { newest: -1, _id: 1 } },
      {
        $facet: {
          rows: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          total: [{ $count: 'count' }],
        },
      },
    ];

    const [result] = await Product.aggregate(pipeline);
    const ids = (result?.rows ?? []).map((row) => row._id);
    const total = result?.total?.[0]?.count ?? 0;

    if (ids.length === 0) return { items: [], meta: meta(page, limit, total) };

    const found = await Product.find({ _id: { $in: ids } }).populate('store', 'name slug');
    const byId = new Map(found.map((product) => [String(product._id), product]));
    const items = ids.map((id) => byId.get(String(id))).filter(Boolean);

    return { items, meta: meta(page, limit, total) };
  }

  async function listPublic({
    category,
    store,
    q,
    minPrice,
    maxPrice,
    sort,
    minDiscount,
    page,
    limit,
  }) {
    const filter = await publicFilter();
    let impossible = false;

    if (store) {
      const found = await Store.findOne({ slug: store, status: STORE_STATUS.ACTIVE });
      if (!found) impossible = true;
      else filter.store = found._id;
    }

    if (category) {
      const found = await Category.findOne({ slug: category, isActive: true });
      if (!found) impossible = true;
      else {
        const descendants = await Category.find({ ancestors: found._id }).distinct('_id');
        filter.category = { $in: [found._id, ...descendants] };
      }
    }

    if (q) {
      const normalized = normalizeSearchText(q);

      if (normalized) {
        const tokens = normalized.split(' ').filter(Boolean);

        // Every token has to appear inside the product's normalised text, so a
        // partial word finds the whole one and a hamza or a taa marbuta does not
        // decide whether the buyer sees the product.
        filter.$and = tokens.map((token) => ({
          'search.text': new RegExp(escapeRegex(token)),
        }));

        // The letters as typed found nothing. Before answering "no results",
        // look for the same letters in the wrong order: a near miss.
        const typed = await Product.countDocuments(filter);

        if (typed === 0 && normalized.replace(/\s/g, '').length >= 3) {
          const nearMiss = await nearMissIds(filter, normalized);

          // The substring conditions are what found nothing, so they go; the
          // near misses are the answer now.
          delete filter.$and;
          filter._id = { $in: nearMiss };
        }
      }
    }

    // A product matches a price window when its own range overlaps it.
    if (minPrice !== undefined) filter.priceTo = { $gte: minPrice };
    if (maxPrice !== undefined) filter.priceFrom = { $lte: maxPrice };

    if (impossible) return { items: [], meta: meta(page, limit, 0) };

    // The deals path: asked for by sort, or by a discount floor. Either way a
    // product needs a real discount to be here, so the floor is at least 1%.
    if (sort === 'discount' || minDiscount !== undefined) {
      return discountedPage({
        filter,
        threshold: Math.max(minDiscount ?? 1, 1),
        sort,
        page,
        limit,
      });
    }

    // The best-sellers shelf is only what actually sold: a product with no
    // delivery behind it has no place in a list that claims to rank sales.
    if (sort === 'best_selling') filter.soldCount = { $gt: 0 };

    const [items, total] = await Promise.all([
      Product.find(filter)
        .sort(SORT_SPECS[sort] ?? SORT_SPECS.newest)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('store', 'name slug'),
      Product.countDocuments(filter),
    ]);

    return { items, meta: meta(page, limit, total) };
  }

  /**
   * Products that share most of the query's trigrams, best first. This is the
   * near-miss pass: it runs only when the typed letters matched nothing, so it
   * costs nothing on the normal path.
   */
  async function nearMissIds(filter, normalized) {
    const wanted = trigramsOf(normalized);
    if (wanted.length === 0) return [];

    // The substring conditions are what found nothing; the trigram pass replaces
    // them, so it must not inherit them.
    const { $and: _substring, ...rest } = filter;

    const candidates = await Product.find({ ...rest, 'search.trigrams': { $in: wanted } })
      .select('search.trigrams')
      .limit(NEAR_MISS_CANDIDATES);

    const scored = candidates
      .map((product) => {
        const have = new Set(product.search?.trigrams ?? []);
        const shared = wanted.filter((trigram) => have.has(trigram)).length;

        return { id: product._id, score: shared / wanted.length };
      })
      .filter((row) => row.score >= NEAR_MISS_SCORE)
      .sort((left, right) => right.score - left.score)
      .slice(0, NEAR_MISS_RESULTS);

    return scored.map((row) => row.id);
  }

  async function getPublic({ slug }) {
    const product = await Product.findOne({ slug, status: PRODUCT_STATUS.PUBLISHED }).populate(
      'store',
      'name slug status',
    );

    if (!product || product.store?.status !== STORE_STATUS.ACTIVE) {
      throw new AppError('NOT_FOUND', 'Product not found');
    }

    const category = await Category.findById(product.category);

    if (!category || !category.isActive) throw new AppError('NOT_FOUND', 'Product not found');

    return product;
  }

  return {
    create,
    listMine,
    getMine,
    update,
    publish,
    unpublish,
    addVariant,
    updateVariant,
    removeVariant,
    setStock,
    listMovements,
    lowStock,
    createImageSignature,
    addImage,
    removeImage,
    listForAdmin,
    hide,
    restore,
    listPublic,
    getPublic,
  };
}
