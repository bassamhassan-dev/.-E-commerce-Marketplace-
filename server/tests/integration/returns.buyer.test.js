import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { ReturnRequest } from '../../src/modules/return/return.model.js';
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

function escalate(app, accessToken, returnId, body = {}) {
  return request(app)
    .post(`/api/v1/returns/${returnId}/escalate`)
    .set(authHeader(accessToken))
    .send(body);
}

/** A delivered, collected order: the only kind a return can be opened on. */
async function deliveredOrder(app, mailer, { price = 100_000, beforeCheckout } = {}) {
  const store = await sellerWithProduct(app, mailer, { price, stock: 5 });

  if (beforeCheckout) await beforeCheckout(store);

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


const returnsList = (app, token, query = '') =>
  request(app).get(`/api/v1/returns${query}`).set(authHeader(token));
const returnById = (app, token, id) =>
  request(app).get(`/api/v1/returns/${id}`).set(authHeader(token));

describe('the buyer side of a return', () => {
  it('needs a signed-in buyer on every route', async () => {
    const { app } = buildTestApp();
    const id = '0'.repeat(24);

    await request(app).get('/api/v1/returns').expect(401);
    await request(app).get(`/api/v1/returns/${id}`).expect(401);
    await request(app).post('/api/v1/returns').send({}).expect(401);
    await request(app).post(`/api/v1/returns/${id}/escalate`).send({}).expect(401);
  });

  it('refuses a request with an unknown reason, a malformed order id, or an over-long note', async () => {
    const { app, mailer } = buildTestApp();
    const { buyer, sellerOrderId } = await deliveredOrder(app, mailer);

    await openReturn(app, buyer.accessToken, { sellerOrderId, reason: 'felt_like_it' }).expect(422);
    await openReturn(app, buyer.accessToken, { sellerOrderId: 'x', reason: 'defective' }).expect(422);
    await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'defective',
      note: 'a'.repeat(501),
    }).expect(422);
    expect(await ReturnRequest.countDocuments()).toBe(0);
  });

  it('lists only the buyer\'s own returns, filters by state and carries the paging meta', async () => {
    const { app, mailer } = buildTestApp();
    const { buyer, sellerOrderId } = await deliveredOrder(app, mailer);
    const stranger = await customer(app);

    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'defective',
      note: 'Cracked screen',
    }).expect(201);
    expect(opened.body.data.return.status).toBe('requested');

    const mine = await returnsList(app, buyer.accessToken).expect(200);
    expect(mine.body.data.returns.map((r) => r.id)).toEqual([opened.body.data.return.id]);
    expect(mine.body.meta).toMatchObject({ page: 1, total: 1, pages: 1 });

    const none = await returnsList(app, buyer.accessToken, '?status=refunded').expect(200);
    expect(none.body.data.returns).toHaveLength(0);
    expect(none.body.meta.total).toBe(0);

    const theirs = await returnsList(app, stranger.accessToken).expect(200);
    expect(theirs.body.data.returns).toHaveLength(0);

    await returnsList(app, buyer.accessToken, '?status=bogus').expect(422);
    await returnsList(app, buyer.accessToken, '?limit=0').expect(422);
  });

  it('reads one return with its history, and answers 404 for an unknown one', async () => {
    const { app, mailer } = buildTestApp();
    const { buyer, sellerOrderId } = await deliveredOrder(app, mailer);
    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'not_as_described',
    }).expect(201);

    const read = await returnById(app, buyer.accessToken, opened.body.data.return.id).expect(200);

    expect(read.body.data.return.history.map((entry) => entry.status)).toEqual(['requested']);

    await returnById(app, buyer.accessToken, '0'.repeat(24)).expect(404);
    await returnById(app, buyer.accessToken, 'nope').expect(422);
  });

  it('will not escalate a return the seller has not refused', async () => {
    const { app, mailer } = buildTestApp();
    const { buyer, sellerOrderId } = await deliveredOrder(app, mailer);
    const opened = await openReturn(app, buyer.accessToken, {
      sellerOrderId,
      reason: 'defective',
    }).expect(201);

    const response = await escalate(app, buyer.accessToken, opened.body.data.return.id).expect(409);

    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');
    expect((await ReturnRequest.findById(opened.body.data.return.id)).status).toBe('requested');
  });

  it('will not open a return on a stranger\'s parcel, and says the same as for a missing one', async () => {
    const { app, mailer } = buildTestApp();
    const { sellerOrderId } = await deliveredOrder(app, mailer);
    const stranger = await customer(app);

    const theirs = await openReturn(app, stranger.accessToken, {
      sellerOrderId,
      reason: 'defective',
    }).expect(404);
    const missing = await openReturn(app, stranger.accessToken, {
      sellerOrderId: '0'.repeat(24),
      reason: 'defective',
    }).expect(404);

    expect(theirs.body.error.code).toBe(missing.body.error.code);
  });
});
