import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { createCategory, createProduct } from '../helpers/catalog.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';
import { registerVerifiedSeller } from '../helpers/seller.js';

function overview(app, accessToken) {
  return request(app).get('/api/v1/seller/overview').set(authHeader(accessToken));
}

function lowStock(app, accessToken, query = '') {
  return request(app).get(`/api/v1/seller/products/low-stock${query}`).set(authHeader(accessToken));
}

/** A courier the store ships with: a shipped order has to name one. */
async function withCourier(app, seller) {
  await request(app)
    .put('/api/v1/seller/store/shipping-companies')
    .set(authHeader(seller.accessToken))
    .send({
      companies: [
        { name: 'Aramex', trackingUrlPattern: 'https://www.aramex.com/track/{tracking}' },
      ],
    })
    .expect(200);
}

async function walkToShipped(app, seller, sellerOrderId) {
  for (const to of ['confirmed', 'processing']) {
    await transition(app, seller.accessToken, sellerOrderId, { to }).expect(200);
  }

  await transition(app, seller.accessToken, sellerOrderId, {
    to: 'shipped',
    shippingCompany: 'Aramex',
    trackingNumber: 'ARX-001',
  }).expect(200);
}

/** An order the seller has delivered, so the courier is holding cash for it. */
async function deliveredOrder(app, store, collectedAmount) {
  await withCourier(app, store.seller);

  const buyer = await readyCustomer(app, store);
  const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);
  const sellerOrderId = placed.body.data.order.sellers[0].id;

  await walkToShipped(app, store.seller, sellerOrderId);
  await transition(app, store.seller.accessToken, sellerOrderId, {
    to: 'delivered',
    collectedAmount,
  }).expect(200);

  return { buyer, sellerOrderId, order: placed.body.data.order };
}

describe('seller overview', () => {
  it('counts the orders by status and what is waiting on the seller', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });

    const first = await readyCustomer(app, store);
    const placed = await checkout(app, first.accessToken, { addressId: first.addressId }).expect(
      201,
    );
    const sellerOrderId = placed.body.data.order.sellers[0].id;

    const fresh = (await overview(app, store.seller.accessToken).expect(200)).body.data.overview;

    expect(fresh.orders.total).toBe(1);
    expect(fresh.orders.byStatus).toEqual({
      pending: 1,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      delivery_failed: 0,
      returned: 0,
    });
    expect(fresh.orders.needsAction).toEqual({ toConfirm: 1, toShip: 0 });

    await transition(app, store.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);

    const afterConfirm = (await overview(app, store.seller.accessToken).expect(200)).body.data
      .overview;
    expect(afterConfirm.orders.needsAction).toEqual({ toConfirm: 0, toShip: 1 });
  });

  it('counts the products by status, and the ones that cannot sell', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const category = await createCategory(app, store.admin.accessToken, {
      name: { ar: 'أدوات', en: 'Tools' },
    });

    await createProduct(app, store.seller.accessToken, category.id).expect(201);

    const before = (await overview(app, store.seller.accessToken).expect(200)).body.data.overview;
    expect(before.products).toEqual({ draft: 1, published: 1, hidden: 0, outOfStock: 0 });

    await request(app)
      .post(`/api/v1/seller/products/${store.productId}/variants/${store.variantId}/stock`)
      .set(authHeader(store.seller.accessToken))
      .send({ quantity: 0 })
      .expect(200);

    const after = (await overview(app, store.seller.accessToken).expect(200)).body.data.overview;
    expect(after.products.outOfStock).toBe(1);
  });

  it('counts the returns waiting for the seller to decide', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 95_000, stock: 5 });
    const { buyer, sellerOrderId } = await deliveredOrder(app, store, 100_000);

    const before = (await overview(app, store.seller.accessToken).expect(200)).body.data.overview;
    expect(before.returns.awaitingDecision).toBe(0);

    await request(app)
      .post('/api/v1/returns')
      .set(authHeader(buyer.accessToken))
      .send({ sellerOrderId, reason: 'defective' })
      .expect(201);

    const after = (await overview(app, store.seller.accessToken).expect(200)).body.data.overview;
    expect(after.returns.awaitingDecision).toBe(1);
  });

  it('shows the cash the courier still holds, and the last remittance', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 95_000, stock: 5 });
    const { sellerOrderId } = await deliveredOrder(app, store, 100_000);

    const held = (await overview(app, store.seller.accessToken).expect(200)).body.data.overview;
    expect(held.money.owedToSeller).toEqual({
      total: { amount: 100_000, currency: 'EGP' },
      orders: 1,
    });
    expect(held.money.lastRemittance).toBeNull();

    await request(app)
      .post(`/api/v1/seller/orders/${sellerOrderId}/remittance`)
      .set(authHeader(store.seller.accessToken))
      .send({ amount: 100_000, reference: 'COURIER-TX-1' })
      .expect(201);

    const remitted = (await overview(app, store.seller.accessToken).expect(200)).body.data.overview;
    expect(remitted.money.owedToSeller).toEqual({
      total: { amount: 0, currency: 'EGP' },
      orders: 0,
    });
    expect(remitted.money.lastRemittance).toMatchObject({
      amount: { amount: 100_000, currency: 'EGP' },
      status: 'recorded',
    });
  });

  it('lists the variants running low, lowest first', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 3 });
    const category = await createCategory(app, store.admin.accessToken, {
      name: { ar: 'أدوات', en: 'Tools' },
    });
    const second = await createProduct(app, store.seller.accessToken, category.id).expect(201);

    await request(app)
      .post(`/api/v1/seller/products/${second.body.data.product.id}/variants`)
      .set(authHeader(store.seller.accessToken))
      .send({ sku: 'PLENTY-1', price: 50_000, stock: 40 })
      .expect(201);

    const rows = (await lowStock(app, store.seller.accessToken).expect(200)).body;
    expect(rows.data).toHaveLength(1);
    expect(rows.data[0]).toMatchObject({
      productId: String(store.productId),
      variantId: String(store.variantId),
      stock: 3,
      price: { amount: 100_000, currency: 'EGP' },
    });
    expect(rows.meta).toEqual({ threshold: 5, total: 1 });

    // Nothing is low if the seller calls everything low-stock-free.
    const strict = (await lowStock(app, store.seller.accessToken, '?threshold=1').expect(200)).body;
    expect(strict.data).toEqual([]);
  });

  it('keeps the panel home to a seller who has a store', async () => {
    const { app, mailer } = buildTestApp();
    const buyer = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Bassam Hassan', email: 'buyer-overview@example.com', password: 'Passw0rd123' })
      .expect(201);

    await overview(app, buyer.body.data.accessToken).expect(403);

    const applicant = await registerVerifiedSeller(app, mailer, {
      email: 'applicant-overview@example.com',
    });
    const refused = await overview(app, applicant.accessToken).expect(403);
    expect(refused.body.error.code).toBe('SELLER_NOT_APPROVED');
  });
});
