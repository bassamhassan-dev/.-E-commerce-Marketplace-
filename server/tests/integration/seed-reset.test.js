import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { findOrphans, resetDemoData } from '../../scripts/reset.js';
import { Message } from '../../src/modules/chat/chat.message.model.js';
import { Order } from '../../src/modules/order/order.model.js';
import { SellerOrder } from '../../src/modules/order/seller-order.model.js';
import { Product } from '../../src/modules/product/product.model.js';
import { ReturnRequest } from '../../src/modules/return/return.model.js';
import { Store } from '../../src/modules/seller/store.model.js';
import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader, login } from '../helpers/auth.js';
import { addToCart, checkout, createAddress, transition } from '../helpers/checkout.js';
import { uriFilePath } from '../helpers/mongo-uri.js';

const uri = readFileSync(uriFilePath, 'utf8').trim();
const seedPath = fileURLToPath(new URL('../../scripts/seed.js', import.meta.url));
const { app } = buildTestApp();

const DEMO_BUYER = { email: 'customer@example.com', password: 'Customer12345' };

function runSeed() {
  const result = spawnSync(process.execPath, [seedPath], {
    env: { ...process.env, MONGODB_URI: uri },
    encoding: 'utf8',
  });

  if (result.status !== 0) throw new Error(`seed failed: ${result.stderr || result.stdout}`);
}

/** One order, walked to delivered, plus a return on it and a chat message. */
async function createRealWork() {
  const buyer = await login(app, DEMO_BUYER).expect(200);
  const token = buyer.body.data.accessToken;

  const product = await Product.findOne({ status: 'published' }).lean();
  const variant = product.variants.find((candidate) => candidate.stock > 0);
  const store = await Store.findById(product.store).lean();
  const sellerUser = await User.findById(store.owner).lean();
  const seller = await login(app, { email: sellerUser.email, password: 'Seller12345' }).expect(200);

  const address = await createAddress(app, token).expect(201);
  await addToCart(app, token, {
    productId: String(product._id),
    variantId: String(variant._id),
    quantity: 1,
  }).expect(201);
  const placed = await checkout(app, token, { addressId: address.body.data.address.id }).expect(
    201,
  );

  const sellerOrder = await SellerOrder.findOne({ order: placed.body.data.order.id }).lean();
  const sellerToken = seller.body.data.accessToken;

  await transition(app, sellerToken, String(sellerOrder._id), { to: 'confirmed' }).expect(200);
  await transition(app, sellerToken, String(sellerOrder._id), { to: 'processing' }).expect(200);
  await transition(app, sellerToken, String(sellerOrder._id), {
    to: 'shipped',
    shippingCompany: 'Aramex',
    trackingNumber: 'ARX-123456',
  }).expect(200);
  await transition(app, sellerToken, String(sellerOrder._id), {
    to: 'delivered',
    collectedAmount: sellerOrder.total,
  }).expect(200);

  await request(app)
    .post('/api/v1/returns')
    .set(authHeader(token))
    .send({ sellerOrderId: String(sellerOrder._id), reason: 'changed_mind' })
    .expect(201);

  const conversation = await request(app)
    .post('/api/v1/chat/conversations')
    .set(authHeader(token))
    .send({ storeSlug: store.slug })
    .expect(201);

  await request(app)
    .post(`/api/v1/chat/conversations/${conversation.body.data.conversation.id}/messages`)
    .set(authHeader(token))
    .send({ body: 'هل الطلب وصل؟' })
    .expect(201);

  return { sellerOrderId: String(sellerOrder._id) };
}

describe('the demo reset', () => {
  it('deletes nothing on a plain run, and clears every trace of real work with --yes', async () => {
    runSeed();
    const { sellerOrderId } = await createRealWork();

    expect(await Order.countDocuments()).toBe(1);
    expect(await ReturnRequest.countDocuments()).toBe(1);
    expect(await Message.countDocuments()).toBe(1);

    // A plain invocation is a plan and a refusal, not a delete.
    const dryRun = await resetDemoData({ confirmed: false, seed: false, uri, log: () => {} });

    expect(dryRun.deleted).toBe(false);
    expect(dryRun.total).toBeGreaterThan(0);
    expect(await Order.countDocuments()).toBe(1);
    expect(await Message.countDocuments()).toBe(1);

    const result = await resetDemoData({ confirmed: true, seed: true, uri, log: () => {} });

    expect(result.deleted).toBe(true);
    expect(result.orphans).toBe(0);

    // The work is gone, nothing points at a row that is not there, and the
    // demo dataset is back and usable.
    expect(await Order.countDocuments()).toBe(0);
    expect(await SellerOrder.countDocuments()).toBe(0);
    expect(await ReturnRequest.countDocuments()).toBe(0);
    expect(await Message.countDocuments()).toBe(0);
    expect(await findOrphans(Order.db.db)).toEqual([]);
    expect(await User.countDocuments()).toBeGreaterThan(0);
    expect(await Product.countDocuments()).toBeGreaterThan(0);
    expect(sellerOrderId).toBeTruthy();

    const again = await login(app, DEMO_BUYER).expect(200);
    const token = again.body.data.accessToken;

    for (const path of [
      '/api/v1/products',
      '/api/v1/categories',
      '/api/v1/merch',
      '/api/v1/promos',
    ]) {
      const response = await request(app).get(path).expect(200);
      expect(response.body.data).toBeTruthy();
    }

    await request(app).get('/api/v1/cart').set(authHeader(token)).expect(200);
  });
});
