import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { LedgerEntry } from '../../src/modules/ledger/ledger-entry.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';

const TOTAL = 105_000;
const COMMISSION = 5000;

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

describe('commission', () => {
  it('freezes the rate and the amount on the seller order at checkout', async () => {
    const { app, seller } = await setup();
    const { order } = await placeOrder(app, seller);

    const [sellerOrder] = order.sellers;
    expect(sellerOrder.commissionBase).toEqual({ amount: 100_000, currency: 'EGP' });
    expect(sellerOrder.commissionRateBps).toBe(500);
    expect(sellerOrder.commissionAmount).toEqual({ amount: COMMISSION, currency: 'EGP' });
  });

  it('uses the rate an admin sets, and never rewrites an order already placed', async () => {
    const { app, seller } = await setup();
    const first = await placeOrder(app, seller);

    const rate = await request(app)
      .post('/api/v1/admin/commission-rates')
      .set(authHeader(seller.admin.accessToken))
      .send({ sellerId: seller.seller.id, rateBps: 800, note: 'Negotiated for this seller' })
      .expect(201);

    expect(rate.body.data.rate.rateBps).toBe(800);
    expect(rate.body.data.rate.percent).toBe(8);

    const second = await placeOrder(app, seller);

    expect(second.order.sellers[0].commissionRateBps).toBe(800);
    expect(second.order.sellers[0].commissionAmount.amount).toBe(8000);
    expect(first.order.sellers[0].commissionRateBps).toBe(500);
  });

  it('refuses two rates for the same seller starting on the same day', async () => {
    const { app, seller } = await setup();
    const body = { sellerId: seller.seller.id, rateBps: 700, effectiveFrom: '2026-01-01' };

    await request(app)
      .post('/api/v1/admin/commission-rates')
      .set(authHeader(seller.admin.accessToken))
      .send(body)
      .expect(201);

    const duplicate = await request(app)
      .post('/api/v1/admin/commission-rates')
      .set(authHeader(seller.admin.accessToken))
      .send(body)
      .expect(409);

    expect(duplicate.body.error.code).toBe('COMMISSION_RATE_TAKEN');
  });
});

