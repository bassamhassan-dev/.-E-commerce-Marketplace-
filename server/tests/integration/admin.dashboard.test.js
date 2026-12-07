import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';
import { createAdmin, registerVerifiedSeller, submitApplication } from '../helpers/seller.js';

function dashboard(app, accessToken, query = '') {
  return request(app).get(`/api/v1/admin/dashboard${query}`).set(authHeader(accessToken));
}

/** The courier a store ships with, so an order can be walked to delivered. */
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

describe('the admin dashboard', () => {
  it('answers an admin and refuses everyone else', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer);

    await dashboard(app, store.seller.accessToken).expect(403);

    const admin = await createAdmin(app);
    await dashboard(app, admin.accessToken).expect(200);
  });

  it('reads orders, shops and the catalogue from the same moment', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const admin = await createAdmin(app);

    const buyer = await readyCustomer(app, store);
    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);
    const sellerOrder = placed.body.data.order.sellers[0];

    const response = await dashboard(app, admin.accessToken, '?days=7').expect(200);
    const body = response.body.data.dashboard;

    expect(body.range.days).toBe(7);
    expect(body.trend).toHaveLength(7);
    expect(body.today.orders).toBe(1);
    expect(body.totals.orders).toBe(1);
    expect(body.totals.value).toMatchObject({ amount: sellerOrder.total.amount, currency: 'EGP' });
    expect(body.pipeline.find((row) => row.status === 'pending').count).toBe(1);
    expect(body.orders.live).toBe(1);
    expect(body.stores).toMatchObject({ total: 1, active: 1 });
    expect(body.catalog.published).toBe(1);
    expect(body.topSellers).toHaveLength(1);
    expect(body.topSellers[0]).toMatchObject({ id: store.storeId, orders: 1 });
  });

  it('puts a waiting seller application in front of the admin, with its age', async () => {
    const { app, mailer } = buildTestApp();
    const admin = await createAdmin(app);
    const applicant = await registerVerifiedSeller(app, mailer);

    await submitApplication(app, applicant.accessToken).expect(201);

    const response = await dashboard(app, admin.accessToken).expect(200);

    expect(response.body.data.dashboard.approvals).toMatchObject({
      pending: 1,
      oldestWaitingDays: 0,
    });
  });

  it('counts the cash a courier collected, and what it still owes the seller', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const admin = await createAdmin(app);
    await withCourier(app, store.seller);

    const buyer = await readyCustomer(app, store);
    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);
    const sellerOrderId = placed.body.data.order.sellers[0].id;

    for (const to of ['confirmed', 'processing']) {
      await transition(app, store.seller.accessToken, sellerOrderId, { to }).expect(200);
    }
    await transition(app, store.seller.accessToken, sellerOrderId, {
      to: 'shipped',
      shippingCompany: 'Aramex',
      trackingNumber: 'ARX-001',
    }).expect(200);
    await transition(app, store.seller.accessToken, sellerOrderId, {
      to: 'delivered',
      collectedAmount: 105_000,
    }).expect(200);

    const response = await dashboard(app, admin.accessToken).expect(200);
    const totals = response.body.data.dashboard.totals;

    expect(totals.collected).toMatchObject({ amount: 105_000, currency: 'EGP' });
    expect(totals.collectedOrders).toBe(1);
    expect(totals.owedToSellers.amount).toBe(105_000);
    expect(totals.disputed.amount).toBe(0);
    expect(
      response.body.data.dashboard.pipeline.find((row) => row.status === 'delivered').count,
    ).toBe(1);
  });

  it('refuses a window it does not offer', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);

    await dashboard(app, admin.accessToken, '?days=3').expect(422);
  });
  it('keeps the sales caption counting the same orders as the money', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const admin = await createAdmin(app);

    const first = await readyCustomer(app, store);
    const placed = await checkout(app, first.accessToken, {
      addressId: first.addressId,
    }).expect(201);
    const second = await readyCustomer(app, store);
    await checkout(app, second.accessToken, { addressId: second.addressId }).expect(201);

    await transition(app, store.seller.accessToken, placed.body.data.order.sellers[0].id, {
      to: 'cancelled',
      reason: 'العميل غيّر رأيه',
    }).expect(200);

    const body = (await dashboard(app, admin.accessToken).expect(200)).body.data.dashboard;

    // Two orders came in, one of them was cancelled: the count under the money
    // has to be the one order the money is made of, or the two do not add up.
    expect(body.totals.orders).toBe(2);
    expect(body.totals.pricedOrders).toBe(1);
    expect(body.totals.value).toMatchObject({ amount: 105_000, currency: 'EGP' });
  });

});
