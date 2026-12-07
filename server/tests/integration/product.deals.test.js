import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addImage, addVariant, createCategory, createProduct } from '../helpers/catalog.js';
import { approvedSeller } from '../helpers/seller.js';

let sku = 0;

/** A published product with whatever price pair the test asks for. */
async function product(app, seller, categoryId, { price, compareAtPrice, name }) {
  const created = await createProduct(app, seller.accessToken, categoryId, { name }).expect(201);
  const id = created.body.data.product.id;

  sku += 1;
  await addVariant(app, seller.accessToken, id, {
    sku: `DEAL-${sku}`,
    price,
    ...(compareAtPrice === undefined ? {} : { compareAtPrice }),
  }).expect(201);
  await addImage(app, seller.accessToken, id).expect(201);
  await request(app)
    .post(`/api/v1/seller/products/${id}/publish`)
    .set(authHeader(seller.accessToken))
    .expect(200);

  return id;
}

async function shop() {
  const { app, mailer } = buildTestApp();
  const { admin, seller } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken);

  // 40% off, 10% off, no compareAtPrice at all, and compareAtPrice equal to price.
  const deep = await product(app, seller, category.id, {
    price: 60_000,
    compareAtPrice: 100_000,
    name: { ar: 'عميق', en: 'Deep' },
  });
  const shallow = await product(app, seller, category.id, {
    price: 90_000,
    compareAtPrice: 100_000,
    name: { ar: 'ضحل', en: 'Shallow' },
  });
  const fullPrice = await product(app, seller, category.id, {
    price: 50_000,
    name: { ar: 'كامل', en: 'Full' },
  });
  // A compareAtPrice equal to the price cannot even be published: the publish
  // guard refuses it, so a 0% "discount" never reaches the catalogue.
  return { app, deep, shallow, fullPrice };
}

describe('the deals query', () => {
  it('keeps only real discounts, biggest first', async () => {
    const { app, deep, shallow } = await shop();

    const response = await request(app).get('/api/v1/products?sort=discount').expect(200);
    const ids = response.body.data.map((item) => item.id);

    expect(ids).toEqual([deep, shallow]);
    expect(response.body.meta.total).toBe(2);
  });

  it('refuses a discount floor out of range rather than clamping it', async () => {
    const { app } = await shop();

    await request(app).get('/api/v1/products?minDiscount=91').expect(422);
    await request(app).get('/api/v1/products?minDiscount=-1').expect(422);
  });

  it('keeps only what is at or above the floor, and still drops full price', async () => {
    const { app, deep, shallow } = await shop();

    const above30 = await request(app).get('/api/v1/products?minDiscount=30').expect(200);
    expect(above30.body.data.map((item) => item.id)).toEqual([deep]);

    // Without sort=discount the list keeps its default order; only membership matters here.
    const any = await request(app).get('/api/v1/products?minDiscount=0').expect(200);
    expect(any.body.data.map((item) => item.id).sort()).toEqual([deep, shallow].sort());
  });
});
