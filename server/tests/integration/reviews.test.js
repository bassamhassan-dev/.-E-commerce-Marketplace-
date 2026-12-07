import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Review } from '../../src/modules/review/review.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import {
  checkout,
  customer,
  readyCustomer,
  sellerWithProduct,
  transition,
} from '../helpers/checkout.js';

const PRICE = 100_000;
const TOTAL = 105_000;

async function setup() {
  const { app, mailer } = buildTestApp();
  const seller = await sellerWithProduct(app, mailer, { price: PRICE, stock: 5 });

  return { app, seller };
}

/** A placed order and the ids the review routes need. */
async function placedOrder(app, seller) {
  const buyer = await readyCustomer(app, seller);
  const response = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(
    201,
  );

  return {
    buyer,
    orderId: response.body.data.order.id,
    sellerOrderId: response.body.data.order.sellers[0].id,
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

function review(app, accessToken, body) {
  return request(app).post('/api/v1/reviews').set(authHeader(accessToken)).send(body);
}

describe('order reviews', () => {
  it('refuses a review before the parcel is delivered', async () => {
    const { app, seller } = await setup();
    const { buyer, orderId } = await placedOrder(app, seller);

    const response = await review(app, buyer.accessToken, {
      orderId,
      rating: 5,
      comment: 'وصل بسرعة',
    }).expect(409);

    expect(response.body.error.code).toBe('REVIEW_NOT_ALLOWED');
    expect(await Review.countDocuments()).toBe(0);
  });

  it('accepts one review for a delivered order and shows it on the order', async () => {
    const { app, seller } = await setup();
    const { buyer, orderId, sellerOrderId } = await placedOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    const before = await request(app)
      .get(`/api/v1/orders/${orderId}`)
      .set(authHeader(buyer.accessToken))
      .expect(200);

    expect(before.body.data.order.reviewable).toBe(true);
    expect(before.body.data.order.review).toBeNull();

    const created = await review(app, buyer.accessToken, {
      orderId,
      rating: 4,
      comment: 'المنتج زي الصورة، والتغليف كان كويس.',
    }).expect(201);

    expect(created.body.data.review.rating).toBe(4);
    expect(created.body.data.review.status).toBe('published');

    const after = await request(app)
      .get(`/api/v1/orders/${orderId}`)
      .set(authHeader(buyer.accessToken))
      .expect(200);

    expect(after.body.data.order.reviewable).toBe(false);
    expect(after.body.data.order.review.comment).toBe('المنتج زي الصورة، والتغليف كان كويس.');
    expect(after.body.data.order.review.author).toBe('Test U.');
  });

  it('keeps one review per order and edits it in place', async () => {
    const { app, seller } = await setup();
    const { buyer, orderId, sellerOrderId } = await placedOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    const created = await review(app, buyer.accessToken, { orderId, rating: 3 }).expect(201);
    const reviewId = created.body.data.review.id;

    const duplicate = await review(app, buyer.accessToken, { orderId, rating: 5 }).expect(409);
    expect(duplicate.body.error.code).toBe('REVIEW_ALREADY_EXISTS');

    const edited = await request(app)
      .patch(`/api/v1/reviews/${reviewId}`)
      .set(authHeader(buyer.accessToken))
      .send({ rating: 5, comment: 'رجعت أفكر تاني، التجربة كانت أحسن من كده.' })
      .expect(200);

    expect(edited.body.data.review.rating).toBe(5);
    expect(edited.body.data.review.editedAt).not.toBeNull();
    expect(await Review.countDocuments()).toBe(1);
  });

  it('hides a stranger order behind the same 404 as a missing one', async () => {
    const { app, seller } = await setup();
    const { orderId, sellerOrderId } = await placedOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    const stranger = await customer(app);
    const response = await review(app, stranger.accessToken, { orderId, rating: 5 }).expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects a rating outside one to five stars', async () => {
    const { app, seller } = await setup();
    const { buyer, orderId, sellerOrderId } = await placedOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    const response = await review(app, buyer.accessToken, { orderId, rating: 6 }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('marks the order as reviewed in the list, and keeps a hidden review uneditable', async () => {
    const { app, seller } = await setup();
    const { buyer, orderId, sellerOrderId } = await placedOrder(app, seller);
    await deliver(app, seller, sellerOrderId);

    const created = await review(app, buyer.accessToken, { orderId, rating: 2 }).expect(201);

    const list = await request(app)
      .get('/api/v1/orders')
      .set(authHeader(buyer.accessToken))
      .expect(200);

    expect(list.body.data.orders[0].reviewed).toBe(true);

    await Review.updateOne(
      { _id: created.body.data.review.id },
      { $set: { status: 'hidden', hiddenReason: 'مخالف' } },
    );

    const response = await request(app)
      .patch(`/api/v1/reviews/${created.body.data.review.id}`)
      .set(authHeader(buyer.accessToken))
      .send({ rating: 5 })
      .expect(409);

    expect(response.body.error.code).toBe('REVIEW_NOT_EDITABLE');
  });
});
