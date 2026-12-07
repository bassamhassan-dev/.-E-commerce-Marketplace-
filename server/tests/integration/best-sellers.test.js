import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Product } from '../../src/modules/product/product.model.js';
import { backfillSoldCounts } from '../../scripts/backfill-sold-counts.js';
import { buildTestApp } from '../helpers/app.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';

async function toDelivered(app, store, sellerOrderId) {
  await transition(app, store.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);
  await transition(app, store.seller.accessToken, sellerOrderId, { to: 'processing' }).expect(200);
  await transition(app, store.seller.accessToken, sellerOrderId, {
    to: 'shipped',
    shippingCompany: 'Aramex',
    trackingNumber: 'ARX-777',
  }).expect(200);

  return transition(app, store.seller.accessToken, sellerOrderId, { to: 'delivered' }).expect(200);
}

async function soldOrder(app, mailer, { quantity = 1 } = {}) {
  const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 20 });
  const buyer = await readyCustomer(app, store, { quantity });
  const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);
  const sellerOrderId = placed.body.data.order.sellers[0].id;

  await toDelivered(app, store, sellerOrderId);

  return { store, buyer, sellerOrderId };
}

const soldCount = async (productId) => (await Product.findById(productId).lean()).soldCount;

describe('best sellers', () => {
  it('counts the units a delivered order carried, and sorts them first', async () => {
    const { app, mailer } = buildTestApp();
    const first = await soldOrder(app, mailer, { quantity: 3 });
    await sellerWithProduct(app, mailer, { price: 90_000, stock: 20 });

    expect(await soldCount(first.store.productId)).toBe(3);

    const listed = await request(app).get('/api/v1/products?sort=best_selling').expect(200);
    const items = listed.body.data;

    expect(items[0].id).toBe(first.store.productId);
  });

  it('takes the units back when the order is returned', async () => {
    const { app, mailer } = buildTestApp();
    const { store, sellerOrderId } = await soldOrder(app, mailer, { quantity: 2 });

    expect(await soldCount(store.productId)).toBe(2);

    await transition(app, store.seller.accessToken, sellerOrderId, { to: 'returned' }).expect(200);

    expect(await soldCount(store.productId)).toBe(0);
  });

  it('never counts an order that was cancelled before it arrived', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const buyer = await readyCustomer(app, store);
    const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);
    const sellerOrderId = placed.body.data.order.sellers[0].id;

    await transition(app, store.seller.accessToken, sellerOrderId, { to: 'cancelled' }).expect(200);

    expect(await soldCount(store.productId)).toBe(0);
  });

  it('never walks the count below zero when a return is asked for twice', async () => {
    const { app, mailer } = buildTestApp();
    const { store, sellerOrderId } = await soldOrder(app, mailer, { quantity: 1 });

    await transition(app, store.seller.accessToken, sellerOrderId, { to: 'returned' }).expect(200);
    await transition(app, store.seller.accessToken, sellerOrderId, { to: 'returned' }).expect(409);

    expect(await soldCount(store.productId)).toBe(0);
  });

  it('backfills the counter from the orders that already delivered', async () => {
    const { app, mailer } = buildTestApp();
    const { store } = await soldOrder(app, mailer, { quantity: 4 });

    await Product.updateOne({ _id: store.productId }, { $set: { soldCount: 0 } });

    const result = await backfillSoldCounts({ logger: { log: () => {} } });

    expect(result.units).toBe(4);
    expect(await soldCount(store.productId)).toBe(4);
  });
});
