import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { DealBlock } from '../../src/modules/merch/deal-block.model.js';
import { Promo } from '../../src/modules/merch/promo.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addImage, addVariant, createCategory, createProduct } from '../helpers/catalog.js';
import { approvedSeller } from '../helpers/seller.js';

function promoRow(overrides = {}) {
  return {
    key: 'kitchen',
    placement: 'rail',
    tone: 'ink',
    image: { url: '/img/hero-home.jpg', alt: 'مطبخ' },
    kicker: { ar: 'المنزل والمطبخ' },
    title: { ar: 'بيتك أهدى وأرتب' },
    ...overrides,
  };
}

function blockRow(overrides = {}) {
  return {
    key: 'flash',
    title: { ar: 'عروض سريعة' },
    source: 'query',
    query: { minDiscountPercent: 20, limit: 6 },
    ...overrides,
  };
}

async function setup() {
  const { app, mailer } = buildTestApp();
  const { admin, seller } = await approvedSeller(app, mailer);

  return { app, admin, seller };
}

function as(app, token, method, url, body) {
  const call = request(app)[method](url).set(authHeader(token));

  return call.send(body ?? {});
}

describe('admin promo cards', () => {
  it('lists the switched-off cards too, and the storefront still hides them', async () => {
    const { app, admin } = await setup();

    await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/promos',
      promoRow({ key: 'on' }),
    ).expect(201);
    await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/promos',
      promoRow({ key: 'off', isActive: false }),
    ).expect(201);
    await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/promos',
      promoRow({ key: 'later', startsAt: '2030-01-01T00:00:00.000Z' }),
    ).expect(201);

    const list = await as(app, admin.accessToken, 'get', '/api/v1/admin/promos').expect(200);
    const promos = list.body.data.promos;

    expect(promos.map((promo) => promo.key)).toEqual(['on', 'off', 'later']);
    expect(promos.find((promo) => promo.key === 'off').isActive).toBe(false);
    expect(promos.find((promo) => promo.key === 'later').startsAt).toBe('2030-01-01T00:00:00.000Z');

    const storefront = await request(app).get('/api/v1/promos?placement=rail').expect(200);
    expect(storefront.body.data.map((card) => card.key)).toEqual(['on']);
  });

  it('creates a card, edits it, and switches it off without deleting it', async () => {
    const { app, admin } = await setup();

    const created = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/promos',
      promoRow(),
    ).expect(201);
    const id = created.body.data.promo.id;

    expect(created.body.data.promo.isActive).toBe(true);
    expect(created.body.data.promo.order).toBe(0);

    const edited = await as(app, admin.accessToken, 'patch', `/api/v1/admin/promos/${id}`, {
      title: { ar: 'عنوان جديد', en: 'New title' },
    }).expect(200);
    expect(edited.body.data.promo.title).toEqual({ ar: 'عنوان جديد', en: 'New title' });

    const switchedOff = await as(
      app,
      admin.accessToken,
      'post',
      `/api/v1/admin/promos/${id}/active`,
      { isActive: false },
    ).expect(200);
    expect(switchedOff.body.data.promo.isActive).toBe(false);

    const stillThere = await as(app, admin.accessToken, 'get', '/api/v1/admin/promos').expect(200);
    expect(stillThere.body.data.promos).toHaveLength(1);
  });

  it('refuses an empty edit rather than pretending something changed', async () => {
    const { app, admin } = await setup();
    const created = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/promos',
      promoRow(),
    ).expect(201);

    await as(
      app,
      admin.accessToken,
      'patch',
      `/api/v1/admin/promos/${created.body.data.promo.id}`,
      {},
    ).expect(422);
  });

  it('keeps a target url https-only, and refuses the rest', async () => {
    const { app, admin } = await setup();
    let counter = 0;
    const post = (target) => {
      counter += 1;

      return as(
        app,
        admin.accessToken,
        'post',
        '/api/v1/admin/promos',
        promoRow({ key: `card-${counter}`, target }),
      );
    };

    await post({ kind: 'url', href: 'http://shop.test/sale' }).expect(422);
    await post({ kind: 'url', href: 'javascript:alert(1)' }).expect(422);
    await post({ kind: 'category', slug: 'home-kitchen' }).expect(201);
    await post({ kind: 'url', href: 'https://shop.test/sale' }).expect(201);
  });

  it('takes the order it is given, and refuses an id that is not in the collection', async () => {
    const { app, admin } = await setup();
    const ids = {};
    for (const key of ['card-a', 'card-b', 'card-c']) {
      const created = await as(
        app,
        admin.accessToken,
        'post',
        '/api/v1/admin/promos',
        promoRow({ key }),
      ).expect(201);
      ids[key] = created.body.data.promo.id;
    }

    const ordered = await as(app, admin.accessToken, 'post', '/api/v1/admin/promos/reorder', {
      ids: [ids['card-c'], ids['card-a'], ids['card-b']],
    }).expect(200);

    expect(ordered.body.data.promos.map((promo) => promo.key)).toEqual([
      'card-c',
      'card-a',
      'card-b',
    ]);
    expect(ordered.body.data.promos.map((promo) => promo.order)).toEqual([0, 1, 2]);

    const stored = await Promo.find({}).sort({ order: 1 });
    expect(stored.map((promo) => promo.key)).toEqual(['card-c', 'card-a', 'card-b']);

    const stranger = new mongoose.Types.ObjectId().toString();
    const refused = await as(app, admin.accessToken, 'post', '/api/v1/admin/promos/reorder', {
      ids: [ids['card-a'], stranger],
    }).expect(422);
    expect(JSON.stringify(refused.body)).toContain(stranger);

    // The refused list left every order exactly as it was.
    expect((await Promo.findById(ids['card-c'])).order).toBe(0);
    expect((await Promo.findById(ids['card-a'])).order).toBe(1);
    expect((await Promo.findById(ids['card-b'])).order).toBe(2);

    await as(app, admin.accessToken, 'post', '/api/v1/admin/promos/reorder', {
      ids: [ids['card-a'], ids['card-a']],
    }).expect(422);
  });
});

