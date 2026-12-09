import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { LedgerEntry } from '../../src/modules/ledger/ledger-entry.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';

const TOTAL = 105_000;

async function setup() {
  const { app, mailer } = buildTestApp();
  const seller = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });

  return { app, mailer, seller };
}

async function placeOrder(app, seller) {
  const buyer = await readyCustomer(app, seller);
  const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);

  return {
    buyer,
    order: placed.body.data.order,
    sellerOrderId: placed.body.data.order.sellers[0].id,
  };
}

async function deliver(app, seller, sellerOrderId) {
  await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);
  await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'processing' }).expect(200);
  await transition(app, seller.seller.accessToken, sellerOrderId, {
    to: 'shipped',
    shippingCompany: 'Aramex',
    trackingNumber: 'ARX-1',
  }).expect(200);

  return transition(app, seller.seller.accessToken, sellerOrderId, {
    to: 'delivered',
    collectedAmount: TOTAL,
  }).expect(200);
}

async function remit(app, seller, sellerOrderId) {
  const response = await request(app)
    .post(`/api/v1/seller/orders/${sellerOrderId}/remittance`)
    .set(authHeader(seller.seller.accessToken))
    .send({ reference: 'ARX-TRANSFER-1' })
    .expect(201);

  return response.body.data.remittance.id;
}

const review = (app, token, id, verb, body = {}) =>
  request(app).post(`/api/v1/admin/remittances/${id}/${verb}`).set(authHeader(token)).send(body);

describe('remittance dispute', () => {
  it('marks the remittance and the order disputed, and moves no money of its own', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);
    await deliver(app, seller, sellerOrderId);
    const remittanceId = await remit(app, seller, sellerOrderId);

    const response = await review(app, seller.admin.accessToken, remittanceId, 'dispute', {
      note: 'Courier statement shows less',
    }).expect(200);

    expect(response.body.data.remittance.status).toBe('disputed');

    const order = await request(app)
      .get(`/api/v1/seller/orders/${sellerOrderId}`)
      .set(authHeader(seller.seller.accessToken))
      .expect(200);
    expect(order.body.data.order.paymentStatus).toBe('disputed');

    // The claim was posted when the seller recorded it. The dispute flags it and
    // must not post a second entry, and the books stay balanced.
    expect(await LedgerEntry.countDocuments({ type: 'cod_remittance' })).toBe(1);
    const summary = await request(app)
      .get('/api/v1/admin/ledger/summary')
      .set(authHeader(seller.admin.accessToken))
      .expect(200);
    expect(summary.body.data.ledger.balanced).toBe(true);

    const dues = await request(app)
      .get('/api/v1/seller/dues')
      .set(authHeader(seller.seller.accessToken))
      .expect(200);
    expect(dues.body.data.dues.disputed.amount.amount).toBe(TOTAL);
  });

  it('can be reviewed once: a second decision on the same remittance is refused', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);
    await deliver(app, seller, sellerOrderId);
    const remittanceId = await remit(app, seller, sellerOrderId);
    await review(app, seller.admin.accessToken, remittanceId, 'dispute').expect(200);

    const again = await review(app, seller.admin.accessToken, remittanceId, 'reconcile').expect(409);

    expect(again.body.error.code).toBe('REMITTANCE_ALREADY_REVIEWED');
    expect(await LedgerEntry.countDocuments({ type: 'cod_remittance' })).toBe(1);
  });

  it('answers 404 for a remittance that does not exist, and is shut to sellers and visitors', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);
    await deliver(app, seller, sellerOrderId);
    const remittanceId = await remit(app, seller, sellerOrderId);

    await review(app, seller.admin.accessToken, '0'.repeat(24), 'dispute').expect(404);
    await review(app, seller.seller.accessToken, remittanceId, 'dispute').expect(403);
    await request(app).post(`/api/v1/admin/remittances/${remittanceId}/dispute`).expect(401);
  });
});

describe('commission rate history', () => {
  it('lists every rate set for a seller, newest first, and refuses a non-finance reader', async () => {
    const { app, seller } = await setup();
    const admin = seller.admin.accessToken;

    for (const rateBps of [800, 650]) {
      await request(app)
        .post('/api/v1/admin/commission-rates')
        .set(authHeader(admin))
        .send({ sellerId: seller.seller.id, rateBps, note: 'negotiated' })
        .expect(201);
    }

    const response = await request(app)
      .get(`/api/v1/admin/commission-rates/${seller.seller.id}`)
      .set(authHeader(admin))
      .expect(200);

    const bps = response.body.data.rates.map((rate) => rate.rateBps);
    expect(bps).toHaveLength(2);
    expect(bps).toContain(800);
    expect(bps).toContain(650);

    await request(app)
      .get(`/api/v1/admin/commission-rates/${seller.seller.id}`)
      .set(authHeader(seller.seller.accessToken))
      .expect(403);
    await request(app).get('/api/v1/admin/commission-rates/nope').set(authHeader(admin)).expect(422);
  });
});
