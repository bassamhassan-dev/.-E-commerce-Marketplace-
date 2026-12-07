import request from 'supertest';
import { describe, expect, it } from 'vitest';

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

function openReturn(app, accessToken, body) {
  return request(app).post('/api/v1/returns').set(authHeader(accessToken)).send(body);
}

function sellerDecision(app, accessToken, returnId, body) {
  return request(app)
    .post(`/api/v1/seller/returns/${returnId}/decision`)
    .set(authHeader(accessToken))
    .send(body);
}

function recordRefund(app, accessToken, returnId, body) {
  return request(app)
    .post(`/api/v1/seller/returns/${returnId}/refund`)
    .set(authHeader(accessToken))
    .send(body);
}

function verifyRefund(app, accessToken, returnId, body) {
  return request(app)
    .post(`/api/v1/admin/returns/${returnId}/refund/verify`)
    .set(authHeader(accessToken))
    .send(body);
}

function escalate(app, accessToken, returnId, body = {}) {
  return request(app)
    .post(`/api/v1/returns/${returnId}/escalate`)
    .set(authHeader(accessToken))
    .send(body);
}

/** A delivered, collected order: the only kind a return can be opened on. */
async function deliveredOrder(app, mailer) {
  const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
  const buyer = await readyCustomer(app, store);
  const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);
  const sellerOrderId = placed.body.data.order.sellers[0].id;

  await transition(app, store.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);
  await transition(app, store.seller.accessToken, sellerOrderId, { to: 'processing' }).expect(200);
  await transition(app, store.seller.accessToken, sellerOrderId, {
    to: 'shipped',
    shippingCompany: 'Aramex',
    trackingNumber: 'ARX-777',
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

describe('returns and refunds', () => {
  it('gives the money back through a mirror entry, only after an admin sees the proof', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin, buyer, sellerOrderId, total } = await deliveredOrder(app, mailer);

    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'defective',
      note: 'The charger does not work',
    }).expect(201);

    const returnId = opened.body.data.return.id;
    expect(opened.body.data.return.status).toBe('requested');
    expect(opened.body.data.return.reverseShippingPaidBy).toBe('seller');

    await sellerDecision(app, seller.accessToken, returnId, { decision: 'approve' }).expect(200);

    // The seller says they paid the buyer back. No entry yet: the proof has not
    // been seen by an admin, and that is the rule from the brief (OPEN-04).
    const recorded = await recordRefund(app, seller.accessToken, returnId, {
      amount: total,
      method: 'wallet',
      reference: 'WALLET-9931',
      proofNote: 'Sent to the wallet number on the order',
    }).expect(200);

    expect(recorded.body.data.return.status).toBe('refund_recorded');
    expect(await LedgerEntry.countDocuments()).toBe(2);

    const verified = await verifyRefund(app, admin.accessToken, returnId, {
      approved: true,
      note: 'Transfer screenshot matches',
    }).expect(200);

    expect(verified.body.data.return.status).toBe('refunded');
    expect(verified.body.data.return.refund.ledgerEntryId).toBeTruthy();

    const entries = await LedgerEntry.find({}).sort({ createdAt: 1 });
    expect(entries.map((entry) => entry.type)).toEqual([
      'cod_collection',
      'commission',
      'reversal',
    ]);

    const reversal = entries[2];
    expect(reversal.reversalOf).toEqual(entries[0]._id);
    expect(reversal.amount).toBe(total);
    expect(reversal.lines.map((line) => [line.account, line.debit, line.credit])).toEqual([
      ['seller_payable', total, 0],
      ['cod_in_transit', 0, total],
    ]);

    const summary = await request(app)
      .get('/api/v1/admin/ledger/summary')
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(summary.body.data.ledger.balanced).toBe(true);
  });

  it('refuses a refund bigger than the money collected', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, buyer, sellerOrderId, total } = await deliveredOrder(app, mailer);

    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'changed_mind',
    }).expect(201);

    await sellerDecision(app, seller.accessToken, opened.body.data.return.id, {
      decision: 'approve',
    }).expect(200);

    const response = await recordRefund(app, seller.accessToken, opened.body.data.return.id, {
      amount: total + 1,
      method: 'cash',
    }).expect(409);

    expect(response.body.error.code).toBe('REFUND_EXCEEDS_COLLECTED');
    expect(await LedgerEntry.countDocuments()).toBe(2);
  });

  it('refuses a second refund on the same return', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, buyer, sellerOrderId, total } = await deliveredOrder(app, mailer);

    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'changed_mind',
    }).expect(201);

    const returnId = opened.body.data.return.id;
    await sellerDecision(app, seller.accessToken, returnId, { decision: 'approve' }).expect(200);
    await recordRefund(app, seller.accessToken, returnId, { amount: total, method: 'cash' }).expect(
      200,
    );

    const again = await recordRefund(app, seller.accessToken, returnId, {
      amount: 1_000,
      method: 'cash',
    }).expect(409);

    expect(again.body.error.code).toBe('INVALID_STATE_TRANSITION');
    expect(await LedgerEntry.countDocuments()).toBe(2);
  });

  it('refuses a second return request on the same order', async () => {
    const { app, mailer } = buildTestApp();
    const { buyer, sellerOrderId } = await deliveredOrder(app, mailer);

    await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'changed_mind',
    }).expect(201);

    const second = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'defective',
    }).expect(409);

    expect(second.body.error.code).toBe('RETURN_ALREADY_EXISTS');
  });

  it('refuses to post a refund when the collection was never there', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin, buyer, sellerOrderId, total } = await deliveredOrder(app, mailer);

    // Simulate a database where the collection entries went missing: the
    // refund must still not invent money back.
    await LedgerEntry.collection.deleteMany({});

    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'defective',
    }).expect(201);

    const returnId = opened.body.data.return.id;
    await sellerDecision(app, seller.accessToken, returnId, { decision: 'approve' }).expect(200);
    await recordRefund(app, seller.accessToken, returnId, { amount: total, method: 'cash' }).expect(
      200,
    );

    const response = await verifyRefund(app, admin.accessToken, returnId, {
      approved: true,
    }).expect(409);

    expect(response.body.error.code).toBe('LEDGER_ENTRY_NOT_REVERSIBLE');
    expect(await LedgerEntry.countDocuments()).toBe(0);
  });

  it('keeps a return closed until the parcel was delivered', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const buyer = await readyCustomer(app, store);
    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);

    const sellerOrderId = placed.body.data.order.sellers[0].id;

    await transition(app, store.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);
    await transition(app, store.seller.accessToken, sellerOrderId, { to: 'processing' }).expect(
      200,
    );
    await transition(app, store.seller.accessToken, sellerOrderId, {
      to: 'shipped',
      shippingCompany: 'Aramex',
      trackingNumber: 'ARX-778',
    }).expect(200);

    const response = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'changed_mind',
    }).expect(409);

    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('closes the door after the fourteen days', async () => {
    const { app, mailer } = buildTestApp();
    const { buyer, sellerOrderId } = await deliveredOrder(app, mailer);

    const long_ago = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
    await SellerOrder.updateOne({ _id: sellerOrderId }, { $set: { deliveredAt: long_ago } });

    const response = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'changed_mind',
    }).expect(409);

    expect(response.body.error.code).toBe('RETURN_WINDOW_CLOSED');
  });

  it('keeps one seller out of another seller return', async () => {
    const { app, mailer } = buildTestApp();
    const { buyer, sellerOrderId } = await deliveredOrder(app, mailer);
    const stranger = await sellerWithProduct(app, mailer);

    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'defective',
    }).expect(201);

    const returnId = opened.body.data.return.id;

    await request(app)
      .get(`/api/v1/seller/returns/${returnId}`)
      .set(authHeader(stranger.seller.accessToken))
      .expect(404);

    await sellerDecision(app, stranger.seller.accessToken, returnId, {
      decision: 'approve',
    }).expect(404);

    await recordRefund(app, stranger.seller.accessToken, returnId, {
      amount: 1_000,
      method: 'cash',
    }).expect(404);
  });

  it('keeps one customer out of another customer return', async () => {
    const { app, mailer } = buildTestApp();
    const { buyer, sellerOrderId } = await deliveredOrder(app, mailer);
    const other = await customer(app);

    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'defective',
    }).expect(201);

    await request(app)
      .get(`/api/v1/returns/${opened.body.data.return.id}`)
      .set(authHeader(other.accessToken))
      .expect(404);

    await openReturn(app, other.accessToken, { sellerOrderId, reason: 'defective' }).expect(404);
  });

  it('lets the buyer appeal a refusal to the admin, and the admin decides', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin, buyer, sellerOrderId, total } = await deliveredOrder(app, mailer);

    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'not_as_described',
    }).expect(201);

    const returnId = opened.body.data.return.id;

    await sellerDecision(app, seller.accessToken, returnId, {
      decision: 'reject',
      note: 'The photos do not show a fault',
    }).expect(200);

    const escalated = await escalate(app, buyer.accessToken, returnId, {
      note: 'The colour is not what the listing shows',
    }).expect(200);

    expect(escalated.body.data.return.status).toBe('escalated');

    // The seller cannot decide an escalated return: it is out of their hands.
    const sellerAgain = await sellerDecision(app, seller.accessToken, returnId, {
      decision: 'approve',
    }).expect(409);

    expect(sellerAgain.body.error.code).toBe('INVALID_STATE_TRANSITION');

    const decided = await request(app)
      .post(`/api/v1/admin/returns/${returnId}/decision`)
      .set(authHeader(admin.accessToken))
      .send({ decision: 'approve', note: 'The listing photos are wrong' })
      .expect(200);

    expect(decided.body.data.return.status).toBe('approved');
    expect(decided.body.data.return.history.map((entry) => entry.status)).toEqual([
      'requested',
      'rejected',
      'escalated',
      'approved',
    ]);

    await recordRefund(app, seller.accessToken, returnId, { amount: total, method: 'cash' }).expect(
      200,
    );
    await verifyRefund(app, admin.accessToken, returnId, { approved: true }).expect(200);

    expect(await LedgerEntry.countDocuments({ type: 'reversal' })).toBe(1);
  });

  it('sends a refund the admin cannot verify back to the seller', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin, buyer, sellerOrderId, total } = await deliveredOrder(app, mailer);

    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'defective',
    }).expect(201);

    const returnId = opened.body.data.return.id;
    await sellerDecision(app, seller.accessToken, returnId, { decision: 'approve' }).expect(200);
    await recordRefund(app, seller.accessToken, returnId, {
      amount: total,
      method: 'cash',
      proofNote: 'Handed over',
    }).expect(200);

    const rejected = await verifyRefund(app, admin.accessToken, returnId, {
      approved: false,
      note: 'No proof attached',
    }).expect(200);

    expect(rejected.body.data.return.status).toBe('approved');
    expect(rejected.body.data.return.refund.verifiedAt).toBeTruthy();
    expect(await LedgerEntry.countDocuments({ type: 'reversal' })).toBe(0);
  });
});
