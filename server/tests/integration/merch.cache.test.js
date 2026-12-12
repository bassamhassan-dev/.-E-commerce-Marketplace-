import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { DealBlock } from '../../src/modules/merch/deal-block.model.js';
import { createMerchService } from '../../src/modules/merch/merch.service.js';
import { serializeDealSection } from '../../src/modules/merch/merch.serializer.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addImage, addVariant, createCategory, createProduct } from '../helpers/catalog.js';
import { approvedSeller } from '../helpers/seller.js';

/**
 * An in-memory stand-in for Redis that round-trips through JSON, the way the
 * real cache does. Anything a cached read hands back has lost its Mongoose
 * methods, so a test that passes here also proves the serializer never needed
 * them.
 */
function memoryCache() {
  const store = new Map();
  const reads = [];

  return {
    store,
    reads,
    read: async (key, produce) => {
      reads.push(key);
      if (store.has(key)) return JSON.parse(store.get(key));

      const value = await produce();
      store.set(key, JSON.stringify(value));

      return value;
    },
    invalidate: async () => {
      store.clear();
    },
  };
}

/** Counts the collection operations mongoose actually sends to the database. */
function countQueries() {
  const ops = [];

  mongoose.set('debug', (collection, method) => ops.push(`${collection}.${method}`));

  return { ops, stop: () => mongoose.set('debug', false) };
}

/** A shop with a category and two published products that a shelf can hold. */
async function shopWithProducts(app, mailer) {
  const { admin, seller } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken);

  const productIds = [];

  for (let index = 0; index < 2; index += 1) {
    const created = await createProduct(app, seller.accessToken, category.id, {
      name: { ar: `سماعة ${index}`, en: `Headphones ${index}` },
    }).expect(201);
    const id = created.body.data.product.id;

    await addVariant(app, seller.accessToken, id, { sku: `CACHE-${index}`, price: 120_000 }).expect(
      201,
    );
    await addImage(app, seller.accessToken, id).expect(201);

    await request(app)
      .post(`/api/v1/seller/products/${id}/publish`)
      .set(authHeader(seller.accessToken))
      .expect(200);

    productIds.push(id);
  }

  return { admin, seller, category, productIds };
}

describe('the storefront read cache', () => {
  it('serves a shelf from the cache until an admin save clears it', async () => {
    const { app, logger, mailer } = buildTestApp();
    const { admin, productIds } = await shopWithProducts(app, mailer);

    const block = await DealBlock.create({
      key: 'flash',
      title: { ar: 'عروض سريعة' },
      source: 'curated',
      productIds,
      order: 0,
      isActive: true,
    });

    const cache = memoryCache();
    const merch = createMerchService({
      logger,
      imageStorage: { signUpload: () => ({}) },
      cache,
    });

    const first = await merch.sections();
    expect(first).toHaveLength(1);
    expect(first[0].products).toHaveLength(2);

    // Changed behind the service's back: only the cache can explain an answer
    // that still shows the shelf.
    await DealBlock.updateOne({ _id: block._id }, { $set: { isActive: false } });

    const second = await merch.sections();
    expect(second).toHaveLength(1);
    expect(serializeDealSection(second[0]).products).toHaveLength(2);

    // The admin's own save goes through the service, and the cache goes with it.
    await merch.setDealBlockActive({
      admin: admin.user,
      blockId: String(block._id),
      isActive: false,
    });

    await expect(merch.sections()).resolves.toEqual([]);
  });

  it('wraps the reduced read path: the same queries on a miss, none on a hit', async () => {
    const { app, logger, mailer } = buildTestApp();
    const { productIds } = await shopWithProducts(app, mailer);

    await DealBlock.create({
      key: 'flash',
      title: { ar: 'عروض سريعة' },
      source: 'curated',
      productIds,
      order: 0,
      isActive: true,
    });

    const uncached = createMerchService({
      logger,
      imageStorage: { signUpload: () => ({}) },
      cache: null,
    });
    const cached = createMerchService({
      logger,
      imageStorage: { signUpload: () => ({}) },
      cache: memoryCache(),
    });

    const counter = countQueries();

    await uncached.sections();
    const withoutCache = counter.ops.length;

    counter.ops.length = 0;
    const first = await cached.sections();
    const onMiss = counter.ops.length;

    counter.ops.length = 0;
    const second = await cached.sections();
    const onHit = counter.ops.length;

    counter.stop();

    // The cache is a wrapper, not a second read path: a miss costs exactly what
    // the uncached service costs, and a hit costs nothing.
    expect(onMiss).toBe(withoutCache);
    expect(onHit).toBe(0);
    expect(second).toEqual(JSON.parse(JSON.stringify(first)));
  });

  it('clears the brand window when the admin saves it', async () => {
    const { app, logger, mailer } = buildTestApp();
    const { admin } = await shopWithProducts(app, mailer);

    const merch = createMerchService({
      logger,
      imageStorage: { signUpload: () => ({}) },
      cache: memoryCache(),
    });

    const before = await merch.brandWindow();
    expect(before.isActive).toBe(true);
    expect(before.products).toHaveLength(2);

    await merch.saveBrandWindow({ admin: admin.user, data: { isActive: false } });

    const after = await merch.brandWindow();
    expect(after.isActive).toBe(false);
    expect(after.products).toEqual([]);
  });

  it('keeps one promo slot apart from another', async () => {
    const { app, logger, mailer } = buildTestApp();
    const { admin } = await shopWithProducts(app, mailer);

    const merch = createMerchService({
      logger,
      imageStorage: { signUpload: () => ({}) },
      cache: memoryCache(),
    });

    await merch.createPromo({
      admin: admin.user,
      data: {
        key: 'rail-only',
        placement: 'rail',
        tone: 'ink',
        image: { url: '/img/hero-home.jpg', alt: 'مطبخ' },
        kicker: { ar: 'المنزل والمطبخ' },
        title: { ar: 'بيتك أهدى وأرتب' },
      },
    });

    await expect(merch.promos({ placement: 'rail' })).resolves.toHaveLength(1);
    await expect(merch.promos({ placement: 'merch' })).resolves.toHaveLength(0);
  });
});
