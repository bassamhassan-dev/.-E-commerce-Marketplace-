import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import {
  addImage,
  addVariant,
  createCategory,
  createProduct,
  readyProduct,
} from '../helpers/catalog.js';
import { approvedSeller, registerApprovedSeller } from '../helpers/seller.js';

async function setup() {
  const { app, mailer } = buildTestApp();
  const { seller, admin, storeId } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken);

  return { app, mailer, seller, admin, storeId, category };
}

function publish(app, accessToken, productId) {
  return request(app)
    .post(`/api/v1/seller/products/${productId}/publish`)
    .set(authHeader(accessToken));
}

async function publishedProduct(app, seller, categoryId, { name, price, sku }) {
  const created = await createProduct(app, seller.accessToken, categoryId, { name }).expect(201);
  const id = created.body.data.product.id;

  await addVariant(app, seller.accessToken, id, { sku, price }).expect(201);
  await addImage(app, seller.accessToken, id).expect(201);
  await publish(app, seller.accessToken, id).expect(200);

  return { id, slug: created.body.data.product.slug };
}

describe('product catalog', () => {
  it('creates a draft product with a slug from the English name', async () => {
    const { app, seller, category } = await setup();

    const response = await createProduct(app, seller.accessToken, category.id).expect(201);
    const product = response.body.data.product;

    expect(product.status).toBe('draft');
    expect(product.slug).toBe('wireless-headphones');
    expect(product.price).toEqual({ from: 0, to: 0, currency: 'EGP' });
  });

  it('refuses to publish without a variant and an image, then allows it', async () => {
    const { app, seller, category } = await setup();

    const created = await createProduct(app, seller.accessToken, category.id).expect(201);
    const id = created.body.data.product.id;

    const refused = await publish(app, seller.accessToken, id).expect(409);

    expect(refused.body.error.code).toBe('PRODUCT_NOT_PUBLISHABLE');
    expect(refused.body.error.details.map((detail) => detail.message)).toEqual(
      expect.arrayContaining(['add at least one variant', 'add at least one image']),
    );

    await addVariant(app, seller.accessToken, id).expect(201);
    await addImage(app, seller.accessToken, id).expect(201);

    const published = await publish(app, seller.accessToken, id).expect(200);

    expect(published.body.data.product.status).toBe('published');
    expect(published.body.data.product.publishedAt).toBeTruthy();
    expect(published.body.data.product.price.from).toBe(120_000);
  });

  it('refuses an image URL that is not a photo over https', async () => {
    const { app, seller, category } = await setup();

    const created = await createProduct(app, seller.accessToken, category.id).expect(201);
    const id = created.body.data.product.id;

    for (const url of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'http://evil.example/a.jpg',
    ]) {
      const refused = await addImage(app, seller.accessToken, id, { url }).expect(422);

      expect(refused.body.error.code).toBe('VALIDATION_ERROR');
    }

    await addImage(app, seller.accessToken, id).expect(201);
  });

  it('refuses to publish a product whose category was turned off', async () => {
    const { app, seller, admin, category } = await setup();
    const id = await readyProduct(app, seller.accessToken, category.id);

    await request(app)
      .patch(`/api/v1/admin/categories/${category.id}`)
      .set(authHeader(admin.accessToken))
      .send({ isActive: false })
      .expect(200);

    const response = await publish(app, seller.accessToken, id).expect(409);

    expect(response.body.error.code).toBe('PRODUCT_NOT_PUBLISHABLE');
  });

  it('shows a published product to the public, without stock counts', async () => {
    const { app, seller, category } = await setup();
    const { id, slug } = await publishedProduct(app, seller, category.id, {
      name: { ar: 'سماعة لاسلكية', en: 'Wireless headphones' },
      price: 120_000,
      sku: 'HP-1',
    });

    const detail = await request(app).get(`/api/v1/products/${slug}`).expect(200);
    const product = detail.body.data.product;

    expect(product.id).toBe(id);
    expect(product.variants).toHaveLength(1);
    expect(product.variants[0].stock).toBeUndefined();
    expect(product.variants[0].inStock).toBe(true);
    expect(product.hiddenReason).toBeUndefined();

    const list = await request(app).get('/api/v1/products').expect(200);
    expect(list.body.meta.total).toBe(1);
  });

  it('keeps a draft out of the catalog', async () => {
    const { app, seller, category } = await setup();
    const created = await createProduct(app, seller.accessToken, category.id).expect(201);

    const list = await request(app).get('/api/v1/products').expect(200);
    expect(list.body.data).toHaveLength(0);

    await request(app).get(`/api/v1/products/${created.body.data.product.slug}`).expect(404);
  });

  it('takes the product out of the catalog when the store is suspended', async () => {
    const { app, seller, admin, storeId, category } = await setup();
    const { slug } = await publishedProduct(app, seller, category.id, {
      name: { ar: 'سماعة لاسلكية', en: 'Wireless headphones' },
      price: 120_000,
      sku: 'HP-1',
    });

    await request(app)
      .post(`/api/v1/admin/stores/${storeId}/suspend`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'Repeated late shipments reported by buyers.' })
      .expect(200);

    const list = await request(app).get('/api/v1/products').expect(200);
    expect(list.body.data).toHaveLength(0);

    await request(app).get(`/api/v1/products/${slug}`).expect(404);
  });

  it('takes the product out of the catalog when its category is turned off', async () => {
    const { app, seller, admin, category } = await setup();
    const { slug } = await publishedProduct(app, seller, category.id, {
      name: { ar: 'سماعة لاسلكية', en: 'Wireless headphones' },
      price: 120_000,
      sku: 'HP-1',
    });

    await request(app)
      .patch(`/api/v1/admin/categories/${category.id}`)
      .set(authHeader(admin.accessToken))
      .send({ isActive: false })
      .expect(200);

    await request(app).get(`/api/v1/products/${slug}`).expect(404);
  });

  it('filters by a parent category, by price and by name', async () => {
    const { app, seller, admin, category } = await setup();

    const audio = await createCategory(app, admin.accessToken, {
      name: { ar: 'صوتيات', en: 'Audio' },
      parentId: category.id,
    });

    await publishedProduct(app, seller, category.id, {
      name: { ar: 'شاحن سريع', en: 'Fast charger' },
      price: 50_000,
      sku: 'CH-1',
    });
    await publishedProduct(app, seller, audio.id, {
      name: { ar: 'سماعة رخيصة', en: 'Cheap headphones' },
      price: 90_000,
      sku: 'HP-CHEAP',
    });
    await publishedProduct(app, seller, audio.id, {
      name: { ar: 'سماعة غالية', en: 'Expensive headphones' },
      price: 400_000,
      sku: 'HP-DEAR',
    });

    const underElectronics = await request(app)
      .get(`/api/v1/products?category=${category.slug}`)
      .expect(200);
    expect(underElectronics.body.meta.total).toBe(3);

    const cheap = await request(app).get('/api/v1/products?maxPrice=100000').expect(200);
    expect(cheap.body.meta.total).toBe(2);

    const search = await request(app).get('/api/v1/products?q=headphones').expect(200);
    expect(search.body.meta.total).toBe(2);

    const sorted = await request(app).get('/api/v1/products?sort=price_asc').expect(200);
    expect(sorted.body.data.map((product) => product.price.from)).toEqual([
      50_000, 90_000, 400_000,
    ]);
  });

  it('refuses a duplicate SKU in the same store', async () => {
    const { app, seller, category } = await setup();
    const first = await createProduct(app, seller.accessToken, category.id).expect(201);
    const second = await createProduct(app, seller.accessToken, category.id, {
      name: { ar: 'سماعة تانية', en: 'Second headphones' },
    }).expect(201);

    await addVariant(app, seller.accessToken, first.body.data.product.id, { sku: 'SAME' }).expect(
      201,
    );

    const response = await addVariant(app, seller.accessToken, second.body.data.product.id, {
      sku: 'SAME',
    }).expect(409);

    expect(response.body.error.code).toBe('SKU_TAKEN');
  });

  it('gives two stores selling the same name different slugs', async () => {
    const { app, mailer, admin, seller, category } = await setup();
    const other = await registerApprovedSeller(app, mailer, admin, { email: 'second@example.com' });

    const first = await createProduct(app, seller.accessToken, category.id).expect(201);
    const second = await createProduct(app, other.seller.accessToken, category.id).expect(201);

    expect(first.body.data.product.slug).toBe('wireless-headphones');
    expect(second.body.data.product.slug).not.toBe(first.body.data.product.slug);
  });

  it('hides another store product behind a 404', async () => {
    const { app, mailer, admin, seller, category } = await setup();
    const stranger = await registerApprovedSeller(app, mailer, admin, {
      email: 'stranger@example.com',
      storeName: 'Stranger Store',
    });
    const created = await createProduct(app, seller.accessToken, category.id).expect(201);

    await request(app)
      .get(`/api/v1/seller/products/${created.body.data.product.id}`)
      .set(authHeader(stranger.seller.accessToken))
      .expect(404);
  });
});
