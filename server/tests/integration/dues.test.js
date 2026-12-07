import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { LEDGER_ACCOUNT, LEDGER_ENTRY_TYPE } from '../../src/modules/ledger/ledger.accounts.js';
import { LedgerEntry } from '../../src/modules/ledger/ledger-entry.model.js';
import { SellerOrder } from '../../src/modules/order/seller-order.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import {
  checkout,
  customer,
  readyCustomer,
  sellerWithProduct,
  transition,
} from '../helpers/checkout.js';

async function deliveredOrder(app, mailer, options = {}) {
  const store = await sellerWithProduct(app, mailer, {
    price: options.price ?? 100_000,
    stock: 5,
  });
  const buyer = await readyCustomer(app, store);
  const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);
  const sellerOrderId = placed.body.data.order.sellers[0].id;

  await transition(app, store.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);
  await transition(app, store.seller.accessToken, sellerOrderId, { to: 'processing' }).expect(200);
  await transition(app, store.seller.accessToken, sellerOrderId, {
    to: 'shipped',
    shippingCompany: 'Aramex',
    trackingNumber: 'ARX-555',
  }).expect(200);

  const delivered = await transition(app, store.seller.accessToken, sellerOrderId, {
    to: 'delivered',
  }).expect(200);

  return {
    seller: store.seller,
    admin: store.admin,
    buyer,
    sellerOrderId,
    total: delivered.body.data.order.collectedAmount.amount,
  };
}

const sellerDues = (app, token) => request(app).get('/api/v1/seller/dues').set(authHeader(token));
const adminDues = (app, token) => request(app).get('/api/v1/admin/dues').set(authHeader(token));