describe('admin deal blocks', () => {
  it('refuses an out-of-range minDiscountPercent instead of clamping it', async () => {
    const { app, admin } = await setup();
    const post = (minDiscountPercent) =>
      as(
        app,
        admin.accessToken,
        'post',
        '/api/v1/admin/merch/blocks',
        blockRow({ query: { minDiscountPercent, limit: 6 } }),
      );

    await post(300).expect(422);
    await post(91).expect(422);
    await post(-1).expect(422);

    const created = await post(89).expect(201);
    expect(created.body.data.block.query.minDiscountPercent).toBe(89);
    expect((await DealBlock.findOne({ key: 'flash' })).query.minDiscountPercent).toBe(89);
  });

  it('refuses a curated shelf with no products and a promo that does not exist', async () => {
    const { app, admin } = await setup();
    const post = (body) => as(app, admin.accessToken, 'post', '/api/v1/admin/merch/blocks', body);

    await post(blockRow({ source: 'curated', query: undefined })).expect(422);

    const stranger = new mongoose.Types.ObjectId().toString();
    const refused = await post(
      blockRow({
        source: 'curated',
        query: undefined,
        productIds: [stranger],
        promoId: stranger,
      }),
    ).expect(422);
    expect(JSON.stringify(refused.body)).toContain('promoId');
  });

  it('edits a shelf, switches it off, and reorders the shelves', async () => {
    const { app, admin } = await setup();
    const first = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks',
      blockRow({ key: 'one' }),
    ).expect(201);
    const second = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks',
      blockRow({ key: 'two' }),
    ).expect(201);

    const id = first.body.data.block.id;

    const edited = await as(app, admin.accessToken, 'patch', `/api/v1/admin/merch/blocks/${id}`, {
      title: { ar: 'الأقوى مبيعاً', en: 'Best sellers' },
    }).expect(200);
    expect(edited.body.data.block.title).toEqual({ ar: 'الأقوى مبيعاً', en: 'Best sellers' });

    await as(app, admin.accessToken, 'post', `/api/v1/admin/merch/blocks/${id}/active`, {
      isActive: false,
    }).expect(200);

    const list = await as(app, admin.accessToken, 'get', '/api/v1/admin/merch/blocks').expect(200);
    expect(list.body.data.blocks.map((block) => block.key)).toEqual(['one', 'two']);
    expect(list.body.data.blocks.find((block) => block.key === 'one').isActive).toBe(false);

    const ordered = await as(app, admin.accessToken, 'post', '/api/v1/admin/merch/blocks/reorder', {
      ids: [second.body.data.block.id, id],
    }).expect(200);
    expect(ordered.body.data.blocks.map((block) => block.key)).toEqual(['two', 'one']);
  });
});

