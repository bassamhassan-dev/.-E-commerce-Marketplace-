import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Product } from '../../src/modules/product/product.model.js';
import { buildTestApp } from '../helpers/app.js';
import { sellerWithProduct } from '../helpers/checkout.js';

describe('the storefront strip and street', () => {
  it('answer an empty catalogue with empty shapes, not an error', async () => {
    const { app } = buildTestApp();

    const strip = await request(app).get('/api/v1/merch/strip').expect(200);
    expect(strip.body.data.products).toEqual([]);
    expect(strip.body.data.counts).toBeTypeOf('object');

    const street = await request(app).get('/api/v1/merch/street').expect(200);
    expect(street.body.data).toEqual([]);
  });

  it('show a published product, and stop showing it when it is unpublished', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);

    const strip = await request(app).get('/api/v1/merch/strip').expect(200);
    expect(strip.body.data.products.map((p) => p.id)).toContain(shop.productId);

    const street = await request(app).get('/api/v1/merch/street').expect(200);
    expect(street.body.data).toHaveLength(1);

    await Product.updateOne({ _id: shop.productId }, { status: 'draft' });
    const { app: fresh } = buildTestApp();

    const after = await request(fresh).get('/api/v1/merch/strip').expect(200);
    expect(after.body.data.products.map((p) => p.id)).not.toContain(shop.productId);
  });

  it('serve the promo list, and refuse an unknown placement', async () => {
    const { app } = buildTestApp();

    const list = await request(app).get('/api/v1/promos?placement=rail').expect(200);
    expect(list.body.data).toEqual([]);

    await request(app).get('/api/v1/promos?placement=nowhere').expect(422);
  });
});