describe('the ledger', () => {
  it('posts the collection and the commission when the order is delivered', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);

    expect(await LedgerEntry.countDocuments()).toBe(0);

    await deliver(app, seller, sellerOrderId);

    const entries = await LedgerEntry.find({}).sort({ createdAt: 1 });
    expect(entries.map((entry) => entry.type)).toEqual(['cod_collection', 'commission']);
    expect(entries[0].amount).toBe(TOTAL);
    expect(entries[1].amount).toBe(COMMISSION);

    const summary = await request(app)
      .get('/api/v1/admin/ledger/summary')
      .set(authHeader(seller.admin.accessToken))
      .expect(200);

    expect(summary.body.data.ledger.balanced).toBe(true);
    expect(summary.body.data.ledger.totalDebits).toBe(TOTAL + COMMISSION);
    expect(summary.body.data.ledger.totalCredits).toBe(TOTAL + COMMISSION);
  });

  it('tells the seller what they owe, from the entries themselves', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    const statement = await request(app)
      .get('/api/v1/seller/ledger')
      .set(authHeader(seller.seller.accessToken))
      .expect(200);

    expect(statement.body.data.receivable).toEqual({ amount: COMMISSION, currency: 'EGP' });
    expect(statement.body.data.rate).toEqual({ rateBps: 500, percent: 5, source: 'default' });
    expect(statement.body.data.entries).toHaveLength(2);
  });

  it('records a remittance, and lets the admin reconcile it', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    const remittance = await request(app)
      .post(`/api/v1/seller/orders/${sellerOrderId}/remittance`)
      .set(authHeader(seller.seller.accessToken))
      .send({ reference: 'ARX-TRANSFER-99' })
      .expect(201);

    expect(remittance.body.data.remittance.status).toBe('recorded');
    expect(remittance.body.data.remittance.amount).toEqual({ amount: TOTAL, currency: 'EGP' });

    const order = await request(app)
      .get(`/api/v1/seller/orders/${sellerOrderId}`)
      .set(authHeader(seller.seller.accessToken))
      .expect(200);
    expect(order.body.data.order.paymentStatus).toBe('remitted');

    const reconciled = await request(app)
      .post(`/api/v1/admin/remittances/${remittance.body.data.remittance.id}/reconcile`)
      .set(authHeader(seller.admin.accessToken))
      .send({ note: 'Matches the courier statement' })
      .expect(200);

    expect(reconciled.body.data.remittance.status).toBe('reconciled');

    const after = await request(app)
      .get(`/api/v1/seller/orders/${sellerOrderId}`)
      .set(authHeader(seller.seller.accessToken))
      .expect(200);
    expect(after.body.data.order.paymentStatus).toBe('reconciled');

    const remittanceEntry = await LedgerEntry.findOne({ type: 'cod_remittance' });
    expect(remittanceEntry.amount).toBe(TOTAL);

    const summary = await request(app)
      .get('/api/v1/admin/ledger/summary')
      .set(authHeader(seller.admin.accessToken))
      .expect(200);
    expect(summary.body.data.ledger.balanced).toBe(true);
  });

  it('refuses a remittance before the courier collected anything', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);

    const response = await request(app)
      .post(`/api/v1/seller/orders/${sellerOrderId}/remittance`)
      .set(authHeader(seller.seller.accessToken))
      .send({ reference: 'ARX-1' })
      .expect(409);

    expect(response.body.error.code).toBe('PAYMENT_NOT_COLLECTED');
  });

  it('refuses a remittance bigger than what the courier collected', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    // A short transfer is a real remittance now; more than was collected is not.
    const response = await request(app)
      .post(`/api/v1/seller/orders/${sellerOrderId}/remittance`)
      .set(authHeader(seller.seller.accessToken))
      .send({ reference: 'ARX-1', amount: TOTAL + 1 })
      .expect(422);

    expect(response.body.error.code).toBe('REMITTANCE_AMOUNT_INVALID');
    expect(await LedgerEntry.countDocuments({ type: 'cod_remittance' })).toBe(0);
  });

  it('lets an admin record the commission payment and refuses to overpay', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    const paid = await request(app)
      .post('/api/v1/admin/commission-payments')
      .set(authHeader(seller.admin.accessToken))
      .send({ sellerId: seller.seller.id, amount: 3000, reference: 'BANK-1' })
      .expect(201);

    expect(paid.body.data.payment.amount).toEqual({ amount: 3000, currency: 'EGP' });

    const statement = await request(app)
      .get('/api/v1/seller/ledger')
      .set(authHeader(seller.seller.accessToken))
      .expect(200);
    expect(statement.body.data.receivable.amount).toBe(2000);

    const overpay = await request(app)
      .post('/api/v1/admin/commission-payments')
      .set(authHeader(seller.admin.accessToken))
      .send({ sellerId: seller.seller.id, amount: 5000, reference: 'BANK-2' })
      .expect(409);

    expect(overpay.body.error.code).toBe('COMMISSION_ALREADY_PAID');
  });

  it('corrects an entry with a mirror entry, never by editing it', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    const commission = await LedgerEntry.findOne({ type: 'commission' });

    const reversal = await request(app)
      .post(`/api/v1/admin/ledger/${commission._id}/reverse`)
      .set(authHeader(seller.admin.accessToken))
      .send({ reason: 'Wrong rate applied to this seller' })
      .expect(201);

    expect(reversal.body.data.entry.reversalOf).toBe(String(commission._id));
    expect(reversal.body.data.entry.amount).toEqual({ amount: COMMISSION, currency: 'EGP' });
    expect(reversal.body.data.entry.lines.map((line) => line.account)).toEqual([
      'commission_receivable',
      'commission_revenue',
    ]);
    expect(reversal.body.data.entry.lines[0].credit.amount).toBe(COMMISSION);
    expect(reversal.body.data.entry.lines[0].debit.amount).toBe(0);
    expect(reversal.body.data.entry.lines[1].debit.amount).toBe(COMMISSION);

    const statement = await request(app)
      .get('/api/v1/seller/ledger')
      .set(authHeader(seller.seller.accessToken))
      .expect(200);
    expect(statement.body.data.receivable.amount).toBe(0);

    const again = await request(app)
      .post(`/api/v1/admin/ledger/${commission._id}/reverse`)
      .set(authHeader(seller.admin.accessToken))
      .send({ reason: 'Trying twice' })
      .expect(409);

    expect(again.body.error.code).toBe('LEDGER_ENTRY_NOT_REVERSIBLE');
  });

  it('refuses to update or delete an entry', async () => {
    const { app, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    await expect(LedgerEntry.updateOne({}, { $set: { amount: 1 } })).rejects.toThrow(/append-only/);
    await expect(LedgerEntry.deleteMany({})).rejects.toThrow(/append-only/);
  });

  it('keeps the money desk to the admin and the orders to their seller', async () => {
    const { app, mailer, seller } = await setup();
    const { sellerOrderId } = await placeOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    await request(app)
      .get('/api/v1/admin/ledger')
      .set(authHeader(seller.seller.accessToken))
      .expect(403);

    const other = await sellerWithProduct(app, mailer, { price: 10_000, stock: 2 });

    const response = await request(app)
      .post(`/api/v1/seller/orders/${sellerOrderId}/remittance`)
      .set(authHeader(other.seller.accessToken))
      .send({ reference: 'NOPE-1' })
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