describe('who may touch the merch admin API', () => {
  it('turns a seller token away with 403 on every route', async () => {
    const { app, seller } = await setup();
    const id = new mongoose.Types.ObjectId().toString();

    const routes = [
      ['get', '/api/v1/admin/promos'],
      ['post', '/api/v1/admin/promos'],
      ['post', '/api/v1/admin/promos/reorder'],
      ['patch', `/api/v1/admin/promos/${id}`],
      ['post', `/api/v1/admin/promos/${id}/active`],
      ['get', '/api/v1/admin/merch/blocks'],
      ['post', '/api/v1/admin/merch/blocks'],
      ['post', '/api/v1/admin/merch/blocks/reorder'],
      ['patch', `/api/v1/admin/merch/blocks/${id}`],
      ['post', `/api/v1/admin/merch/blocks/${id}/active`],
    ];

    for (const [method, url] of routes) {
      const response = await as(app, seller.accessToken, method, url);

      expect(response.status, `${method.toUpperCase()} ${url}`).toBe(403);
    }

    // And nothing was written on the way through.
    expect(await Promo.countDocuments()).toBe(0);
    expect(await DealBlock.countDocuments()).toBe(0);
  });

  it('turns an anonymous caller away with 401', async () => {
    const { app } = await setup();

    await request(app).get('/api/v1/admin/promos').expect(401);
    await request(app).post('/api/v1/admin/merch/blocks/reorder').send({ ids: [] }).expect(401);
  });
});

let skuCounter = 0;

/** A published product with a real discount, so a rule can find it. */
async function publishedProduct(app, seller, categoryId, { price = 100_000 } = {}) {
  const created = await createProduct(app, seller.accessToken, categoryId).expect(201);
  const id = created.body.data.product.id;

  skuCounter += 1;
  await addVariant(app, seller.accessToken, id, {
    sku: `MERCH-${skuCounter}`,
    price,
    compareAtPrice: price * 2,
  }).expect(201);
  await addImage(app, seller.accessToken, id).expect(201);
  await request(app)
    .post(`/api/v1/seller/products/${id}/publish`)
    .set(authHeader(seller.accessToken))
    .expect(200);

  return id;
}

async function shopWithProducts(count) {
  const { app, mailer } = buildTestApp();
  const { admin, seller } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken);
  const ids = [];

  for (let index = 0; index < count; index += 1) {
    ids.push(await publishedProduct(app, seller, category.id));
  }

  return { app, admin, seller, category, ids };
}

