import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Review } from '../../src/modules/review/review.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import {
  checkout,
  readyCustomer,
  sellerWithProduct,
  transition,
} from '../helpers/checkout.js';

const TOTAL = 105_000;

async function setup() {
  const { app, mailer } = buildTestApp();
  const seller = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });

  return { app, seller };
}

/** A delivered order with a review on it. */
async function reviewedOrder(app, seller, rating, comment) {
  const buyer = await readyCustomer(app, seller);
  const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);
  const sellerOrderId = placed.body.data.order.sellers[0].id;
  const token = seller.seller.accessToken;

  await transition(app, token, sellerOrderId, { to: 'confirmed' }).expect(200);
  await transition(app, token, sellerOrderId, { to: 'processing' }).expect(200);
  await transition(app, token, sellerOrderId, {
    to: 'shipped',
    shippingCompany: 'Aramex',
    trackingNumber: 'ARX-1',
  }).expect(200);
  await transition(app, token, sellerOrderId, { to: 'delivered', collectedAmount: TOTAL }).expect(
    200,
  );

  const created = await request(app)
    .post('/api/v1/reviews')
    .set(authHeader(buyer.accessToken))
    .send({ orderId: placed.body.data.order.id, rating, comment })
    .expect(201);

  return { buyer, reviewId: created.body.data.review.id };
}

const desk = (app, token, query = '') =>
  request(app).get(`/api/v1/admin/reviews${query}`).set(authHeader(token));
const moderate = (app, token, id, body) =>
  request(app).patch(`/api/v1/admin/reviews/${id}`).set(authHeader(token)).send(body);

describe('review moderation', () => {
  it('shuts the desk to visitors, buyers and sellers', async () => {
    const { app, seller } = await setup();
    const { buyer, reviewId } = await reviewedOrder(app, seller, 4, 'جيد');

    await request(app).get('/api/v1/admin/reviews').expect(401);
    await desk(app, buyer.accessToken).expect(403);
    await desk(app, seller.seller.accessToken).expect(403);
    await moderate(app, buyer.accessToken, reviewId, { status: 'hidden', reason: 'x' }).expect(403);
  });

  it('lists reviews newest first with the products that arrived, and narrows by stars and state', async () => {
    const { app, seller } = await setup();
    await reviewedOrder(app, seller, 5, 'ممتاز');
    const second = await reviewedOrder(app, seller, 2, 'سيئ');
    await moderate(app, seller.admin.accessToken, second.reviewId, {
      status: 'hidden',
      reason: 'ألفاظ غير لائقة',
    }).expect(200);

    const all = await desk(app, seller.admin.accessToken).expect(200);
    expect(all.body.data.reviews).toHaveLength(2);
    expect(all.body.meta).toMatchObject({ total: 2, page: 1 });
    expect(all.body.data.reviews[0].products.length).toBeGreaterThan(0);

    const hidden = await desk(app, seller.admin.accessToken, '?status=hidden').expect(200);
    expect(hidden.body.data.reviews).toHaveLength(1);
    expect(hidden.body.data.reviews[0].id).toBe(second.reviewId);

    const fiveStars = await desk(app, seller.admin.accessToken, '?rating=5').expect(200);
    expect(fiveStars.body.data.reviews).toHaveLength(1);

    await desk(app, seller.admin.accessToken, '?limit=500').expect(422);
  });

  it('will not hide a review without a reason, and keeps the reason when it does', async () => {
    const { app, seller } = await setup();
    const { reviewId } = await reviewedOrder(app, seller, 1, 'سيئ جدا');

    const refused = await moderate(app, seller.admin.accessToken, reviewId, {
      status: 'hidden',
      reason: '   ',
    }).expect(422);
    expect(refused.body.error.code).toBe('VALIDATION_ERROR');
    expect((await Review.findById(reviewId)).status).toBe('published');

    await moderate(app, seller.admin.accessToken, reviewId, {
      status: 'hidden',
      reason: 'إعلان',
    }).expect(200);

    const row = await Review.findById(reviewId);
    expect(row.status).toBe('hidden');
    expect(row.hiddenReason).toBe('إعلان');
    expect(row.hiddenAt).toBeInstanceOf(Date);
  });

  it('publishes a hidden review again and clears the hiding record', async () => {
    const { app, seller } = await setup();
    const { reviewId, buyer } = await reviewedOrder(app, seller, 3, 'عادي');
    await moderate(app, seller.admin.accessToken, reviewId, { status: 'hidden', reason: 'سبب' });

    await moderate(app, seller.admin.accessToken, reviewId, { status: 'published' }).expect(200);

    const row = await Review.findById(reviewId);
    expect(row.status).toBe('published');
    expect(row.hiddenReason).toBeUndefined();
    expect(row.hiddenAt).toBeUndefined();

    await request(app)
      .patch(`/api/v1/reviews/${reviewId}`)
      .set(authHeader(buyer.accessToken))
      .send({ rating: 4 })
      .expect(200);
  });

  it('answers 404 for a review that does not exist and 422 for a malformed id', async () => {
    const { app, seller } = await setup();

    await moderate(app, seller.admin.accessToken, '0'.repeat(24), { status: 'published' }).expect(
      404,
    );
    await moderate(app, seller.admin.accessToken, 'nope', { status: 'published' }).expect(422);
  });
});
