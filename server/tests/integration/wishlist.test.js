import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Product } from '../../src/modules/product/product.model.js';
import { Wishlist } from '../../src/modules/wishlist/wishlist.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { customer, sellerWithProduct } from '../helpers/checkout.js';

async function setup() {
  const { app, mailer } = buildTestApp();
  const seller = await sellerWithProduct(app, mailer);
  const buyer = await customer(app);

  return { app, seller, buyer };
}

const list = (app, token) => request(app).get('/api/v1/wishlist').set(authHeader(token));
const add = (app, token, id) => request(app).post(`/api/v1/wishlist/${id}`).set(authHeader(token));
const remove = (app, token, id) =>
  request(app).delete(`/api/v1/wishlist/${id}`).set(authHeader(token));

describe('wishlist', () => {
  it('refuses a visitor on every verb', async () => {
    const { app, seller } = await setup();

    await request(app).get('/api/v1/wishlist').expect(401);
    await request(app).post(`/api/v1/wishlist/${seller.productId}`).expect(401);
    await request(app).delete(`/api/v1/wishlist/${seller.productId}`).expect(401);
  });

  it('starts empty', async () => {
    const { app, buyer } = await setup();

    const response = await list(app, buyer.accessToken).expect(200);

    expect(response.body.data).toMatchObject({ products: [], count: 0 });
  });

  it('saves a product and reads it back through the catalogue', async () => {
    const { app, seller, buyer } = await setup();

    const added = await add(app, buyer.accessToken, seller.productId).expect(200);
    expect(added.body.data.count).toBe(1);
    expect(added.body.data.products[0].id).toBe(seller.productId);

    const read = await list(app, buyer.accessToken).expect(200);
    expect(read.body.data.products.map((p) => p.id)).toEqual([seller.productId]);
  });

  it('saving the same product twice keeps one row', async () => {
    const { app, seller, buyer } = await setup();

    await add(app, buyer.accessToken, seller.productId).expect(200);
    const again = await add(app, buyer.accessToken, seller.productId).expect(200);

    expect(again.body.data.count).toBe(1);
    const row = await Wishlist.findOne({ user: buyer.id });
    expect(row.products).toHaveLength(1);
  });

  it('removes a product, and removing one that is not there is not an error', async () => {
    const { app, seller, buyer } = await setup();
    await add(app, buyer.accessToken, seller.productId).expect(200);

    const removed = await remove(app, buyer.accessToken, seller.productId).expect(200);
    expect(removed.body.data.count).toBe(0);

    await remove(app, buyer.accessToken, seller.productId).expect(200);
  });

  it('keeps one buyer\'s list out of another buyer\'s hands', async () => {
    const { app, seller, buyer } = await setup();
    const other = await customer(app);
    await add(app, buyer.accessToken, seller.productId).expect(200);

    const theirs = await list(app, other.accessToken).expect(200);

    expect(theirs.body.data.count).toBe(0);
  });

  it('refuses a product that does not exist, is a draft, or has a malformed id', async () => {
    const { app, seller, buyer } = await setup();

    await add(app, buyer.accessToken, '0'.repeat(24)).expect(404);
    await add(app, buyer.accessToken, 'not-an-id').expect(422);

    await Product.updateOne({ _id: seller.productId }, { status: 'draft' });
    await add(app, buyer.accessToken, seller.productId).expect(404);
  });

  it('stops showing a product the shop no longer sells', async () => {
    const { app, seller, buyer } = await setup();
    await add(app, buyer.accessToken, seller.productId).expect(200);

    await Product.updateOne({ _id: seller.productId }, { status: 'draft' });

    const read = await list(app, buyer.accessToken).expect(200);
    expect(read.body.data).toMatchObject({ products: [], count: 0 });
  });

  it('refuses the 101st product', async () => {
    const { app, seller, buyer } = await setup();
    const ids = Array.from({ length: 100 }, (_, i) => ({
      product: `${i.toString(16).padStart(24, '0')}`,
    }));
    await Wishlist.create({ user: buyer.id, products: ids });

    const response = await add(app, buyer.accessToken, seller.productId).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
