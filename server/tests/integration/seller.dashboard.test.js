import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';

function dashboard(app, accessToken, query = '') {
  return request(app).get(`/api/v1/seller/dashboard${query}`).set(authHeader(accessToken));
}

describe('the seller dashboard', () => {
  it('counts the shop it belongs to, and nothing else', async () => {
    const { app, mailer } = buildTestApp();
    const first = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const second = await sellerWithProduct(app, mailer, { price: 60_000, stock: 5 });

    const buyer = await readyCustomer(app, first);
    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);

    const mine = await dashboard(app, first.seller.accessToken, '?days=7').expect(200);
    const body = mine.body.data.dashboard;

    expect(body.range.days).toBe(7);
    expect(body.trend).toHaveLength(7);
    expect(body.store).toMatchObject({ id: first.storeId });
    expect(body.totals.orders).toBe(1);
    expect(body.today.orders).toBe(1);
    expect(body.recentOrders[0]).toMatchObject({
      number: placed.body.data.order.number,
      status: 'pending',
    });
    expect(body.topProducts[0]).toMatchObject({ quantity: 1 });
    expect(body.overview.orders.needsAction.toConfirm).toBe(1);

    const other = await dashboard(app, second.seller.accessToken).expect(200);

    expect(other.body.data.dashboard.totals.orders).toBe(0);
    expect(other.body.data.dashboard.recentOrders).toEqual([]);
    expect(other.body.data.dashboard.topProducts).toEqual([]);
  });

  it("is the seller's own screen only", async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer);

    await request(app)
      .get('/api/v1/seller/dashboard')
      .set(authHeader(store.admin.accessToken))
      .expect(403);
  });
  it('counts the orders that were sold, and reads the commission from the ledger', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 6 });

    const buyer = await readyCustomer(app, store);
    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);
    const cancelled = await readyCustomer(app, store);
    const dropped = await checkout(app, cancelled.accessToken, {
      addressId: cancelled.addressId,
    }).expect(201);

    await transition(app, store.seller.accessToken, dropped.body.data.order.sellers[0].id, {
      to: 'cancelled',
      reason: 'العميل غيّر رأيه',
    }).expect(200);

    const body = (await dashboard(app, store.seller.accessToken).expect(200)).body.data.dashboard;

    // Two orders came in, one of them was cancelled: the money and the count
    // under it have to be about the same one order.
    expect(body.totals.orders).toBe(2);
    expect(body.totals.pricedOrders).toBe(1);
    expect(body.totals.value).toMatchObject({ amount: 105_000, currency: 'EGP' });
    expect(body.totals.commissionOwed).toMatchObject({ currency: 'EGP' });
    // The list shows the customer's order number, not this shop's slice of it.
    expect(body.recentOrders.map((order) => order.number)).toContain(
      placed.body.data.order.number,
    );
  });

});
