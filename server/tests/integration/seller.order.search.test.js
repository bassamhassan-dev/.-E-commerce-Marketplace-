import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { SellerOrder } from '../../src/modules/order/seller-order.model.js';
import { Store } from '../../src/modules/seller/store.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import {
  checkout,
  customer,
  readyCustomer,
  sellerWithProduct,
  transition,
} from '../helpers/checkout.js';

function search(app, accessToken, query = '') {
  return request(app).get(`/api/v1/seller/orders${query}`).set(authHeader(accessToken));
}

async function placeOrder(app, store) {
  const buyer = await readyCustomer(app, store);
  const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);

  return { buyer, sellerOrderId: placed.body.data.order.sellers[0].id };
}

describe('seller order search', () => {
  it('finds an order by its own number, and never another store', async () => {
    const { app, mailer } = buildTestApp();
    const mine = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const theirs = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });

    const placed = await placeOrder(app, mine);
    const other = await placeOrder(app, theirs);

    const ownNumber = (await search(app, mine.seller.accessToken).expect(200)).body.data.orders[0]
      .number;

    const found = await search(app, mine.seller.accessToken, `?q=${ownNumber}`).expect(200);
    expect(found.body.data.orders).toHaveLength(1);
    expect(found.body.data.orders[0].id).toBe(placed.sellerOrderId);

    const stranger = (await search(app, theirs.seller.accessToken).expect(200)).body.data.orders[0]
      .number;
    const nothing = await search(app, mine.seller.accessToken, `?q=${stranger}`).expect(200);
    expect(nothing.body.data.orders).toEqual([]);
    expect(nothing.body.meta.total).toBe(0);
    expect(other.sellerOrderId).not.toBe(placed.sellerOrderId);
  });

  it("carries the store's name and slug on every row, not a bare id", async () => {
    const { app, mailer } = buildTestApp();
    const mine = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });

    await placeOrder(app, mine);

    const store = await Store.findById(mine.storeId).lean();
    const row = (await search(app, mine.seller.accessToken).expect(200)).body.data.orders[0];

    // The list used to send the store as an ObjectId, so the serializer wrote a
    // null name and slug on every row: the seller's own shop, unnamed.
    expect(row.store.id).toBe(String(store._id));
    expect(row.store.slug).toBe(store.slug);
    expect(row.store.name).toBe(store.name);
  });

  it('finds an order by the buyer name and by the number the courier calls', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });

    await placeOrder(app, store);

    const byName = await search(app, store.seller.accessToken, '?q=bassam').expect(200);
    expect(byName.body.data.orders).toHaveLength(1);

    // The checkout helper sends this number as the courier's contact number.
    const byPhone = await search(app, store.seller.accessToken, '?q=01012345678').expect(200);
    expect(byPhone.body.data.orders).toHaveLength(1);

    const missing = await search(app, store.seller.accessToken, '?q=nobody-by-this-name').expect(
      200,
    );
    expect(missing.body.data.orders).toEqual([]);
  });

  it('narrows by where the money is, and by the day it was placed', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 95_000, stock: 5 });

    await request(app)
      .put('/api/v1/seller/store/shipping-companies')
      .set(authHeader(store.seller.accessToken))
      .send({ companies: [{ name: 'Aramex' }] })
      .expect(200);

    const old = await placeOrder(app, store);
    const fresh = await placeOrder(app, store);

    for (const to of ['confirmed', 'processing']) {
      await transition(app, store.seller.accessToken, old.sellerOrderId, { to }).expect(200);
    }
    await transition(app, store.seller.accessToken, old.sellerOrderId, {
      to: 'shipped',
      shippingCompany: 'Aramex',
      trackingNumber: 'ARX-9',
    }).expect(200);
    await transition(app, store.seller.accessToken, old.sellerOrderId, {
      to: 'delivered',
      collectedAmount: 100_000,
    }).expect(200);

    // Straight through the driver: mongoose would stamp createdAt again.
    await SellerOrder.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(old.sellerOrderId) },
      { $set: { createdAt: new Date('2026-01-10T12:00:00.000Z') } },
    );

    const collected = await search(
      app,
      store.seller.accessToken,
      '?paymentStatus=collected',
    ).expect(200);
    expect(collected.body.data.orders.map((order) => order.id)).toEqual([old.sellerOrderId]);

    const notCollected = await search(
      app,
      store.seller.accessToken,
      '?paymentStatus=not_collected',
    ).expect(200);
    expect(notCollected.body.data.orders.map((order) => order.id)).toEqual([fresh.sellerOrderId]);

    const january = await search(
      app,
      store.seller.accessToken,
      '?from=2026-01-01&to=2026-01-31',
    ).expect(200);
    expect(january.body.data.orders.map((order) => order.id)).toEqual([old.sellerOrderId]);

    const earlyJanuary = await search(
      app,
      store.seller.accessToken,
      '?from=2026-01-01&to=2026-01-09',
    ).expect(200);
    expect(earlyJanuary.body.data.orders).toEqual([]);
  });

  it('refuses a range that ends before it starts', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });

    const refused = await search(
      app,
      store.seller.accessToken,
      '?from=2026-02-01&to=2026-01-01',
    ).expect(422);
    expect(refused.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('keeps the search to the seller who owns the store', async () => {
    const { app, mailer } = buildTestApp();
    await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const buyer = await customer(app);

    await search(app, buyer.accessToken, '?q=MP').expect(403);
  });
});
