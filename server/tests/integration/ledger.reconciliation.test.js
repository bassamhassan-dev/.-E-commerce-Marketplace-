import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { LedgerEntry } from '../../src/modules/ledger/ledger-entry.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';

const TODAY = new Date().toISOString().slice(0, 10);
const EMPTY_DAY = '2020-01-01';

/** A delivered, collected order: the moment the ledger starts moving. */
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
    trackingNumber: 'ARX-901',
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

function report(app, accessToken, query) {
  return request(app)
    .get('/api/v1/admin/ledger/reconciliation')
    .query(query)
    .set(authHeader(accessToken));
}

describe('the admin period reconciliation', () => {
  it('reports an empty period as empty and balanced', async () => {
    const { app, mailer } = buildTestApp();
    const { admin } = await deliveredOrder(app, mailer);

    const response = await report(app, admin.accessToken, {
      from: EMPTY_DAY,
      to: EMPTY_DAY,
    }).expect(200);

    const { reconciliation } = response.body.data;
    expect(reconciliation.ledger.entries).toBe(0);
    expect(reconciliation.ledger.byType).toEqual([]);
    expect(reconciliation.ledger.totals.balanced).toBe(true);
    expect(reconciliation.orders.placed).toBe(0);
    expect(reconciliation.orders.collected.orders).toBe(0);
  });

  it('adds the period up from the ledger itself', async () => {
    const { app, mailer } = buildTestApp();
    const { admin, total } = await deliveredOrder(app, mailer);

    const response = await report(app, admin.accessToken, { from: TODAY, to: TODAY }).expect(200);

    const { reconciliation } = response.body.data;
    const types = reconciliation.ledger.byType.map((row) => row.type);

    expect(reconciliation.ledger.entries).toBe(2);
    expect(types).toEqual(['cod_collection', 'commission']);
    expect(reconciliation.ledger.totals.balanced).toBe(true);
    expect(reconciliation.ledger.totals.debits.amount).toBe(
      reconciliation.ledger.totals.credits.amount,
    );

    const inTransit = reconciliation.ledger.accounts.find(
      (row) => row.account === 'cod_in_transit',
    );
    expect(inTransit.debits.amount).toBe(total);
    expect(inTransit.balance.amount).toBe(total);

    expect(reconciliation.orders.placed).toBe(1);
    expect(reconciliation.orders.byStatus).toEqual([{ status: 'delivered', count: 1 }]);
    expect(reconciliation.orders.collected.orders).toBe(1);
    expect(reconciliation.orders.collected.amount.amount).toBe(total);
  });

  it('counts a reversal against the entry it undid', async () => {
    const { app, mailer } = buildTestApp();
    const { admin } = await deliveredOrder(app, mailer);

    const commission = await LedgerEntry.findOne({ type: 'commission' });

    await request(app)
      .post(`/api/v1/admin/ledger/${commission._id}/reverse`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'Wrong rate applied on this order' })
      .expect(201);

    const response = await report(app, admin.accessToken, { from: TODAY, to: TODAY }).expect(200);

    const { reconciliation } = response.body.data;

    expect(reconciliation.ledger.returned.commission.count).toBe(1);
    expect(reconciliation.ledger.returned.commission.amount.amount).toBe(commission.amount);
    expect(reconciliation.ledger.returned.toBuyers.count).toBe(0);
    expect(reconciliation.ledger.totals.balanced).toBe(true);
  });

  it('keeps a seller out of the admin report', async () => {
    const { app, mailer } = buildTestApp();
    const { seller } = await deliveredOrder(app, mailer);

    const response = await report(app, seller.accessToken, { from: TODAY, to: TODAY }).expect(403);

    expect(response.body.error.code).toBe('ROLE_FORBIDDEN');
  });

  it('refuses a period that does not parse, and one that runs backwards', async () => {
    const { app, mailer } = buildTestApp();
    const { admin } = await deliveredOrder(app, mailer);

    const badDate = await report(app, admin.accessToken, {
      from: '2026-13-01',
      to: TODAY,
    }).expect(422);

    expect(badDate.body.error.code).toBe('VALIDATION_ERROR');

    const backwards = await report(app, admin.accessToken, {
      from: TODAY,
      to: EMPTY_DAY,
    }).expect(422);

    expect(backwards.body.error.code).toBe('VALIDATION_ERROR');
  });
});