describe('seller dues', () => {
  it('does not let a commission reversal reduce what the courier still holds', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin, total } = await deliveredOrder(app, mailer);

    const commission = await LedgerEntry.findOne({ type: LEDGER_ENTRY_TYPE.COMMISSION });

    await request(app)
      .post(`/api/v1/admin/ledger/${commission._id}/reverse`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'The rate on this order was wrong' })
      .expect(201);

    const response = await sellerDues(app, seller.accessToken).expect(200);
    const { dues } = response.body.data;

    // A commission correction is not money the buyer got back: the courier still
    // holds the whole collection, so the dues do not move.
    expect(dues.withCourier.amount.amount).toBe(total);
    expect(dues.owedToSeller.amount.amount).toBe(total);
  });

  it('shows what the courier still holds, with the amount and the age together', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId, total } = await deliveredOrder(app, mailer);

    const response = await sellerDues(app, seller.accessToken).expect(200);
    const { dues } = response.body.data;

    expect(dues.withCourier.amount.amount).toBe(total);
    expect(dues.withCourier.orders).toBe(1);
    expect(dues.owedToSeller.amount.amount).toBe(total);
    expect(dues.claimedBySeller.amount.amount).toBe(0);
    expect(dues.oldest.ageDays).toBe(0);
    expect(dues.oldest.amount.amount).toBe(total);

    const fresh = dues.aging.find((bucket) => bucket.bucket === '0-7');
    expect(fresh.amount.amount).toBe(total);
    expect(dues.orders[0].sellerOrderId).toBe(sellerOrderId);
  });

  it('ages the money, and keeps the amount next to the age', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId, total } = await deliveredOrder(app, mailer);

    const old = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
    await SellerOrder.updateOne({ _id: sellerOrderId }, { $set: { collectedAt: old } });

    const { dues } = (await sellerDues(app, seller.accessToken).expect(200)).body.data;

    expect(dues.oldest.ageDays).toBe(20);
    expect(dues.oldest.amount.amount).toBe(total);

    const bucket = dues.aging.find((row) => row.bucket === '15-30');
    expect(bucket.amount.amount).toBe(total);
    expect(bucket.orders).toBe(1);
    expect(dues.aging.find((row) => row.bucket === '0-7').amount.amount).toBe(0);
  });

  it('moves the money out of dues as the seller and the admin settle it', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin, sellerOrderId, total } = await deliveredOrder(app, mailer);

    const remittance = await request(app)
      .post(`/api/v1/seller/orders/${sellerOrderId}/remittance`)
      .set(authHeader(seller.accessToken))
      .send({ reference: 'ARX-TRANSFER-1' })
      .expect(201);

    // Claimed, not yet verified: counted, but no longer owed by the courier.
    let dues = (await sellerDues(app, seller.accessToken).expect(200)).body.data.dues;
    expect(dues.withCourier.amount.amount).toBe(0);
    expect(dues.claimedBySeller.amount.amount).toBe(total);
    expect(dues.owedToSeller.amount.amount).toBe(0);
    expect(dues.oldest).toBeNull();

    await request(app)
      .post(`/api/v1/admin/remittances/${remittance.body.data.remittance.id}/reconcile`)
      .set(authHeader(admin.accessToken))
      .send({})
      .expect(200);

    dues = (await sellerDues(app, seller.accessToken).expect(200)).body.data.dues;
    expect(dues.claimedBySeller.amount.amount).toBe(0);
    expect(dues.owedToSeller.amount.amount).toBe(0);
  });

  it('takes a refund out of what the courier owes', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId, total } = await deliveredOrder(app, mailer);

    // The refund path itself lives on its own branch; here the mirror entry is
    // written directly, which is exactly what that path posts.
    const collection = await LedgerEntry.findOne({ type: LEDGER_ENTRY_TYPE.COD_COLLECTION });
    await LedgerEntry.create({
      type: LEDGER_ENTRY_TYPE.REVERSAL,
      seller: collection.seller,
      store: collection.store,
      order: collection.order,
      sellerOrder: sellerOrderId,
      reversalOf: collection._id,
      amount: 40_000,
      memo: 'Refund recorded in this test',
      lines: [
        { account: LEDGER_ACCOUNT.SELLER_PAYABLE, debit: 40_000 },
        { account: LEDGER_ACCOUNT.COD_IN_TRANSIT, credit: 40_000 },
      ],
      actorRole: 'admin',
    });

    const dues = (await sellerDues(app, seller.accessToken).expect(200)).body.data.dues;

    expect(dues.withCourier.amount.amount).toBe(total - 40_000);
  });

  it('keeps one seller out of another seller dues', async () => {
    const { app, mailer } = buildTestApp();
    const { seller } = await deliveredOrder(app, mailer);
    const other = await deliveredOrder(app, mailer, { price: 40_000 });

    const first = (await sellerDues(app, seller.accessToken).expect(200)).body.data.dues;
    const second = (await sellerDues(app, other.seller.accessToken).expect(200)).body.data.dues;

    expect(first.withCourier.orders).toBe(1);
    expect(second.withCourier.orders).toBe(1);
    expect(first.orders[0].sellerOrderId).not.toBe(second.orders[0].sellerOrderId);
  });

  it('keeps a customer out of both dues views', async () => {
    const { app } = buildTestApp();
    const buyer = await customer(app);

    await sellerDues(app, buyer.accessToken).expect(403);
    await adminDues(app, buyer.accessToken).expect(403);
  });

  it('rolls every seller up for the admin, largest first', async () => {
    const { app, mailer } = buildTestApp();
    const small = await deliveredOrder(app, mailer, { price: 40_000 });
    const big = await deliveredOrder(app, mailer, { price: 300_000 });

    const old = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
    await SellerOrder.updateOne({ _id: big.sellerOrderId }, { $set: { collectedAt: old } });

    const { dues } = (await adminDues(app, small.admin.accessToken).expect(200)).body.data;

    expect(dues.sellers).toHaveLength(2);
    expect(dues.sellers[0].owedToSeller.amount.amount).toBe(big.total);
    expect(dues.sellers[0].oldestAgeDays).toBe(40);
    expect(dues.sellers[1].owedToSeller.amount.amount).toBe(small.total);

    expect(dues.totals.owedToSeller.amount.amount).toBe(big.total + small.total);
    const oldestBucket = dues.totals.aging.find((row) => row.bucket === '31+');
    expect(oldestBucket.amount.amount).toBe(big.total);
  });
});