describe('why a shelf does or does not show', () => {
  it('says a rule finds nothing instead of dropping the shelf silently', async () => {
    const { app, admin } = await shopWithProducts(0);

    const created = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks',
      blockRow({ query: { minDiscountPercent: 90, limit: 6 } }),
    ).expect(201);

    expect(created.body.data.block.resolution).toEqual({
      products: 0,
      minimum: 2,
      renders: false,
      reason: 'no_products',
      promo: null,
    });

    const list = await as(app, admin.accessToken, 'get', '/api/v1/admin/merch/blocks').expect(200);
    expect(list.body.data.blocks[0].resolution.reason).toBe('no_products');
  });

  it('counts what the rule finds and names a shelf below the minimum', async () => {
    const { app, admin, ids } = await shopWithProducts(2);

    const enough = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks',
      blockRow({ key: 'enough', query: { minDiscountPercent: 20, limit: 6 } }),
    ).expect(201);
    expect(enough.body.data.block.resolution).toMatchObject({
      products: 2,
      renders: true,
      reason: null,
    });

    const thin = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks',
      blockRow({ key: 'thin', source: 'curated', query: undefined, productIds: [ids[0]] }),
    ).expect(201);
    expect(thin.body.data.block.resolution).toMatchObject({
      products: 1,
      renders: false,
      reason: 'too_few_products',
    });
  });

  it('names a switched-off shelf and one outside its window', async () => {
    const { app, admin } = await shopWithProducts(2);

    const off = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks',
      blockRow({ key: 'off', isActive: false, query: { minDiscountPercent: 20, limit: 6 } }),
    ).expect(201);
    expect(off.body.data.block.resolution.reason).toBe('inactive');

    const later = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks',
      blockRow({
        key: 'later',
        startsAt: '2030-01-01T00:00:00.000Z',
        query: { minDiscountPercent: 20, limit: 6 },
      }),
    ).expect(201);
    expect(later.body.data.block.resolution.reason).toBe('out_of_window');
  });

  it('answers the same question for a draft, and writes nothing', async () => {
    const { app, admin } = await shopWithProducts(0);
    const before = await DealBlock.countDocuments();

    const preview = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks/preview',
      blockRow({ query: { minDiscountPercent: 50, limit: 4 } }),
    ).expect(200);

    expect(preview.body.data.resolution).toMatchObject({ products: 0, renders: false });
    expect(await DealBlock.countDocuments()).toBe(before);
  });

  it('refuses a promo image signature it cannot honour, and says what is missing', async () => {
    const { app, admin, seller } = await setup();

    await as(app, seller.accessToken, 'post', '/api/v1/admin/promos/images/signature').expect(403);

    const refused = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/promos/images/signature',
    ).expect(503);

    expect(refused.body.error.code).toBe('IMAGE_UPLOAD_UNAVAILABLE');
    expect(refused.body.error.message).toMatch(/CLOUDINARY_CLOUD_NAME/);
    expect(refused.body.error.message).toMatch(/CLOUDINARY_API_SECRET/);
  });
});

describe('an empty category is not the same as a bad rule', () => {
  it('tells the three apart', async () => {
    const { app, admin, category } = await shopWithProducts(2);
    const empty = await createCategory(app, admin.accessToken, {
      name: { ar: 'ألعاب', en: 'Toys' },
    });

    const inEmpty = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks',
      blockRow({ key: 'toys', query: { categorySlug: empty.slug, limit: 6 } }),
    ).expect(201);
    expect(inEmpty.body.data.block.resolution).toMatchObject({
      products: 0,
      renders: false,
      reason: 'empty_scope',
    });

    const tooNarrow = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks',
      blockRow({
        key: 'deep-discount',
        query: { categorySlug: category.slug, minDiscountPercent: 90 },
      }),
    ).expect(201);
    expect(tooNarrow.body.data.block.resolution).toMatchObject({
      products: 0,
      reason: 'no_products',
    });

    const missing = await as(
      app,
      admin.accessToken,
      'post',
      '/api/v1/admin/merch/blocks',
      blockRow({ key: 'ghost', query: { categorySlug: 'no-such-category', limit: 6 } }),
    ).expect(201);
    expect(missing.body.data.block.resolution).toMatchObject({ reason: 'unknown_scope' });
  });
});

