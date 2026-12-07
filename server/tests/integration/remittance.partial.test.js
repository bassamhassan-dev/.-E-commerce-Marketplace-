import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { LedgerEntry } from '../../src/modules/ledger/ledger-entry.model.js';
import { SellerOrder } from '../../src/modules/order/seller-order.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';

/** A delivered, collected order: the only kind a remittance can be recorded on. */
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
    trackingNumber: 'ARX-321',
  }).expect(200);

  const delivered = await transition(app, store.seller.accessToken, sellerOrderId, {
    to: 'delivered',
  }).expect(200);

  return {
    seller: store.seller,
    admin: store.admin,
    sellerOrderId,
    total: delivered.body.data.order.collectedAmount.amount,
  };
}

function recordRemittance(app, accessToken, sellerOrderId, body) {
  return request(app)
    .post(`/api/v1/seller/orders/${sellerOrderId}/remittance`)
    .set(authHeader(accessToken))
    .send(body);
}

/** Signed balance of one account across entries, on the account's normal side. */
function accountBalance(entries, account, normalSide) {
  return entries.reduce((total, entry) => {
    for (const line of entry.lines) {
      if (line.account !== account) continue;
      const signed = line.debit - line.credit;
      total += normalSide === 'debit' ? signed : -signed;
    }

    return total;
  }, 0);
}

describe('a short remittance', () => {
  it('records what actually arrived and leaves the rest outstanding on the order', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId, total } = await deliveredOrder(app, mailer);
    const paid = Math.floor(total / 2);

    const response = await recordRemittance(app, seller.accessToken, sellerOrderId, {
      amount: paid,
      reference: 'COURIER-SHORT-1',
    }).expect(201);

    const { remittance } = response.body.data;
    expect(remittance.amount.amount).toBe(paid);
    expect(remittance.collectedAmount.amount).toBe(total);
    expect(remittance.shortfall.amount).toBe(total - paid);

    // The order is not settled: the courier still holds the rest.
    const order = await SellerOrder.findById(sellerOrderId);
    expect(order.paymentStatus).toBe('collected');

    const entries = await LedgerEntry.find({}).sort({ createdAt: 1 });
    expect(entries.map((entry) => entry.type)).toEqual([
      'cod_collection',
      'commission',
      'cod_remittance',
    ]);
    expect(entries[2].amount).toBe(paid);
    expect(accountBalance(entries, 'seller_payable', 'credit')).toBe(total - paid);
  });

  it('lets the rest be recorded later and settles the order when the courier is square', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId, total } = await deliveredOrder(app, mailer);
    const paid = Math.floor(total / 2);

    await recordRemittance(app, seller.accessToken, sellerOrderId, {
      amount: paid,
      reference: 'COURIER-SHORT-1',
    }).expect(201);

    const second = await recordRemittance(app, seller.accessToken, sellerOrderId, {
      amount: total - paid,
      reference: 'COURIER-SHORT-2',
    }).expect(201);

    expect(second.body.data.remittance.shortfall.amount).toBe(0);
    expect((await SellerOrder.findById(sellerOrderId)).paymentStatus).toBe('remitted');

    const entries = await LedgerEntry.find({ type: 'cod_remittance' });
    expect(entries).toHaveLength(2);
    expect(entries.reduce((sum, entry) => sum + entry.amount, 0)).toBe(total);

    const all = await LedgerEntry.find({});
    expect(accountBalance(all, 'seller_payable', 'credit')).toBe(0);
  });

  it('refuses a transfer bigger than what the courier still holds', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId, total } = await deliveredOrder(app, mailer);
    const paid = Math.floor(total / 2);

    const tooMuch = await recordRemittance(app, seller.accessToken, sellerOrderId, {
      amount: total + 1,
      reference: 'COURIER-OVER',
    }).expect(422);

    expect(tooMuch.body.error.code).toBe('REMITTANCE_AMOUNT_INVALID');
    expect(await LedgerEntry.countDocuments({ type: 'cod_remittance' })).toBe(0);

    await recordRemittance(app, seller.accessToken, sellerOrderId, {
      amount: paid,
      reference: 'COURIER-SHORT-1',
    }).expect(201);

    // After a partial payment the ceiling is the remainder, not the collection.
    const overTheRest = await recordRemittance(app, seller.accessToken, sellerOrderId, {
      amount: total - paid + 1,
      reference: 'COURIER-OVER-2',
    }).expect(422);

    expect(overTheRest.body.error.code).toBe('REMITTANCE_AMOUNT_INVALID');
    expect(await LedgerEntry.countDocuments({ type: 'cod_remittance' })).toBe(1);
  });

  it('refuses another transfer once the order is settled', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId } = await deliveredOrder(app, mailer);

    await recordRemittance(app, seller.accessToken, sellerOrderId, {
      reference: 'COURIER-FULL',
    }).expect(201);

    const again = await recordRemittance(app, seller.accessToken, sellerOrderId, {
      amount: 1_000,
      reference: 'COURIER-FULL-2',
    }).expect(409);

    expect(again.body.error.code).toBe('PAYMENT_NOT_COLLECTED');
    expect(await LedgerEntry.countDocuments({ type: 'cod_remittance' })).toBe(1);
    expect((await SellerOrder.findById(sellerOrderId)).paymentStatus).toBe('remitted');
  });
});