describe('a shelf of categories', () => {
  it('counts tiles, not products, and refuses to render a one-tile row', async () => {
    const { app, admin, category } = await shopWithProducts(2);
    const empty = await createCategory(app, admin.accessToken, {
      name: { ar: 'حدائق', en: 'Garden' },
    });

    const created = await as(app, admin.accessToken, 'post', '/api/v1/admin/merch/blocks', {
      key: 'shop-by-category',
      title: { ar: 'تسوّق حسب القسم' },
      kind: 'categories',
      source: 'query',
      categorySlugs: [category.slug, empty.slug],
    }).expect(201);

    // The empty category never becomes a tile: it would open an empty grid.
    expect(created.body.data.block.kind).toBe('categories');
    expect(created.body.data.block.resolution).toMatchObject({
      categories: 1,
      products: 0,
      minimum: 2,
      renders: false,
      reason: 'too_few_products',
    });

    const storefront = await request(app).get('/api/v1/merch').expect(200);
    expect(storefront.body.data).toEqual([]);
  });

  it('borrows the newest photo published in a category, and takes the admin one when set', async () => {
    const { app, admin, seller, category } = await shopWithProducts(2);
    const second = await createCategory(app, admin.accessToken, {
      name: { ar: 'أزياء', en: 'Fashion' },
    });
    await publishedProduct(app, seller, second.id);

    await as(app, admin.accessToken, 'post', '/api/v1/admin/merch/blocks', {
      key: 'shop-by-category',
      title: { ar: 'تسوّق حسب القسم' },
      kind: 'categories',
      source: 'query',
      categorySlugs: [category.slug, second.slug],
    }).expect(201);

    const storefront = await request(app).get('/api/v1/merch').expect(200);
    const section = storefront.body.data[0];

    expect(section.kind).toBe('categories');
    expect(section.products).toEqual([]);
    expect(section.categories.map((tile) => tile.slug)).toEqual([category.slug, second.slug]);
    expect(section.categories[0].productCount).toBe(2);
    // The photo is a published product's own image, never a placeholder.
    expect(section.categories[0].image.url).toMatch(/^https:\/\//);

    const list = await as(app, admin.accessToken, 'get', '/api/v1/admin/merch/blocks').expect(200);
    const row = list.body.data.blocks.find((entry) => entry.key === 'shop-by-category');

    await as(app, admin.accessToken, 'patch', `/api/v1/admin/merch/blocks/${row.id}`, {
      categoryImages: [{ slug: category.slug, url: 'https://example.com/tile.jpg' }],
    }).expect(200);

    const after = await request(app).get('/api/v1/merch').expect(200);
    expect(after.body.data[0].categories[0].image.url).toBe('https://example.com/tile.jpg');
  });
});

describe('a shelf of stores', () => {
  it('drops a shop with nothing published instead of drawing an empty card', async () => {
    const { app, admin, seller } = await shopWithProducts(2);
    const store = await request(app)
      .get('/api/v1/seller/store')
      .set(authHeader(seller.accessToken))
      .expect(200);

    await as(app, admin.accessToken, 'post', '/api/v1/admin/merch/blocks', {
      key: 'stores',
      title: { ar: 'المتاجر' },
      kind: 'stores',
      source: 'query',
      storeSlugs: [store.body.data.store.slug],
    }).expect(201);

    // One shop is not a row, so nothing renders yet.
    const empty = await request(app).get('/api/v1/merch').expect(200);
    expect(empty.body.data).toEqual([]);

    const list = await as(app, admin.accessToken, 'get', '/api/v1/admin/merch/blocks').expect(200);
    const row = list.body.data.blocks.find((block) => block.key === 'stores');
    expect(row.resolution).toMatchObject({ stores: 1, renders: false, reason: 'too_few_products' });
  });
});
